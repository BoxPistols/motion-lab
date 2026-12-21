import { ReportClock } from '../core/smoothing';
import {
  type ControllerKind,
  FULL_REPORT_INTERVAL_MS,
  IMU_SAMPLES_PER_REPORT,
  INPUT_REPORT,
  kindFromProductId,
  OUTPUT_REPORT,
  SPI,
  SPI_READ_MAX,
  SUBCOMMAND,
  SUBCOMMAND_LABEL,
  USER_CAL_MAGIC,
} from './constants';
import {
  applyStickCalibration,
  buildRumbleReport,
  buildSubcommandReport,
  convertImu,
  decodeImuCalibration,
  decodeStickCalibration,
  DEFAULT_IMU_CAL,
  DEFAULT_STICK_CAL,
  type DeviceInfo,
  encodeRumble,
  hex,
  hexByte,
  type ImuCalibration,
  type ImuSample,
  isAck,
  parseDeviceInfo,
  parseInputReport,
  type ParsedReport,
  parseSpiReadReply,
  spiReadArgs,
  type StandardHeader,
  type StickCalibration,
  toBytes,
} from './protocol';
import { ReportRateMeter, StillAccelMeter } from '../core/diagnostics';
import { degToRadVec, GyroBiasEstimator, MadgwickFilter, TiltAligner, type GyroBiasAutoOptions } from '../core/filters';
import type { Vec3 } from '../core/math';
import { RingBuffer } from '../core/RingBuffer';

/** 実機の HIDDevice と仮想デバイスの共通部分 */
export interface HIDInputReportLike {
  reportId: number;
  data: DataView;
}

export interface HIDDeviceLike {
  readonly opened: boolean;
  readonly vendorId: number;
  readonly productId: number;
  readonly productName: string;
  readonly collections?: readonly HIDCollectionInfo[];
  open(): Promise<void>;
  close(): Promise<void>;
  sendReport(reportId: number, data: BufferSource): Promise<void>;
  addEventListener(type: 'inputreport', listener: (e: Event & HIDInputReportLike) => void): void;
  removeEventListener(type: 'inputreport', listener: (e: Event & HIDInputReportLike) => void): void;
}

export interface RawReportEntry {
  t: number;
  reportId: number;
  bytes: Uint8Array;
}

export type LogLevel = 'out' | 'in' | 'info' | 'warn' | 'error';

export interface CommandLogEntry {
  t: number;
  level: LogLevel;
  message: string;
  bytes?: Uint8Array;
}

export interface SubcommandResult {
  subcommand: number;
  ack: number;
  ok: boolean;
  reply: Uint8Array;
  roundTripMs: number;
  attempts: number;
}

export interface InitStepResult {
  key: string;
  label: string;
  ok: boolean;
  detail: string;
  ms: number;
}

/** センサーの軸 → Motion Labの共通座標（x: 右, y: 前, z: 上）への並べ替えと符号 */
export interface AxisMap {
  order: [0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2];
  sign: [1 | -1, 1 | -1, 1 | -1];
}

export const IDENTITY_AXIS_MAP: AxisMap = { order: [0, 1, 2], sign: [1, 1, 1] };

export const applyAxisMap = (v: Vec3, m: AxisMap): Vec3 => [
  v[m.order[0]] * m.sign[0],
  v[m.order[1]] * m.sign[1],
  v[m.order[2]] * m.sign[2],
];

export interface ImuHistoryEntry {
  t: number;
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
}

export type SubcommandError = Error & { subcommand: number };

const now = () => performance.now();
// IMUの値が0のまま続いたら有効にし直す。初期化の直後や切り替えの間の短い0は待つ
const IMU_ZERO_GRACE_MS = 400;
const IMU_REENABLE_INTERVAL_MS = 1000;
/** 1サンプルの時間幅 [秒]。1回の報告に、5msおきの3サンプルが載る */
export const IMU_SAMPLE_DT = FULL_REPORT_INTERVAL_MS / IMU_SAMPLES_PER_REPORT / 1000;
// 止まっているときの加速度の大きさが、1G からこれ以上外れていたら知らせる
const ACCEL_WARN_DEVIATION = 0.08;
const ACCEL_WARN_MIN_SAMPLES = 400;

export interface JoyConDeviceOptions {
  virtual?: boolean;
  /**
   * ジャイロのゼロ点を、止めている間に測り続けるか。既定は true。
   * 細かい決まりを変えるときはオブジェクトで渡す。false なら gyroBias.start() で測ったときだけ変わる
   */
  autoGyroBias?: boolean | GyroBiasAutoOptions;
}
let nextId = 1;

export class JoyConDevice {
  readonly id: string;
  readonly hid: HIDDeviceLike;
  readonly kind: ControllerKind;
  readonly virtual: boolean;
  readonly connectedAt = Date.now();

  /** UIが再描画すべき変化があるたびに増える */
  version = 0;
  closed = false;

  readonly rawLog = new RingBuffer<RawReportEntry>(400);
  readonly cmdLog = new RingBuffer<CommandLogEntry>(300);
  readonly imuHistory = new RingBuffer<ImuHistoryEntry>(360);

  stats = { total: 0, byId: {} as Record<number, number>, hz: 0, firstAt: 0, lastAt: 0 };
  latest: ParsedReport | null = null;
  latestStandard: StandardHeader | null = null;
  lastSimple: { buttonBytes: [number, number]; hat: number } | null = null;

  deviceInfo: DeviceInfo | null = null;
  stickCal: { L: StickCalibration | null; R: StickCalibration | null; source: 'factory' | 'user' | 'none' } = {
    L: null,
    R: null,
    source: 'none',
  };
  imuCal: ImuCalibration | null = null;
  imuCalSource: 'factory' | 'user' | 'none' = 'none';
  initResults: InitStepResult[] = [];

  /** IMU処理 */
  readonly filter = new MadgwickFilter(0.08);
  readonly gyroBias = new GyroBiasEstimator();
  private readonly tiltAligner = new TiltAligner();
  axisMap: AxisMap = IDENTITY_AXIS_MAP;
  imuLatest: ImuSample | null = null;
  /** バイアス補正・軸変換後の値 */
  imuCorrected: ImuSample | null = null;
  imuSampleCount = 0;
  /**
   * 姿勢の計算に使う1サンプルの時間幅を、センサーの間隔（IMU_SAMPLE_DT）で固定するか。既定は true。
   * false にすると、報告が届いた時刻の間隔から求める（以前の動き）。画面の処理が重いと報告がまとめて届き、
   * 速く回している間のサンプルに違う時間幅が掛かって、振るたびに向きがずれていく
   */
  fixedSampleTime = true;
  /** 0x30 の報告の届き方（2秒ごと） */
  readonly reportRate = new ReportRateMeter();
  /** 止まっているときの加速度の大きさ（換算の誤りを見つけるため） */
  readonly stillAccel = new StillAccelMeter();
  private accelWarned = false;
  /** 0x30のレポートが届いているのにIMUの生値がすべて0のとき、IMUを有効にし直した回数 */
  imuReenableCount = 0;

  private imuZeroSince: number | null = null;
  private imuReenableAt = 0;
  private imuReenabling = false;
  private imuWatch = false;

  private counter = 0;
  private queue: Promise<unknown> = Promise.resolve();
  // 応答を待っている処理。null で呼ぶと「応答なし」として待ちを終える（閉じたとき）
  private pending = new Map<number, (r: Extract<ParsedReport, { type: 'subcommand-reply' }> | null) => void>();
  private hzWindow: number[] = [];
  private lastFullAt = 0;
  private readonly sampleClock = new ReportClock(FULL_REPORT_INTERVAL_MS);
  private listeners = new Set<() => void>();
  private imuSampleListeners = new Set<(t: number, accel: Vec3, gyroDeg: Vec3) => void>();
  private reportListeners = new Set<(r: ParsedReport, d: JoyConDevice) => void>();
  private readonly onInput = (e: HIDInputReportLike) => this.handleReport(e.reportId, toBytes(e.data));

  constructor(hid: HIDDeviceLike, opts: JoyConDeviceOptions = {}) {
    this.hid = hid;
    this.kind = kindFromProductId(hid.productId);
    this.virtual = !!opts.virtual;
    this.id = `${this.virtual ? 'v' : 'hid'}-${nextId++}`;
    const auto = opts.autoGyroBias ?? true;
    if (auto) this.gyroBias.startAuto(auto === true ? {} : auto);
  }

  get label() {
    return `${this.hid.productName || 'HID'}${this.virtual ? '（仮想）' : ''}`;
  }

  /** Lのスティックを持つか（Joy-Con Rには無い） */
  get hasLeftStick() {
    return this.kind !== 'joycon-right';
  }
  get hasRightStick() {
    return this.kind !== 'joycon-left';
  }

  /* -------------------------- 購読 -------------------------- */

  /**
   * IMUの1サンプルごとに呼ぶ。t は、報告が届いた時刻のばらつきをならし、5msおきのサンプルの時刻に割り戻したもの [ms]。
   * accel [G] と gyroDeg [deg/s] は共通座標で、ゼロ点を引いたあと。記録や、左右の位置の判定（LateralAim）に使う
   */
  onImuSample(fn: (t: number, accel: Vec3, gyroDeg: Vec3) => void) {
    this.imuSampleListeners.add(fn);
    return () => {
      this.imuSampleListeners.delete(fn);
    };
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onReport(fn: (r: ParsedReport, d: JoyConDevice) => void) {
    this.reportListeners.add(fn);
    return () => this.reportListeners.delete(fn);
  }

  private changed() {
    this.version++;
    for (const fn of this.listeners) fn();
  }

  log(level: LogLevel, message: string, bytes?: Uint8Array) {
    this.cmdLog.push({ t: Date.now(), level, message, bytes });
    this.changed();
  }

  /* -------------------------- 接続 -------------------------- */

  async open() {
    this.hid.addEventListener('inputreport', this.onInput);
    if (!this.hid.opened) {
      this.log('info', 'device.open() を呼びます');
      await this.hid.open();
    }
    this.log('info', `接続しました: ${this.hid.productName} (VID ${hexByte(this.hid.vendorId)} / PID ${hexByte(this.hid.productId)})`);
  }

  async close() {
    this.closed = true;
    this.hid.removeEventListener('inputreport', this.onInput);
    // 待っている応答は、タイムアウトを待たずにすぐ終わらせる（再送はしない）
    const waiting = [...this.pending.values()];
    this.pending.clear();
    for (const resolve of waiting) resolve(null);
    try {
      if (this.hid.opened) await this.hid.close();
    } catch {
      // 既に切断されている
    }
    this.changed();
  }

  /** OS側で切断されたとき */
  markDisconnected() {
    this.closed = true;
    this.log('warn', 'デバイスが切断されました');
  }

  /* -------------------------- 受信 -------------------------- */

  private handleReport(reportId: number, bytes: Uint8Array) {
    const t = now();
    this.rawLog.push({ t, reportId, bytes: bytes.slice() });
    this.stats.total++;
    this.stats.byId[reportId] = (this.stats.byId[reportId] ?? 0) + 1;
    if (!this.stats.firstAt) this.stats.firstAt = t;
    this.stats.lastAt = t;
    this.hzWindow.push(t);
    while (this.hzWindow.length && this.hzWindow[0] < t - 1000) this.hzWindow.shift();
    this.stats.hz = this.hzWindow.length;

    const r = parseInputReport(reportId, bytes);
    this.latest = r;
    if (r.type === 'full' || r.type === 'subcommand-reply') this.latestStandard = r;
    if (r.type === 'simple') this.lastSimple = { buttonBytes: r.buttonBytes, hat: r.hat };
    if (r.type === 'full') {
      this.reportRate.push(t);
      this.processImu(r.imu, t);
    }
    if (r.type === 'subcommand-reply') {
      const resolve = this.pending.get(r.subcommand);
      if (resolve) {
        this.pending.delete(r.subcommand);
        resolve(r);
      } else {
        this.log('in', `要求していない応答 ${hexByte(r.subcommand)} ACK=${hexByte(r.ack)}`, r.reply.slice(0, 16));
      }
    }
    this.version++;
    for (const fn of this.reportListeners) fn(r, this);
  }

  private processImu(raw: Extract<ParsedReport, { type: 'full' }>['imu'], t: number) {
    if (raw.length === 0) return;
    this.watchImu(raw, t);
    const elapsed = this.lastFullAt ? t - this.lastFullAt : FULL_REPORT_INTERVAL_MS;
    this.lastFullAt = t;
    // 1レポートに3サンプル（5ms間隔）。届いた間隔から求めるときも、極端な値にしない
    const dt = this.fixedSampleTime ? IMU_SAMPLE_DT : Math.min(0.05, Math.max(0.001, elapsed / 1000 / IMU_SAMPLES_PER_REPORT));
    const measuredAt = this.sampleClock.push(t);
    const cal = this.imuCal ?? DEFAULT_IMU_CAL;
    for (let i = 0; i < raw.length; i++) {
      const s = raw[i];
      const conv = convertImu(s, cal);
      const accel = applyAxisMap(conv.accel, this.axisMap);
      const gyroDeg = applyAxisMap(conv.gyro, this.axisMap);
      const gyro = this.gyroBias.push(gyroDeg);
      this.imuLatest = conv;
      this.imuCorrected = { accel, gyro };
      this.tiltAligner.push(this.filter, gyro, accel);
      this.filter.update(degToRadVec(gyro), accel, dt);
      if (this.gyroBias.calibrated) this.stillAccel.push(accel, gyro);
      this.imuSampleCount++;
      if (this.imuSampleListeners.size) {
        const ts = measuredAt - (raw.length - 1 - i) * IMU_SAMPLE_DT * 1000;
        for (const fn of this.imuSampleListeners) fn(ts, accel, gyro);
      }
    }
    this.warnAccel();
    const c = this.imuCorrected!;
    this.imuHistory.push({ t, ax: c.accel[0], ay: c.accel[1], az: c.accel[2], gx: c.gyro[0], gy: c.gyro[1], gz: c.gyro[2] });
  }

  private warnAccel() {
    const s = this.stillAccel.stats;
    if (this.accelWarned || s.samples < ACCEL_WARN_MIN_SAMPLES || Math.abs(s.magnitude - 1) < ACCEL_WARN_DEVIATION) return;
    this.accelWarned = true;
    this.log(
      'warn',
      `止まっているときの加速度の大きさが ${s.magnitude.toFixed(3)}G で、1G から外れています。` +
        `補正値の読み方か換算の誤りが考えられます（重力で向きを補正できなかった割合 ${(s.gravityRejectedRatio * 100).toFixed(0)}%）`,
    );
  }

  /**
   * IMUが止まっていたら有効にし直す。
   * 実機では、初期化でACKが返っても、0x30のレポートのIMUの値がすべて0のままになることがある
   * （MacでOSやブラウザのゲームパッドの機能が同じJoy-Conを扱い、あとから止める場合も含む）。
   * 0が続いたら0x40 01を送り直す。送りすぎないよう、1秒に1回まで
   */
  private watchImu(raw: Extract<ParsedReport, { type: 'full' }>['imu'], t: number) {
    const zero = raw.every((s) => s.accel.every((v) => v === 0) && s.gyro.every((v) => v === 0));
    if (!zero) { this.imuZeroSince = null; return; }
    if (this.imuZeroSince === null) this.imuZeroSince = t;
    if (!this.imuWatch || this.imuReenabling || t - this.imuZeroSince < IMU_ZERO_GRACE_MS || t - this.imuReenableAt < IMU_REENABLE_INTERVAL_MS) return;
    this.imuReenabling = true;
    this.imuReenableAt = t;
    this.imuReenableCount++;
    this.log('warn', `IMUの値が${IMU_ZERO_GRACE_MS}ms以上0のままなので、IMUを有効にし直します（${this.imuReenableCount}回目）`);
    this.enableImu(true)
      .catch((e) => this.log('error', `IMUを有効にし直せませんでした: ${(e as Error).message}`))
      .finally(() => { this.imuReenabling = false; this.changed(); });
  }

  /** スティックを -1..1 で返す */
  sticks() {
    const s = this.latestStandard;
    if (!s) return null;
    return {
      left: applyStickCalibration(s.leftStick, this.stickCal.L ?? DEFAULT_STICK_CAL),
      right: applyStickCalibration(s.rightStick, this.stickCal.R ?? DEFAULT_STICK_CAL),
    };
  }

  /* -------------------------- 送信 -------------------------- */

  /**
   * サブコマンドを送り、0x21の応答を待つ。
   * 1つずつ順に送る（同じIDの応答を取り違えないため）。
   */
  sendSubcommand(
    subcommand: number,
    args: ArrayLike<number> = [],
    opts: { timeoutMs?: number; retries?: number; quiet?: boolean } = {},
  ): Promise<SubcommandResult> {
    const task = () => this.sendSubcommandNow(subcommand, args, opts);
    const p = this.queue.then(task, task);
    this.queue = p.catch(() => undefined);
    return p;
  }

  private async sendSubcommandNow(
    subcommand: number,
    args: ArrayLike<number>,
    { timeoutMs = 600, retries = 2, quiet = false }: { timeoutMs?: number; retries?: number; quiet?: boolean },
  ): Promise<SubcommandResult> {
    if (this.closed) throw new Error('デバイスは閉じています');
    const name = SUBCOMMAND_LABEL[subcommand] ?? '不明';
    for (let attempt = 1; attempt <= retries + 1; attempt++) {
      // 待っている間に閉じられたら、閉じた機器へ再送しない
      if (this.closed) throw new Error('デバイスは閉じています');
      const payload = buildSubcommandReport(this.counter++, subcommand, args);
      const started = now();
      const waiter = new Promise<Extract<ParsedReport, { type: 'subcommand-reply' }> | null>((resolve) => {
        const timer = setTimeout(() => {
          this.pending.delete(subcommand);
          resolve(null);
        }, timeoutMs);
        this.pending.set(subcommand, (r) => {
          clearTimeout(timer);
          resolve(r);
        });
      });
      if (!quiet) this.log('out', `→ ${hexByte(subcommand)} ${name}${attempt > 1 ? `（再送 ${attempt - 1}）` : ''}`, payload.slice(0, 10 + Math.min(args.length, 8)));
      try {
        await this.hid.sendReport(OUTPUT_REPORT.RUMBLE_AND_SUBCOMMAND, payload as BufferSource);
      } catch (e) {
        this.pending.delete(subcommand);
        this.log('error', `sendReport に失敗: ${(e as Error).message}`);
        throw e;
      }
      const r = await waiter;
      if (r) {
        const result: SubcommandResult = {
          subcommand,
          ack: r.ack,
          ok: isAck(r.ack),
          reply: r.reply,
          roundTripMs: now() - started,
          attempts: attempt,
        };
        if (!quiet || !result.ok)
          this.log(
            result.ok ? 'in' : 'warn',
            `← ${hexByte(subcommand)} ${result.ok ? 'ACK' : 'NACK'} ${hexByte(r.ack)}（${result.roundTripMs.toFixed(0)}ms）`,
            r.reply.slice(0, 24),
          );
        return result;
      }
      this.log('warn', `${hexByte(subcommand)} の応答が ${timeoutMs}ms 以内に来ませんでした`);
    }
    const err = new Error(`${hexByte(subcommand)} ${name}: 応答なし`) as SubcommandError;
    err.subcommand = subcommand;
    this.log('error', err.message);
    throw err;
  }

  async readSpi(address: number, length: number): Promise<Uint8Array> {
    const out = new Uint8Array(length);
    for (let off = 0; off < length; off += SPI_READ_MAX) {
      const n = Math.min(SPI_READ_MAX, length - off);
      const r = await this.sendSubcommand(SUBCOMMAND.SPI_FLASH_READ, spiReadArgs(address + off, n), { quiet: true });
      if (!r.ok) throw new Error(`SPI ${hexByte(address + off)} の読み出しが拒否されました`);
      const spi = parseSpiReadReply(r.reply);
      if (spi.address !== address + off) throw new Error(`SPIの応答アドレスが違います: ${spi.address.toString(16)}`);
      out.set(spi.data.slice(0, n), off);
    }
    this.log('in', `SPI ${'0x' + address.toString(16)} から ${length}バイト読みました`, out);
    return out;
  }

  async requestDeviceInfo() {
    const r = await this.sendSubcommand(SUBCOMMAND.REQUEST_DEVICE_INFO);
    this.deviceInfo = parseDeviceInfo(r.reply);
    this.changed();
    return this.deviceInfo;
  }

  setInputMode(mode: number) {
    return this.sendSubcommand(SUBCOMMAND.SET_INPUT_REPORT_MODE, [mode]);
  }

  enableImu(on = true) {
    return this.sendSubcommand(SUBCOMMAND.ENABLE_IMU, [on ? 1 : 0]);
  }

  enableVibration(on = true) {
    return this.sendSubcommand(SUBCOMMAND.ENABLE_VIBRATION, [on ? 1 : 0]);
  }

  /** 下位4bit: 点灯、上位4bit: 点滅 */
  setPlayerLights(mask: number) {
    return this.sendSubcommand(SUBCOMMAND.SET_PLAYER_LIGHTS, [mask & 0xff]);
  }

  async rumble(highHz = 320, lowHz = 160, amp = 0.6, durationMs = 250) {
    const r = encodeRumble(highHz, lowHz, amp);
    await this.hid.sendReport(OUTPUT_REPORT.RUMBLE_ONLY, buildRumbleReport(this.counter++, [...r, ...r]) as BufferSource);
    this.log('out', `振動 ${highHz}Hz/${lowHz}Hz 振幅${amp}`);
    await new Promise((res) => setTimeout(res, durationMs));
    const n = encodeRumble(320, 160, 0);
    await this.hid.sendReport(OUTPUT_REPORT.RUMBLE_ONLY, buildRumbleReport(this.counter++, [...n, ...n]) as BufferSource);
  }

  async readCalibration() {
    // スティック: ユーザー設定があればそちらを優先
    const userL = await this.readSpi(SPI.USER_STICK_L_CAL, 11);
    const userR = await this.readSpi(SPI.USER_STICK_R_CAL, 11);
    const hasUser = (b: Uint8Array) => b[0] === USER_CAL_MAGIC[0] && b[1] === USER_CAL_MAGIC[1];
    let L: StickCalibration | null = null;
    let R: StickCalibration | null = null;
    let source: 'factory' | 'user' | 'none' = 'none';
    if (hasUser(userL)) L = decodeStickCalibration(userL.slice(2), 'L');
    if (hasUser(userR)) R = decodeStickCalibration(userR.slice(2), 'R');
    if (L || R) source = 'user';
    if (!L) L = decodeStickCalibration(await this.readSpi(SPI.FACTORY_STICK_L_CAL, 9), 'L');
    if (!R) R = decodeStickCalibration(await this.readSpi(SPI.FACTORY_STICK_R_CAL, 9), 'R');
    if (source === 'none' && (L || R)) source = 'factory';
    this.stickCal = { L, R, source };

    const userImu = await this.readSpi(SPI.USER_IMU_CAL, 26);
    let imu: ImuCalibration | null = null;
    if (hasUser(userImu)) {
      imu = decodeImuCalibration(userImu.slice(2));
      if (imu) this.imuCalSource = 'user';
    }
    if (!imu) {
      imu = decodeImuCalibration(await this.readSpi(SPI.FACTORY_IMU_CAL, 24));
      this.imuCalSource = imu ? 'factory' : 'none';
    }
    this.imuCal = imu;
    this.changed();
    // 補正値が変わったので、それまでの加速度の測りは捨てる
    this.stillAccel.reset();
    this.accelWarned = false;
    return { stick: this.stickCal, imu: this.imuCal };
  }

  /**
   * 標準的な初期化手順。各手順の成否を記録し、失敗しても次へ進む。
   * Stage 3 の画面で1手順ずつ確かめられるよう、結果を配列で返す。
   */
  async initialize(playerIndex = 1): Promise<InitStepResult[]> {
    const steps: Array<{ key: string; label: string; run: () => Promise<string> }> = [
      {
        key: 'info',
        label: 'デバイス情報（0x02）',
        run: async () => {
          const i = await this.requestDeviceInfo();
          return `${i.typeLabel} / FW ${i.firmware} / MAC ${i.mac}`;
        },
      },
      {
        key: 'cal',
        label: 'キャリブレーション読み出し（0x10 SPI）',
        run: async () => {
          const c = await this.readCalibration();
          return `スティック: ${this.stickCal.source} / IMU: ${this.imuCalSource}${c.imu ? '' : '（既定値を使用）'}`;
        },
      },
      // 先にフルモードへ切り替えてからIMUを有効にする。逆の順では、実機でIMUの値が0のままになることがあった
      {
        key: 'mode',
        label: '標準フルモードへ（0x03 30）',
        run: async () => this.expectAck(await this.setInputMode(INPUT_REPORT.FULL)),
      },
      {
        key: 'imu',
        label: 'IMUを有効化（0x40 01）',
        run: async () => this.expectAck(await this.enableImu(true)),
      },
      {
        key: 'vib',
        label: '振動を有効化（0x48 01）',
        run: async () => this.expectAck(await this.enableVibration(true)),
      },
      {
        key: 'lights',
        label: 'プレイヤーランプ（0x30）',
        run: async () => this.expectAck(await this.setPlayerLights((1 << Math.max(0, Math.min(3, playerIndex - 1))) & 0x0f)),
      },
    ];
    const results: InitStepResult[] = [];
    this.initResults = results;
    this.imuWatch = false;
    for (const s of steps) {
      const t0 = now();
      try {
        const detail = await s.run();
        results.push({ key: s.key, label: s.label, ok: true, detail, ms: now() - t0 });
      } catch (e) {
        results.push({ key: s.key, label: s.label, ok: false, detail: (e as Error).message, ms: now() - t0 });
      }
      this.changed();
    }
    this.imuZeroSince = null;
    this.imuWatch = true;
    return results;
  }

  private expectAck(r: SubcommandResult) {
    if (!r.ok) throw new Error(`NACK (${hexByte(r.ack)})`);
    return `ACK ${hexByte(r.ack)} / ${r.roundTripMs.toFixed(0)}ms${r.attempts > 1 ? ` / 再送${r.attempts - 1}回` : ''}`;
  }

  /** ログ用: 生レポートをJSONにする */
  exportRawLog() {
    return {
      device: {
        productName: this.hid.productName,
        vendorId: this.hid.vendorId,
        productId: this.hid.productId,
        kind: this.kind,
        virtual: this.virtual,
        deviceInfo: this.deviceInfo,
        stickCal: this.stickCal,
        imuCal: this.imuCal,
      },
      exportedAt: new Date().toISOString(),
      reports: this.rawLog.toArray().map((r) => ({ t: Math.round(r.t * 10) / 10, id: r.reportId, hex: hex(r.bytes) })),
    };
  }
}
