import { TILT_RADIUS_CM, YAW_RADIUS_CM } from '@motion-lab/sensors';

/**
 * 測った角度から、腕の3D表示に使う点を計算する。単位はm、肩が原点（x: 右 / y: 上 / z: 手前）。
 * 腕の長さは決め打ちなので、ひじの位置は目安。手の横の動きだけは、左右の判定（LateralAim）と同じ式になる。
 */
export type Point = [number, number, number];

export interface ArmAngles {
  tiltDeg: number;
  yawDeg: number;
  forwardDeg: number;
}

export interface ArmPose {
  elbow: Point;
  hand: Point;
  /** 向きの分。肩を支点に、構えた位置から動いた弧 */
  yawArc: Point[];
  /** 左右に倒した分。ひじを支点に、yawArcの終わりから動いた弧 */
  tiltArc: Point[];
  /** 前後に傾けた分。左右の位置には使わない */
  forwardArc: Point[];
  /** 構えた位置からの、手の横の動き [cm]。右が正 */
  lateralCm: number;
}

const RAD = Math.PI / 180;
const TILT_R = TILT_RADIUS_CM / 100;
const YAW_R = YAW_RADIUS_CM / 100;
/** 構えたとき、ひじは肩よりこれだけ下にある [m] */
const ELBOW_DROP = 0.22;
/** 構えたとき、手はひじよりこれだけ上にある [m] */
const HAND_RISE = 0.12;
const FOREARM_FRONT = Math.sqrt(TILT_R ** 2 - HAND_RISE ** 2);
const ELBOW: Point = [0, -ELBOW_DROP, -(YAW_R - FOREARM_FRONT)];
const STEPS = 24;
/** 前後の弧は点線で描くので、短い弧でも線と間が見分けられる数にする */
const DASH_STEPS = 9;

const limit = (deg: number) => Math.max(-90, Math.min(90, deg)) * RAD;
const turn = ([x, y, z]: Point, a: number): Point => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];

function handAt(yaw: number, tilt: number, forward: number): Point {
  const base = turn([0, HAND_RISE - ELBOW_DROP, -YAW_R], yaw);
  // 前腕を前後に傾けてから横へ倒す。どちらも横の動きには混ざらない
  const y = HAND_RISE * Math.cos(forward) - FOREARM_FRONT * Math.sin(forward);
  const z = -(FOREARM_FRONT * Math.cos(forward) + HAND_RISE * Math.sin(forward));
  return [base[0] + TILT_R * Math.sin(tilt), base[1] + y * Math.cos(tilt) - HAND_RISE, base[2] + z * Math.cos(tilt) + FOREARM_FRONT];
}

const arc = (at: (k: number) => Point, steps = STEPS): Point[] => Array.from({ length: steps + 1 }, (_, i) => at(i / steps));

export function armPose({ tiltDeg, yawDeg, forwardDeg }: ArmAngles): ArmPose {
  const yaw = limit(yawDeg);
  const tilt = limit(tiltDeg);
  const forward = limit(forwardDeg);
  const hand = handAt(yaw, tilt, forward);
  return {
    elbow: turn(ELBOW, yaw),
    hand,
    yawArc: arc((k) => handAt(yaw * k, 0, 0)),
    tiltArc: arc((k) => handAt(yaw, tilt * k, 0)),
    forwardArc: arc((k) => handAt(yaw, tilt, forward * k), DASH_STEPS),
    lateralCm: hand[0] * 100,
  };
}
