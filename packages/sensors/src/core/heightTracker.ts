import type { Vec3 } from './math';

/**
 * 加速度から、手が上下に動いた量を推定する。
 *
 * 上向きの加速度を2回積み上げるので、動き続けるとずれが急に増える。手が止まるたびに速さを0へ戻し、
 * 積み上がっていた速さの誤差が一定の割合で増えたとみなして、高さからも差し引く。
 * 上下は重力の向きと同じなので、傾きの推定が少しずれても誤差が小さい。左右と前後は同じやり方では求めない。
 * ゆっくり（3秒以上かけて）動かすと、加速度が小さすぎて拾えない。
 */
const G = 9.81;
const MAX_DT = 0.05;
/** 手で構えて止めているとみなす範囲。加速度のずれ [G] と角速度 [度/秒] */
const CALM_G = 0.05;
const CALM_DEG = 40;
/** 止まったとみなすまでの時間 [秒]。まだ速く動いている計算のときは、上げる途中で加速度が0を横切っただけかもしれないので長く待つ */
const REST_S = 0.12;
const REST_MOVING_S = 0.4;
const SLOW_MPS = 0.15;
/** 止まらずに動き続けたとき、この時間を過ぎたら、ずれを増やさないよう元の高さへ戻していく [秒] */
const MAX_MOVE_S = 2.5;
const FADE_TAU = 1;
/** 止まったとき、構えた高さからこれ以内なら、戻ったとみなす [m] */
const HOME_M = 0.1;
const HOME_TAU = 0.5;
/** これより速く回っている間は、上の向きのずれで狂うので積み上げず、構えた高さへ戻していく [度/秒] */
const FAST_DEG = 300;
const FAST_TAU = 0.25;
/** 座った腕が届く範囲 [m] */
const LOW_M = -0.5;
const HIGH_M = 0.8;
/** 止まっているときの加速度の大きさを覚える速さ [秒]。機器ごとに1Gから少しずれているため */
const GRAVITY_TAU = 1;

export class HeightTracker {
  private height = 0;
  private velocity = 0;
  private moved = 0;
  private calm = 0;
  private gravity: number | null = null;

  get heightCm(): number {
    return this.height * 100;
  }

  /** いまの高さを0にする */
  recenter(): void {
    this.height = 0;
    this.velocity = 0;
    this.moved = 0;
  }

  reset(): void {
    this.recenter();
    this.calm = 0;
    this.gravity = null;
  }

  /** up は本体から見た上の向き（長さ1）、speed は角速度の大きさ [度/秒] */
  push(accel: Vec3, up: Vec3, speed: number, dt: number): void {
    const step = Math.min(MAX_DT, dt);
    const vertical = accel[0] * up[0] + accel[1] * up[1] + accel[2] * up[2];
    this.gravity ??= Math.abs(vertical - 1) < 0.1 ? vertical : 1;
    const lift = vertical - this.gravity;

    if (speed > FAST_DEG) {
      this.height -= (step / FAST_TAU) * this.height;
      this.velocity = 0;
      this.moved = 0;
      this.calm = 0;
      return;
    }

    this.calm = Math.abs(lift) < CALM_G && speed < CALM_DEG ? this.calm + step : 0;
    if (this.calm >= (Math.abs(this.velocity) < SLOW_MPS ? REST_S : REST_MOVING_S)) {
      this.height = this.limit(this.height - (this.velocity * this.moved) / 2);
      this.velocity = 0;
      this.moved = 0;
      this.gravity += (step / GRAVITY_TAU) * lift;
      if (Math.abs(this.height) < HOME_M) this.height -= (step / HOME_TAU) * this.height;
      return;
    }

    this.moved += step;
    this.velocity += lift * G * step;
    this.height = this.limit(this.height + this.velocity * step);
    if (this.moved > MAX_MOVE_S) {
      this.velocity -= (step / FADE_TAU) * this.velocity;
      this.height -= (step / FADE_TAU) * this.height;
    }
  }

  private limit(h: number): number {
    if (h > LOW_M && h < HIGH_M) return h;
    // 届かない高さへ進む速さは、誤差なので捨てる
    this.velocity = 0;
    return Math.max(LOW_M, Math.min(HIGH_M, h));
  }
}
