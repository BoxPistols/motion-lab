export type Vec2 = { x: number; y: number };
export type Vec3 = [number, number, number];
/** [w, x, y, z] */
export type Quat = [number, number, number, number];

export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const IDENTITY_QUAT: Quat = [1, 0, 0, 0];

export function qNormalize(q: Quat): Quat {
  const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

export function qMul(a: Quat, b: Quat): Quat {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
}

export const qConj = (q: Quat): Quat => [q[0], -q[1], -q[2], -q[3]];

export function qFromAxisAngle(axis: Vec3, angle: number): Quat {
  const n = Math.hypot(...axis) || 1;
  const s = Math.sin(angle / 2);
  return [Math.cos(angle / 2), (axis[0] / n) * s, (axis[1] / n) * s, (axis[2] / n) * s];
}

/** ZYX（yaw→pitch→roll）のオイラー角から。単位はラジアン */
export function qFromEuler(roll: number, pitch: number, yaw: number): Quat {
  const qx = qFromAxisAngle([1, 0, 0], roll);
  const qy = qFromAxisAngle([0, 1, 0], pitch);
  const qz = qFromAxisAngle([0, 0, 1], yaw);
  return qNormalize(qMul(qMul(qz, qy), qx));
}

export function qToEuler(q: Quat): { roll: number; pitch: number; yaw: number } {
  const [w, x, y, z] = q;
  return {
    roll: Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)),
    pitch: Math.asin(clamp(2 * (w * y - z * x), -1, 1)),
    yaw: Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)),
  };
}

/** ベクトル v を q で回す（センサー座標 → 地球座標） */
export function qRotate(q: Quat, v: Vec3): Vec3 {
  const r = qMul(qMul(q, [0, v[0], v[1], v[2]]), qConj(q));
  return [r[1], r[2], r[3]];
}

/** 地球の上向き(0,0,1)をセンサー座標で表したもの。静止時の加速度の向きと一致する */
export function gravityInSensor(q: Quat): Vec3 {
  const [w, x, y, z] = q;
  return [2 * (x * z - w * y), 2 * (w * x + y * z), w * w - x * x - y * y + z * z];
}

/** 加速度だけから姿勢を決める（ヨーは0） */
export function qFromGravity(a: Vec3): Quat {
  const n = Math.hypot(...a);
  if (n < 1e-6) return IDENTITY_QUAT;
  const [ax, ay, az] = [a[0] / n, a[1] / n, a[2] / n];
  const roll = Math.atan2(ay, az);
  const pitch = Math.atan2(-ax, Math.hypot(ay, az));
  return qFromEuler(roll, pitch, 0);
}

export const vLen = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
