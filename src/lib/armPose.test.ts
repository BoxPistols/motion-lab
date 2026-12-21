import { describe, expect, it } from 'vitest';
import { TILT_RADIUS_CM, YAW_RADIUS_CM } from '@motion-lab/sensors';
import { armPose } from './armPose';

const sin = (d: number) => Math.sin((d * Math.PI) / 180);

describe('armPose', () => {
  it.each([
    [0, 0, 0],
    [20, 0, 0],
    [0, -25, 0],
    [15, -10, 40],
    [-30, 20, -30],
  ])('倒し%s度・向き%s度・前後%s度の手の横の動きが、左右の判定の式と同じになる', (tiltDeg, yawDeg, forwardDeg) => {
    const want = TILT_RADIUS_CM * sin(tiltDeg) + YAW_RADIUS_CM * sin(-yawDeg);
    expect(armPose({ tiltDeg, yawDeg, forwardDeg }).lateralCm).toBeCloseTo(want, 6);
  });

  it('前後に傾けても、手は横へ動かず、奥へ倒すと下がる', () => {
    const { forwardArc, hand } = armPose({ tiltDeg: 0, yawDeg: 0, forwardDeg: 40 });
    for (const p of forwardArc) expect(p[0]).toBeCloseTo(0, 9);
    expect(hand[1]).toBeLessThan(forwardArc[0][1]);
  });

  it('3つの弧がつながり、最後が手の位置になる', () => {
    const p = armPose({ tiltDeg: 20, yawDeg: -15, forwardDeg: 10 });
    const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9));
    near(p.tiltArc[0], p.yawArc[p.yawArc.length - 1]);
    near(p.forwardArc[0], p.tiltArc[p.tiltArc.length - 1]);
    near(p.forwardArc[p.forwardArc.length - 1], p.hand);
  });

  it('構えたときの前腕と、肩から手までの前後の長さが、判定に使う半径になる', () => {
    const { elbow, hand } = armPose({ tiltDeg: 0, yawDeg: 0, forwardDeg: 0 });
    expect(Math.hypot(hand[0] - elbow[0], hand[1] - elbow[1], hand[2] - elbow[2]) * 100).toBeCloseTo(TILT_RADIUS_CM, 6);
    expect(-hand[2] * 100).toBeCloseTo(YAW_RADIUS_CM, 6);
  });
});
