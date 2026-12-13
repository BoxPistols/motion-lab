/**
 * Joy-Con / Switch系コントローラーのHIDプロトコル定数。
 * 出典: dekuNukem/Nintendo_Switch_Reverse_Engineering（コミュニティの解析資料）。
 * 公式仕様ではないため、値は実機で検証しながら扱う。
 */

export const NINTENDO_VENDOR_ID = 0x057e;

export const PRODUCT_ID = {
  JOYCON_L: 0x2006,
  JOYCON_R: 0x2007,
  PRO_CONTROLLER: 0x2009,
  CHARGING_GRIP: 0x200e,
} as const;

export type ControllerKind = 'joycon-left' | 'joycon-right' | 'pro' | 'unknown';

export function kindFromProductId(productId: number): ControllerKind {
  switch (productId) {
    case PRODUCT_ID.JOYCON_L:
      return 'joycon-left';
    case PRODUCT_ID.JOYCON_R:
      return 'joycon-right';
    case PRODUCT_ID.PRO_CONTROLLER:
      return 'pro';
    default:
      return 'unknown';
  }
}

export const KIND_LABEL: Record<ControllerKind, string> = {
  'joycon-left': 'Joy-Con (L)',
  'joycon-right': 'Joy-Con (R)',
  pro: 'Proコントローラー',
  unknown: '不明なデバイス',
};

/** ホスト → コントローラー */
export const OUTPUT_REPORT = {
  /** 振動データ + サブコマンド */
  RUMBLE_AND_SUBCOMMAND: 0x01,
  /** 振動データのみ */
  RUMBLE_ONLY: 0x10,
} as const;

/** WebHIDに渡す出力レポートの長さ（レポートIDを除く） */
export const OUTPUT_REPORT_LENGTH = 48;

/** コントローラー → ホスト */
export const INPUT_REPORT = {
  SUBCOMMAND_REPLY: 0x21,
  FULL: 0x30,
  NFC_IR: 0x31,
  SIMPLE_HID: 0x3f,
} as const;

export const INPUT_REPORT_LABEL: Record<number, string> = {
  0x21: 'サブコマンド応答',
  0x30: '標準フル（IMU付き）',
  0x31: 'NFC/IR',
  0x3f: '簡易HID',
};

export const SUBCOMMAND = {
  REQUEST_DEVICE_INFO: 0x02,
  SET_INPUT_REPORT_MODE: 0x03,
  SPI_FLASH_READ: 0x10,
  SET_PLAYER_LIGHTS: 0x30,
  SET_HOME_LIGHT: 0x38,
  ENABLE_IMU: 0x40,
  SET_IMU_SENSITIVITY: 0x41,
  ENABLE_VIBRATION: 0x48,
} as const;

export const SUBCOMMAND_LABEL: Record<number, string> = {
  0x02: 'デバイス情報の要求',
  0x03: '入力レポートモードの設定',
  0x10: 'SPIフラッシュ読み出し',
  0x30: 'プレイヤーランプ',
  0x38: 'HOMEランプ',
  0x40: 'IMUの有効化',
  0x41: 'IMU感度の設定',
  0x48: '振動の有効化',
};

/** SPIフラッシュのアドレス */
export const SPI = {
  SERIAL_NUMBER: 0x6000,
  FACTORY_IMU_CAL: 0x6020,
  FACTORY_STICK_L_CAL: 0x603d,
  FACTORY_STICK_R_CAL: 0x6046,
  BODY_COLOR: 0x6050,
  USER_STICK_L_CAL: 0x8010,
  USER_STICK_R_CAL: 0x801b,
  USER_IMU_CAL: 0x8026,
} as const;

/** SPI読み出し1回あたりの最大バイト数 */
export const SPI_READ_MAX = 0x1d;

/** ユーザーキャリブレーションが書かれているときの印 */
export const USER_CAL_MAGIC = [0xb2, 0xa1] as const;

/** 振動なし（320Hz/160Hz、振幅0）。サブコマンド送信時の振動欄に入れる */
export const NEUTRAL_RUMBLE = [0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40] as const;

/** 標準フルレポートの周期（Bluetooth時）と、1レポートあたりのIMUサンプル数 */
export const FULL_REPORT_INTERVAL_MS = 15;
export const IMU_SAMPLES_PER_REPORT = 3;

export type ButtonName =
  | 'Y' | 'X' | 'B' | 'A' | 'SR(R)' | 'SL(R)' | 'R' | 'ZR'
  | 'Minus' | 'Plus' | 'RStick' | 'LStick' | 'Home' | 'Capture'
  | 'Down' | 'Up' | 'Right' | 'Left' | 'SR(L)' | 'SL(L)' | 'L' | 'ZL';

/**
 * 標準入力レポート（0x21/0x30）のボタン配置。
 * byte はレポートIDを除いたデータ上の位置（WebHIDの event.data の添字）。
 */
export const BUTTONS: ReadonlyArray<{ name: ButtonName; byte: 2 | 3 | 4; mask: number; side: 'R' | 'L' | 'shared' }> = [
  { name: 'Y', byte: 2, mask: 0x01, side: 'R' },
  { name: 'X', byte: 2, mask: 0x02, side: 'R' },
  { name: 'B', byte: 2, mask: 0x04, side: 'R' },
  { name: 'A', byte: 2, mask: 0x08, side: 'R' },
  { name: 'SR(R)', byte: 2, mask: 0x10, side: 'R' },
  { name: 'SL(R)', byte: 2, mask: 0x20, side: 'R' },
  { name: 'R', byte: 2, mask: 0x40, side: 'R' },
  { name: 'ZR', byte: 2, mask: 0x80, side: 'R' },
  { name: 'Minus', byte: 3, mask: 0x01, side: 'shared' },
  { name: 'Plus', byte: 3, mask: 0x02, side: 'shared' },
  { name: 'RStick', byte: 3, mask: 0x04, side: 'shared' },
  { name: 'LStick', byte: 3, mask: 0x08, side: 'shared' },
  { name: 'Home', byte: 3, mask: 0x10, side: 'shared' },
  { name: 'Capture', byte: 3, mask: 0x20, side: 'shared' },
  { name: 'Down', byte: 4, mask: 0x01, side: 'L' },
  { name: 'Up', byte: 4, mask: 0x02, side: 'L' },
  { name: 'Right', byte: 4, mask: 0x04, side: 'L' },
  { name: 'Left', byte: 4, mask: 0x08, side: 'L' },
  { name: 'SR(L)', byte: 4, mask: 0x10, side: 'L' },
  { name: 'SL(L)', byte: 4, mask: 0x20, side: 'L' },
  { name: 'L', byte: 4, mask: 0x40, side: 'L' },
  { name: 'ZL', byte: 4, mask: 0x80, side: 'L' },
];
