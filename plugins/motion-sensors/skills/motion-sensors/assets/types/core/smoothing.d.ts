/**
 * 報告が届いた時刻から、測った時刻を推定する。
 *
 * 無線の報告は一定の間隔で測られていても、届く間隔はばらつき、まとめて届くこともある。
 * 届いた時刻をそのまま使うと、サンプルの時刻が逆戻りしたり、角速度を足し合わせる時間幅が狂ったりする。
 */
export declare class ReportClock {
    private readonly intervalMs;
    /** 届いた時刻へ寄せる割合。小さいほどばらつきを無視し、大きいほど抜けた報告に早く追いつく */
    private readonly follow;
    /** これ以上ずれたら、途切れたとみなして合わせ直す [ミリ秒] */
    private readonly resetMs;
    private last;
    constructor(intervalMs: number, 
    /** 届いた時刻へ寄せる割合。小さいほどばらつきを無視し、大きいほど抜けた報告に早く追いつく */
    follow?: number, 
    /** これ以上ずれたら、途切れたとみなして合わせ直す [ミリ秒] */
    resetMs?: number);
    push(arrivedAt: number): number;
}
export interface PositionSmootherOptions {
    /** 表示をこの時間だけ遅らせ、届いたサンプルの間を補う [ミリ秒] */
    delayMs: number;
    /** 止まっているときの、なめらかにする時定数 [ミリ秒]。手の細かい震えを抑える */
    tauMs: number;
    /** 速く動かしたときの時定数 [ミリ秒]。速い動きは遅らせずに追う */
    fastTauMs: number;
    /** この速さ [端から端までを2として、1秒あたり] で、fastTauMsまで短くする */
    fastSpeed: number;
    /** 次の報告が来ないとき、直前の速さで先へ進める時間の上限 [ミリ秒] */
    predictMs: number;
}
export declare const DEFAULT_POSITION_SMOOTHER_OPTIONS: PositionSmootherOptions;
/**
 * とびとびに届く左右の位置（-1〜1）を、画面のコマごとのなめらかな位置にする。
 * 届いた値をそのまま描くと、報告が空いた間は止まり、次で跳ぶので、ガタついて見える。
 */
export declare class PositionSmoother {
    private readonly options;
    private history;
    private shown;
    private shownAt;
    constructor(options?: PositionSmootherOptions);
    reset(): void;
    push(t: number, position: number): void;
    /** 時刻nowに描く位置。nowは、pushに渡した時刻と同じ時計の値 */
    at(now: number): number;
    /** 直前の速さ [1ミリ秒あたり] */
    private velocity;
    private sample;
}
