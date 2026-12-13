import { type Quat, type Vec2, type Vec3 } from './math';
/**
 * Madgwickフィルター（IMU版: ジャイロ + 加速度）。
 * ジャイロを積分して姿勢を出し、加速度で重力方向へ少しずつ引き戻す。
 * 地磁気が無いのでヨー（水平方向の回転）は時間とともにずれる。
 */
export declare class MadgwickFilter {
    q: Quat;
    /** 加速度で補正する強さ。大きいほど傾きの収束が速いが、振ったときに揺れる */
    beta: number;
    constructor(beta?: number);
    reset(q?: Quat): void;
    resetFromAccel(accel: Vec3): void;
    /**
     * @param gyro 角速度 [rad/s]
     * @param accel 加速度（単位は任意。向きだけ使う）
     * @param dt 秒
     */
    update(gyro: Vec3, accel: Vec3, dt: number): void;
    gravity(): Vec3;
}
/**
 * ジャイロのゼロ点（静止しているのに出る角速度）を求める。
 * 静止中のサンプルを集めて平均する。
 */
export declare class GyroBiasEstimator {
    bias: Vec3;
    calibrated: boolean;
    private sum;
    private sumSq;
    private count;
    private target;
    private onDone?;
    get collecting(): boolean;
    get progress(): number;
    /** samples個のサンプルで平均を取る（Joy-Conは約200サンプル/秒） */
    start(samples: number, onDone?: (r: GyroBiasResult) => void): void;
    /** gyro: deg/s。キャリブレーション中は平均に足し、補正済みの値を返す */
    push(gyro: Vec3): Vec3;
    reset(): void;
}
export interface GyroBiasResult {
    ok: boolean;
    bias: Vec3;
    /** 標準偏差 [deg/s]。大きいと「動いていた」と判断して採用しない */
    std: Vec3;
}
/** 1次のローパス（指数移動平均）。alpha=1で素通し */
export declare class LowPass {
    alpha: number;
    private v;
    constructor(alpha: number);
    next(x: number): number;
    reset(): void;
}
export declare class LowPass2 {
    private x;
    private y;
    constructor(alpha: number);
    set alpha(a: number);
    next(v: Vec2): Vec2;
    reset(): void;
}
/**
 * 円形のデッドゾーン。半径 deadzone 以内は0、その外側は 0..1 に引き伸ばす。
 * 軸ごとに切ると斜めが引っかかるので、長さで判定する。
 */
export declare function radialDeadzone(v: Vec2, deadzone: number): Vec2;
/** 感度カーブ。gamma>1で中心付近を鈍く、端を鋭くする */
export declare function responseCurve(v: Vec2, sensitivity: number, gamma?: number): Vec2;
/**
 * 重力ベクトルから、基準姿勢に対する傾きを出す。
 * 戻り値は「どれだけ x/y 方向へ傾けたか」を maxTilt で割って -1..1 にしたもの。
 */
export declare function tiltFromGravity(g: Vec3, neutral: Vec3 | null, maxTiltRad: number): Vec2;
export declare const degToRadVec: (v: Vec3) => Vec3;
