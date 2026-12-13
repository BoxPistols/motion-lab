/**
 * 段階ごとの検証項目と、その達成記録。
 * 実機で確かめたか、仮想デバイスで確かめたかを分けて残す。
 */

export interface CheckItem {
  key: string;
  label: string;
  /** 自動で記録されるか、自分で確かめて付けるか */
  auto: boolean;
  /** 機器に関係しない項目（実機/仮想の区別を出さない） */
  env?: boolean;
}

export interface StageDef {
  id: number;
  title: string;
  route: string;
  goal: string;
  checks: CheckItem[];
}

export const STAGES: StageDef[] = [
  {
    id: 1,
    title: '接続',
    route: '#/joycon/1',
    goal: 'WebHIDでJoy-Conを選び、open() できる',
    checks: [
      { key: 's1-env', label: 'WebHIDが使える環境で開いている', auto: true, env: true },
      { key: 's1-open', label: 'デバイスを選んで open() できた', auto: true },
    ],
  },
  {
    id: 2,
    title: '生レポート',
    route: '#/joycon/2',
    goal: '入力レポートが届き、IDと周期が読める',
    checks: [
      { key: 's2-report', label: '入力レポートを受信した', auto: true },
      { key: 's2-export', label: '生ログをJSONで保存した', auto: true },
    ],
  },
  {
    id: 3,
    title: 'サブコマンド',
    route: '#/joycon/3',
    goal: '要求を送り、0x21の応答（ACK）を受け取れる',
    checks: [
      { key: 's3-ack', label: 'サブコマンドにACKが返った', auto: true },
      { key: 's3-init', label: '初期化手順がすべて成功した', auto: true },
      { key: 's3-rumble', label: '振動・ランプが実際に反応した', auto: false },
    ],
  },
  {
    id: 4,
    title: 'デコード',
    route: '#/joycon/4',
    goal: 'ボタン・スティック・IMUの値を正しく読める',
    checks: [
      { key: 's4-full', label: '0x30（IMU付き）レポートを受信した', auto: true },
      { key: 's4-buttons', label: '全ボタンの表示が実物と一致した', auto: false },
      { key: 's4-stick', label: 'スティックが中心0・端±1になった', auto: false },
    ],
  },
  {
    id: 5,
    title: 'IMU・姿勢',
    route: '#/joycon/5',
    goal: 'ゼロ点を補正し、3Dモデルが実物と同じ向きに動く',
    checks: [
      { key: 's5-bias', label: 'ジャイロのゼロ点補正に成功した', auto: true },
      { key: 's5-axis', label: '平置きで Z≈+1G、軸の向きが合っている', auto: false },
      { key: 's5-3d', label: '3Dモデルが実物と同じ向きに回る', auto: false },
    ],
  },
  {
    id: 6,
    title: '統合入力',
    route: '#/input',
    goal: 'Joy-Con・スマホ・Gamepad・キーボードを同じ形の入力にそろえる',
    checks: [
      { key: 's6-source', label: '入力ソースを選び、傾きが -1..1 で出た', auto: true },
      { key: 's6-neutral', label: '基準姿勢を設定した', auto: true },
    ],
  },
  {
    id: 7,
    title: 'ゲーム',
    route: '#/maze',
    goal: 'Tilt Mazeを統合入力で遊べる',
    checks: [
      { key: 's7-play', label: 'Tilt Mazeを開始した', auto: true },
      { key: 's7-clear', label: 'ステージをクリアした', auto: true },
    ],
  },
];

export interface ProgressRecord {
  at: number;
  /** 実機で達成したか */
  real: boolean;
  /** 仮想デバイスで達成したか */
  virtual: boolean;
}

const KEY = 'motion-lab.progress.v1';

function load(): Record<string, ProgressRecord> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

class ProgressStore {
  private data: Record<string, ProgressRecord> = typeof localStorage === 'undefined' ? {} : load();
  private listeners = new Set<() => void>();
  version = 0;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  getVersion = () => this.version;

  get(key: string): ProgressRecord | undefined {
    return this.data[key];
  }

  /** virtual=true なら仮想デバイスでの達成として記録する */
  mark(key: string, virtual = false) {
    const cur = this.data[key];
    if (cur && (virtual ? cur.virtual : cur.real)) return;
    this.data[key] = {
      at: Date.now(),
      real: (cur?.real ?? false) || !virtual,
      virtual: (cur?.virtual ?? false) || virtual,
    };
    this.save();
  }

  toggleManual(key: string) {
    if (this.data[key]) delete this.data[key];
    else this.data[key] = { at: Date.now(), real: true, virtual: false };
    this.save();
  }

  reset() {
    this.data = {};
    this.save();
  }

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // プライベートモードなど
    }
    this.version++;
    for (const fn of this.listeners) fn();
  }
}

export const progress = new ProgressStore();
