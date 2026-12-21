import type { ImuSampleRow } from './imuRecording';
import type { Vec3 } from './math';

/**
 * 座ったまま腕を左右に動かした量から、左右の位置を出す。
 *
 * 腕を左右に動かすと、Joy-Conは横に動くより、肩を中心に上向きの軸のまわりに回る。
 * そこで、加速度をならして求めた「上の向き」のまわりの角速度だけを足し合わせ、構えからの向き（ヨー）にする。
 * 姿勢の計算（Madgwick）を使わないので、強く振ったあとに姿勢がずれても、この向きは一緒にずれない。
 * 球を打つ振りは、上向きの軸のまわりにも速く回るので、その間と直後は足し合わせを止め、振る前の位置を保つ。
 */
export interface LateralAimOptions {
  /** 構えからこの角度だけ回すと、位置が端（±1）になる [度] */
  rangeDeg: number;
  /** これより速く回っている間は振りとみなし、向きを足さない [度/秒] */
  swingDeg: number;
  /** 振りが終わってから、向きを足さない時間 [ミリ秒]。振り終わりの戻りを拾わないため */
  settleMs: number;
  /** これより遅い回転は足さない [度/秒]。止まっている間に、ゼロ点の残りで少しずつずれるのを抑える */
  deadbandDeg: number;
  /** 上の向き（重力）を追う速さ。1サンプルごとに、加速度へこの割合だけ寄せる */
  gravityAlpha: number;
}

export const DEFAULT_LATERAL_AIM_OPTIONS: LateralAimOptions = {
  rangeDeg: 30,
  swingDeg: 400,
  settleMs: 250,
  deadbandDeg: 3,
  gravityAlpha: 0.02,
};

export interface LateralAimFrame {
  t: number;
  /** 構えからの向き [度]。上から見て反時計回り（左へ回す）が正 */
  yawDeg: number;
  /** 左右の位置。右端が+1、左端が-1 */
  position: number;
  /** 上向きの軸のまわりの角速度 [度/秒] */
  rate: number;
  /** 振りの最中か直後で、向きを足さなかった */
  frozen: boolean;
}

/** 1サンプルの時間幅の上限 [秒]。報告が途切れたあとに、大きな時間幅で一気に足さないため */
const MAX_DT = 0.05;

export class LateralAim {
  options: LateralAimOptions;
  private gravity: Vec3 | null = null;
  private yaw = 0;
  private lastT: number | null = null;
  private lastSwingAt = -Infinity;

  constructor(options: Partial<LateralAimOptions> = {}) {
    this.options = { ...DEFAULT_LATERAL_AIM_OPTIONS, ...options };
  }

  reset(): void {
    this.gravity = null;
    this.lastT = null;
    this.lastSwingAt = -Infinity;
    this.yaw = 0;
  }

  /** いまの向きを構え（真ん中）にする。上の向きの推定は残す */
  recenter(): void {
    this.yaw = 0;
  }

  push(t: number, accel: Vec3, gyroDeg: Vec3): LateralAimFrame {
    const o = this.options;
    const dt = this.lastT === null ? 0 : Math.min(MAX_DT, Math.max(0, (t - this.lastT) / 1000));
    this.lastT = t;

    const speed = Math.hypot(gyroDeg[0], gyroDeg[1], gyroDeg[2]);
    if (speed > o.swingDeg) this.lastSwingAt = t;
    const frozen = t - this.lastSwingAt < o.settleMs;

    // 振りの最中の加速度は数Gになり、上の向きを大きく狂わせるので、その間は追わない
    if (!this.gravity) this.gravity = [accel[0], accel[1], accel[2]];
    else if (!frozen) for (let i = 0; i < 3; i++) this.gravity[i] += o.gravityAlpha * (accel[i] - this.gravity[i]);

    const g = this.gravity;
    const n = Math.hypot(g[0], g[1], g[2]);
    const rate = n > 1e-6 ? (gyroDeg[0] * g[0] + gyroDeg[1] * g[1] + gyroDeg[2] * g[2]) / n : 0;
    if (!frozen && Math.abs(rate) > o.deadbandDeg) this.yaw += rate * dt;

    // 右へ回すと向きは負になるので、符号を反転して右を正にする
    const position = Math.max(-1, Math.min(1, -this.yaw / o.rangeDeg));
    return { t, yawDeg: this.yaw, position, rate, frozen };
  }
}

/** 記録したサンプルを、頭から順に判定し直す */
export function trackLateralAim(samples: ReadonlyArray<ImuSampleRow>, options: Partial<LateralAimOptions> = {}): LateralAimFrame[] {
  const aim = new LateralAim(options);
  return samples.map((r) => aim.push(r[0], [r[1], r[2], r[3]], [r[4], r[5], r[6]]));
}
