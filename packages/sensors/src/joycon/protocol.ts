import {
  BUTTONS,
  type ButtonName,
  INPUT_REPORT,
  IMU_SAMPLES_PER_REPORT,
  NEUTRAL_RUMBLE,
  OUTPUT_REPORT_LENGTH,
  SPI_READ_MAX,
} from './constants';

/* ------------------------------------------------------------------ */
/* バイト列ユーティリティ                                               */
/* ------------------------------------------------------------------ */

export function toBytes(data: DataView | ArrayBuffer | Uint8Array | ArrayLike<number>): Uint8Array {
  if (data instanceof Uint8Array) return data;
  if (data instanceof DataView) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return Uint8Array.from(data);
}

export function hex(bytes: ArrayLike<number>, sep = ' '): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(sep);
}

export function hexByte(n: number): string {
  return '0x' + n.toString(16).padStart(2, '0').toUpperCase();
}

/** "30 a1 0x8e ..." のような文字列をバイト列にする。区切りは空白・カンマ・コロン */
export function parseHex(text: string): Uint8Array {
  const tokens = text
    .replace(/0x/gi, ' ')
    .split(/[\s,:]+/)
    .filter(Boolean);
  // 区切りなしで連続している場合は2文字ずつに割る
  const flat = tokens.length === 1 && tokens[0].length > 2 ? tokens[0].match(/.{1,2}/g) ?? [] : tokens;
  const out = flat.map((t) => {
    const v = Number.parseInt(t, 16);
    if (Number.isNaN(v) || v < 0 || v > 255) throw new Error(`16進数として読めません: "${t}"`);
    return v;
  });
  return Uint8Array.from(out);
}

const int16 = (lo: number, hi: number) => {
  const v = (hi << 8) | lo;
  return v & 0x8000 ? v - 0x10000 : v;
};

/* ------------------------------------------------------------------ */
/* 出力レポート                                                         */
/* ------------------------------------------------------------------ */

/**
 * 出力レポート0x01（振動 + サブコマンド）のデータ部を作る。
 * WebHIDでは sendReport(0x01, data) と呼び、data にレポートIDは含めない。
 * 長さは48バイトに揃える（Windowsは出力レポートの長さが合わないと送れないため）。
 */
export function buildSubcommandReport(
  counter: number,
  subcommand: number,
  args: ArrayLike<number> = [],
  rumble: ArrayLike<number> = NEUTRAL_RUMBLE,
): Uint8Array {
  const out = new Uint8Array(OUTPUT_REPORT_LENGTH);
  out[0] = counter & 0x0f;
  out.set(Array.from(rumble).slice(0, 8), 1);
  out[9] = subcommand & 0xff;
  out.set(Array.from(args).slice(0, OUTPUT_REPORT_LENGTH - 10), 10);
  return out;
}

/** 出力レポート0x10（振動のみ）のデータ部 */
export function buildRumbleReport(counter: number, rumble: ArrayLike<number>): Uint8Array {
  const out = new Uint8Array(OUTPUT_REPORT_LENGTH);
  out[0] = counter & 0x0f;
  out.set(Array.from(rumble).slice(0, 8), 1);
  return out;
}

export function spiReadArgs(address: number, length: number): number[] {
  if (length < 1 || length > SPI_READ_MAX) throw new RangeError(`SPI読み出しは1〜${SPI_READ_MAX}バイトです`);
  return [address & 0xff, (address >> 8) & 0xff, (address >> 16) & 0xff, (address >> 24) & 0xff, length];
}

/**
 * 振動データ（片側4バイト）を周波数と振幅から作る。
 * highHz: 81.75〜1252Hz, lowHz: 40.875〜626Hz, amp: 0〜1
 */
export function encodeRumble(highHz: number, lowHz: number, amp: number): number[] {
  const clampHz = (f: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, f));
  const encFreq = (f: number) => Math.round(Math.log2(f / 10) * 32);
  const hfEnc = encFreq(clampHz(highHz, 82, 1252));
  const lfEnc = encFreq(clampHz(lowHz, 41, 626));
  const hf = (hfEnc - 0x60) * 4;
  const lf = lfEnc - 0x40;

  const a = Math.min(1, Math.max(0, amp));
  // 振幅1.0で0x64（hfAmp=0xC8, lfAmp=0x72）になる対数カーブ。0.12未満は0へ直線で落とす
  let encAmp: number;
  if (a === 0) encAmp = 0;
  else if (a > 0.23) encAmp = Math.log2(a * 8.7) * 32;
  else if (a > 0.12) encAmp = Math.log2(a * 17) * 16;
  else encAmp = (a / 0.12) * Math.log2(0.12 * 17) * 16;
  encAmp = Math.min(0x64, Math.max(0, Math.round(encAmp)));

  const hfAmp = encAmp * 2;
  const lfAmp = Math.floor(encAmp / 2) + 0x40;
  return [hf & 0xff, (hfAmp + ((hf >> 8) & 0xff)) & 0xff, (lf + ((lfAmp >> 8) & 0xff)) & 0xff, lfAmp & 0xff];
}

/* ------------------------------------------------------------------ */
/* 入力レポート                                                         */
/* ------------------------------------------------------------------ */

export interface StickRaw {
  x: number; // 0..4095
  y: number;
}

export interface ImuRawSample {
  accel: [number, number, number];
  gyro: [number, number, number];
}

export interface StandardHeader {
  timer: number;
  /** 0(空)〜8(満)。2刻み */
  batteryLevel: number;
  charging: boolean;
  /** 下位4bit: 接続情報 */
  connectionInfo: number;
  buttonBytes: [number, number, number];
  buttons: Record<ButtonName, boolean>;
  leftStick: StickRaw;
  rightStick: StickRaw;
  vibratorReport: number;
}

export type ParsedReport =
  | ({ type: 'full'; reportId: 0x30 | 0x31; imu: ImuRawSample[] } & StandardHeader)
  | ({ type: 'subcommand-reply'; reportId: 0x21; ack: number; subcommand: number; reply: Uint8Array } & StandardHeader)
  | { type: 'simple'; reportId: 0x3f; buttonBytes: [number, number]; hat: number }
  | { type: 'unknown'; reportId: number; length: number };

export function parseStick(b0: number, b1: number, b2: number): StickRaw {
  return { x: b0 | ((b1 & 0x0f) << 8), y: (b1 >> 4) | (b2 << 4) };
}

export function parseButtons(b2: number, b3: number, b4: number): Record<ButtonName, boolean> {
  const bytes = [0, 0, b2, b3, b4];
  const out = {} as Record<ButtonName, boolean>;
  for (const btn of BUTTONS) out[btn.name] = (bytes[btn.byte] & btn.mask) !== 0;
  return out;
}

function parseHeader(d: Uint8Array): StandardHeader {
  const battery = d[1] >> 4;
  return {
    timer: d[0],
    batteryLevel: battery & 0x0e,
    charging: (battery & 0x01) === 1,
    connectionInfo: d[1] & 0x0f,
    buttonBytes: [d[2], d[3], d[4]],
    buttons: parseButtons(d[2], d[3], d[4]),
    leftStick: parseStick(d[5], d[6], d[7]),
    rightStick: parseStick(d[8], d[9], d[10]),
    vibratorReport: d[11],
  };
}

export function parseImu(d: Uint8Array, offset = 12): ImuRawSample[] {
  const samples: ImuRawSample[] = [];
  for (let i = 0; i < IMU_SAMPLES_PER_REPORT; i++) {
    const o = offset + i * 12;
    if (o + 12 > d.length) break;
    samples.push({
      accel: [int16(d[o], d[o + 1]), int16(d[o + 2], d[o + 3]), int16(d[o + 4], d[o + 5])],
      gyro: [int16(d[o + 6], d[o + 7]), int16(d[o + 8], d[o + 9]), int16(d[o + 10], d[o + 11])],
    });
  }
  return samples;
}

/**
 * 入力レポートを解釈する。
 * @param reportId WebHIDの event.reportId
 * @param data WebHIDの event.data（レポートIDを含まない）
 */
export function parseInputReport(reportId: number, data: DataView | Uint8Array | ArrayLike<number>): ParsedReport {
  const d = toBytes(data);
  if ((reportId === INPUT_REPORT.FULL || reportId === INPUT_REPORT.NFC_IR) && d.length >= 12) {
    return { type: 'full', reportId, ...parseHeader(d), imu: parseImu(d) };
  }
  if (reportId === INPUT_REPORT.SUBCOMMAND_REPLY && d.length >= 14) {
    return {
      type: 'subcommand-reply',
      reportId,
      ...parseHeader(d),
      ack: d[12],
      subcommand: d[13],
      reply: d.slice(14),
    };
  }
  if (reportId === INPUT_REPORT.SIMPLE_HID && d.length >= 3) {
    return { type: 'simple', reportId, buttonBytes: [d[0], d[1]], hat: d[2] & 0x0f };
  }
  return { type: 'unknown', reportId, length: d.length };
}

/** ACKの上位bitが立っていれば成功 */
export const isAck = (ack: number) => (ack & 0x80) !== 0;

/* ------------------------------------------------------------------ */
/* サブコマンド応答の中身                                               */
/* ------------------------------------------------------------------ */

export interface DeviceInfo {
  firmware: string;
  type: number;
  typeLabel: string;
  mac: string;
  useSpiColors: boolean;
}

export function parseDeviceInfo(reply: Uint8Array): DeviceInfo {
  const typeLabel = reply[2] === 1 ? 'Joy-Con (L)' : reply[2] === 2 ? 'Joy-Con (R)' : reply[2] === 3 ? 'Proコントローラー' : `不明(${reply[2]})`;
  return {
    firmware: `${reply[0]}.${reply[1].toString(16).padStart(2, '0')}`,
    type: reply[2],
    typeLabel,
    mac: hex(reply.slice(4, 10), ':').toUpperCase(),
    useSpiColors: reply[11] === 1,
  };
}

export interface SpiReadReply {
  address: number;
  length: number;
  data: Uint8Array;
}

export function parseSpiReadReply(reply: Uint8Array): SpiReadReply {
  const address = (reply[0] | (reply[1] << 8) | (reply[2] << 16) | (reply[3] << 24)) >>> 0;
  const length = reply[4];
  return { address, length, data: reply.slice(5, 5 + length) };
}

/* ------------------------------------------------------------------ */
/* キャリブレーションデータ                                             */
/* ------------------------------------------------------------------ */

export interface StickCalibration {
  xCenter: number;
  yCenter: number;
  /** 中心から上（正方向）への幅 */
  xMax: number;
  yMax: number;
  /** 中心から下（負方向）への幅 */
  xMin: number;
  yMin: number;
}

export const DEFAULT_STICK_CAL: StickCalibration = {
  xCenter: 2048,
  yCenter: 2048,
  xMax: 1400,
  yMax: 1400,
  xMin: 1400,
  yMin: 1400,
};

/** 9バイトを12bit値6つに分解する */
export function unpack12bit9(s: ArrayLike<number>): number[] {
  return [
    ((s[1] << 8) & 0xf00) | s[0],
    (s[2] << 4) | (s[1] >> 4),
    ((s[4] << 8) & 0xf00) | s[3],
    (s[5] << 4) | (s[4] >> 4),
    ((s[7] << 8) & 0xf00) | s[6],
    (s[8] << 4) | (s[7] >> 4),
  ];
}

/** 12bit値6つを9バイトに詰める（仮想デバイスとテスト用） */
export function pack12bit9(v: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < 6; i += 2) {
    const a = v[i] & 0xfff;
    const b = v[i + 1] & 0xfff;
    out.push(a & 0xff, ((a >> 8) & 0x0f) | ((b & 0x0f) << 4), (b >> 4) & 0xff);
  }
  return out;
}

const isBlank = (s: ArrayLike<number>) => Array.from(s).every((b) => b === 0xff);

/**
 * スティックのキャリブレーション（9バイト）を読む。
 * 左右で並び順が違うことに注意。
 */
export function decodeStickCalibration(s: ArrayLike<number>, side: 'L' | 'R'): StickCalibration | null {
  if (s.length < 9 || isBlank(s)) return null;
  const d = unpack12bit9(s);
  return side === 'L'
    ? { xMax: d[0], yMax: d[1], xCenter: d[2], yCenter: d[3], xMin: d[4], yMin: d[5] }
    : { xCenter: d[0], yCenter: d[1], xMin: d[2], yMin: d[3], xMax: d[4], yMax: d[5] };
}

export function encodeStickCalibration(c: StickCalibration, side: 'L' | 'R'): number[] {
  return side === 'L'
    ? pack12bit9([c.xMax, c.yMax, c.xCenter, c.yCenter, c.xMin, c.yMin])
    : pack12bit9([c.xCenter, c.yCenter, c.xMin, c.yMin, c.xMax, c.yMax]);
}

/** 生値（0..4095）を -1..1 に直す。上方向が +y */
export function applyStickCalibration(raw: StickRaw, cal: StickCalibration): { x: number; y: number } {
  const norm = (v: number, c: number, max: number, min: number) => {
    const d = v - c;
    const r = d >= 0 ? d / Math.max(1, max) : d / Math.max(1, min);
    return Math.max(-1, Math.min(1, r));
  };
  return { x: norm(raw.x, cal.xCenter, cal.xMax, cal.xMin), y: norm(raw.y, cal.yCenter, cal.yMax, cal.yMin) };
}

export interface ImuCalibration {
  accelOrigin: [number, number, number];
  accelSensitivity: [number, number, number];
  gyroOrigin: [number, number, number];
  gyroSensitivity: [number, number, number];
}

export const DEFAULT_IMU_CAL: ImuCalibration = {
  accelOrigin: [0, 0, 0],
  accelSensitivity: [16384, 16384, 16384],
  gyroOrigin: [0, 0, 0],
  gyroSensitivity: [13371, 13371, 13371],
};

/** IMUキャリブレーション（24バイト = int16 × 12） */
export function decodeImuCalibration(s: ArrayLike<number>): ImuCalibration | null {
  if (s.length < 24 || isBlank(s)) return null;
  const v: number[] = [];
  for (let i = 0; i < 12; i++) v.push(int16(s[i * 2], s[i * 2 + 1]));
  return {
    accelOrigin: [v[0], v[1], v[2]],
    accelSensitivity: [v[3], v[4], v[5]],
    gyroOrigin: [v[6], v[7], v[8]],
    gyroSensitivity: [v[9], v[10], v[11]],
  };
}

export function encodeImuCalibration(c: ImuCalibration): number[] {
  const out: number[] = [];
  for (const n of [...c.accelOrigin, ...c.accelSensitivity, ...c.gyroOrigin, ...c.gyroSensitivity]) {
    const u = n < 0 ? n + 0x10000 : n;
    out.push(u & 0xff, (u >> 8) & 0xff);
  }
  return out;
}

export interface ImuSample {
  /** 加速度 [G] */
  accel: [number, number, number];
  /** 角速度 [deg/s] */
  gyro: [number, number, number];
}

/** 生のIMU値を G と deg/s に直す */
export function convertImu(raw: ImuRawSample, cal: ImuCalibration = DEFAULT_IMU_CAL): ImuSample {
  const accel = [0, 1, 2].map(
    (i) => (raw.accel[i] - cal.accelOrigin[i]) * (4 / Math.max(1, cal.accelSensitivity[i] - cal.accelOrigin[i])),
  ) as [number, number, number];
  const gyro = [0, 1, 2].map(
    (i) => (raw.gyro[i] - cal.gyroOrigin[i]) * (936 / Math.max(1, cal.gyroSensitivity[i] - cal.gyroOrigin[i])),
  ) as [number, number, number];
  return { accel, gyro };
}

/** G と deg/s から生値に戻す（仮想デバイス用） */
export function encodeImuRaw(s: ImuSample, cal: ImuCalibration = DEFAULT_IMU_CAL): ImuRawSample {
  const clamp16 = (n: number) => Math.max(-32768, Math.min(32767, Math.round(n)));
  return {
    accel: [0, 1, 2].map((i) =>
      clamp16(s.accel[i] / (4 / (cal.accelSensitivity[i] - cal.accelOrigin[i])) + cal.accelOrigin[i]),
    ) as [number, number, number],
    gyro: [0, 1, 2].map((i) =>
      clamp16(s.gyro[i] / (936 / (cal.gyroSensitivity[i] - cal.gyroOrigin[i])) + cal.gyroOrigin[i]),
    ) as [number, number, number],
  };
}
