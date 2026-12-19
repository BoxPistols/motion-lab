import { describe, expect, it } from 'vitest';
import { ReportRateMeter, StillAccelMeter } from './diagnostics';

describe('ReportRateMeter', () => {
  it('15msおきに届けば、毎秒約67回・まとめて届いた割合0', () => {
    const m = new ReportRateMeter(2000);
    for (let t = 1; t <= 2100; t += 15) m.push(t);
    expect(m.latest!.perSec).toBeCloseTo(1000 / 15, 0);
    expect(m.latest!.maxGapMs).toBe(15);
    expect(m.latest!.burstRatio).toBe(0);
  });

  it('2回ずつまとめて届くと、割合が約半分になり、間隔の最大が伸びる', () => {
    const m = new ReportRateMeter(2000);
    for (let t = 1; t <= 2100; t += 30) {
      m.push(t);
      m.push(t + 1);
    }
    expect(m.latest!.burstRatio).toBeCloseTo(0.5, 1);
    expect(m.latest!.maxGapMs).toBe(29);
  });

  it('区切るまでは null', () => {
    const m = new ReportRateMeter(2000);
    m.push(1);
    m.push(16);
    expect(m.latest).toBeNull();
  });
});

describe('StillAccelMeter', () => {
  it('止まっているサンプルだけで、加速度の大きさの平均を出す', () => {
    const m = new StillAccelMeter();
    for (let i = 0; i < 10; i++) m.push([0, 0, 1.1], [0, 0, 0]);
    m.push([0, 0, 3], [100, 0, 0]); // 振っている間は数えない
    expect(m.stats.samples).toBe(10);
    expect(m.stats.magnitude).toBeCloseTo(1.1, 5);
    expect(m.stats.gravityRejectedRatio).toBe(0);
  });

  it('大きさが外れすぎて、重力で向きを補正できなかった割合を出す', () => {
    const m = new StillAccelMeter();
    for (let i = 0; i < 3; i++) m.push([0, 0, 1.7], [0, 0, 0]);
    m.push([0, 0, 1], [0, 0, 0]);
    expect(m.stats.gravityRejectedRatio).toBeCloseTo(0.75, 5);
  });
});
