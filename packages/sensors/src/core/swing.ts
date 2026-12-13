import type { Vec2, Vec3 } from './math';
import type { SwingState } from './types';

/** 角速度の大きさを 0..1 にする目安 [rad/s]。手首を強く振ると 15〜25 rad/s 程度 */
export const SWING_FULL_RAD_S = 20;
/** pointer（肩幅単位など）の速さを 0..1 にする目安 [単位/秒] */
export const SWING_FULL_POINTER = 6;

/**
 * 振りを見つける。速さが閾値を超えてから下がり始めた瞬間を「当たり」とする。
 * 角速度（Joy-Con・スマホ）でも、位置の変化（カメラ）でも同じ判定を使う。
 */
export class SwingDetector {
  private state: SwingState = { speed: 0, dir: { x: 0, y: 0 }, active: false, hit: false, peak: 0 };
  private prevPointer: Vec2 | null = null;
  private prevT = 0;
  private peak = 0;
  private peakDir: Vec2 = { x: 0, y: 0 };
  /** 連続して当たりにしないための休み [ms] */
  cooldownMs = 250;
  private lastHit = -Infinity;
  /** 当たりのあと、いったん閾値を下回るまで次を探さない */
  private armed = true;

  reset() {
    this.prevPointer = null;
    this.peak = 0;
    this.armed = true;
    this.state = { speed: 0, dir: { x: 0, y: 0 }, active: false, hit: false, peak: 0 };
  }

  update(
    input: { swingSpeed?: number; angularVelocity?: Vec3; pointer?: Vec2 },
    now: number,
    threshold: number,
  ): SwingState {
    let speed = 0;
    let dir: Vec2 = { x: 0, y: 0 };
    if (input.swingSpeed !== undefined) {
      speed = input.swingSpeed;
    } else if (input.angularVelocity) {
      const [wx, wy, wz] = input.angularVelocity;
      speed = Math.hypot(wx, wy, wz) / SWING_FULL_RAD_S;
      // 画面の右へ振る ≒ z軸まわり負、上へ振る ≒ x軸まわり正（端末を立てて持つ想定の目安）
      const d = Math.hypot(wz, wx) || 1;
      dir = { x: -wz / d, y: -wx / d };
    } else if (input.pointer) {
      if (this.prevPointer && now > this.prevT) {
        const dt = (now - this.prevT) / 1000;
        const vx = (input.pointer.x - this.prevPointer.x) / dt;
        const vy = (input.pointer.y - this.prevPointer.y) / dt;
        const v = Math.hypot(vx, vy);
        speed = v / SWING_FULL_POINTER;
        dir = v > 0 ? { x: vx / v, y: vy / v } : dir;
      }
      this.prevPointer = { ...input.pointer };
    }
    this.prevT = now;
    speed = Math.max(0, Math.min(1, speed));

    let hit = false;
    let peak = 0;
    const active = speed >= threshold;
    if (!active) this.armed = true;
    if (active && this.armed) {
      if (speed > this.peak) {
        this.peak = speed;
        this.peakDir = dir;
      }
    }
    // 山を過ぎた（閾値以上で一番速かった値から2割落ちた、または閾値を下回った）
    if (this.peak > 0 && (speed < this.peak * 0.8 || !active)) {
      if (now - this.lastHit > this.cooldownMs) {
        hit = true;
        peak = this.peak;
        dir = this.peakDir;
        this.lastHit = now;
      }
      this.peak = 0;
      if (active) this.armed = false;
    }
    this.state = { speed, dir, active, hit, peak };
    return this.state;
  }
}
