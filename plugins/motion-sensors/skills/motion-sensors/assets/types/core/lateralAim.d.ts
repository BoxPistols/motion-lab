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
export declare const DEFAULT_LATERAL_AIM_OPTIONS: LateralAimOptions;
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
/** 倒れるときに手が回る半径 [cm]。ひじから手までのおよその長さ */
export declare const TILT_RADIUS_CM = 35;
/** 向きが変わるときに手が回る半径 [cm]。軽く曲げた腕の、肩から手までのおよその長さ */
export declare const YAW_RADIUS_CM = 60;
export declare class LateralAim {
    options: LateralAimOptions;
    /** 上の向き（本体の座標、長さ1） */
    private up;
    /** 床に対して動かない水平の向き（本体の座標、長さ1）。向きの基準にする */
    private level;
    /**
     * 向きを見る本体の軸。ふつうは横の軸にする。腕を前後に動かすと本体は横の軸のまわりに回るので、
     * 横の軸の向きは変わらず、左右に倒しても水平の向きは保たれる。横の軸が真上に近い構えのときだけボタンの面にする
     */
    private pointer;
    private heading;
    private centerHeading;
    private centerTilt;
    private forward;
    private centerForward;
    private position;
    private readonly height;
    private lastT;
    private lastSwingAt;
    constructor(options?: Partial<LateralAimOptions>);
    reset(): void;
    /** いまの構えを真ん中にする。上の向きの推定は残す */
    recenter(): void;
    push(t: number, accel: Vec3, gyroDeg: Vec3): LateralAimFrame;
    private tilt;
    private yaw;
    private trackForward;
    /** ジャイロで上の向きを回し、静かなときだけ加速度へ寄せる */
    private trackUp;
    /** いまの構えで、向きを見る軸と水平の基準を決め直す */
    private startHeading;
    private trackHeading;
    private headingOf;
}
/** 記録したサンプルを、頭から順に判定し直す */
export declare function trackLateralAim(samples: ReadonlyArray<ImuSampleRow>, options?: Partial<LateralAimOptions>): LateralAimFrame[];
