import type { AxisMap, JoyConDevice } from './JoyConDevice';
/** 機種ごとに保存した軸の並べ替えを読み込む */
export declare function loadAxisMap(d: JoyConDevice): void;
export declare function saveAxisMap(d: JoyConDevice, m: AxisMap): void;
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
export declare function fitAxisMap(flat: [number, number, number], lifted: [number, number, number]): AxisFitResult;
