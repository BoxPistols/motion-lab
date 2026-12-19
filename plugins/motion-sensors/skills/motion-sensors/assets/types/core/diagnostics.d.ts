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
export declare class ReportRateMeter {
    windowMs: number;
    burstGapMs: number;
    /** 直近に区切った窓。まだ1つも区切っていなければ null */
    latest: ReportRateWindow | null;
    private last;
    private t0;
    private n;
    private max;
    private burst;
    /**
     * @param windowMs 区切る長さ
     * @param burstGapMs これより短い間隔は「まとめて届いた」とみなす
     */
    constructor(windowMs?: number, burstGapMs?: number);
    push(t: number): void;
    reset(): void;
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
export declare class StillAccelMeter {
    stillGyroDeg: number;
    gravityTolerance: number;
    private n;
    private sum;
    private rejected;
    /**
     * @param stillGyroDeg 角速度の大きさがこれ未満なら止まっているとみなす [deg/s]
     * @param gravityTolerance 向きの補正が加速度を使う範囲（1G からの外れ）。MadgwickFilter と同じ値
     */
    constructor(stillGyroDeg?: number, gravityTolerance?: number);
    /** accel [G]、gyro [deg/s]（ゼロ点の補正後） */
    push(accel: Vec3, gyro: Vec3): void;
    get stats(): StillAccelStats;
    reset(): void;
}
