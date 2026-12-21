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
export declare const DEFAULT_LATERAL_AIM_OPTIONS: LateralAimOptions;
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
export declare class LateralAim {
    options: LateralAimOptions;
    private gravity;
    private yaw;
    private lastT;
    private lastSwingAt;
    constructor(options?: Partial<LateralAimOptions>);
    reset(): void;
    /** いまの向きを構え（真ん中）にする。上の向きの推定は残す */
    recenter(): void;
    push(t: number, accel: Vec3, gyroDeg: Vec3): LateralAimFrame;
}
/** 記録したサンプルを、頭から順に判定し直す */
export declare function trackLateralAim(samples: ReadonlyArray<ImuSampleRow>, options?: Partial<LateralAimOptions>): LateralAimFrame[];
