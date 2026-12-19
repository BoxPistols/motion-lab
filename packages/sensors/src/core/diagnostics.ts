import type { Vec3 } from './math';

/** 一定の時間ごとに区切った、報告の届き方 */
export interface ReportRateWindow {
  /** 区切りの長さ [ms] */
  ms: number;
  /** 届いた回数 */
  n: number;
  /** 1秒あたりの回数 */
  perSec: number;
  /** 報告の間隔の最大 [ms]。大きいと、その間の報告が抜けたか遅れた */
  maxGapMs: number;
  /** 前の報告とまとめて届いた割合（0..1）。画面の処理が重いと増える */
  burstRatio: number;
}

/**
 * 報告の届き方を数える。実機では、画面の処理が重いときに報告がまとめて届いたり抜けたりする。
 * 写して送れる値にして、届き方が原因かどうかを切り分けられるようにする。
 */
export class ReportRateMeter {
  /** 直近に区切った窓。まだ1つも区切っていなければ null */
  latest: ReportRateWindow | null = null;
  private last = 0;
  private t0 = 0;
  private n = 0;
  private max = 0;
  private burst = 0;

  /**
   * @param windowMs 区切る長さ
   * @param burstGapMs これより短い間隔は「まとめて届いた」とみなす
   */
  constructor(public windowMs = 2000, public burstGapMs = 3) {}

  push(t: number) {
    if (this.last) {
      const gap = t - this.last;
      this.n++;
      this.max = Math.max(this.max, gap);
      if (gap < this.burstGapMs) this.burst++;
    } else {
      this.t0 = t;
    }
    this.last = t;
    const ms = t - this.t0;
    if (ms >= this.windowMs && this.n) {
      this.latest = { ms, n: this.n, perSec: (this.n * 1000) / ms, maxGapMs: this.max, burstRatio: this.burst / this.n };
      this.t0 = t;
      this.n = 0;
      this.max = 0;
      this.burst = 0;
    }
  }

  reset() {
    this.latest = null;
    this.last = this.t0 = this.n = this.max = this.burst = 0;
  }
}

/** 止まっているときの加速度の大きさ */
export interface StillAccelStats {
  /** 止まっているとみなしたサンプルの数 */
  samples: number;
  /** その大きさの平均 [G]。正しく換算できていれば 1 に近い */
  magnitude: number;
  /** 止まっているのに、大きさが外れすぎて重力による向きの補正が止まったサンプルの割合（0..1） */
  gravityRejectedRatio: number;
}

/**
 * 止まっているときの加速度の大きさを測る。
 * 加速度の換算がずれていると、置いていても 1G にならず、重力による向きの補正が弱まったり止まったりする。
 * 換算の誤りは数値だけでは気づきにくいので、常に測って見えるようにする。
 */
export class StillAccelMeter {
  private n = 0;
  private sum = 0;
  private rejected = 0;

  /**
   * @param stillGyroDeg 角速度の大きさがこれ未満なら止まっているとみなす [deg/s]
   * @param gravityTolerance 向きの補正が加速度を使う範囲（1G からの外れ）。MadgwickFilter と同じ値
   */
  constructor(public stillGyroDeg = 3, public gravityTolerance = 0.6) {}

  /** accel [G]、gyro [deg/s]（ゼロ点の補正後） */
  push(accel: Vec3, gyro: Vec3) {
    if (Math.hypot(gyro[0], gyro[1], gyro[2]) >= this.stillGyroDeg) return;
    const m = Math.hypot(accel[0], accel[1], accel[2]);
    this.n++;
    this.sum += m;
    if (Math.abs(m - 1) >= this.gravityTolerance) this.rejected++;
  }

  get stats(): StillAccelStats {
    return { samples: this.n, magnitude: this.n ? this.sum / this.n : 0, gravityRejectedRatio: this.n ? this.rejected / this.n : 0 };
  }

  reset() {
    this.n = this.sum = this.rejected = 0;
  }
}
