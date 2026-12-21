import { describe, expect, it } from 'vitest';
import { PositionSmoother, ReportClock } from './smoothing';

/** 15ミリ秒おきに測った報告が、ばらついて届いた時刻。約30ミリ秒の空きと、まとめて届く場合を含む */
const DELAYS = [0, 1, 14, 2, 0, 15, 1, 0, 3, 13];
const arrivals = Array.from({ length: 200 }, (_, i) => i * 15 + DELAYS[i % DELAYS.length]);

describe('ReportClock', () => {
  it('ばらついて届いても、測った間隔に近い時刻を返す', () => {
    const clock = new ReportClock(15);
    const t = arrivals.map((a) => clock.push(a));
    const gaps = t.slice(1).map((x, i) => x - t[i]);
    expect(Math.min(...gaps)).toBeGreaterThan(12);
    expect(Math.max(...gaps)).toBeLessThan(18);
  });

  it('抜けた報告が続いても、実際の時刻から離れない', () => {
    const clock = new ReportClock(15);
    let last = 0;
    let arrived = 0;
    for (let i = 0; i < 400; i++) {
      arrived += i % 8 === 0 ? 30 : 15;
      last = clock.push(arrived);
    }
    expect(Math.abs(last - arrived)).toBeLessThan(30);
  });

  it('長く途切れたら合わせ直し、時刻は戻さない', () => {
    const clock = new ReportClock(15);
    clock.push(0);
    expect(clock.push(1000)).toBe(1000);
    expect(clock.push(500)).toBe(1000);
  });
});

describe('PositionSmoother', () => {
  it('報告が空いても、動いている間は止まったコマを作らない', () => {
    const clock = new ReportClock(15);
    const s = new PositionSmoother();
    const speed = 0.0006;
    const shown: number[] = [];
    let next = 0;
    for (let now = 0; now < 2900; now += 1000 / 120) {
      while (next < arrivals.length && arrivals[next] <= now) {
        s.push(clock.push(arrivals[next]), -1 + next * 15 * speed);
        next++;
      }
      shown.push(s.at(now));
    }
    const steps = shown.slice(31).map((x, i) => x - shown[i + 30]);
    const usual = speed * (1000 / 120);
    expect(Math.min(...steps)).toBeGreaterThan(usual * 0.5);
    expect(Math.max(...steps)).toBeLessThan(usual * 1.5);
  });

  it('報告が来なくなったら、先へ進み続けずに止まる', () => {
    const s = new PositionSmoother();
    for (let t = 0; t <= 60; t += 5) s.push(t, t * 0.001);
    for (let now = 60; now < 600; now += 8) s.at(now);
    expect(s.at(600)).toBeCloseTo(0.1, 2);
    expect(s.at(2000)).toBeCloseTo(0.1, 2);
  });

  it('端を越えず、resetのあとは次の値から始める', () => {
    const s = new PositionSmoother();
    for (let t = 0; t <= 50; t += 5) s.push(t, 0.5 + t * 0.01);
    for (let now = 50; now < 300; now += 8) expect(s.at(now)).toBeLessThanOrEqual(1);
    s.reset();
    s.push(400, 0);
    expect(s.at(400)).toBe(0);
  });
});
