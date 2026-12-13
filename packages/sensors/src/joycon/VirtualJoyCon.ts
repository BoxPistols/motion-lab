import {
  BUTTONS,
  type ButtonName,
  FULL_REPORT_INTERVAL_MS,
  INPUT_REPORT,
  NINTENDO_VENDOR_ID,
  OUTPUT_REPORT,
  PRODUCT_ID,
  SPI,
  SUBCOMMAND,
} from './constants';
import {
  encodeImuCalibration,
  encodeImuRaw,
  encodeStickCalibration,
  type ImuCalibration,
  type StickCalibration,
  toBytes,
} from './protocol';
import type { HIDDeviceLike, HIDInputReportLike } from './JoyConDevice';
import { DEG, gravityInSensor, IDENTITY_QUAT, qConj, qFromEuler, qMul, qNormalize, type Quat, type Vec3 } from '../core/math';

export interface VirtualFaults {
  /** サブコマンド応答を捨てる確率（0..1）。再送処理の確認用 */
  dropRate: number;
  /** サブコマンド応答までの遅延 [ms] */
  latencyMs: number;
  /** ジャイロのノイズ [deg/s] と加速度のノイズ [G] */
  gyroNoise: number;
  accelNoise: number;
  /** 静止時にも出るジャイロのずれ [deg/s] */
  gyroBias: Vec3;
}

export const DEFAULT_FAULTS: VirtualFaults = {
  dropRate: 0,
  latencyMs: 8,
  gyroNoise: 0.25,
  accelNoise: 0.004,
  gyroBias: [0.9, -0.6, 0.35],
};

/** 仮想デバイスの工場キャリブレーション（あえて既定値からずらしておく） */
export const VIRTUAL_IMU_CAL: ImuCalibration = {
  accelOrigin: [-120, 85, 40],
  accelSensitivity: [16390, 16370, 16400],
  gyroOrigin: [14, -9, 5],
  gyroSensitivity: [13360, 13380, 13371],
};
export const VIRTUAL_STICK_CAL_L: StickCalibration = { xCenter: 2010, yCenter: 2085, xMax: 1380, yMax: 1420, xMin: 1350, yMin: 1390 };
export const VIRTUAL_STICK_CAL_R: StickCalibration = { xCenter: 2070, yCenter: 1995, xMax: 1410, yMax: 1360, xMin: 1395, yMin: 1405 };

type Motion = 'hold' | 'wobble' | 'circle';

/**
 * 実機のJoy-Conと同じバイト列を返す仮想HIDデバイス。
 * WebHIDの HIDDevice と同じ形（open / sendReport / inputreport イベント）を持つ。
 */
export class VirtualJoyCon implements HIDDeviceLike {
  readonly vendorId = NINTENDO_VENDOR_ID;
  readonly productId: number;
  readonly productName: string;
  readonly collections: HIDCollectionInfo[] = [];
  opened = false;

  faults: VirtualFaults = { ...DEFAULT_FAULTS, gyroBias: [...DEFAULT_FAULTS.gyroBias] };
  /**
   * センサーの取り付けの向き（共通座標 → センサーの軸）。既定はそのまま。
   * 実機の Joy-Con (R) のように向きが違う場合を試すときに差し替える。
   */
  mount: (v: Vec3) => Vec3 = (v) => v;
  motion: Motion = 'hold';

  /** 内部状態（コントローラー側） */
  mode: number = INPUT_REPORT.SIMPLE_HID;
  imuEnabled = false;
  vibrationEnabled = false;
  playerLights = 0;
  readonly spi = new Uint8Array(0x10000).fill(0xff);
  readonly received: Array<{ reportId: number; bytes: Uint8Array }> = [];

  /** 操作する側の状態 */
  private pressed = new Set<ButtonName>();
  private stick = { x: 0, y: 0 };
  private targetPose: Quat = [...IDENTITY_QUAT];
  private pose: Quat = [...IDENTITY_QUAT];
  private shakeUntil = 0;

  private timer: ReturnType<typeof setInterval> | null = null;
  private tick = 0;
  private lastSimpleKey = '';
  private startedAt = 0;

  private listeners = new Set<(e: Event & HIDInputReportLike) => void>();

  constructor(side: 'L' | 'R' = 'L') {
    this.productId = side === 'L' ? PRODUCT_ID.JOYCON_L : PRODUCT_ID.JOYCON_R;
    this.productName = side === 'L' ? 'Joy-Con (L)' : 'Joy-Con (R)';
    this.spi.set(encodeImuCalibration(VIRTUAL_IMU_CAL), SPI.FACTORY_IMU_CAL);
    this.spi.set(encodeStickCalibration(VIRTUAL_STICK_CAL_L, 'L'), SPI.FACTORY_STICK_L_CAL);
    this.spi.set(encodeStickCalibration(VIRTUAL_STICK_CAL_R, 'R'), SPI.FACTORY_STICK_R_CAL);
    this.spi.set([0x32, 0x32, 0x32, 0xff, 0xff, 0xff], SPI.BODY_COLOR);
  }

  get side(): 'L' | 'R' {
    return this.productId === PRODUCT_ID.JOYCON_L ? 'L' : 'R';
  }

  /* ---------------- HIDDevice と同じ形 ---------------- */

  addEventListener(_type: 'inputreport', listener: (e: Event & HIDInputReportLike) => void) {
    this.listeners.add(listener);
  }

  removeEventListener(_type: 'inputreport', listener: (e: Event & HIDInputReportLike) => void) {
    this.listeners.delete(listener);
  }

  async open() {
    this.opened = true;
    this.startedAt = performance.now();
    this.timer = setInterval(() => this.loop(), FULL_REPORT_INTERVAL_MS);
    // 実機はBluetooth接続直後、簡易HIDモードで状態を1回送る
    setTimeout(() => this.emitSimple(true), 5);
  }

  async close() {
    this.opened = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async sendReport(reportId: number, data: BufferSource) {
    if (!this.opened) throw new Error('デバイスが開かれていません');
    const bytes = toBytes(data instanceof ArrayBuffer ? data : new Uint8Array((data as ArrayBufferView).buffer, (data as ArrayBufferView).byteOffset, (data as ArrayBufferView).byteLength)).slice();
    this.received.push({ reportId, bytes });
    if (reportId === OUTPUT_REPORT.RUMBLE_AND_SUBCOMMAND) this.handleSubcommand(bytes[9], bytes.slice(10));
  }

  /* ---------------- 操作 ---------------- */

  setButton(name: ButtonName, down: boolean) {
    if (down) this.pressed.add(name);
    else this.pressed.delete(name);
    if (this.mode === INPUT_REPORT.SIMPLE_HID) this.emitSimple();
  }

  isPressed(name: ButtonName) {
    return this.pressed.has(name);
  }

  setStick(x: number, y: number) {
    this.stick = { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
  }

  /** 姿勢を度で指定（roll: x軸, pitch: y軸, yaw: z軸） */
  setPose(rollDeg: number, pitchDeg: number, yawDeg = 0) {
    this.targetPose = qFromEuler(rollDeg * DEG, pitchDeg * DEG, yawDeg * DEG);
  }

  setMotion(m: Motion) {
    this.motion = m;
  }

  shake(ms = 400) {
    this.shakeUntil = performance.now() + ms;
  }

  /* ---------------- 内部 ---------------- */

  private dispatch(reportId: number, data: Uint8Array) {
    const ev = new Event('inputreport') as Event & HIDInputReportLike;
    Object.assign(ev, { reportId, data: new DataView(data.buffer, data.byteOffset, data.byteLength) });
    for (const fn of this.listeners) fn(ev);
  }

  private stickBytes(cal: StickCalibration, x: number, y: number) {
    const rx = Math.round(cal.xCenter + (x >= 0 ? x * cal.xMax : x * cal.xMin));
    const ry = Math.round(cal.yCenter + (y >= 0 ? y * cal.yMax : y * cal.yMin));
    return [rx & 0xff, ((rx >> 8) & 0x0f) | ((ry & 0x0f) << 4), (ry >> 4) & 0xff];
  }

  private header(): Uint8Array {
    const d = new Uint8Array(48);
    d[0] = this.tick & 0xff;
    d[1] = 0x8e; // 電池: 満充電 / 接続: Joy-Con
    const bytes = [0, 0, 0, 0, 0];
    for (const b of BUTTONS) if (this.pressed.has(b.name)) bytes[b.byte] |= b.mask;
    d[2] = bytes[2];
    d[3] = bytes[3];
    d[4] = bytes[4];
    const isL = this.side === 'L';
    d.set(isL ? this.stickBytes(VIRTUAL_STICK_CAL_L, this.stick.x, this.stick.y) : this.stickBytes(VIRTUAL_STICK_CAL_L, 0, 0), 5);
    d.set(isL ? this.stickBytes(VIRTUAL_STICK_CAL_R, 0, 0) : this.stickBytes(VIRTUAL_STICK_CAL_R, this.stick.x, this.stick.y), 8);
    d[11] = 0x80;
    return d;
  }

  private handleSubcommand(sub: number, args: Uint8Array) {
    let ack = 0x80;
    let reply: number[] = [];
    switch (sub) {
      case SUBCOMMAND.REQUEST_DEVICE_INFO:
        ack = 0x82;
        reply = [0x04, 0x33, this.side === 'L' ? 1 : 2, 0x02, 0xde, 0xad, 0xbe, 0xef, 0x00, this.side === 'L' ? 0x01 : 0x02, 0x01, 0x01];
        break;
      case SUBCOMMAND.SET_INPUT_REPORT_MODE:
        this.mode = args[0];
        break;
      case SUBCOMMAND.SPI_FLASH_READ: {
        ack = 0x90;
        const addr = args[0] | (args[1] << 8) | (args[2] << 16) | (args[3] << 24);
        const len = args[4];
        const data = Array.from(this.spi.slice(addr, addr + len));
        while (data.length < len) data.push(0xff);
        reply = [args[0], args[1], args[2], args[3], len, ...data];
        break;
      }
      case SUBCOMMAND.SET_PLAYER_LIGHTS:
        this.playerLights = args[0];
        break;
      case SUBCOMMAND.SET_HOME_LIGHT:
        break;
      case SUBCOMMAND.ENABLE_IMU:
        this.imuEnabled = args[0] !== 0;
        break;
      case SUBCOMMAND.SET_IMU_SENSITIVITY:
        break;
      case SUBCOMMAND.ENABLE_VIBRATION:
        this.vibrationEnabled = args[0] !== 0;
        break;
      default:
        ack = 0x00; // 知らないサブコマンドはNACK
    }
    if (Math.random() < this.faults.dropRate) return;
    setTimeout(() => {
      if (!this.opened) return;
      const d = this.header();
      d[12] = ack;
      d[13] = sub;
      d.set(reply.slice(0, 48 - 14), 14);
      this.dispatch(INPUT_REPORT.SUBCOMMAND_REPLY, d);
    }, this.faults.latencyMs);
  }

  private emitSimple(force = false) {
    if (!this.opened) return;
    // 簡易HIDモードのボタン配置（Joy-Con単体）。ボタンが変わったときだけ送る
    const p = (n: ButtonName) => (this.pressed.has(n) ? 1 : 0);
    const b0 =
      this.side === 'L'
        ? p('Left') | (p('Down') << 1) | (p('Up') << 2) | (p('Right') << 3) | (p('SL(L)') << 4) | (p('SR(L)') << 5)
        : p('A') | (p('X') << 1) | (p('B') << 2) | (p('Y') << 3) | (p('SL(R)') << 4) | (p('SR(R)') << 5);
    const b1 =
      p('Minus') | (p('Plus') << 1) | (p('LStick') << 2) | (p('RStick') << 3) | (p('Home') << 4) | (p('Capture') << 5) |
      ((this.side === 'L' ? p('L') : p('R')) << 6) | ((this.side === 'L' ? p('ZL') : p('ZR')) << 7);
    const key = `${b0}-${b1}`;
    if (!force && key === this.lastSimpleKey) return;
    this.lastSimpleKey = key;
    this.dispatch(INPUT_REPORT.SIMPLE_HID, Uint8Array.from([b0, b1, 0x08, 0x00, 0x80, 0x00, 0x80, 0x00, 0x80, 0x00, 0x80]));
  }

  private nextPose(t: number): Quat {
    const s = t / 1000;
    if (this.motion === 'wobble') return qFromEuler(22 * DEG * Math.sin(s * 1.1), 16 * DEG * Math.sin(s * 0.7 + 1), 0);
    if (this.motion === 'circle') return qFromEuler(18 * DEG * Math.sin(s * 1.6), 18 * DEG * Math.cos(s * 1.6), 0);
    // 目標姿勢へなめらかに寄せる
    const a = this.pose;
    const b = this.targetPose;
    const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const bb: Quat = dot < 0 ? [-b[0], -b[1], -b[2], -b[3]] : b;
    const k = 0.18;
    return qNormalize([a[0] + (bb[0] - a[0]) * k, a[1] + (bb[1] - a[1]) * k, a[2] + (bb[2] - a[2]) * k, a[3] + (bb[3] - a[3]) * k]);
  }

  private loop() {
    if (!this.opened) return;
    this.tick = (this.tick + 3) & 0xff;
    if (this.mode !== INPUT_REPORT.FULL) return;
    const t = performance.now() - this.startedAt;
    const prev = this.pose;
    const next = this.nextPose(t);
    this.pose = next;

    const dt = FULL_REPORT_INTERVAL_MS / 1000;
    // センサー座標での角速度 ω = 2 * vec(conj(q0) * q1) / dt
    const dq = qMul(qConj(prev), next);
    const sign = dq[0] < 0 ? -1 : 1;
    const omegaDeg: Vec3 = [dq[1], dq[2], dq[3]].map((v) => ((2 * v * sign) / dt) * (180 / Math.PI)) as Vec3;

    const d = this.header();
    if (this.imuEnabled) {
      const noise = (amp: number) => (Math.random() * 2 - 1) * amp;
      const shaking = performance.now() < this.shakeUntil;
      for (let i = 0; i < 3; i++) {
        const k = (i + 1) / 3;
        const q = qNormalize([
          prev[0] + (next[0] - prev[0]) * k,
          prev[1] + (next[1] - prev[1]) * k,
          prev[2] + (next[2] - prev[2]) * k,
          prev[3] + (next[3] - prev[3]) * k,
        ]);
        const g = gravityInSensor(q);
        const shakeAcc = shaking ? Math.sin(t / 18 + i) * 1.8 : 0;
        const accel: Vec3 = [g[0] + noise(this.faults.accelNoise) + shakeAcc, g[1] + noise(this.faults.accelNoise), g[2] + noise(this.faults.accelNoise)];
        const gyro: Vec3 = [0, 1, 2].map((j) => omegaDeg[j] + this.faults.gyroBias[j] + noise(this.faults.gyroNoise)) as Vec3;
        const raw = encodeImuRaw({ accel: this.mount(accel), gyro: this.mount(gyro) }, VIRTUAL_IMU_CAL);
        const o = 12 + i * 12;
        const put = (off: number, v: number) => {
          const u = v < 0 ? v + 0x10000 : v;
          d[off] = u & 0xff;
          d[off + 1] = (u >> 8) & 0xff;
        };
        raw.accel.forEach((v, j) => put(o + j * 2, v));
        raw.gyro.forEach((v, j) => put(o + 6 + j * 2, v));
      }
    }
    this.dispatch(INPUT_REPORT.FULL, d);
  }
}
