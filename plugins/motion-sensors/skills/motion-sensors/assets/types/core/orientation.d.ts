import { type Quat, type Vec2, type Vec3 } from './math';
/**
 * 姿勢から「画面基準の傾き」を出す（Joy-Con・スマホ共通）。
 * 端末を寝かせて（ボタン面・画面を上にして）持ち、右側を下げると x が+、上端を上げると y が+。
 * neutral は基準にした姿勢での重力の向き（setNeutral で記録したもの）。
 */
export declare function tiltFromOrientation(q: Quat, neutral: Vec3 | null, maxTiltDeg: number): Vec2;
/** W3C DeviceOrientation（Z-X'-Y''）を四元数 [w,x,y,z] に。端末座標 → 地球座標 */
export declare function quatFromDeviceOrientation(alpha: number, beta: number, gamma: number): Quat;
/** [x, y, z, w]（three.js や controller.html の並び）を [w, x, y, z] に */
export declare const quatFromXYZW: (q: ArrayLike<number>) => Quat;
