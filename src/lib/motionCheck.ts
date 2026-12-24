/**
 * Joy-Conの傾きの向きと回転の向きが合っているかを、決まった動きをしてもらって判定する。
 * 加速度（重力の向き）だけでなく、動かしている間の角速度を積み上げた角度も見る。
 * 角速度の符号が逆だと、3Dの表示が一瞬逆に動いてから戻るが、加速度の値だけでは気づけないため。
 *
 * 共通座標はx: 右 / y: 奥 / z: 上（右手系）。
 * 奥を持ち上げる = x軸まわりの正の回転、右を持ち上げる = y軸まわりの負の回転、
 * 上から見て反時計回り = z軸まわりの正の回転。
 */

export type Vec3 = [number, number, number];

export type CheckStepId = 'flat' | 'front' | 'right' | 'twist';

export const CHECK_STEPS: Array<{ id: CheckStepId; title: string; instruction: string }> = [
  { id: 'flat', title: '平らに置く', instruction: 'ボタン面を上にして机に置き、手を離します。' },
  {
    id: 'front',
    title: '奥を持ち上げる',
    instruction: '机に置いたまま、奥の端（向きを合わせたときに持ち上げた端）を30°ほど持ち上げて止めます。',
  },
  { id: 'right', title: '右を持ち上げる', instruction: 'いったん平らに戻してから、右の端を30°ほど持ち上げて止めます。' },
  { id: 'twist', title: '机の上で回す', instruction: '平らに戻し、机に置いたまま、上から見て反時計回り（左回り）に90°ほど回して止めます。' },
];

export interface CheckOutcome {
  ok: boolean;
  /** 合わなかったときの説明。合ったときは空 */
  reason: string;
  /** 判定に使った値（画面に小さく出す） */
  detail: string;
}

export type CheckState =
  | { kind: 'waiting'; hint: string }
  | { kind: 'passed' }
  | { kind: 'failed'; outcome: CheckOutcome };

/** 止まっているとみなす角速度の大きさ[deg/s]と、続ける時間[ms] */
const STILL_DPS = 8;
const STILL_MS = 400;
/** 持ち上げたとみなす傾き[deg]、平らに戻ったとみなす傾き[deg] */
const LIFT_DEG = 18;
const FLAT_DEG = 8;
/**
 * 回転から予測した傾きと、加速度の傾きの差の上限（傾きに対する割合）。
 * 回転の符号が逆なら約2倍、回転が出ていなければ1倍になる
 */
const MAX_TILT_ERROR = 0.6;
/** 回したとみなす角度[deg] */
const TWIST_DEG = 45;

const len = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const angleDeg = (a: Vec3, b: Vec3) => {
  const d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (len(a) * len(b) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, d))) * 180) / Math.PI;
};
const f = (v: number) => (v >= 0 ? '+' : '') + v.toFixed(2);
const fv = (v: Vec3) => v.map(f).join(' ');
const fd = (v: Vec3) => v.map((x) => (x >= 0 ? '+' : '') + x.toFixed(0)).join(' ');

/** 3つの成分のうち、i番目の大きさが一番大きいか */
function dominant(v: Vec3, i: number) {
  const others = [0, 1, 2].filter((k) => k !== i).map((k) => Math.abs(v[k]));
  return Math.abs(v[i]) > Math.max(...others);
}

const AXIS = ['x（右）', 'y（奥）', 'z（上）'];

/** ゼロ点を測るサンプル数（約1.5秒） */
const ZERO_SAMPLES = 300;
/** 測り始めてよいとみなす、直近の角速度の振れ幅[deg/s]と、見る数（約0.4秒） */
const REST_SPAN_DPS = 6;
const REST_COUNT = 27;

/** 直近の角速度がほぼ一定か。大きさでなく振れ幅で見るのは、ゼロ点がずれていても置いてあれば止まっていると分かるため */
function atRest(recent: Vec3[]) {
  const v = recent.slice(-REST_COUNT);
  if (v.length < REST_COUNT) return false;
  return [0, 1, 2].every((i) => {
    const xs = v.map((g) => g[i]);
    return Math.max(...xs) - Math.min(...xs) < REST_SPAN_DPS;
  });
}

/** GyroBiasEstimatorのうち、ここで使う分 */
interface ZeroPointSource {
  readonly collectingManual: boolean;
  start(samples: number, onDone?: (r: { ok: boolean }) => void): void;
}

/**
 * 確認の前に、置いて止めた状態で角速度のゼロ点を測る。
 * 自動の補正は大きなずれ（5deg/s超）を採らないので、残ったずれが確認中に積み上がり、軸が合っていても外れるため。
 */
export class ZeroPointGate {
  ready = false;
  private run = 0;

  reset() {
    this.ready = false;
    this.run++;
  }

  /**
   * 描画のたびに、直近の角速度[deg/s]を渡して呼ぶ。測れなかったときや、ほかの測定に置き換えられたときは測り直す。
   * 動かしている間は始めない。測定中は、手で始める補正のボタンが押せなくなるため
   */
  poll(source: ZeroPointSource, recent: Vec3[]) {
    if (this.ready || source.collectingManual || !atRest(recent)) return;
    const run = ++this.run;
    source.start(ZERO_SAMPLES, (r) => {
      if (r.ok && run === this.run) this.ready = true;
    });
  }
}

export class MotionChecker {
  index = 0;
  state: CheckState = { kind: 'waiting', hint: '' };
  /** 平らに置いたときの重力の向き。以降の傾きはこれから測る */
  private flatRef: Vec3 | null = null;
  private stillMs = 0;
  private moving = false;
  /** 動き始めてから積み上げた回転[deg] */
  private turned: Vec3 = [0, 0, 0];
  /** 平らなときの重力の向きを、角速度で運んだもの。加速度と比べて、回転の向きが合っているかを見る */
  private predicted: Vec3 = [0, 0, 1];
  /** この段で、平らに止まっている所を見たか。ゆっくり持ち上げると、動き出しを角速度では見分けられないため */
  private flatSeen = false;
  private lastT: number | null = null;

  get step() {
    return CHECK_STEPS[this.index]?.id ?? null;
  }
  get finished() {
    return this.index >= CHECK_STEPS.length;
  }

  reset() {
    this.index = 0;
    this.state = { kind: 'waiting', hint: '' };
    this.flatRef = null;
    this.stillMs = 0;
    this.flatSeen = false;
    this.moving = false;
    this.turned = [0, 0, 0];
    this.lastT = null;
  }

  /** 失敗した段からやり直す */
  retry() {
    this.state = { kind: 'waiting', hint: '' };
    this.stillMs = 0;
    this.flatSeen = false;
    this.moving = false;
    this.turned = [0, 0, 0];
  }

  /** 共通座標に直した加速度[G]と、ゼロ点補正後の角速度[deg/s]。tはミリ秒 */
  push(accel: Vec3, gyro: Vec3, t: number) {
    const dt = this.lastT === null ? 0 : Math.min(50, Math.max(0, t - this.lastT));
    this.lastT = t;
    if (this.finished || this.state.kind === 'failed') return;

    const still = len(gyro) < STILL_DPS && Math.abs(len(accel) - 1) < 0.12;
    this.stillMs = still ? this.stillMs + dt : 0;
    const settled = this.stillMs >= STILL_MS;

    if (this.step === 'flat') {
      this.state = { kind: 'waiting', hint: settled ? '' : '止まるのを待っています' };
      if (!settled) return;
      this.judgeFlat(accel);
      return;
    }

    const ref = this.flatRef!;
    const tilt = angleDeg(accel, ref);

    if (!this.moving) {
      // 平らで止まっている間は、積み上げを0に戻して動き出しを待つ
      if (tilt > FLAT_DEG && !this.flatSeen) {
        if (settled) this.state = { kind: 'waiting', hint: 'いったん平らに戻して止めてください' };
        else this.state = { kind: 'waiting', hint: '' };
        return;
      }
      if (still && tilt <= FLAT_DEG) {
        this.flatSeen = true;
        this.turned = [0, 0, 0];
        this.state = { kind: 'waiting', hint: '' };
        return;
      }
      // 平らな所を通って動き出した時点から積み上げる
      this.turned = [0, 0, 0];
      this.predicted = ref;
      this.moving = true;
    }

    const s = dt / 1000;
    this.turned = [this.turned[0] + gyro[0] * s, this.turned[1] + gyro[1] * s, this.turned[2] + gyro[2] * s];
    const w = gyro.map((v) => v * s * (Math.PI / 180)) as Vec3;
    const p = this.predicted;
    // 止まった物の向きは、センサーから見ると逆に回る（dp/dt = p × ω）
    const next: Vec3 = [p[0] + p[1] * w[2] - p[2] * w[1], p[1] + p[2] * w[0] - p[0] * w[2], p[2] + p[0] * w[1] - p[1] * w[0]];
    const n = len(next) || 1;
    this.predicted = [next[0] / n, next[1] / n, next[2] / n];
    if (!settled) {
      this.state = { kind: 'waiting', hint: '動きを見ています' };
      return;
    }

    if (this.step === 'twist') {
      const total = len(this.turned);
      if (total < TWIST_DEG) {
        // 前の段から平らに戻す動きの残りは小さいので、回したとはみなさず数え直す
        this.state = { kind: 'waiting', hint: total > 20 ? 'もう少し大きく回してください' : '' };
        this.moving = false;
        this.turned = [0, 0, 0];
        return;
      }
      if (tilt > FLAT_DEG * 2) {
        this.fail('机から浮いたまま回したようです。机に置いたまま回してください。', `回転（°）: ${fd(this.turned)}`);
        return;
      }
      this.judgeTwist();
      return;
    }

    if (tilt < LIFT_DEG) {
      if (tilt <= FLAT_DEG) {
        this.moving = false;
        this.turned = [0, 0, 0];
        this.state = { kind: 'waiting', hint: '' };
      } else this.state = { kind: 'waiting', hint: 'もう少し持ち上げてください' };
      return;
    }
    this.judgeLift(accel);
  }

  private judgeFlat(a: Vec3) {
    const detail = `加速度（G）: ${fv(a)}`;
    if (a[2] > 0.9) {
      this.flatRef = a;
      this.pass();
      return;
    }
    const i = [0, 1, 2].reduce((m, k) => (Math.abs(a[k]) > Math.abs(a[m]) ? k : m), 0);
    // どの軸にも重力が乗っていなければ、まだ置いている途中とみなして待つ
    if (Math.abs(a[i]) <= 0.9) {
      this.state = { kind: 'waiting', hint: '平らな所に置いて、手を離してください' };
      return;
    }
    if (i === 2) this.fail('上向きの軸が下を向いています。ボタン面が上になっているか確かめ、なっていれば「自動で合わせる」をやり直してください。', detail);
    else this.fail(`平らなのに、重力が${AXIS[i]}の軸に出ています。「自動で合わせる」で向きを合わせてください。`, detail);
  }

  private judgeLift(a: Vec3) {
    const front = this.step === 'front';
    // 奥を持ち上げると重力（上向き）がyの+に、右を持ち上げるとxの+に出る
    const ai = front ? 1 : 0;
    const delta: Vec3 = [a[0] - this.flatRef![0], a[1] - this.flatRef![1], a[2] - this.flatRef![2]];
    const detail = `加速度（G）: ${fv(a)} ／ 回転（°）: ${fd(this.turned)} ／ 回転から予測した加速度: ${fv(this.predicted)}`;
    const name = front ? '奥' : '右';

    if (!dominant(delta, ai)) {
      const other = front ? 0 : 1;
      if (dominant(delta, other))
        this.fail(
          `${name}を持ち上げたのに、${front ? '右' : '奥'}を持ち上げたときの反応になりました。持ち上げた端が合っていれば、「自動で合わせる」をやり直してください。`,
          detail,
        );
      else this.fail(`${name}の端だけを持ち上げてください（ねじれていたようです）。`, detail);
      return;
    }
    if (delta[ai] < 0) {
      this.fail(
        `${name}を持ち上げたのに、${front ? '手前' : '左'}を持ち上げたときの反応になりました。持ち上げた端が合っていれば、「自動で合わせる」をやり直してください。`,
        detail,
      );
      return;
    }
    // 1つの軸の回転だけを見ると、持ち上げるときに手が少しひねれただけで外れるので、傾きの予測で比べる
    if (angleDeg(this.predicted, a) > angleDeg(a, this.flatRef!) * MAX_TILT_ERROR) {
      this.fail(
        '傾きは合っていますが、回転の向き（角速度）が合っていません。このままだと、動かした瞬間に3Dの表示が逆へ動きます。「記録を保存」で、原因を調べるためのファイルを残せます。',
        detail,
      );
      return;
    }
    this.pass();
  }

  private judgeTwist() {
    const g = this.turned;
    const detail = `回転（°）: ${fd(g)}`;
    if (!dominant(g, 2)) {
      this.fail('机に置いたまま、水平に回してください。', detail);
      return;
    }
    if (g[2] < 0) {
      this.fail(
        '時計回りの反応になりました。反時計回り（左回り）に回していれば、回転の向き（角速度）が合っていません。「記録を保存」で、原因を調べるためのファイルを残せます。',
        detail,
      );
      return;
    }
    this.pass();
  }

  private pass() {
    this.index++;
    this.state = this.finished ? { kind: 'passed' } : { kind: 'waiting', hint: '' };
    this.stillMs = 0;
    this.flatSeen = false;
    this.moving = false;
    this.turned = [0, 0, 0];
  }

  private fail(reason: string, detail: string) {
    this.state = { kind: 'failed', outcome: { ok: false, reason, detail } };
  }
}
