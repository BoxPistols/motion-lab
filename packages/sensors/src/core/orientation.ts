import { tiltFromGravity } from './filters';
import { clamp, DEG, gravityInSensor, qFromAxisAngle, qMul, type Quat, type Vec2, type Vec3 } from './math';

/**
 * 姿勢から「画面基準の傾き」を出す（Joy-Con・スマホ共通）。
 * 端末を寝かせて（ボタン面・画面を上にして）持ち、右側を下げると x が+、上端を上げると y が+。
 * neutral は基準にした姿勢での重力の向き（setNeutral で記録したもの）。
 */
export function tiltFromOrientation(q: Quat, neutral: Vec3 | null, maxTiltDeg: number): Vec2 {
  const t = tiltFromGravity(gravityInSensor(q), neutral, maxTiltDeg * DEG);
  return { x: clamp(-t.x, -1, 1), y: clamp(t.y, -1, 1) };
}

/** W3C DeviceOrientation（Z-X'-Y''）を四元数 [w,x,y,z] に。端末座標 → 地球座標 */
export function quatFromDeviceOrientation(alpha: number, beta: number, gamma: number): Quat {
  const qz = qFromAxisAngle([0, 0, 1], alpha * DEG);
  const qx = qFromAxisAngle([1, 0, 0], beta * DEG);
  const qy = qFromAxisAngle([0, 1, 0], gamma * DEG);
  return qMul(qMul(qz, qx), qy);
}

/** [x, y, z, w]（three.js や controller.html の並び）を [w, x, y, z] に */
export const quatFromXYZW = (q: ArrayLike<number>): Quat => [q[3], q[0], q[1], q[2]];
