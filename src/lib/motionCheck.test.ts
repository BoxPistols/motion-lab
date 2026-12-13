import { describe, expect, it } from 'vitest';
import { MotionChecker, type Vec3 } from './motionCheck';

const DT = 15;
const DEG = Math.PI / 180;

/** 実機の代わりに、決まった動きの加速度と角速度を流す。gyroSignで角速度の符号だけを逆にできる */
function rig(gyroSign: Vec3 = [1, 1, 1], accelFlip: Vec3 = [1, 1, 1]) {
  const c = new MotionChecker();
  let t = 0;
  const feed = (a: Vec3, g: Vec3, ms: number) => {
    for (let i = 0; i < ms / DT; i++) {
      t += DT;
      c.push([a[0] * accelFlip[0], a[1] * accelFlip[1], a[2] * accelFlip[2]], [g[0] * gyroSign[0], g[1] * gyroSign[1], g[2] * gyroSign[2]], t);
    }
  };
  const still = (a: Vec3 = [0, 0, 1], ms = 600) => feed(a, [0, 0, 0], ms);
  /** 軸（0: x, 1: y）まわりにdeg度だけ、0.5秒かけて回す */
  const tilt = (axis: 0 | 1, deg: number) => {
    const n = 500 / DT;
    const w = deg / (n * DT / 1000);
    let a: Vec3 = [0, 0, 1];
    for (let i = 1; i <= n; i++) {
      const th = (deg * i / n) * DEG;
      // xまわりの正の回転では重力（上向き）が+yに、yまわりの正の回転では−xに出る
      a = axis === 0 ? [0, Math.sin(th), Math.cos(th)] : [-Math.sin(th), 0, Math.cos(th)];
      const g: Vec3 = axis === 0 ? [w, 0, 0] : [0, w, 0];
      feed(a, g, DT);
    }
    still(a);
  };
  const twist = (deg: number) => {
    const n = 500 / DT;
    const w = deg / (n * DT / 1000);
    for (let i = 0; i < n; i++) feed([0, 0, 1], [0, 0, w], DT);
    still();
  };
  /** 正しい手順を最後まで流す */
  const all = () => {
    still();
    tilt(0, 30);
    still();
    tilt(1, -30);
    still();
    twist(90);
  };
  return { c, still, tilt, twist, all };
}

describe('MotionChecker', () => {
  it('向きと回転が合っていれば、4段すべて通る', () => {
    const r = rig();
    r.all();
    expect(r.c.state.kind).toBe('passed');
  });

  it('平らなのに上向きが逆なら、平置きで止まる', () => {
    const r = rig([1, 1, 1], [1, 1, -1]);
    r.still();
    expect(r.c.state.kind).toBe('failed');
    expect(r.c.step).toBe('flat');
  });

  it('奥と手前が逆なら、奥の段で止まる', () => {
    const r = rig([-1, -1, 1], [-1, -1, 1]);
    r.still();
    r.tilt(0, 30);
    expect(r.c.state.kind).toBe('failed');
    expect(r.c.step).toBe('front');
  });

  it('傾きは合っていてxの回転の符号だけ逆なら、奥の段で回転の向きを指摘する', () => {
    const r = rig([-1, 1, 1]);
    r.still();
    r.tilt(0, 30);
    expect(r.c.state.kind).toBe('failed');
    if (r.c.state.kind === 'failed') expect(r.c.state.outcome.reason).toContain('回転の向き');
  });

  it('yの回転の符号だけ逆なら、右の段で止まる', () => {
    const r = rig([1, -1, 1]);
    r.all();
    expect(r.c.state.kind).toBe('failed');
    expect(r.c.step).toBe('right');
  });

  it('zの回転の符号だけ逆なら、回す段で止まる', () => {
    const r = rig([1, 1, -1]);
    r.all();
    expect(r.c.state.kind).toBe('failed');
    expect(r.c.step).toBe('twist');
  });

  it('平らでない姿勢で止まっているうちは、失敗にせず待つ', () => {
    const r = rig();
    r.still([0.5, 0, 0.87]);
    expect(r.c.state.kind).toBe('waiting');
    r.still();
    expect(r.c.step).toBe('front');
  });

  it('平らなのに重力が横の軸に出ていれば、平置きで止まる', () => {
    const r = rig();
    r.still([0, 1, 0]);
    expect(r.c.state.kind).toBe('failed');
  });

  it('持ち上げが小さいうちは判定せず、待つ', () => {
    const r = rig();
    r.still();
    r.tilt(0, 12);
    expect(r.c.state.kind).toBe('waiting');
    expect(r.c.step).toBe('front');
  });

  it('失敗した段からやり直せる', () => {
    const r = rig();
    r.still();
    r.tilt(0, -30);
    expect(r.c.state.kind).toBe('failed');
    r.c.retry();
    r.still();
    r.tilt(0, 30);
    expect(r.c.step).toBe('right');
  });
});
