import { describe, expect, it } from 'vitest';
import {
  applyStickCalibration,
  buildSubcommandReport,
  convertImu,
  decodeImuCalibration,
  decodeStickCalibration,
  encodeImuCalibration,
  encodeImuRaw,
  encodeRumble,
  encodeStickCalibration,
  pack12bit9,
  parseDeviceInfo,
  parseHex,
  parseInputReport,
  parseStick,
  spiReadArgs,
  unpack12bit9,
} from './protocol';
import { NEUTRAL_RUMBLE } from './constants';

describe('出力レポート', () => {
  it('サブコマンドのレポートは48バイトで、カウンター・振動・サブコマンド・引数の順', () => {
    const r = buildSubcommandReport(17, 0x03, [0x30]);
    expect(r.length).toBe(48);
    expect(r[0]).toBe(1); // カウンターは下位4bit
    expect(Array.from(r.slice(1, 9))).toEqual([...NEUTRAL_RUMBLE]);
    expect(r[9]).toBe(0x03);
    expect(r[10]).toBe(0x30);
  });

  it('SPI読み出しの引数はアドレス(LE 4バイト) + 長さ', () => {
    expect(spiReadArgs(0x603d, 9)).toEqual([0x3d, 0x60, 0, 0, 9]);
    expect(() => spiReadArgs(0, 0x1e)).toThrow();
  });

  it('振動なし(320Hz/160Hz/振幅0)は既知の中立値になる', () => {
    expect(encodeRumble(320, 160, 0)).toEqual([0x00, 0x01, 0x40, 0x40]);
  });

  it('振幅を上げると振幅バイトが増える', () => {
    const lo = encodeRumble(320, 160, 0.2);
    const hi = encodeRumble(320, 160, 0.8);
    expect(hi[1]).toBeGreaterThan(lo[1]);
    expect(hi[3]).toBeGreaterThan(lo[3]);
  });
});

describe('入力レポート', () => {
  it('12bitスティック値を取り出す', () => {
    // x = 0x7FF, y = 0x801
    expect(parseStick(0xff, 0x17, 0x80)).toEqual({ x: 0x7ff, y: 0x801 });
  });

  it('0x30 のヘッダー・ボタン・IMUを読む', () => {
    const d = new Uint8Array(48);
    d[0] = 0x42;
    d[1] = 0x8e;
    d[2] = 0x08; // A
    d[3] = 0x10; // Home
    d[4] = 0x40; // L
    // IMU 1サンプル目 accel x = -2 (0xFFFE)
    d[12] = 0xfe;
    d[13] = 0xff;
    d[14] = 0x00;
    d[15] = 0x10; // accel y = 4096
    const r = parseInputReport(0x30, d);
    expect(r.type).toBe('full');
    if (r.type !== 'full') return;
    expect(r.timer).toBe(0x42);
    expect(r.batteryLevel).toBe(8);
    expect(r.charging).toBe(false);
    expect(r.buttons.A).toBe(true);
    expect(r.buttons.Home).toBe(true);
    expect(r.buttons.L).toBe(true);
    expect(r.buttons.B).toBe(false);
    expect(r.imu).toHaveLength(3);
    expect(r.imu[0].accel[0]).toBe(-2);
    expect(r.imu[0].accel[1]).toBe(4096);
  });

  it('0x21 の ACK・サブコマンドID・応答データを読む', () => {
    const d = new Uint8Array(48);
    d[12] = 0x82;
    d[13] = 0x02;
    d.set([0x04, 0x33, 0x01, 0x02, 0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff, 0x01, 0x01], 14);
    const r = parseInputReport(0x21, d);
    expect(r.type).toBe('subcommand-reply');
    if (r.type !== 'subcommand-reply') return;
    expect(r.ack).toBe(0x82);
    expect(r.subcommand).toBe(0x02);
    const info = parseDeviceInfo(r.reply);
    expect(info.typeLabel).toBe('Joy-Con (L)');
    expect(info.firmware).toBe('4.33');
    expect(info.mac).toBe('AA:BB:CC:DD:EE:FF');
  });

  it('知らないレポートIDは unknown', () => {
    expect(parseInputReport(0x99, [1, 2, 3]).type).toBe('unknown');
  });

  it('16進文字列を読む（空白区切り・連続・0x付き）', () => {
    expect(Array.from(parseHex('30 a1 0x8E'))).toEqual([0x30, 0xa1, 0x8e]);
    expect(Array.from(parseHex('30a18e'))).toEqual([0x30, 0xa1, 0x8e]);
    expect(() => parseHex('zz')).toThrow();
  });
});

describe('キャリブレーション', () => {
  it('12bit×6 と 9バイトを往復できる', () => {
    const v = [0x123, 0x456, 0x789, 0xabc, 0xdef, 0x0f0];
    expect(unpack12bit9(pack12bit9(v))).toEqual(v);
  });

  it('スティック補正は左右で並び順が違うが、往復すると元に戻る', () => {
    const cal = { xCenter: 2000, yCenter: 2100, xMax: 1300, yMax: 1350, xMin: 1250, yMin: 1400 };
    expect(decodeStickCalibration(encodeStickCalibration(cal, 'L'), 'L')).toEqual(cal);
    expect(decodeStickCalibration(encodeStickCalibration(cal, 'R'), 'R')).toEqual(cal);
    // 左のデータを右として読むと別の値になる
    expect(decodeStickCalibration(encodeStickCalibration(cal, 'L'), 'R')).not.toEqual(cal);
  });

  it('未書き込み(0xFF)は null', () => {
    expect(decodeStickCalibration(new Array(9).fill(0xff), 'L')).toBeNull();
    expect(decodeImuCalibration(new Array(24).fill(0xff))).toBeNull();
  });

  it('スティックを -1..1 に直す', () => {
    const cal = { xCenter: 2000, yCenter: 2000, xMax: 1000, yMax: 1000, xMin: 500, yMin: 500 };
    expect(applyStickCalibration({ x: 2000, y: 2000 }, cal)).toEqual({ x: 0, y: 0 });
    expect(applyStickCalibration({ x: 2500, y: 1750 }, cal)).toEqual({ x: 0.5, y: -0.5 });
    expect(applyStickCalibration({ x: 4095, y: 0 }, cal)).toEqual({ x: 1, y: -1 });
  });

  it('IMU補正を往復でき、1G と 角速度が戻る', () => {
    const cal = {
      accelOrigin: [-100, 50, 20] as [number, number, number],
      accelSensitivity: [16400, 16380, 16384] as [number, number, number],
      gyroOrigin: [10, -5, 3] as [number, number, number],
      gyroSensitivity: [13371, 13360, 13380] as [number, number, number],
    };
    expect(decodeImuCalibration(encodeImuCalibration(cal))).toEqual(cal);
    const raw = encodeImuRaw({ accel: [0, 0, 1], gyro: [90, 0, -45] }, cal);
    const back = convertImu(raw, cal);
    expect(back.accel[2]).toBeCloseTo(1, 3);
    expect(back.gyro[0]).toBeCloseTo(90, 0);
    expect(back.gyro[2]).toBeCloseTo(-45, 0);
  });
});

describe('振動の上限', () => {
  it('振幅1.0で hfAmp=0xC8, lfAmp=0x72 になり、範囲を超えない', () => {
    const r = encodeRumble(320, 160, 1);
    expect(r[1] - 0x01).toBe(0xc8); // 320Hzのとき hf の上位bitが1
    expect(r[3]).toBe(0x72);
  });
});
