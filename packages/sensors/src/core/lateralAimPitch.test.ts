import { describe, expect, it } from 'vitest';
import { LateralAim } from './lateralAim';
import type { Vec3 } from './math';

/**
 * 縦に構えて（先が上、ボタンの面が自分のほう）、本体の軸のまわりに回したときの位置を見る。
 * 本体の軸: x=横、y=先、z=ボタンの面。腕の前後の動きは、横の軸（x）のまわりの回転になる。
 */
type Mat = number[][];
const mul = (a: Mat, b: Mat): Mat => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
const rot = (axis: 0 | 1 | 2, deg: number): Mat => {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  const [i, j] = [(axis + 1) % 3, (axis + 2) % 3];
  const m: Mat = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  m[i][i] = c;
  m[i][j] = -s;
  m[j][i] = s;
  m[j][j] = c;
  return m;
};
/** 本体から床への回転Rのとき、本体から見た上の向き（重力の反対） */
const upSeen = (r: Mat): Vec3 => [r[2][0], r[2][1], r[2][2]];

/** 縦に構えた姿勢（先が真上） */
const UPRIGHT: Mat = [
  [1, 0, 0],
  [0, 0, -1],
  [0, 1, 0],
];

function runFrame(rates: Array<[Vec3, number]>) {
  const aim = new LateralAim();
  let r = UPRIGHT;
  let t = 0;
  let last = aim.push(t, upSeen(r), [0, 0, 0]);
  for (let i = 0; i < 100; i++) last = aim.push((t += 5), upSeen(r), [0, 0, 0]);
  for (const [w, ms] of rates) {
    for (let k = 0; k < ms / 5; k++) {
      // 本体の座標の角速度で、少しずつ回す
      r = mul(r, mul(rot(0, w[0] * 0.005), mul(rot(1, w[1] * 0.005), rot(2, w[2] * 0.005))));
      last = aim.push((t += 5), upSeen(r), w);
    }
  }
  for (let i = 0; i < 200; i++) last = aim.push((t += 5), upSeen(r), [0, 0, 0]);
  return last;
}
const run = (rates: Array<[Vec3, number]>) => runFrame(rates).position;

describe('前後の動き', () => {
  it('先を奥へ30度倒すとforwardDegが+30、手前へ倒すと-30になる', () => {
    expect(runFrame([[[-100, 0, 0], 300]]).forwardDeg).toBeCloseTo(30, 0);
    expect(runFrame([[[100, 0, 0], 300]]).forwardDeg).toBeCloseTo(-30, 0);
  });

  it('左右に倒しただけでは、forwardDegは動かない', () => {
    expect(Math.abs(runFrame([[[0, 0, -100], 300]]).forwardDeg)).toBeLessThan(1);
  });

  it('真ん中で前後に30度傾けても、左右の位置はほとんど動かない', () => {
    expect(Math.abs(run([[[100, 0, 0], 300]]))).toBeLessThan(0.05);
  });

  it('右へ倒してから前後に30度傾けても、右の位置はほとんど変わらない', () => {
    const tilted = run([[[0, 0, -100], 200]]);
    const thenPitched = run([
      [[0, 0, -100], 200],
      [[100, 0, 0], 300],
    ]);
    expect(Math.abs(tilted)).toBeGreaterThan(0.5);
    expect(Math.abs(thenPitched - tilted)).toBeLessThan(0.1);
  });
});
