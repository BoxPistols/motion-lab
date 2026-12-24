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
    /** 水平の向きをなるべく変えずに、傾きだけを加速度に合わせる */
    alignTilt(accel: Vec3): void;
    /**
     * @param gyro 角速度 [rad/s]
     * @param accel 加速度 [G]。向きを補正に使い、大きさが 1G から 0.6 以上外れているサンプルでは補正しない
     * @param dt 秒
     */
    update(gyro: Vec3, accel: Vec3, dt: number): void;
    gravity(): Vec3;
}
/**
 * フィルターの傾きを、最初のサンプルと、止まっているのに大きくずれているときに、加速度へ合わせる。
 * フィルターの補正は毎秒約9度なので、取り付けの向きが違う機器では、これが無いと合うまで数十秒かかる。
 */
export declare class TiltAligner {
    private started;
    private count;
    reset(): void;
    /** 合わせたら true を返す。filter.update() の前に呼ぶ */
    push(filter: MadgwickFilter, gyroDeg: Vec3, accel: Vec3): boolean;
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
/** 止めている間に測った1回分の結果 */
export interface GyroBiasAutoResult extends GyroBiasResult {
    /** accepted: 採った / moving: 動いていた / too-large: 大きすぎる / holding: 前の値から離れているので、続くのを待っている */
    reason: 'accepted' | 'moving' | 'too-large' | 'holding';
}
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
export declare class GyroBiasEstimator {
    bias: Vec3;
    calibrated: boolean;
    /** 測り続ける設定。null なら測り続けない */
    auto: Required<GyroBiasAutoOptions> | null;
    /** 測り続けた直近の1回の結果（確認用） */
    lastAuto: GyroBiasAutoResult | null;
    private sum;
    private sumSq;
    private count;
    private target;
    private manual;
    private cand;
    private onDone?;
    get collecting(): boolean;
    /** start() で測っている途中か（測り続けているだけなら false） */
    get collectingManual(): boolean;
    get progress(): number;
    /** samples個のサンプルで平均を取る（Joy-Conは約200サンプル/秒）。測り続けている途中でも、こちらを先にする */
    start(samples: number, onDone?: (r: GyroBiasResult) => void): void;
    /** 止めている間に測り続ける */
    startAuto(opts?: GyroBiasAutoOptions): void;
    stopAuto(): void;
    /** gyro: deg/s。集めている間は平均に足す。補正済みの値を返す */
    push(gyro: Vec3): Vec3;
    reset(): void;
    private begin;
    private beginAuto;
    private finish;
    private decideAuto;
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
