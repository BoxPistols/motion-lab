import { describe, expect, it } from 'vitest';
import { LateralAim, trackLateralAim } from './lateralAim';
import { parseImuRecording, type ImuSampleRow } from './imuRecording';
import armSweep from './__fixtures__/arm-sweep-left.json';
import armWave from './__fixtures__/arm-wave-right.json';

const DT = 5; // ms

type V = [number, number, number];

/** 上の向き up のまわりに、rate [度/秒] で ms だけ回す区間。加速度は重力だけ */
function turn(t0: number, ms: number, up: V, rate: number): ImuSampleRow[] {
  return Array.from({ length: ms / DT }, (_, i) => [t0 + i * DT, up[0], up[1], up[2], up[0] * rate, up[1] * rate, up[2] * rate]);
}

const UPRIGHT: V = [0, 1, 0]; // 縦に構えた（上端が上）
const FLAT: V = [0, 0, 1]; // ボタンの面を上にして平らに構えた

/** 縦に持って面を自分に向け、fromからtoまで [度、右が正] 左右に倒す区間 */
function lean(t0: number, ms: number, from: number, to: number): ImuSampleRow[] {
  const n = ms / DT;
  return Array.from({ length: n }, (_, i) => {
    const a = ((from + ((to - from) * (i + 1)) / n) * Math.PI) / 180;
    return [t0 + i * DT, -Math.sin(a), Math.cos(a), 0, 0, 0, (-(to - from) / ms) * 1000];
  });
}

const last = <T,>(a: T[]) => a[a.length - 1];

/** 記録の先頭からs秒の時点の判定 */
function reader(raw: unknown) {
  const rec = parseImuRecording(raw);
  const f = trackLateralAim(rec.samples);
  const t0 = rec.samples[0][0];
  return (s: number) => f.find((x) => x.t - t0 >= s * 1000)!;
}

describe('LateralAim', () => {
  it.each([
    ['縦に構えたとき', UPRIGHT],
    ['平らに構えたとき', FLAT],
  ])('%s、向きを右へ20度回すと右端、戻すと真ん中、左へ回すと左端になる', (_, up) => {
    const rows = [...turn(0, 500, up, -40), ...turn(500, 500, up, 0), ...turn(1000, 500, up, 40)];
    const f = trackLateralAim(rows);
    expect(f[99].position).toBeCloseTo(1, 1);
    expect(f[199].position).toBeCloseTo(1, 1);
    expect(last(f).position).toBeCloseTo(0, 1);
    expect(last(trackLateralAim(turn(0, 500, up, 40))).position).toBeCloseTo(-1, 1);
  });

  it('縦に持って左右に倒すと、倒した側の端になり、何度往復しても真ん中に戻る', () => {
    const rows: ImuSampleRow[] = [];
    const add = (ms: number, from: number, to: number) => rows.push(...lean(rows.length * DT, ms, from, to));
    const marks: Array<[number, number]> = [];
    for (let i = 0; i < 10; i++) {
      add(200, 0, 36);
      marks.push([rows.length - 1, 1]);
      add(400, 36, -36);
      marks.push([rows.length - 1, -1]);
      add(150, -36, 0);
      marks.push([rows.length - 1, 0]);
    }
    const f = trackLateralAim(rows);
    for (const [i, want] of marks) expect(f[i].position).toBeCloseTo(want, 1);
  });

  it('widthCmを広げると、同じ動きで動く量が小さくなる', () => {
    const rows = lean(0, 300, 0, 15);
    const narrow = last(trackLateralAim(rows, { widthCm: 30 })).position;
    const wide = last(trackLateralAim(rows, { widthCm: 60 })).position;
    expect(narrow).toBeCloseTo(wide * 2, 5);
  });

  it('振り（速い回転）の間と直後は、位置を保つ', () => {
    const rows = [...turn(0, 250, UPRIGHT, -40), ...turn(250, 100, UPRIGHT, -1200), ...turn(350, 100, UPRIGHT, 0)];
    const f = trackLateralAim(rows);
    expect(f[49].position).toBeCloseTo(0.5, 1);
    expect(f.slice(50).every((x) => x.frozen && x.position === f[49].position)).toBe(true);
  });

  it('行きがふつうの速さで、帰りが振りとみなす速さでも、真ん中に戻る', () => {
    const rows = [...turn(0, 50, UPRIGHT, 0), ...turn(50, 100, UPRIGHT, -300), ...turn(150, 200, UPRIGHT, 0), ...turn(350, 25, UPRIGHT, 1200), ...turn(375, 500, UPRIGHT, 0)];
    expect(Math.abs(last(trackLateralAim(rows)).position)).toBeLessThan(0.05);
  });

  it('端を大きく越えて回しても、戻せば真ん中に戻る', () => {
    const f = trackLateralAim([...turn(0, 1000, UPRIGHT, -70), ...turn(1000, 1000, UPRIGHT, 70)]);
    expect(f[199].position).toBe(1);
    expect(Math.abs(last(f).position)).toBeLessThan(0.1);
  });

  it('止まっている間の小さな回転（ゼロ点の残り）は足さない', () => {
    const f = trackLateralAim(turn(0, 20000, UPRIGHT, 1.5));
    expect(last(f).yawDeg).toBe(0);
  });

  it('recenterで、倒していても向きが変わっていても、いまの構えを真ん中にする', () => {
    const aim = new LateralAim();
    for (const r of [...lean(0, 500, 0, 20), ...turn(500, 200, [-Math.sin(Math.PI / 9), Math.cos(Math.PI / 9), 0], -60)])
      aim.push(r[0], [r[1], r[2], r[3]], [r[4], r[5], r[6]]);
    aim.recenter();
    const f = aim.push(700, [-Math.sin(Math.PI / 9), Math.cos(Math.PI / 9), 0], [0, 0, 0]);
    expect(f.position).toBeCloseTo(0, 5);
  });

  it('実機の記録（Rを縦に持って右・左に3往復）で、左右を取り違えず端まで動く', () => {
    const at = reader(armWave);
    for (const s of [1.2, 3, 4.6]) expect(at(s).position, `${s}秒は右`).toBeGreaterThan(0.9);
    for (const s of [2.2, 3.9, 5.5]) expect(at(s).position, `${s}秒は左`).toBeLessThan(-0.9);
  });

  it('実機の記録（Lで腕を右・戻す・左・戻すを3回）で、右・左を取り違えない', () => {
    const at = reader(armSweep);
    // 腕を止めていた時刻（記録を目で区切った）
    for (const s of [3, 12.8, 19.4]) expect(at(s).position, `${s}秒は右`).toBeGreaterThan(0.8);
    // 真ん中へ戻したつもりの時刻でも、腕は真ん中まで戻りきっておらず、右へ3〜5割ほど寄っている
    for (const s of [6.5, 10.7, 14.8]) expect(Math.abs(at(s).position), `${s}秒は真ん中`).toBeLessThan(0.6);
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
