import { clamp, DEG, gravityInSensor, IDENTITY_QUAT, qFromAxisAngle, qFromGravity, qMul, qNormalize, type Quat, type Vec2, type Vec3, vLen } from './math';

/**
 * Madgwickフィルター（IMU版: ジャイロ + 加速度）。
 * ジャイロを積分して姿勢を出し、加速度で重力方向へ少しずつ引き戻す。
 * 地磁気が無いのでヨー（水平方向の回転）は時間とともにずれる。
 */
export class MadgwickFilter {
  q: Quat = [...IDENTITY_QUAT];
  /** 加速度で補正する強さ。大きいほど傾きの収束が速いが、振ったときに揺れる */
  beta: number;

  constructor(beta = 0.08) {
    this.beta = beta;
  }

  reset(q: Quat = IDENTITY_QUAT) {
    this.q = [...q];
  }

  resetFromAccel(accel: Vec3) {
    this.q = qFromGravity(accel);
  }

  /** 水平の向きをなるべく変えずに、傾きだけを加速度に合わせる */
  alignTilt(accel: Vec3) {
    const n = vLen(accel);
    if (n < 1e-6) return;
    const a: Vec3 = [accel[0] / n, accel[1] / n, accel[2] / n];
    const g = this.gravity();
    const axis: Vec3 = [a[1] * g[2] - a[2] * g[1], a[2] * g[0] - a[0] * g[2], a[0] * g[1] - a[1] * g[0]];
    const s = vLen(axis);
    const c = a[0] * g[0] + a[1] * g[1] + a[2] * g[2];
    // ちょうど逆さまでは回す軸が決まらないので、加速度だけから決め直す
    if (s < 1e-6) {
      if (c < 0) this.resetFromAccel(accel);
      return;
    }
    this.q = qNormalize(qMul(this.q, qFromAxisAngle(axis, Math.atan2(s, c))));
  }

  /**
   * @param gyro 角速度 [rad/s]
   * @param accel 加速度 [G]。向きを補正に使い、大きさが 1G から 0.6 以上外れているサンプルでは補正しない
   * @param dt 秒
   */
  update(gyro: Vec3, accel: Vec3, dt: number) {
    let [q0, q1, q2, q3] = this.q;
    const [gx, gy, gz] = gyro;

    let qDot1 = 0.5 * (-q1 * gx - q2 * gy - q3 * gz);
    let qDot2 = 0.5 * (q0 * gx + q2 * gz - q3 * gy);
    let qDot3 = 0.5 * (q0 * gy - q1 * gz + q3 * gx);
    let qDot4 = 0.5 * (q0 * gz + q1 * gy - q2 * gx);

    const an = vLen(accel);
    // 加速度が重力から大きく外れているとき（振っているとき）は補正しない
    if (an > 1e-6 && Math.abs(an - 1) < 0.6) {
      const ax = accel[0] / an;
      const ay = accel[1] / an;
      const az = accel[2] / an;

      const _2q0 = 2 * q0, _2q1 = 2 * q1, _2q2 = 2 * q2, _2q3 = 2 * q3;
      const _4q0 = 4 * q0, _4q1 = 4 * q1, _4q2 = 4 * q2;
      const _8q1 = 8 * q1, _8q2 = 8 * q2;
      const q0q0 = q0 * q0, q1q1 = q1 * q1, q2q2 = q2 * q2, q3q3 = q3 * q3;

      let s0 = _4q0 * q2q2 + _2q2 * ax + _4q0 * q1q1 - _2q1 * ay;
      let s1 = _4q1 * q3q3 - _2q3 * ax + 4 * q0q0 * q1 - _2q0 * ay - _4q1 + _8q1 * q1q1 + _8q1 * q2q2 + _4q1 * az;
      let s2 = 4 * q0q0 * q2 + _2q0 * ax + _4q2 * q3q3 - _2q3 * ay - _4q2 + _8q2 * q1q1 + _8q2 * q2q2 + _4q2 * az;
      let s3 = 4 * q1q1 * q3 - _2q1 * ax + 4 * q2q2 * q3 - _2q2 * ay;
      const sn = Math.hypot(s0, s1, s2, s3);
      if (sn > 1e-9) {
        s0 /= sn; s1 /= sn; s2 /= sn; s3 /= sn;
        qDot1 -= this.beta * s0;
        qDot2 -= this.beta * s1;
        qDot3 -= this.beta * s2;
        qDot4 -= this.beta * s3;
      }
    }

    q0 += qDot1 * dt;
    q1 += qDot2 * dt;
    q2 += qDot3 * dt;
    q3 += qDot4 * dt;
    this.q = qNormalize([q0, q1, q2, q3]);
  }

  gravity(): Vec3 {
    return gravityInSensor(this.q);
  }
}

/** これより速く回っている間は、加速度を重力とみなさない [deg/s] */
const STILL_GYRO_DEG = 40;
/** 加速度の大きさが1Gからこれ以上外れている間は、重力とみなさない [G] */
const STILL_ACCEL_G = 0.1;
/** 傾きがこれより大きくずれていたら合わせ直す [度]。小さいずれはフィルターの補正に任せる */
const REALIGN_DEG = 15;
/** 振りの途中で一瞬だけ条件を満たしたときに合わせ直さないよう、続けて満たすのを待つサンプル数（約0.1秒） */
const REALIGN_SAMPLES = 20;

/**
 * フィルターの傾きを、最初のサンプルと、止まっているのに大きくずれているときに、加速度へ合わせる。
 * フィルターの補正は毎秒約9度なので、取り付けの向きが違う機器では、これが無いと合うまで数十秒かかる。
 */
export class TiltAligner {
  private started = false;
  private count = 0;

  reset() {
    this.started = false;
    this.count = 0;
  }

  /** 合わせたら true を返す。filter.update() の前に呼ぶ */
  push(filter: MadgwickFilter, gyroDeg: Vec3, accel: Vec3): boolean {
    const n = vLen(accel);
    // 有効になる前のIMUは0を返すので、値が入るまで待つ
    if (n < 0.4) return false;
    if (!this.started) {
      this.started = true;
      filter.resetFromAccel(accel);
      return true;
    }
    const g = filter.gravity();
    const cos = (accel[0] * g[0] + accel[1] * g[1] + accel[2] * g[2]) / n;
    const off = vLen(gyroDeg) < STILL_GYRO_DEG && Math.abs(n - 1) < STILL_ACCEL_G && cos < Math.cos(REALIGN_DEG * DEG);
    this.count = off ? this.count + 1 : 0;
    if (this.count < REALIGN_SAMPLES) return false;
    this.count = 0;
    filter.alignTilt(accel);
    return true;
  }
}

/** ゼロ点を止めている間に測り続けるときの決まり */
export interface GyroBiasAutoOptions {
  /** まだゼロ点が無いときの1回目に集めるサンプル数（Joy-Conは約200サンプル/秒） */
  firstSamples?: number;
  /** 2回目以降に1回で集めるサンプル数 */
  windowSamples?: number;
  /** ゼロ点として受け入れる大きさの上限 [deg/s]。これより大きいのは、ゆっくり回していたとみなす */
  maxAbs?: number;
  /** 前のゼロ点からこれ以内の値は、すぐ採る [deg/s] */
  step?: number;
  /** 前のゼロ点から離れた値は、近い値がこの回数続いてから採る */
  hold?: number;
}

const AUTO_DEFAULTS: Required<GyroBiasAutoOptions> = { firstSamples: 600, windowSamples: 200, maxAbs: 5, step: 1, hold: 5 };

/** 止めている間に測った1回分の結果 */
export interface GyroBiasAutoResult extends GyroBiasResult {
  /** accepted: 採った / moving: 動いていた / too-large: 大きすぎる / holding: 前の値から離れているので、続くのを待っている */
  reason: 'accepted' | 'moving' | 'too-large' | 'holding';
}

/** ばらつきがこれ未満なら止まっていたとみなす [deg/s] */
const STILL_STD = 1.5;

/**
 * ジャイロのゼロ点（静止しているのに出る角速度）を求める。
 * 静止中のサンプルを集めて平均する。
 *
 * `start()` は1回だけ測る（測った値が止まっていれば必ず採る）。
 * `startAuto()` は止めている間に測り続け、止まっていた区間だけを採る。つないだ直後に動かしていても、
 * あとで止めたときにゼロ点が入り、温度などでゼロ点が動いても追いつく。
 * ゆっくり一定に回している区間はばらつきが小さく「止まっている」に見えるので、
 * 大きすぎる値は採らず、前の値から離れた値は同じ値が続くまで採らない。
 */
export class GyroBiasEstimator {
  bias: Vec3 = [0, 0, 0];
  calibrated = false;
  /** 測り続ける設定。null なら測り続けない */
  auto: Required<GyroBiasAutoOptions> | null = null;
  /** 測り続けた直近の1回の結果（確認用） */
  lastAuto: GyroBiasAutoResult | null = null;
  private sum: Vec3 = [0, 0, 0];
  private sumSq: Vec3 = [0, 0, 0];
  private count = 0;
  private target = 0;
  private manual = false;
  private cand: { v: Vec3; n: number } | null = null;
  private onDone?: (r: GyroBiasResult) => void;

  get collecting() {
    return this.target > 0;
  }

  /** start() で測っている途中か（測り続けているだけなら false） */
  get collectingManual() {
    return this.target > 0 && this.manual;
  }

  get progress() {
    return this.target > 0 ? this.count / this.target : this.calibrated ? 1 : 0;
  }

  /** samples個のサンプルで平均を取る（Joy-Conは約200サンプル/秒）。測り続けている途中でも、こちらを先にする */
  start(samples: number, onDone?: (r: GyroBiasResult) => void) {
    this.begin(samples, true);
    this.onDone = onDone;
  }

  /** 止めている間に測り続ける */
  startAuto(opts: GyroBiasAutoOptions = {}) {
    this.auto = { ...AUTO_DEFAULTS, ...opts };
    if (!this.collecting) this.beginAuto();
  }

  stopAuto() {
    this.auto = null;
    this.cand = null;
    if (!this.manual) this.target = 0;
  }

  /** gyro: deg/s。集めている間は平均に足す。補正済みの値を返す */
  push(gyro: Vec3): Vec3 {
    if (this.target > 0) {
      for (let i = 0; i < 3; i++) {
        this.sum[i] += gyro[i];
        this.sumSq[i] += gyro[i] * gyro[i];
      }
      this.count++;
      if (this.count >= this.target) this.finish();
    }
    return [gyro[0] - this.bias[0], gyro[1] - this.bias[1], gyro[2] - this.bias[2]];
  }

  reset() {
    this.bias = [0, 0, 0];
    this.calibrated = false;
    this.target = 0;
    this.manual = false;
    this.cand = null;
    this.lastAuto = null;
    if (this.auto) this.beginAuto();
  }

  private begin(samples: number, manual: boolean) {
    this.sum = [0, 0, 0];
    this.sumSq = [0, 0, 0];
    this.count = 0;
    this.target = samples;
    this.manual = manual;
  }

  private beginAuto() {
    if (!this.auto) return;
    this.begin(this.calibrated ? this.auto.windowSamples : this.auto.firstSamples, false);
    this.onDone = undefined;
  }

  private finish() {
    const mean = this.sum.map((s) => s / this.count) as Vec3;
    const std = this.sumSq.map((s, i) => Math.sqrt(Math.max(0, s / this.count - mean[i] * mean[i]))) as Vec3;
    const still = std.every((s) => s < STILL_STD);
    const manual = this.manual;
    const onDone = this.onDone;
    this.target = 0;
    this.manual = false;
    this.onDone = undefined;
    if (manual) {
      if (still) {
        this.bias = mean;
        this.calibrated = true;
      }
      this.cand = null;
      onDone?.({ ok: still, bias: mean, std });
    } else {
      this.lastAuto = this.decideAuto(mean, std, still);
    }
    // 呼び出し側の onDone がまた start() を呼んだときは、そちらを先にする
    if (this.auto && !this.collecting) this.beginAuto();
  }

  private decideAuto(mean: Vec3, std: Vec3, still: boolean): GyroBiasAutoResult {
    const a = this.auto!;
    const far = (x: Vec3, y: Vec3) => x.some((v, i) => Math.abs(v - y[i]) > a.step);
    const result = (reason: GyroBiasAutoResult['reason']): GyroBiasAutoResult => ({ ok: reason === 'accepted', bias: mean, std, reason });
    if (!still) {
      this.cand = null;
      return result('moving');
    }
    if (mean.some((v) => Math.abs(v) > a.maxAbs)) return result('too-large');
    if (this.calibrated && far(mean, this.bias)) {
      const c = this.cand;
      this.cand = { v: mean, n: c && !far(mean, c.v) ? c.n + 1 : 1 };
      if (this.cand.n < a.hold) return result('holding');
    }
    this.cand = null;
    this.bias = mean;
    this.calibrated = true;
    return result('accepted');
  }
}

export interface GyroBiasResult {
  ok: boolean;
  bias: Vec3;
  /** 標準偏差 [deg/s]。大きいと「動いていた」と判断して採用しない */
  std: Vec3;
}

/** 1次のローパス（指数移動平均）。alpha=1で素通し */
export class LowPass {
  private v: number | null = null;
  constructor(public alpha: number) {}
  next(x: number) {
    this.v = this.v === null ? x : this.v + this.alpha * (x - this.v);
    return this.v;
  }
  reset() {
    this.v = null;
  }
}

export class LowPass2 {
  private x: LowPass;
  private y: LowPass;
  constructor(alpha: number) {
    this.x = new LowPass(alpha);
    this.y = new LowPass(alpha);
  }
  set alpha(a: number) {
    this.x.alpha = a;
    this.y.alpha = a;
  }
  next(v: Vec2): Vec2 {
    return { x: this.x.next(v.x), y: this.y.next(v.y) };
  }
  reset() {
    this.x.reset();
    this.y.reset();
  }
}

/**
 * 円形のデッドゾーン。半径 deadzone 以内は0、その外側は 0..1 に引き伸ばす。
 * 軸ごとに切ると斜めが引っかかるので、長さで判定する。
 */
export function radialDeadzone(v: Vec2, deadzone: number): Vec2 {
  const len = Math.hypot(v.x, v.y);
  if (len <= deadzone || len === 0) return { x: 0, y: 0 };
  const scaled = Math.min(1, (len - deadzone) / (1 - deadzone));
  return { x: (v.x / len) * scaled, y: (v.y / len) * scaled };
}

/** 感度カーブ。gamma>1で中心付近を鈍く、端を鋭くする */
export function responseCurve(v: Vec2, sensitivity: number, gamma = 1): Vec2 {
  const len = Math.hypot(v.x, v.y);
  if (len === 0) return v;
  const out = clamp(Math.pow(len, gamma) * sensitivity, 0, 1);
  return { x: (v.x / len) * out, y: (v.y / len) * out };
}

/**
 * 重力ベクトルから、基準姿勢に対する傾きを出す。
 * 戻り値は「どれだけ x/y 方向へ傾けたか」を maxTilt で割って -1..1 にしたもの。
 */
export function tiltFromGravity(g: Vec3, neutral: Vec3 | null, maxTiltRad: number): Vec2 {
  const n = vLen(g) || 1;
  const gx = g[0] / n;
  const gy = g[1] / n;
  const ax = Math.asin(clamp(gx, -1, 1));
  const ay = Math.asin(clamp(gy, -1, 1));
  let rx = ax;
  let ry = ay;
  if (neutral) {
    const nn = vLen(neutral) || 1;
    rx -= Math.asin(clamp(neutral[0] / nn, -1, 1));
    ry -= Math.asin(clamp(neutral[1] / nn, -1, 1));
  }
  return { x: clamp(rx / maxTiltRad, -1, 1), y: clamp(ry / maxTiltRad, -1, 1) };
}

export const degToRadVec = (v: Vec3): Vec3 => [v[0] * DEG, v[1] * DEG, v[2] * DEG];
