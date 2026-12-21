/**
 * 報告が届いた時刻から、測った時刻を推定する。
 *
 * 無線の報告は一定の間隔で測られていても、届く間隔はばらつき、まとめて届くこともある。
 * 届いた時刻をそのまま使うと、サンプルの時刻が逆戻りしたり、角速度を足し合わせる時間幅が狂ったりする。
 */
export class ReportClock {
  private last: number | null = null;

  constructor(
    private readonly intervalMs: number,
    /** 届いた時刻へ寄せる割合。小さいほどばらつきを無視し、大きいほど抜けた報告に早く追いつく */
    private readonly follow = 0.1,
    /** これ以上ずれたら、途切れたとみなして合わせ直す [ミリ秒] */
    private readonly resetMs = 150,
  ) {}

  push(arrivedAt: number): number {
    const expected = this.last === null ? arrivedAt : this.last + this.intervalMs;
    const error = arrivedAt - expected;
    if (Math.abs(error) <= this.resetMs) this.last = expected + error * this.follow;
    // 合わせ直すときも、時刻を戻さない
    else this.last = Math.max(arrivedAt, this.last ?? arrivedAt);
    return this.last;
  }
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

export const DEFAULT_POSITION_SMOOTHER_OPTIONS: PositionSmootherOptions = { delayMs: 10, tauMs: 60, fastTauMs: 15, fastSpeed: 1.5, predictMs: 40 };

/** 直前の速さを測る長さ [ミリ秒] */
const VELOCITY_SPAN_MS = 30;
const HISTORY_MS = 250;

/**
 * とびとびに届く左右の位置（-1〜1）を、画面のコマごとのなめらかな位置にする。
 * 届いた値をそのまま描くと、報告が空いた間は止まり、次で跳ぶので、ガタついて見える。
 */
export class PositionSmoother {
  private history: Array<{ t: number; p: number }> = [];
  private shown: number | null = null;
  private shownAt = 0;

  constructor(private readonly options: PositionSmootherOptions = DEFAULT_POSITION_SMOOTHER_OPTIONS) {}

  reset(): void {
    this.history = [];
    this.shown = null;
  }

  push(t: number, position: number): void {
    const last = this.history[this.history.length - 1];
    if (last && t <= last.t) return;
    this.history.push({ t, p: position });
    while (this.history[0].t < t - HISTORY_MS) this.history.shift();
  }

  /** 時刻nowに描く位置。nowは、pushに渡した時刻と同じ時計の値 */
  at(now: number): number {
    if (this.history.length === 0) return this.shown ?? 0;
    const target = this.sample(now - this.options.delayMs);
    if (this.shown === null) this.shown = target;
    else {
      const o = this.options;
      // 速さに応じて時定数を変える（One Euro Filterと同じ考え）。止まっている間の震えと、動いている間の遅れを両立する
      const k = Math.min(1, Math.abs(this.velocity()) * 1000 / o.fastSpeed);
      const tau = o.tauMs + (o.fastTauMs - o.tauMs) * k;
      this.shown += (target - this.shown) * (1 - Math.exp(-Math.max(0, now - this.shownAt) / tau));
    }
    this.shownAt = Math.max(this.shownAt, now);
    return this.shown;
  }

  /** 直前の速さ [1ミリ秒あたり] */
  private velocity(): number {
    const h = this.history;
    if (h.length === 0) return 0;
    const end = h[h.length - 1];
    const from = h.find((x) => x.t >= end.t - VELOCITY_SPAN_MS)!;
    return end.t > from.t ? (end.p - from.p) / (end.t - from.t) : 0;
  }

  private sample(t: number): number {
    const h = this.history;
    const end = h[h.length - 1];
    if (t >= end.t) {
      const velocity = this.velocity();
      return Math.max(-1, Math.min(1, end.p + velocity * Math.min(this.options.predictMs, t - end.t)));
    }
    for (let i = h.length - 1; i > 0; i--) {
      const a = h[i - 1];
      const b = h[i];
      if (t >= a.t) return a.p + ((b.p - a.p) * (t - a.t)) / (b.t - a.t);
    }
    return h[0].p;
  }
}
