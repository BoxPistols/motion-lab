import { TILT_RADIUS_CM, YAW_RADIUS_CM } from '@motion-lab/sensors';

/**
 * 測った向きと高さから、腕の3D表示に使う点を計算する。単位はm、肩が原点（x: 右 / y: 上 / z: 手前）。
 *
 * Joy-Conを握った手首は曲がらないとみなし、Joy-Conが向いたほうへ腕も向ける。後ろへ倒せば腕は上へ、前へ倒せば下へ動く。
 * 向きを変えずに手だけを上下させた分は、向きからは分からないので、加速度から求めた高さで補う。
 * ひじは、肩から手までの距離と腕の長さから逆算する。腕の長さは決め打ちなので、腕の形は目安。
 */
export type Point = [number, number, number];
export type Side = 'left' | 'right';

export interface ArmAngles {
  tiltDeg: number;
  yawDeg: number;
  forwardDeg: number;
  heightCm: number;
}

export interface ArmPose {
  elbow: Point;
  hand: Point;
  /** 向きの分。肩を支点に、構えた位置から動いた弧 */
  yawArc: Point[];
  /** 左右に倒した分。yawArcの終わりから動いた弧 */
  tiltArc: Point[];
  /** 上下と前後の分。左右の位置には使わない */
  liftArc: Point[];
  /** 左右の位置に使う、手の横の動き [cm]。右が正。LateralAimと同じ式 */
  lateralCm: number;
  /** 構えた位置からの、手の高さ [cm]。上が正 */
  riseCm: number;
}

const RAD = Math.PI / 180;
const TILT_R = TILT_RADIUS_CM / 100;
const YAW_R = YAW_RADIUS_CM / 100;
/** 構えたとき、手は肩よりこれだけ下にある [m] */
const HAND_DROP = 0.1;
const UPPER_ARM = 0.35;
const FOREARM = 0.35;
/** ひじは伸びきる少し手前までにする */
const REACH = (UPPER_ARM + FOREARM) * 0.99;
const STEPS = 24;
/** 上下の弧は点線で描くので、短い弧でも線と間が見分けられる数にする */
const DASH_STEPS = 13;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const side90 = (deg: number) => clamp(deg, -90, 90) * RAD;
const turn = ([x, y, z]: Point, a: number): Point => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];

/** 前後の傾きだけから決まる、横から見た手の位置（z: 手前、y: 上） */
function pitched(forward: number): { y: number; z: number } {
  return { y: -HAND_DROP * Math.cos(forward) - YAW_R * Math.sin(forward), z: -YAW_R * Math.cos(forward) + HAND_DROP * Math.sin(forward) };
}

/** 向きから分かる上下と、加速度から求めた上下は同じ動きを見ているので、足さずに大きいほうを採る */
function riseOf(forward: number, height: number): number {
  const byTilt = pitched(forward).y + HAND_DROP;
  return Math.abs(byTilt) >= Math.abs(height) ? byTilt : height;
}

function handAt(yaw: number, tilt: number, forward: number, height: number): Point {
  const y = clamp(riseOf(forward, height) - HAND_DROP, -REACH, REACH);
  const turned = turn([0, y, pitched(forward).z], yaw);
  const x = turned[0] + TILT_R * Math.sin(tilt);
  const z = turned[2];
  // 腕の長さは変わらないので、上げるほど手は体の真上に近づき、向きが変わっても横へは動きにくくなる
  const flat = Math.sqrt(REACH * REACH - y * y);
  const len = Math.hypot(x, z);
  const k = len > flat ? flat / len : 1;
  return [x * k, y, z * k];
}

function elbowFor(hand: Point, side: Side): Point {
  const real = Math.hypot(...hand) || 1e-6;
  const n = hand.map((v) => v / real) as Point;
  // 手が肩に重なるほど近いと、ひじの位置が決まらない
  const d = clamp(real, 0.05, UPPER_ARM + FOREARM);
  const along = (UPPER_ARM ** 2 + d * d - FOREARM ** 2) / (2 * d);
  const out = Math.sqrt(Math.max(0, UPPER_ARM ** 2 - along * along));
  // ひじは下と少し外側へ曲がる。腕を真上に上げると、外側へ曲がる
  const pole: Point = [side === 'left' ? -0.3 : 0.3, -1, 0];
  const k = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2];
  const bend = pole.map((v, i) => v - k * n[i]);
  const m = Math.hypot(bend[0], bend[1], bend[2]) || 1;
  return n.map((v, i) => v * along + (bend[i] / m) * out) as Point;
}

const arc = (at: (k: number) => Point, steps = STEPS): Point[] => Array.from({ length: steps + 1 }, (_, i) => at(i / steps));

export function armPose({ tiltDeg, yawDeg, forwardDeg, heightCm }: ArmAngles, side: Side = 'right'): ArmPose {
  const yaw = yawDeg * RAD;
  const tilt = side90(tiltDeg);
  const forward = forwardDeg * RAD;
  const height = heightCm / 100;
  const hand = handAt(yaw, tilt, forward, height);
  return {
    elbow: elbowFor(hand, side),
    hand,
    yawArc: arc((k) => handAt(yaw * k, 0, 0, 0)),
    tiltArc: arc((k) => handAt(yaw, tilt * k, 0, 0)),
    liftArc: arc((k) => handAt(yaw, tilt, forward * k, height * k), DASH_STEPS),
    lateralCm: TILT_RADIUS_CM * Math.sin(tilt) + YAW_RADIUS_CM * Math.sin(-side90(yawDeg)),
    riseCm: (hand[1] + HAND_DROP) * 100,
  };
}
