import { afterEach, describe, expect, it } from 'vitest';
import { IMU_SAMPLE_DT, JoyConDevice } from './JoyConDevice';
import { VIRTUAL_IMU_CAL, VIRTUAL_STICK_CAL_L, VirtualJoyCon } from './VirtualJoyCon';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let dev: JoyConDevice | null = null;
afterEach(async () => {
  await dev?.close();
  dev = null;
});

describe('仮想Joy-Con と JoyConDevice の通し試験', () => {
  it('初期化手順がすべて通り、補正値が SPI から読める', async () => {
    const v = new VirtualJoyCon('L');
    dev = new JoyConDevice(v, { virtual: true });
    await dev.open();
    const results = await dev.initialize(1);
    expect(results.map((r) => [r.key, r.ok])).toEqual([
      ['info', true],
      ['cal', true],
      ['mode', true],
      ['imu', true],
      ['vib', true],
      ['lights', true],
    ]);
    expect(dev.deviceInfo?.typeLabel).toBe('Joy-Con (L)');
    expect(dev.stickCal.L).toEqual(VIRTUAL_STICK_CAL_L);
    expect(dev.imuCal).toEqual(VIRTUAL_IMU_CAL);
    expect(v.mode).toBe(0x30);
    expect(v.imuEnabled).toBe(true);
    expect(v.playerLights).toBe(0x01);
  });

  it('0x30 が届き、静止時の重力が約1Gで、スティック・ボタンが読める', async () => {
    const v = new VirtualJoyCon('L');
    dev = new JoyConDevice(v, { virtual: true });
    await dev.open();
    await dev.initialize();
    v.setStick(0.5, -1);
    v.setButton('ZL', true);
    await wait(120);
    expect(dev.stats.byId[0x30]).toBeGreaterThan(3);
    const a = dev.imuCorrected!.accel;
    expect(Math.hypot(...a)).toBeCloseTo(1, 1);
    const s = dev.sticks()!;
    expect(s.left.x).toBeCloseTo(0.5, 2);
    expect(s.left.y).toBeCloseTo(-1, 2);
    expect(dev.latestStandard?.buttons.ZL).toBe(true);
  });

  it('初期化のあとでIMUが止まったら、値が0のまま続いたときに有効にし直す', async () => {
    const v = new VirtualJoyCon('R');
    dev = new JoyConDevice(v, { virtual: true });
    await dev.open();
    await dev.initialize();
    await wait(60);
    v.imuEnabled = false; // 0x30は届き続けるが、IMUの値は0になる
    await wait(250);
    expect(dev.imuReenableCount).toBe(0); // 短い0は待つ
    await wait(400);
    expect(dev.imuReenableCount).toBe(1);
    expect(v.imuEnabled).toBe(true);
    await wait(80);
    expect(Math.hypot(...dev.imuCorrected!.accel)).toBeCloseTo(1, 1);
  });

  it('応答を待っている間に閉じると、すぐに失敗し、閉じた機器へ再送しない', async () => {
    const v = new VirtualJoyCon('R');
    dev = new JoyConDevice(v, { virtual: true });
    await dev.open();
    v.faults.dropRate = 1; // 応答を返さない
    let sent = 0;
    const send = v.sendReport.bind(v);
    v.sendReport = async (id, data) => { sent++; return send(id, data); };
    const t0 = performance.now();
    const p = dev.sendSubcommand(0x30, [1], { timeoutMs: 500, retries: 3 });
    await wait(50);
    await dev.close();
    await expect(p).rejects.toThrow('デバイスは閉じています');
    expect(performance.now() - t0).toBeLessThan(400);
    await wait(600);
    expect(sent).toBe(1);
    dev = null;
  });

  it('応答を捨てる設定でも再送で成功する', async () => {
    const v = new VirtualJoyCon('R');
    dev = new JoyConDevice(v, { virtual: true });
    await dev.open();
    v.faults.dropRate = 0.5;
    let okCount = 0;
    for (let i = 0; i < 6; i++) {
      try {
        const r = await dev.sendSubcommand(0x30, [1], { timeoutMs: 60, retries: 6 });
        if (r.ok) okCount++;
      } catch {
        /* まれに全部捨てられる */
      }
    }
    expect(okCount).toBeGreaterThanOrEqual(5);
  });

  it('知らないサブコマンドは NACK', async () => {
    const v = new VirtualJoyCon('L');
    dev = new JoyConDevice(v, { virtual: true });
    await dev.open();
    const r = await dev.sendSubcommand(0x7f);
    expect(r.ok).toBe(false);
  });

  it('ジャイロのバイアスを推定すると静止時の角速度がほぼ0になる', async () => {
    const v = new VirtualJoyCon('L');
    dev = new JoyConDevice(v, { virtual: true });
    await dev.open();
    await dev.initialize();
    await wait(50);
    const done = new Promise<boolean>((res) => dev!.gyroBias.start(60, (r) => res(r.ok)));
    expect(await done).toBe(true);
    expect(dev.gyroBias.bias[0]).toBeCloseTo(0.9, 0);
    await wait(60);
    const g = dev.imuCorrected!.gyro;
    expect(Math.abs(g[0]) + Math.abs(g[1]) + Math.abs(g[2])).toBeLessThan(1.5);
  });

  it('姿勢の計算に、センサーの間隔（5ms）を時間幅として渡す', async () => {
    const v = new VirtualJoyCon('R');
    dev = new JoyConDevice(v, { virtual: true });
    const dts: number[] = [];
    const update = dev.filter.update.bind(dev.filter);
    dev.filter.update = (g, a, dt) => {
      dts.push(dt);
      update(g, a, dt);
    };
    await dev.open();
    await dev.initialize();
    await wait(120);
    expect(dts.length).toBeGreaterThan(6);
    expect(new Set(dts)).toEqual(new Set([IMU_SAMPLE_DT]));
    expect(IMU_SAMPLE_DT).toBeCloseTo(0.005, 6);
  });

  it('止まっているときの加速度の大きさと、報告の届き方を測る', async () => {
    const v = new VirtualJoyCon('L');
    dev = new JoyConDevice(v, { virtual: true, autoGyroBias: false });
    await dev.open();
    await dev.initialize();
    await new Promise<void>((resolve) => dev!.gyroBias.start(30, () => resolve()));
    await wait(2200);
    const s = dev.stillAccel.stats;
    expect(s.samples).toBeGreaterThan(50);
    expect(s.magnitude).toBeCloseTo(1, 1);
    expect(dev.reportRate.latest!.perSec).toBeGreaterThan(30);
  });

  it('既定では、ゼロ点を止めている間に測り続ける', () => {
    const d = new JoyConDevice(new VirtualJoyCon('R'), { virtual: true });
    expect(d.gyroBias.auto).not.toBeNull();
    expect(new JoyConDevice(new VirtualJoyCon('R'), { virtual: true, autoGyroBias: false }).gyroBias.auto).toBeNull();
  });
});
