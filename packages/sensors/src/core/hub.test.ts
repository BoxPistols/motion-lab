import { afterAll, describe, expect, it } from 'vitest';
import { JoyConHub } from '../joycon/hub';
import type { VirtualJoyCon } from '../joycon/VirtualJoyCon';
import { joyconProvider } from '../plugins/joycon';
import { fitAxisMap, saveAxisMap } from '../joycon/axisStore';
import { createMotionHub } from './hub';
import type { SensorPlugin, SensorReading } from './types';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 値を外から入れられる試験用プラグイン */
function fakePlugin(id: string, priority: number, available = true) {
  let reading: SensorReading | null = { tilt: { x: 0, y: 0 } };
  const p: SensorPlugin & { set(r: SensorReading | null): void } = {
    id,
    kind: 'virtual',
    label: id,
    capabilities: ['tilt', 'buttons'],
    priority,
    isSupported: () => ({ ok: true }),
    isAvailable: () => available,
    status: () => ({ status: 'connected' }),
    read: () => reading,
    set: (r) => (reading = r),
  };
  return p;
}

describe('MotionHub', () => {
  it('自動では priority の高いソースを選び、使えないものは飛ばす', () => {
    const hub = createMotionHub();
    hub.use(fakePlugin('low', 1));
    hub.use(fakePlugin('high-but-off', 99, false));
    hub.use(fakePlugin('mid', 10));
    expect(hub.activeSource()?.id).toBe('mid');
    hub.setActive('low');
    expect(hub.poll().sourceId).toBe('low');
  });

  it('デッドゾーン・反転を共通でかけ、押した瞬間と離した瞬間を出す', () => {
    const hub = createMotionHub({ settings: { smoothing: 1, deadzone: 0.2, invertX: true } });
    const p = fakePlugin('p', 1);
    hub.use(p);
    p.set({ tilt: { x: 0.1, y: 0 } });
    expect(hub.poll().tilt.x).toBe(0);
    p.set({ tilt: { x: 1, y: 0 }, buttons: { primary: true } });
    let f = hub.poll();
    expect(f.tilt.x).toBeCloseTo(-1);
    expect(f.pressed.primary).toBe(true);
    f = hub.poll();
    expect(f.pressed.primary).toBe(false);
    expect(f.buttons.primary).toBe(true);
    p.set({ tilt: { x: 0, y: 0 } });
    expect(hub.poll().released.primary).toBe(true);
  });

  it('登録を外すとソースから消える', () => {
    const hub = createMotionHub();
    const off = hub.use(fakePlugin('a', 1));
    expect(hub.sources()).toHaveLength(1);
    off();
    expect(hub.sources()).toHaveLength(0);
    expect(hub.poll().sourceId).toBeNull();
  });

  it('角速度の山で swing.hit が1回だけ出る', () => {
    let t = 0;
    const hub = createMotionHub({ now: () => t, settings: { swingThreshold: 0.3 } });
    const p = fakePlugin('p', 1);
    hub.use(p);
    let hits = 0;
    let peak = 0;
    for (const w of [0, 2, 8, 14, 18, 15, 9, 5, 12, 6, 1, 0]) {
      t += 16;
      p.set({ angularVelocity: [0, 0, w] });
      const f = hub.poll();
      if (f.swing.hit) {
        hits++;
        peak = f.swing.peak;
      }
    }
    expect(hits).toBe(1);
    expect(peak).toBeCloseTo(18 / 20, 2);
  });
});

describe('MotionHub × 仮想Joy-Con', () => {
  const joy = new JoyConHub();
  afterAll(async () => {
    for (const d of [...joy.devices]) await joy.remove(d);
  });

  it('右側を下げると tilt.x が+、奥側を上げると tilt.y が+（ボールが手前へ）', async () => {
    const d = (await joy.addVirtual('L'))!;
    await d.initialize();
    const v = d.hid as VirtualJoyCon;
    const hub = createMotionHub({ settings: { smoothing: 1, deadzone: 0, maxTiltDeg: 25 } });
    hub.use(joyconProvider({ hub: joy }));
    expect(hub.activeSource()?.id).toBe(d.id);
    await wait(150);
    d.gyroBias.start(30);
    await wait(200);
    d.filter.resetFromAccel(d.imuCorrected!.accel);
    hub.setNeutral();

    v.setPose(0, 15, 0); // y軸まわり + → 右側が下がる
    await wait(700);
    let f = hub.poll();
    expect(f.tilt.x).toBeGreaterThan(0.4);
    expect(Math.abs(f.tilt.y)).toBeLessThan(0.15);
    expect(f.orientation).not.toBeNull();

    v.setPose(15, 0, 0); // x軸まわり + → 奥（上端）が上がる
    await wait(700);
    f = hub.poll();
    expect(f.tilt.y).toBeGreaterThan(0.4);
    expect(Math.abs(f.tilt.x)).toBeLessThan(0.15);

    v.setButton('A', true);
    await wait(40);
    f = hub.poll();
    expect(f.buttons.primary).toBe(true);
  });
});

describe('センサーが裏返しに付いた Joy-Con でも、向きを合わせれば傾きの向きが合う', () => {
  const joy = new JoyConHub();
  afterAll(async () => {
    for (const d of [...joy.devices]) await joy.remove(d);
  });

  const avgAccel = async (d: Awaited<ReturnType<typeof joy.addVirtual>>) => {
    const acc = [0, 0, 0];
    for (let i = 0; i < 10; i++) {
      await wait(20);
      d!.imuLatest!.accel.forEach((v, k) => (acc[k] += v / 10));
    }
    return acc as [number, number, number];
  };

  it('合わせる前は逆、合わせた後は正しい向きになる', async () => {
    const d = (await joy.addVirtual('R'))!;
    const v = d.hid as VirtualJoyCon;
    v.mount = (x) => [-x[0], x[1], -x[2]]; // 長い軸まわりに裏返し
    v.faults.gyroBias = [0, 0, 0];
    await d.initialize();
    const hub = createMotionHub({ settings: { smoothing: 1, deadzone: 0, maxTiltDeg: 25 } });
    hub.use(joyconProvider({ hub: joy }));
    await wait(200);

    const flat = await avgAccel(d);
    v.setPose(30, 0, 0); // 奥（上端）を持ち上げる
    await wait(700);
    const lifted = await avgAccel(d);
    const r = fitAxisMap(flat, lifted);
    expect(r.ok).toBe(true);
    expect(r.map).toEqual({ order: [0, 1, 2], sign: [-1, 1, -1] });

    saveAxisMap(d, r.map!);
    v.setPose(0, 0, 0);
    await wait(600);
    d.filter.resetFromAccel(d.imuCorrected!.accel);
    hub.setNeutral();
    v.setPose(0, 15, 0); // 右側を下げる
    await wait(700);
    expect(hub.poll().tilt.x).toBeGreaterThan(0.4);
  });
});
