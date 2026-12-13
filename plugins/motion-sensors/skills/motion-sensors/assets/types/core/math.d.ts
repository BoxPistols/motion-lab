export type Vec2 = {
    x: number;
    y: number;
};
export type Vec3 = [number, number, number];
/** [w, x, y, z] */
export type Quat = [number, number, number, number];
export declare const DEG: number;
export declare const clamp: (v: number, lo: number, hi: number) => number;
export declare const IDENTITY_QUAT: Quat;
export declare function qNormalize(q: Quat): Quat;
export declare function qMul(a: Quat, b: Quat): Quat;
export declare const qConj: (q: Quat) => Quat;
export declare function qFromAxisAngle(axis: Vec3, angle: number): Quat;
/** ZYX（yaw→pitch→roll）のオイラー角から。単位はラジアン */
export declare function qFromEuler(roll: number, pitch: number, yaw: number): Quat;
export declare function qToEuler(q: Quat): {
    roll: number;
    pitch: number;
    yaw: number;
};
/** ベクトル v を q で回す（センサー座標 → 地球座標） */
export declare function qRotate(q: Quat, v: Vec3): Vec3;
/** 地球の上向き(0,0,1)をセンサー座標で表したもの。静止時の加速度の向きと一致する */
export declare function gravityInSensor(q: Quat): Vec3;
/** 加速度だけから姿勢を決める（ヨーは0） */
export declare function qFromGravity(a: Vec3): Quat;
export declare const vLen: (v: Vec3) => number;
