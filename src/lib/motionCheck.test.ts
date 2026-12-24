import { describe, expect, it } from 'vitest';
import { GyroBiasEstimator } from '@motion-lab/sensors';
import { MotionChecker, ZeroPointGate, type Vec3 } from './motionCheck';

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
  /** 軸（0: x, 1: y）まわりにdeg度だけ、ms（既定は0.5秒）かけて回す */
  const tilt = (axis: 0 | 1, deg: number, ms = 500) => {
    const n = ms / DT;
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
  return { c, feed, still, tilt, twist, all };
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

  it('持ち上げながら水平にもひねっても、傾きの変化と合っていれば通る', () => {
    const r = rig();
    r.still();
    // 先に机の上で40度ひねり、続けて奥を持ち上げる。回転はzのほうが大きい
    r.feed([0, 0, 1], [0, 0, 80], 500);
    r.tilt(0, 30);
    expect(r.c.step).toBe('right');
  });

  it('止まっているのと同じくらいゆっくり持ち上げても、始まりを見落とさない', () => {
    const r = rig();
    r.still();
    r.tilt(0, 30, 5000);
    expect(r.c.step).toBe('right');
  });

  it('回転がまったく出ていなければ、奥の段で止まる', () => {
    const r = rig([0, 0, 0]);
    r.still();
    r.still();
    r.tilt(0, 30);
    expect(r.c.state.kind).toBe('failed');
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

describe('ZeroPointGate', () => {
  const push = (e: GyroBiasEstimator, g: (i: number) => Vec3, n: number) => {
    let last: Vec3 = [0, 0, 0];
    for (let i = 0; i < n; i++) last = e.push(g(i));
    return last;
  };

  const rest: Vec3[] = Array.from({ length: 30 }, () => [-3.5, 5.5, -1]);

  it('動かしている間は測り始めない', () => {
    const e = new GyroBiasEstimator();
    new ZeroPointGate().poll(e, rest.map((_, i) => [i, 0, 0]));
    expect(e.collectingManual).toBe(false);
  });

  it('自動の補正が採らない大きなずれも、置いて測れば0になる', () => {
    const e = new GyroBiasEstimator();
    e.startAuto();
    expect(push(e, () => [-3.5, 5.5, -1], 1200)).toEqual([-3.5, 5.5, -1]);
    const z = new ZeroPointGate();
    z.poll(e, rest);
    const left = push(e, () => [-3.5, 5.5, -1], 300);
    expect(z.ready).toBe(true);
    for (const v of left) expect(v).toBeCloseTo(0);
  });

  it('動いていて測れなければ、次のpollで測り直す', () => {
    const e = new GyroBiasEstimator();
    const z = new ZeroPointGate();
    z.poll(e, rest);
    push(e, (i) => [i % 2 ? 20 : -20, 0, 0], 300);
    expect(z.ready).toBe(false);
    z.poll(e, rest);
    push(e, () => [1, 0, 0], 300);
    expect(z.ready).toBe(true);
  });

  it('ほかの測定が動いている間は割り込まず、resetの前に始めた結果は使わない', () => {
    const e = new GyroBiasEstimator();
    let other = false;
    e.start(100, () => (other = true));
    const z = new ZeroPointGate();
    z.poll(e, rest);
    push(e, () => [0, 0, 0], 100);
    expect(other).toBe(true);
    z.poll(e, rest);
    z.reset();
    push(e, () => [0, 0, 0], 300);
    expect(z.ready).toBe(false);
  });
});
