import { describe, expect, it } from 'vitest';
import { HeightTracker } from './heightTracker';
import { trackLateralAim } from './lateralAim';
import { parseImuRecording } from './imuRecording';
import type { Vec3 } from './math';
import left from './__fixtures__/arm-sweep-left.json';
import right from './__fixtures__/arm-wave-right.json';

const DT = 0.005;
const UP: Vec3 = [0, 1, 0];
/** 手の震えに見立てた、決まった揺れ [G] */
const tremor = (i: number) => 0.012 * Math.sin(i * 0.31) + 0.008 * Math.sin(i * 0.83);

function rig(scale = 1, offUp: Vec3 = UP) {
  const h = new HeightTracker();
  let i = 0;
  const feed = (g: number) => h.push([0, scale * (1 + g) + tremor(i++), 0], offUp, 10, DT);
  const hold = (s: number) => {
    for (let k = 0; k < s / DT; k++) feed(0);
  };
  /** なめらかに動き出して止まる動き。dはメートル */
  const move = (d: number, s: number) => {
    for (let k = 0; k < s / DT; k++) {
      const x = (k + 0.5) / (s / DT);
      feed(((d / (s * s)) * (60 * x - 180 * x * x + 120 * x ** 3)) / 9.81);
    }
  };
  return { h, hold, move };
}

describe('HeightTracker', () => {
  it.each([0.6, 1, 1.5, 2])('%s秒かけて70cm上げると、約70cmになり、下ろすと0に戻る', (s) => {
    const { h, hold, move } = rig();
    hold(1);
    move(0.7, s);
    hold(1);
    expect(h.heightCm).toBeGreaterThan(58);
    expect(h.heightCm).toBeLessThan(81);
    move(-0.7, s);
    hold(2);
    expect(Math.abs(h.heightCm)).toBeLessThan(8);
  });

  it('止めている加速度が1Gから3%ずれた機器でも、高さが合う', () => {
    const { h, hold, move } = rig(1.03);
    hold(1);
    move(0.7, 1);
    hold(1);
    expect(Math.abs(h.heightCm - 70)).toBeLessThan(10);
  });

  it('上の向きの推定が8度ずれていても、大きくは狂わない', () => {
    const a = (8 * Math.PI) / 180;
    const { h, hold, move } = rig(1, [Math.sin(a), Math.cos(a), 0]);
    hold(1);
    move(0.7, 1);
    hold(1);
    expect(Math.abs(h.heightCm - 70)).toBeLessThan(12);
  });

  it('止めている間は、10秒たっても動かない', () => {
    const { h, hold } = rig();
    hold(10);
    expect(Math.abs(h.heightCm)).toBeLessThan(2);
  });

  it.each([
    ['ふつうに振った左手', left, 12],
    ['強く振り続けた右手', right, 30],
  ])('実機で左右に振った記録（%s）では、高さのずれが決めた範囲に収まる', (_, rec, limit) => {
    const hs = trackLateralAim(parseImuRecording(rec).samples).map((f) => f.heightCm);
    expect(Math.max(...hs.map(Math.abs))).toBeLessThan(limit);
  });
});
