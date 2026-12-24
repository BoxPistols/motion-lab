import { describe, expect, it } from 'vitest';
import { TILT_RADIUS_CM, YAW_RADIUS_CM } from '@motion-lab/sensors';
import { armPose, type ArmAngles, type Point } from './armPose';

const sin = (d: number) => Math.sin((d * Math.PI) / 180);
const pose = (a: Partial<ArmAngles>, side: 'left' | 'right' = 'right') => armPose({ tiltDeg: 0, yawDeg: 0, forwardDeg: 0, heightCm: 0, ...a }, side);
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('armPose', () => {
  it.each([
    [0, 0],
    [20, 0],
    [0, -25],
    [15, -10],
    [-30, 20],
  ])('上下に動かしていなければ、倒し%s度・向き%s度の手の横の位置が、左右の判定の式と同じになる', (tiltDeg, yawDeg) => {
    const want = TILT_RADIUS_CM * sin(tiltDeg) + YAW_RADIUS_CM * sin(-yawDeg);
    const p = pose({ tiltDeg, yawDeg });
    expect(p.lateralCm).toBeCloseTo(want, 6);
    expect(p.hand[0] * 100).toBeCloseTo(want, 0);
  });

  it('Joy-Conを後ろへ90度倒すと手は頭の上へ、前へ90度倒すと腰の下へ動く', () => {
    expect(pose({ forwardDeg: -90 }).hand[1]).toBeGreaterThan(0.55);
    expect(Math.abs(pose({ forwardDeg: -90 }).hand[2])).toBeLessThan(0.15);
    expect(pose({ forwardDeg: 90 }).hand[1]).toBeLessThan(-0.55);
  });

  it('向きを変えずに手だけを上げても、模型の手が上がる', () => {
    const p = pose({ heightCm: 75 });
    expect(p.riseCm).toBeGreaterThan(70);
    expect(p.hand[1]).toBeGreaterThan(0.6);
  });

  it('向きと加速度の両方で上がったと出ても、足さない', () => {
    expect(pose({ forwardDeg: -45, heightCm: 30 }).riseCm).toBeCloseTo(pose({ forwardDeg: -45 }).riseCm, 6);
  });

  it('真上に上げていれば、手首を返して向きが大きく変わっても、手は体を横切らない', () => {
    expect(Math.abs(pose({ heightCm: 78, yawDeg: 120 }).hand[0])).toBeLessThan(0.2);
  });

  it('上げた手は、左右の向きの変わったほうへ動く', () => {
    expect(pose({ heightCm: 40, yawDeg: -60 }).hand[0]).toBeGreaterThan(0.3);
    expect(pose({ heightCm: 40, yawDeg: 60 }).hand[0]).toBeLessThan(-0.3);
  });

  it('どの向きでも、上腕と前腕の長さが変わらず、弧がつながる', () => {
    for (let yawDeg = -180; yawDeg <= 180; yawDeg += 45)
      for (let forwardDeg = -180; forwardDeg <= 180; forwardDeg += 45)
        for (const tiltDeg of [-80, 0, 80])
          for (const heightCm of [-50, 0, 80])
            for (const side of ['left', 'right'] as const) {
              const p = pose({ yawDeg, forwardDeg, tiltDeg, heightCm }, side);
              expect(dist([0, 0, 0], p.elbow)).toBeCloseTo(0.35, 5);
              expect(Math.abs(dist(p.elbow, p.hand) - 0.35)).toBeLessThan(0.051);
              expect(dist(p.tiltArc[0], p.yawArc[p.yawArc.length - 1])).toBeLessThan(1e-9);
              expect(dist(p.liftArc[0], p.tiltArc[p.tiltArc.length - 1])).toBeLessThan(1e-9);
              expect(dist(p.liftArc[p.liftArc.length - 1], p.hand)).toBeLessThan(1e-9);
            }
  });

  it('ひじは、右腕では右の外側、左腕では左の外側へ曲がる', () => {
    expect(pose({ heightCm: 60 }).elbow[0]).toBeGreaterThan(0);
    expect(pose({ heightCm: 60 }, 'left').elbow[0]).toBeLessThan(0);
  });
});
