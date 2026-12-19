import { describe, expect, it } from 'vitest';
import { GyroBiasEstimator } from './filters';
import type { Vec3 } from './math';

// 決まった値を n 回流す。ばらつきを少しだけ付ける（止まっている扱いにするため 1.5 未満）
const feed = (e: GyroBiasEstimator, v: Vec3, n: number, jitter = 0.2) => {
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? jitter : -jitter;
    e.push([v[0] + s, v[1] - s, v[2] + s]);
  }
};
const opts = { firstSamples: 20, windowSamples: 10, maxAbs: 5, step: 1, hold: 3 };

describe('GyroBiasEstimator: 止めている間に測り続ける', () => {
  it('つないだ直後に動かしていても、あとで止めたときにゼロ点が入る', () => {
    const e = new GyroBiasEstimator();
    e.startAuto(opts);
    feed(e, [40, -30, 10], 20, 30); // 振っている
    expect(e.calibrated).toBe(false);
    expect(e.lastAuto?.reason).toBe('moving');
    feed(e, [0.8, -0.4, 0.3], 20); // 止めた
    expect(e.calibrated).toBe(true);
    expect(e.bias[0]).toBeCloseTo(0.8, 1);
    expect(e.lastAuto?.reason).toBe('accepted');
  });

  it('前の値に近い値はすぐ採り、ゼロ点のゆっくりした変化に追いつく', () => {
    const e = new GyroBiasEstimator();
    e.startAuto(opts);
    feed(e, [0.5, 0, 0], 20);
    feed(e, [0.9, 0, 0], 10);
    expect(e.bias[0]).toBeCloseTo(0.9, 1);
  });

  it('大きすぎる値は、ゆっくり回していたとみなして採らない', () => {
    const e = new GyroBiasEstimator();
    e.startAuto(opts);
    feed(e, [0.5, 0, 0], 20);
    feed(e, [8, 0, 0], 10 * 10); // 毎秒8度で一定に回している
    expect(e.bias[0]).toBeCloseTo(0.5, 1);
    expect(e.lastAuto?.reason).toBe('too-large');
  });

  it('前の値から離れた値は、同じ値が hold 回続くまで採らない', () => {
    const e = new GyroBiasEstimator();
    e.startAuto(opts);
    feed(e, [0.5, 0, 0], 20);
    feed(e, [3, 0, 0], 10 * 2); // 毎秒3度で一定に回している区間が2回分
    expect(e.bias[0]).toBeCloseTo(0.5, 1);
    expect(e.lastAuto?.reason).toBe('holding');
    feed(e, [0.5, 0, 0], 10); // 止めた。前の値に近いので採り、候補は捨てる
    feed(e, [3, 0, 0], 10 * 2);
    expect(e.bias[0]).toBeCloseTo(0.5, 1);
    feed(e, [3, 0, 0], 10); // 3回続いたので、ゼロ点が本当に変わったとみなす
    expect(e.bias[0]).toBeCloseTo(3, 1);
  });

  it('start() で測るときは、測り続けている途中でも先にし、止まっていれば必ず採る', () => {
    const e = new GyroBiasEstimator();
    e.startAuto(opts);
    feed(e, [0.5, 0, 0], 20);
    let ok: boolean | null = null;
    e.start(10, (r) => (ok = r.ok));
    expect(e.collectingManual).toBe(true);
    feed(e, [4, 0, 0], 10); // 前の値から離れていても、手で測ったときは採る
    expect(ok).toBe(true);
    expect(e.bias[0]).toBeCloseTo(4, 1);
    expect(e.collecting).toBe(true); // そのあとも測り続ける
    expect(e.collectingManual).toBe(false);
  });

  it('reset() のあとも測り続け、stopAuto() で止まる', () => {
    const e = new GyroBiasEstimator();
    e.startAuto(opts);
    feed(e, [0.5, 0, 0], 20);
    e.reset();
    expect(e.calibrated).toBe(false);
    feed(e, [0.7, 0, 0], 20);
    expect(e.bias[0]).toBeCloseTo(0.7, 1);
    e.stopAuto();
    expect(e.collecting).toBe(false);
    feed(e, [0.2, 0, 0], 50);
    expect(e.bias[0]).toBeCloseTo(0.7, 1);
  });

  it('startAuto() を呼ばなければ、以前と同じく start() のときだけ変わる', () => {
    const e = new GyroBiasEstimator();
    feed(e, [0.5, 0, 0], 1000);
    expect(e.calibrated).toBe(false);
    expect(e.collecting).toBe(false);
  });
});
