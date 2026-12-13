import { describe, expect, it } from 'vitest';
import { GyroBiasEstimator, MadgwickFilter, radialDeadzone, tiltFromGravity } from './filters';
import { DEG, gravityInSensor, qFromEuler, qToEuler } from './math';

describe('Madgwickフィルター', () => {
  it('静止した傾きに加速度だけで収束する', () => {
    const f = new MadgwickFilter(0.5);
    const truth = qFromEuler(20 * DEG, -10 * DEG, 0);
    const g = gravityInSensor(truth);
    for (let i = 0; i < 2000; i++) f.update([0, 0, 0], g, 0.005);
    const e = qToEuler(f.q);
    expect(e.roll / DEG).toBeCloseTo(20, 0);
    expect(e.pitch / DEG).toBeCloseTo(-10, 0);
  });

  it('ジャイロの積分で回転を追う（x軸まわり 90deg/s × 0.5秒 = 45deg）', () => {
    const f = new MadgwickFilter(0);
    for (let i = 0; i < 100; i++) f.update([90 * DEG, 0, 0], [0, 0, 1], 0.005);
    expect(qToEuler(f.q).roll / DEG).toBeCloseTo(45, 0);
  });
});

describe('ジャイロのバイアス推定', () => {
  it('静止中の平均をバイアスとして採用する', () => {
    const b = new GyroBiasEstimator();
    let result: { ok: boolean } | null = null;
    b.start(200, (r) => (result = r));
    for (let i = 0; i < 200; i++) b.push([1 + Math.sin(i) * 0.2, -0.5, 0.3]);
    expect(result).not.toBeNull();
    expect(result!.ok).toBe(true);
    expect(b.bias[0]).toBeCloseTo(1, 1);
    expect(b.push([1, -0.5, 0.3])[1]).toBeCloseTo(0, 1);
  });

  it('動いていたら採用しない', () => {
    const b = new GyroBiasEstimator();
    let ok = true;
    b.start(100, (r) => (ok = r.ok));
    for (let i = 0; i < 100; i++) b.push([Math.sin(i) * 30, 0, 0]);
    expect(ok).toBe(false);
    expect(b.calibrated).toBe(false);
  });
});

describe('入力の整形', () => {
  it('円形デッドゾーン', () => {
    expect(radialDeadzone({ x: 0.05, y: 0.05 }, 0.1)).toEqual({ x: 0, y: 0 });
    const v = radialDeadzone({ x: 1, y: 0 }, 0.2);
    expect(v.x).toBeCloseTo(1);
    expect(radialDeadzone({ x: 0.6, y: 0 }, 0.2).x).toBeCloseTo(0.5);
  });

  it('基準姿勢からの傾き', () => {
    const flat = gravityInSensor(qFromEuler(0, 0, 0));
    const tilted = gravityInSensor(qFromEuler(15 * DEG, 0, 0));
    const t = tiltFromGravity(tilted, flat, 30 * DEG);
    expect(Math.abs(t.y)).toBeCloseTo(0.5, 1);
    expect(t.x).toBeCloseTo(0, 2);
  });
});
