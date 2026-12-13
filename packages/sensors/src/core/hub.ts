import { LowPass2, radialDeadzone, responseCurve } from './filters';
import type { Vec2 } from './math';
import { SwingDetector } from './swing';
import {
  BUTTON_IDS,
  type Buttons,
  DEFAULT_SETTINGS,
  type MotionFrame,
  type MotionSettings,
  NO_BUTTONS,
  type SensorPlugin,
  type SensorProvider,
} from './types';

export interface MotionHubOptions {
  settings?: Partial<MotionSettings>;
  /** 設定と選択中のソースを保存するキー。null で保存しない */
  storageKey?: string | null;
  /** 時刻の取得（テスト用に差し替えられる） */
  now?: () => number;
}

type Entry = { type: 'plugin'; plugin: SensorPlugin } | { type: 'provider'; provider: SensorProvider };

const isProvider = (x: SensorPlugin | SensorProvider): x is SensorProvider =>
  typeof (x as SensorProvider).sources === 'function' && !('read' in x);

/**
 * 入力機器をまとめる。ゲームは毎フレーム poll() を呼び、MotionFrame だけを読む。
 *
 *   const hub = createMotionHub();
 *   hub.use(keyboardPlugin());
 *   hub.use(gamepadProvider());
 *   const f = hub.poll();  // f.tilt, f.buttons, f.swing ...
 */
export class MotionHub {
  settings: MotionSettings;
  /** 'auto' は使えるものの中で priority が最も高いもの */
  activeId = 'auto';
  version = 0;

  private entries: Entry[] = [];
  private unsubs = new Map<Entry, () => void>();
  private listeners = new Set<() => void>();
  private lp: LowPass2;
  private prevButtons: Buttons = { ...NO_BUTTONS };
  private swing = new SwingDetector();
  private lastSourceId: string | null = null;
  private readonly storageKey: string | null;
  private readonly now: () => number;

  constructor(opts: MotionHubOptions = {}) {
    this.storageKey = opts.storageKey === undefined ? null : opts.storageKey;
    this.now = opts.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
    this.settings = { ...DEFAULT_SETTINGS, ...opts.settings };
    if (this.storageKey) {
      try {
        const saved = JSON.parse(globalThis.localStorage?.getItem(this.storageKey) ?? 'null');
        if (saved) {
          this.settings = { ...this.settings, ...saved.settings };
          this.activeId = saved.activeId ?? 'auto';
        }
      } catch {
        // 保存なし
      }
    }
    this.lp = new LowPass2(this.settings.smoothing);
  }

  /* ---------------- 購読（useSyncExternalStore と同じ形） ---------------- */

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  getVersion = () => this.version;

  private changed(persist = false) {
    this.version++;
    if (persist && this.storageKey) {
      try {
        globalThis.localStorage?.setItem(this.storageKey, JSON.stringify({ settings: this.settings, activeId: this.activeId }));
      } catch {
        // 保存できなくても動く
      }
    }
    for (const fn of this.listeners) fn();
  }

  /* ---------------- 登録 ---------------- */

  /** プラグインまたはプロバイダーを登録する。戻り値を呼ぶと登録を外す */
  use(x: SensorPlugin | SensorProvider): () => void {
    const entry: Entry = isProvider(x) ? { type: 'provider', provider: x } : { type: 'plugin', plugin: x };
    this.entries.push(entry);
    const sub = entry.type === 'provider' ? entry.provider.subscribe : entry.plugin.subscribe?.bind(entry.plugin);
    if (sub) this.unsubs.set(entry, sub(() => this.changed()));
    this.changed();
    return () => {
      this.unsubs.get(entry)?.();
      this.unsubs.delete(entry);
      this.entries = this.entries.filter((e) => e !== entry);
      this.changed();
    };
  }

  /** 登録されているすべてのソース（使えないものも含む） */
  all(): SensorPlugin[] {
    return this.entries.flatMap((e) => (e.type === 'plugin' ? [e.plugin] : e.provider.sources()));
  }

  /** 今使えるソース（priority の高い順） */
  sources(): SensorPlugin[] {
    return this.all()
      .filter((s) => s.isSupported().ok && s.isAvailable())
      .sort((a, b) => b.priority - a.priority);
  }

  find(id: string) {
    return this.all().find((s) => s.id === id) ?? null;
  }

  activeSource(): SensorPlugin | null {
    const list = this.sources();
    if (this.activeId === 'auto') return list[0] ?? null;
    return list.find((s) => s.id === this.activeId) ?? null;
  }

  setActive(id: string) {
    this.activeId = id;
    this.resetFilters();
    this.changed(true);
  }

  update(patch: Partial<MotionSettings>) {
    this.settings = { ...this.settings, ...patch };
    this.lp.alpha = this.settings.smoothing;
    this.changed(true);
  }

  /** 選択中のソースの今の姿勢を「傾き0」にする */
  setNeutral() {
    this.activeSource()?.setNeutral?.();
    this.resetFilters();
    this.changed();
  }

  /** 選択中のソースに振動などを返す */
  feedback(strength: number, ms: number) {
    this.activeSource()?.feedback?.(strength, ms);
  }

  private resetFilters() {
    this.lp.reset();
    this.swing.reset();
  }

  /* ---------------- 毎フレーム ---------------- */

  poll(): MotionFrame {
    const s = this.settings;
    const now = this.now();
    const src = this.activeSource();
    if ((src?.id ?? null) !== this.lastSourceId) {
      this.lastSourceId = src?.id ?? null;
      this.resetFilters();
    }
    const r = src?.read({ settings: s, now }) ?? null;

    let raw: Vec2 = r?.tilt ?? { x: 0, y: 0 };
    if (s.swapXY) raw = { x: raw.y, y: raw.x };
    if (s.invertX) raw = { ...raw, x: -raw.x };
    if (s.invertY) raw = { ...raw, y: -raw.y };
    let tilt = radialDeadzone(raw, s.deadzone);
    tilt = responseCurve(tilt, s.sensitivity, s.curve);
    this.lp.alpha = s.smoothing;
    tilt = this.lp.next(tilt);

    const buttons: Buttons = { ...NO_BUTTONS, ...r?.buttons };
    const pressed = { ...NO_BUTTONS };
    const released = { ...NO_BUTTONS };
    for (const b of BUTTON_IDS) {
      pressed[b] = buttons[b] && !this.prevButtons[b];
      released[b] = !buttons[b] && this.prevButtons[b];
    }
    this.prevButtons = buttons;

    const swing = this.swing.update(
      { swingSpeed: r?.swingSpeed, angularVelocity: r?.angularVelocity, pointer: r?.pointer },
      now,
      s.swingThreshold,
    );

    return {
      sourceId: src?.id ?? null,
      sourceLabel: src?.label ?? 'なし',
      kind: src?.kind ?? null,
      capabilities: src?.capabilities ?? [],
      t: now,
      tilt,
      rawTilt: raw,
      stick: r?.stick ? radialDeadzone(r.stick, s.deadzone) : { x: 0, y: 0 },
      buttons,
      pressed,
      released,
      orientation: r?.orientation ?? null,
      angularVelocity: r?.angularVelocity ?? null,
      acceleration: r?.acceleration ?? null,
      pointer: r?.pointer ?? null,
      swing,
      confidence: r ? (r.confidence ?? 1) : 0,
    };
  }
}

export function createMotionHub(opts?: MotionHubOptions) {
  return new MotionHub(opts);
}
