import { HeightTracker } from './heightTracker';
import type { ImuSampleRow } from './imuRecording';
import type { Vec3 } from './math';

/**
 * 座ったまま腕を左右に振った量から、左右の位置を出す。
 *
 * 腕を左右に振ると、持ち方や手首の使い方によって、Joy-Conは左右に倒れるか、上から見た向きが変わるか、その両方になる。
 * どちらも手が横へ動いた分なので、それぞれを手の横の動きに直して足し合わせる。
 * 倒れた角度は重力から求まるので、往復してもずれない。向きは、本体の横の軸が水平にどちらを向いているかで見るので、腕の前後の動きは入らない。
 * 上向きの軸のまわりの角速度を足し合わせるだけだと、斜めに構えて倒したときに、元の構えに戻っても値が戻らない。
 * 姿勢の計算（Madgwick）は使わないので、強く振って姿勢がずれても、この位置は影響を受けない。
 */
export interface LateralAimOptions {
  /** 左端から右端まで動かすのに、腕を左右に振る幅 [cm] */
  widthCm: number;
  /** これより速く回っている間は球を打つ振りとみなし、位置を保つ [度/秒] */
  swingDeg: number;
  /** 振りが終わってから、位置を保つ時間 [ミリ秒]。振り終わりの戻りで動かないため */
  settleMs: number;
  /** これより遅い回転は向きに足さない [度/秒]。止まっている間に、ゼロ点の残りで少しずつずれるのを抑える */
  deadbandDeg: number;
}

export const DEFAULT_LATERAL_AIM_OPTIONS: LateralAimOptions = {
  widthCm: 40,
  swingDeg: 700,
  settleMs: 250,
  deadbandDeg: 3,
};

export interface LateralAimFrame {
  t: number;
  /** 構えから左右に倒した角度 [度]。右へ倒すのが正 */
  tiltDeg: number;
  /** 構えからの向き [度]。上から見て反時計回り（左へ回す）が正 */
  yawDeg: number;
  /** 構えから前後に傾けた角度 [度]。先を奥へ倒すのが正。左右の位置には使わない */
  forwardDeg: number;
  /** 構えからの手の高さの推定 [cm]。上が正。加速度から求めるので目安。左右の位置には使わない */
  heightCm: number;
  /** 左右の位置。右端が+1、左端が-1 */
  position: number;
  /** 上向きの軸のまわりの角速度 [度/秒] */
  rate: number;
  /** 振りの最中か直後で、位置を保った */
  frozen: boolean;
}

/** 1サンプルの時間幅の上限 [秒]。報告が途切れたあとに、大きな時間幅で一気に足さないため */
const MAX_DT = 0.05;
/** 倒れるときに手が回る半径 [cm]。ひじから手までのおよその長さ */
export const TILT_RADIUS_CM = 35;
/** 向きが変わるときに手が回る半径 [cm]。軽く曲げた腕の、肩から手までのおよその長さ */
export const YAW_RADIUS_CM = 60;
/** 上の向きを加速度へ寄せる速さ（時定数） [秒] */
const GRAVITY_TAU = 0.5;
/** 加速度を重力とみなせる範囲。腕を振っている間は遠心力が混ざるので使わない */
const GRAVITY_TOLERANCE_G = 0.15;
const GRAVITY_MAX_DEG = 150;

const RAD = Math.PI / 180;
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (v: Vec3): Vec3 => {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};
/** 床に対して動かない向きvを、角速度wで回る本体から見た向きに進める */
const rotateSeen = (v: Vec3, w: Vec3, dt: number): Vec3 => {
  const c = cross(w, v);
  return [v[0] - c[0] * RAD * dt, v[1] - c[1] * RAD * dt, v[2] - c[2] * RAD * dt];
};

const FACE: Vec3 = [0, 0, 1];
const SIDE: Vec3 = [1, 0, 0];
/** 見る軸がこれより真上・真下に近いと、水平の向きが決まらない */
const HEADING_MIN = 0.3;
const wrap180 = (d: number) => d - 360 * Math.round(d / 360);

export class LateralAim {
  options: LateralAimOptions;
  /** 上の向き（本体の座標、長さ1） */
  private up: Vec3 | null = null;
  /** 床に対して動かない水平の向き（本体の座標、長さ1）。向きの基準にする */
  private level: Vec3 = [1, 0, 0];
  /**
   * 向きを見る本体の軸。ふつうは横の軸にする。腕を前後に動かすと本体は横の軸のまわりに回るので、
   * 横の軸の向きは変わらず、左右に倒しても水平の向きは保たれる。横の軸が真上に近い構えのときだけボタンの面にする
   */
  private pointer: Vec3 = SIDE;
  private heading = 0;
  private centerHeading = 0;
  private centerTilt = 0;
  private forward = 0;
  private centerForward = 0;
  private position = 0;
  private readonly height = new HeightTracker();
  private lastT: number | null = null;
  private lastSwingAt = -Infinity;

  constructor(options: Partial<LateralAimOptions> = {}) {
    this.options = { ...DEFAULT_LATERAL_AIM_OPTIONS, ...options };
  }

  reset(): void {
    this.up = null;
    this.lastT = null;
    this.lastSwingAt = -Infinity;
    this.heading = 0;
    this.centerHeading = 0;
    this.centerTilt = 0;
    this.forward = 0;
    this.centerForward = 0;
    this.position = 0;
    this.height.reset();
  }

  /** いまの構えを真ん中にする。上の向きの推定は残す */
  recenter(): void {
    if (this.up) this.startHeading(this.up);
    this.centerTilt = this.tilt();
    this.centerForward = this.forward;
    this.position = 0;
    this.height.recenter();
  }

  push(t: number, accel: Vec3, gyroDeg: Vec3): LateralAimFrame {
    const o = this.options;
    const dt = this.lastT === null ? 0 : Math.min(MAX_DT, Math.max(0, (t - this.lastT) / 1000));
    this.lastT = t;

    const speed = Math.hypot(gyroDeg[0], gyroDeg[1], gyroDeg[2]);
    if (speed > o.swingDeg) this.lastSwingAt = t;
    const frozen = t - this.lastSwingAt < o.settleMs;

    const up = this.trackUp(accel, gyroDeg, speed, dt);
    this.height.push(accel, up, speed, dt);
    const rate = dot(gyroDeg, up);
    this.trackHeading(up, gyroDeg, rate, dt);
    const yawDeg = this.yaw();

    const tiltDeg = this.tilt() - this.centerTilt;
    if (!frozen) {
      // 向きは左が正なので、符号を反転して右を正にそろえる
      const handCm = TILT_RADIUS_CM * Math.sin(clamp(tiltDeg, 90) * RAD) + YAW_RADIUS_CM * Math.sin(clamp(-yawDeg, 90) * RAD);
      this.position = clamp(handCm / (o.widthCm / 2), 1);
    }
    return { t, tiltDeg, yawDeg, forwardDeg: this.trackForward(up), heightCm: this.height.heightCm, position: this.position, rate, frozen };
  }

  private tilt(): number {
    return this.up ? Math.asin(clamp(-this.up[0], 1)) / RAD : 0;
  }

  private yaw(): number {
    return wrap180(this.heading - this.centerHeading);
  }

  private trackForward(up: Vec3): number {
    // 横の軸が真上に近い間は前後の角度が決まらないので、前の値を保つ
    if (Math.hypot(up[1], up[2]) >= HEADING_MIN) this.forward = Math.atan2(up[2], up[1]) / RAD;
    return wrap180(this.forward - this.centerForward);
  }

  /** ジャイロで上の向きを回し、静かなときだけ加速度へ寄せる */
  private trackUp(accel: Vec3, gyroDeg: Vec3, speed: number, dt: number): Vec3 {
    const n = Math.hypot(accel[0], accel[1], accel[2]);
    if (!this.up) {
      if (n < 1e-6) return FACE;
      this.up = normalize(accel);
      this.startHeading(this.up);
      this.trackForward(this.up);
      this.centerForward = this.forward;
      return this.up;
    }
    const next = rotateSeen(this.up, gyroDeg, dt);
    if (Math.abs(n - 1) < GRAVITY_TOLERANCE_G && speed < GRAVITY_MAX_DEG) {
      const k = dt / GRAVITY_TAU;
      for (let i = 0; i < 3; i++) next[i] += k * (accel[i] / n - next[i]);
    }
    this.up = normalize(next);
    return this.up;
  }

  /** いまの構えで、向きを見る軸と水平の基準を決め直す */
  private startHeading(up: Vec3): void {
    this.pointer = Math.abs(dot(SIDE, up)) < 0.7 ? SIDE : FACE;
    this.level = normalize(cross(this.pointer, up));
    this.heading = this.headingOf(up) ?? 0;
    this.centerHeading = this.heading;
  }

  private trackHeading(up: Vec3, gyroDeg: Vec3, rate: number, dt: number): void {
    // 遅い回転は、上向きの軸のまわりの分だけを除く。倒れる分は重力から分かるので、除かなくてよい
    const slow = Math.abs(rate) <= this.options.deadbandDeg ? rate : 0;
    const w: Vec3 = [gyroDeg[0] - slow * up[0], gyroDeg[1] - slow * up[1], gyroDeg[2] - slow * up[2]];
    const next = rotateSeen(this.level, w, dt);
    const lift = dot(next, up);
    this.level = normalize([next[0] - lift * up[0], next[1] - lift * up[1], next[2] - lift * up[2]]);
    // 軸が真上に近い間は、前の向きを保つ
    this.heading = this.headingOf(up) ?? this.heading;
  }

  private headingOf(up: Vec3): number | null {
    const x = dot(this.pointer, this.level);
    const y = dot(this.pointer, cross(up, this.level));
    return Math.hypot(x, y) < HEADING_MIN ? null : Math.atan2(y, x) / RAD;
  }
}

/** 記録したサンプルを、頭から順に判定し直す */
export function trackLateralAim(samples: ReadonlyArray<ImuSampleRow>, options: Partial<LateralAimOptions> = {}): LateralAimFrame[] {
  const aim = new LateralAim(options);
  return samples.map((r) => aim.push(r[0], [r[1], r[2], r[3]], [r[4], r[5], r[6]]));
}
