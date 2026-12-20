import { describe, expect, it } from 'vitest';
import { LateralAim, trackLateralAim } from './lateralAim';
import { parseImuRecording, type ImuSampleRow } from './imuRecording';
import armSweep from './__fixtures__/arm-sweep-left.json';

const DT = 5; // ms

type V = [number, number, number];

/** 上の向き up のまわりに、rate [度/秒] で ms だけ回す区間。加速度は重力だけ */
function turn(t0: number, ms: number, up: V, rate: number): ImuSampleRow[] {
  return Array.from({ length: ms / DT }, (_, i) => [t0 + i * DT, up[0], up[1], up[2], up[0] * rate, up[1] * rate, up[2] * rate]);
}

const UPRIGHT: V = [0, 1, 0]; // 縦に構えた（上端が上）
const FLAT: V = [0, 0, 1]; // ボタンの面を上にして平らに構えた

const last = <T,>(a: T[]) => a[a.length - 1];

describe('LateralAim', () => {
  it.each([
    ['縦に構えたとき', UPRIGHT],
    ['平らに構えたとき', FLAT],
  ])('%s、右へ30度回すと右端、戻すと真ん中、左へ回すと左端になる', (_, up) => {
    const rows = [...turn(0, 500, up, -60), ...turn(500, 500, up, 0), ...turn(1000, 500, up, 60)];
    const f = trackLateralAim(rows);
    expect(f[99].position).toBeCloseTo(1, 1);
    expect(f[199].position).toBeCloseTo(1, 1);
    expect(last(f).position).toBeCloseTo(0, 1);
    const left = trackLateralAim(turn(0, 500, up, 60));
    expect(last(left).position).toBeCloseTo(-1, 1);
  });

  it('振り（速い回転）の間と直後は足さず、振る前の位置を保つ', () => {
    const rows = [...turn(0, 250, UPRIGHT, -60), ...turn(250, 100, UPRIGHT, -1200), ...turn(350, 400, UPRIGHT, 0)];
    const f = trackLateralAim(rows);
    const before = f[49].yawDeg;
    expect(before).toBeCloseTo(-15, 0);
    expect(f.slice(50, 118).every((x) => x.frozen)).toBe(true);
    expect(last(f).yawDeg).toBeCloseTo(before, 5);
  });

  it('止まっている間の小さな回転（ゼロ点の残り）は足さない', () => {
    const f = trackLateralAim(turn(0, 20000, UPRIGHT, 1.5));
    expect(last(f).yawDeg).toBe(0);
  });

  it('recenterで、いまの向きを真ん中にする', () => {
    const aim = new LateralAim();
    for (const r of turn(0, 500, UPRIGHT, -60)) aim.push(r[0], [r[1], r[2], r[3]], [r[4], r[5], r[6]]);
    aim.recenter();
    const f = aim.push(500, [0, 1, 0], [0, 0, 0]);
    expect(f.position).toBeCloseTo(0, 5);
  });

  it('実機の記録（座ったまま腕を右・戻す・左・戻すを3回）で、右・真ん中・左を取り違えない', () => {
    const rec = parseImuRecording(armSweep);
    const f = trackLateralAim(rec.samples);
    const t0 = rec.samples[0][0];
    const at = (s: number) => f.reduce((best, x) => (Math.abs(x.t - t0 - s * 1000) < Math.abs(best.t - t0 - s * 1000) ? x : best));
    // 腕を止めていた時刻（記録を目で区切った）
    for (const s of [3, 12.8, 19.4]) expect(at(s).position, `${s}秒は右`).toBeGreaterThan(0.8);
    for (const s of [6.5, 14.8]) expect(Math.abs(at(s).position), `${s}秒は真ん中`).toBeLessThan(0.35);
    for (const s of [9, 16.3, 22]) expect(at(s).position, `${s}秒は左`).toBeLessThan(-0.8);
  });
});

describe('parseImuRecording', () => {
  it('形の合う記録を読み、合わない記録は理由つきで断る', () => {
    const ok = parseImuRecording({ v: 1, kind: 'joycon-right', sampleDt: 0.005, samples: [[0, 0, 0, 1, 0, 0, 0]] });
    expect(ok.samples).toHaveLength(1);
    expect(() => parseImuRecording({ v: 2, samples: [] })).toThrow('バージョン');
    expect(() => parseImuRecording({ v: 1, samples: [[0, 1]] })).toThrow('1件目');
  });
});
