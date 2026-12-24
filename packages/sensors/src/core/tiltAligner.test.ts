import { describe, expect, it } from 'vitest';
import { degToRadVec, MadgwickFilter, TiltAligner } from './filters';
import { qFromEuler, qToEuler, type Vec3 } from './math';

const STILL: Vec3 = [0, 0, 0];

/** フィルターの上の向きと加速度のずれ [度] */
const offDeg = (f: MadgwickFilter, a: Vec3) => {
  const g = f.gravity();
  return (Math.acos(Math.min(1, (g[0] * a[0] + g[1] * a[1] + g[2] * a[2]) / Math.hypot(...a))) * 180) / Math.PI;
};

function feed(f: MadgwickFilter, t: TiltAligner, gyro: Vec3, accel: Vec3, n: number) {
  let aligned = 0;
  for (let i = 0; i < n; i++) {
    if (t.push(f, gyro, accel)) aligned++;
    f.update(degToRadVec(gyro), accel, 0.005);
  }
  return aligned;
}

describe('TiltAligner', () => {
  it('逆さまでも、最初のサンプルで傾きが合う', () => {
    const f = new MadgwickFilter();
    const a: Vec3 = [0.1, 0.1, -0.99];
    feed(f, new TiltAligner(), STILL, a, 1);
    expect(offDeg(f, a)).toBeLessThan(1);
  });

  it('IMUが0を返している間は待ち、値が入ったところで合わせる', () => {
    const f = new MadgwickFilter();
    const t = new TiltAligner();
    expect(feed(f, t, STILL, [0, 0, 0], 50)).toBe(0);
    expect(feed(f, t, STILL, [0, 1, 0], 1)).toBe(1);
  });

  it('止まっているのに大きくずれていたら、水平の向きを保って合わせ直す', () => {
    const f = new MadgwickFilter();
    const t = new TiltAligner();
    feed(f, t, STILL, [0, 0, 1], 1);
    f.reset(qFromEuler(0.7, 0, 1));
    expect(feed(f, t, STILL, [0, 0, 1], 30)).toBe(1);
    expect(offDeg(f, [0, 0, 1])).toBeLessThan(1);
    expect(qToEuler(f.q).yaw).toBeCloseTo(1, 1);
  });

  it.each<[string, Vec3, Vec3, number]>([
    ['速く回している間', [200, 0, 0], [0, 1, 0], 100],
    ['加速度が1Gから外れている間', STILL, [0, 1.3, 0], 100],
    ['条件を満たすのが一瞬だけのとき', STILL, [0, 1, 0], 10],
  ])('%sは合わせ直さない', (_, gyro, accel, n) => {
    const f = new MadgwickFilter();
    const t = new TiltAligner();
    feed(f, t, STILL, [0, 0, 1], 1);
    expect(feed(f, t, gyro, accel, n)).toBe(0);
  });
});
