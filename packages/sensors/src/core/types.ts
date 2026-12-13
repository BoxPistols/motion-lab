import type { Quat, Vec2, Vec3 } from './math';

/** 入力機器の種類 */
export type SourceKind = 'joycon' | 'gamepad' | 'phone' | 'remote-phone' | 'camera' | 'keyboard' | 'virtual';

/** プラグインが出せる値の種類。ゲームはこれを見て、使える入力を選ぶ */
export type Capability =
  | 'tilt' // 傾き（-1..1）
  | 'stick' // スティック（-1..1）
  | 'buttons' // 決定・キャンセルなど
  | 'orientation' // 姿勢（四元数）
  | 'angularVelocity' // 角速度
  | 'acceleration' // 加速度
  | 'pointer' // 画面上の位置（カメラの手首など）
  | 'swing' // 振りの速さ
  | 'rumble'; // 振動を返せる

export type ButtonId = 'primary' | 'secondary' | 'tertiary' | 'menu';
export const BUTTON_IDS: ButtonId[] = ['primary', 'secondary', 'tertiary', 'menu'];
export type Buttons = Record<ButtonId, boolean>;

export const NO_BUTTONS: Buttons = { primary: false, secondary: false, tertiary: false, menu: false };

export type SourceStatus = 'idle' | 'connecting' | 'connected' | 'error' | 'unsupported';

export interface Support {
  ok: boolean;
  /** 使えない理由（利用者に見せる文） */
  reason?: string;
}

/**
 * プラグインが1回の read() で返す値。持っている値だけ入れる。
 * 座標の決まり:
 * - tilt / stick / pointer: 画面基準。x は右が+、y は下（手前）が+。-1..1
 * - orientation: センサー座標 → 地球座標（z が上）の回転。[w, x, y, z]
 * - センサー座標: x 右 / y 前（端末の上端）/ z 上（画面・ボタン面）
 * - angularVelocity: センサー座標での角速度 [rad/s]
 * - acceleration: センサー座標での加速度 [G]（静止時は上向きに約1）
 */
export interface SensorReading {
  tilt?: Vec2;
  stick?: Vec2;
  buttons?: Partial<Buttons>;
  orientation?: Quat;
  angularVelocity?: Vec3;
  acceleration?: Vec3;
  pointer?: Vec2;
  /** プラグインが自分で求めた振りの速さ（0..1）。無ければ角速度や pointer から求める */
  swingSpeed?: number;
  /** 0..1。カメラの検出の確かさなど */
  confidence?: number;
}

export interface ReadContext {
  settings: MotionSettings;
  now: number;
}

/**
 * 入力機器1つ分。新しい機器に対応するときは、これを実装して hub.use() に渡す。
 */
export interface SensorPlugin {
  readonly id: string;
  readonly kind: SourceKind;
  readonly label: string;
  readonly capabilities: readonly Capability[];
  /** 「自動」で選ぶときの優先度。大きいほど優先 */
  readonly priority: number;

  /** この環境で使えるか（ブラウザの対応・HTTPSなど） */
  isSupported(): Support;
  /** 今すぐ値を出せるか（接続済み・許可済みなど） */
  isAvailable(): boolean;
  status(): { status: SourceStatus; message?: string };
  /**
   * 接続・許可を求める。センサーの許可やデバイス選択はユーザー操作が必要なので、
   * ボタンのクリックの中から呼ぶこと。
   */
  connect?(): Promise<void>;
  disconnect?(): Promise<void>;
  read(ctx: ReadContext): SensorReading | null;
  /** 今の姿勢・位置を基準（傾き0）にする */
  setNeutral?(): void;
  hasNeutral?(): boolean;
  /** 振動などの反応を返す。strength 0..1 */
  feedback?(strength: number, ms: number): void;
  /** 状態が変わったときに呼ぶ関数を登録する */
  subscribe?(fn: () => void): () => void;
  /** 説明（操作方法） */
  describe?(): string;
}

/** 複数の機器をまとめて提供する（Joy-Con 2台、Gamepad 4台など） */
export interface SensorProvider {
  readonly id: string;
  sources(): SensorPlugin[];
  subscribe?(fn: () => void): () => void;
}

export interface SwingState {
  /** 0..1 */
  speed: number;
  /** 振りの向き（画面基準、正規化済み。分からなければ 0,0） */
  dir: Vec2;
  /** 速さが閾値を超えている間 true */
  active: boolean;
  /** このフレームで振りの山（最も速い瞬間）を過ぎた */
  hit: boolean;
  /** hit のときの最高速度 */
  peak: number;
}

/** ゲームが毎フレーム受け取る値。どの機器でも同じ形 */
export interface MotionFrame {
  sourceId: string | null;
  sourceLabel: string;
  kind: SourceKind | null;
  capabilities: readonly Capability[];
  t: number;
  /** デッドゾーン・感度・平滑化をかけた傾き */
  tilt: Vec2;
  rawTilt: Vec2;
  stick: Vec2;
  buttons: Buttons;
  /** このフレームで押された */
  pressed: Buttons;
  /** このフレームで離された */
  released: Buttons;
  orientation: Quat | null;
  angularVelocity: Vec3 | null;
  acceleration: Vec3 | null;
  pointer: Vec2 | null;
  swing: SwingState;
  confidence: number;
}

export interface MotionSettings {
  deadzone: number;
  sensitivity: number;
  /** 1より大きいと中心付近が鈍くなる */
  curve: number;
  /** モーション系の入力で、この角度を傾き1とする */
  maxTiltDeg: number;
  /** 0..1。小さいほどなめらか（遅れる） */
  smoothing: number;
  invertX: boolean;
  invertY: boolean;
  swapXY: boolean;
  /** 振りとみなす速さ（0..1） */
  swingThreshold: number;
}

export const DEFAULT_SETTINGS: MotionSettings = {
  deadzone: 0.06,
  sensitivity: 1,
  curve: 1,
  maxTiltDeg: 25,
  smoothing: 0.35,
  invertX: false,
  invertY: false,
  swapXY: false,
  swingThreshold: 0.35,
};
