import type { AxisMap, JoyConDevice } from './JoyConDevice';

const key = (kind: string) => `motion-lab.axis.${kind}`;

/** 機種ごとに保存した軸の並べ替えを読み込む */
export function loadAxisMap(d: JoyConDevice) {
  try {
    const s = localStorage.getItem(key(d.kind));
    if (s) d.axisMap = JSON.parse(s);
  } catch {
    // 既定のまま
  }
}

export function saveAxisMap(d: JoyConDevice, m: AxisMap) {
  d.axisMap = m;
  // 仮想デバイスでの試し設定を、実機の保存値に混ぜない
  if (d.virtual) return;
  try {
    localStorage.setItem(key(d.kind), JSON.stringify(m));
  } catch {
    // 保存できなくても動く
  }
}

export interface AxisFitResult {
  ok: boolean;
  map?: AxisMap;
  /** うまくいかなかった理由（利用者に見せる文） */
  reason?: string;
}

/**
 * 2回の静止姿勢から、センサーの軸 → 共通座標（x: 右 / y: 前 / z: 上）の並べ替えを決める。
 * @param flat 平らに置いたときの加速度（センサーの生の軸、軸の並べ替え前）
 * @param lifted 「奥にしたい側」を持ち上げたときの加速度
 * 上向きの成分が最も大きい軸を z、持ち上げて変化が最も大きい軸を y、残りを右手系になるよう x にする。
 */
export function fitAxisMap(flat: [number, number, number], lifted: [number, number, number]): AxisFitResult {
  const len = (v: number[]) => Math.hypot(v[0], v[1], v[2]);
  const nf = len(flat);
  const nl = len(lifted);
  if (Math.abs(nf - 1) > 0.25 || Math.abs(nl - 1) > 0.25)
    // 止まるのを待ってから測っているので、ここで外れるのは動きより値の変換のずれが疑わしい
    return {
      ok: false,
      reason: `加速度の大きさが1Gになっていません（平置き${nf.toFixed(2)}G、持ち上げ${nl.toFixed(2)}G）。机に置いて止めていてもこう出る場合は、Stage 5の「加速度」と「|a|」の値を開発側に伝えてください。`,
    };
  const up = flat.map((v) => v / nf);
  const iz = [0, 1, 2].reduce((a, b) => (Math.abs(up[b]) > Math.abs(up[a]) ? b : a), 0) as 0 | 1 | 2;
  if (Math.abs(up[iz]) < 0.85) return { ok: false, reason: '平らに置かれていないようです。机などの平らな所に置いてください。' };
  const sZ = (up[iz] > 0 ? 1 : -1) as 1 | -1;
  const lf = lifted.map((v) => v / nl);
  const delta = lf.map((v, i) => v - up[i]);
  const rest = ([0, 1, 2] as const).filter((i) => i !== iz);
  const iy = Math.abs(delta[rest[0]]) >= Math.abs(delta[rest[1]]) ? rest[0] : rest[1];
  if (Math.abs(delta[iy]) < 0.2) return { ok: false, reason: '傾きが小さいようです。奥にしたい側を、もう少し（20〜40°ほど）持ち上げてください。' };
  // 前（上端）を持ち上げると、上向きの成分が前の軸に乗る
  const sY = (delta[iy] > 0 ? 1 : -1) as 1 | -1;
  const ix = rest.find((i) => i !== iy)! as 0 | 1 | 2;
  // 右手系: x = y × z（センサー座標で計算し、x 軸の向きを決める）
  const e = (i: number, s: number) => [0, 1, 2].map((k) => (k === i ? s : 0));
  const ey = e(iy, sY);
  const ez = e(iz, sZ);
  const ex = [ey[1] * ez[2] - ey[2] * ez[1], ey[2] * ez[0] - ey[0] * ez[2], ey[0] * ez[1] - ey[1] * ez[0]];
  const sX = (ex[ix] > 0 ? 1 : -1) as 1 | -1;
  return { ok: true, map: { order: [ix, iy as 0 | 1 | 2, iz], sign: [sX, sY, sZ] } };
}
