import { type MotionFrame, type MotionSettings, type SensorPlugin, type SensorProvider } from './types';
export interface MotionHubOptions {
    settings?: Partial<MotionSettings>;
    /** 設定と選択中のソースを保存するキー。null で保存しない */
    storageKey?: string | null;
    /** 時刻の取得（テスト用に差し替えられる） */
    now?: () => number;
}
/**
 * 入力機器をまとめる。ゲームは毎フレーム poll() を呼び、MotionFrame だけを読む。
 *
 *   const hub = createMotionHub();
 *   hub.use(keyboardPlugin());
 *   hub.use(gamepadProvider());
 *   const f = hub.poll();  // f.tilt, f.buttons, f.swing ...
 */
export declare class MotionHub {
    settings: MotionSettings;
    /** 'auto' は使えるものの中で priority が最も高いもの */
    activeId: string;
    version: number;
    private entries;
    private unsubs;
    private listeners;
    private lp;
    private prevButtons;
    private swing;
    private lastSourceId;
    private readonly storageKey;
    private readonly now;
    constructor(opts?: MotionHubOptions);
    subscribe: (fn: () => void) => () => void;
    getVersion: () => number;
    private changed;
    /** プラグインまたはプロバイダーを登録する。戻り値を呼ぶと登録を外す */
    use(x: SensorPlugin | SensorProvider): () => void;
    /** 登録されているすべてのソース（使えないものも含む） */
    all(): SensorPlugin[];
    /** 今使えるソース（priority の高い順） */
    sources(): SensorPlugin[];
    find(id: string): SensorPlugin | null;
    activeSource(): SensorPlugin | null;
    setActive(id: string): void;
    update(patch: Partial<MotionSettings>): void;
    /** 選択中のソースの今の姿勢を「傾き0」にする */
    setNeutral(): void;
    /** 選択中のソースに振動などを返す */
    feedback(strength: number, ms: number): void;
    private resetFilters;
    poll(): MotionFrame;
}
export declare function createMotionHub(opts?: MotionHubOptions): MotionHub;
