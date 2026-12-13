/**
 * Joy-Con / Switch系コントローラーのHIDプロトコル定数。
 * 出典: dekuNukem/Nintendo_Switch_Reverse_Engineering（コミュニティの解析資料）。
 * 公式仕様ではないため、値は実機で検証しながら扱う。
 */
export declare const NINTENDO_VENDOR_ID = 1406;
export declare const PRODUCT_ID: {
    readonly JOYCON_L: 8198;
    readonly JOYCON_R: 8199;
    readonly PRO_CONTROLLER: 8201;
    readonly CHARGING_GRIP: 8206;
};
export type ControllerKind = 'joycon-left' | 'joycon-right' | 'pro' | 'unknown';
export declare function kindFromProductId(productId: number): ControllerKind;
export declare const KIND_LABEL: Record<ControllerKind, string>;
/** ホスト → コントローラー */
export declare const OUTPUT_REPORT: {
    /** 振動データ + サブコマンド */
    readonly RUMBLE_AND_SUBCOMMAND: 1;
    /** 振動データのみ */
    readonly RUMBLE_ONLY: 16;
};
/** WebHIDに渡す出力レポートの長さ（レポートIDを除く） */
export declare const OUTPUT_REPORT_LENGTH = 48;
/** コントローラー → ホスト */
export declare const INPUT_REPORT: {
    readonly SUBCOMMAND_REPLY: 33;
    readonly FULL: 48;
    readonly NFC_IR: 49;
    readonly SIMPLE_HID: 63;
};
export declare const INPUT_REPORT_LABEL: Record<number, string>;
export declare const SUBCOMMAND: {
    readonly REQUEST_DEVICE_INFO: 2;
    readonly SET_INPUT_REPORT_MODE: 3;
    readonly SPI_FLASH_READ: 16;
    readonly SET_PLAYER_LIGHTS: 48;
    readonly SET_HOME_LIGHT: 56;
    readonly ENABLE_IMU: 64;
    readonly SET_IMU_SENSITIVITY: 65;
    readonly ENABLE_VIBRATION: 72;
};
export declare const SUBCOMMAND_LABEL: Record<number, string>;
/** SPIフラッシュのアドレス */
export declare const SPI: {
    readonly SERIAL_NUMBER: 24576;
    readonly FACTORY_IMU_CAL: 24608;
    readonly FACTORY_STICK_L_CAL: 24637;
    readonly FACTORY_STICK_R_CAL: 24646;
    readonly BODY_COLOR: 24656;
    readonly USER_STICK_L_CAL: 32784;
    readonly USER_STICK_R_CAL: 32795;
    readonly USER_IMU_CAL: 32806;
};
/** SPI読み出し1回あたりの最大バイト数 */
export declare const SPI_READ_MAX = 29;
/** ユーザーキャリブレーションが書かれているときの印 */
export declare const USER_CAL_MAGIC: readonly [178, 161];
/** 振動なし（320Hz/160Hz、振幅0）。サブコマンド送信時の振動欄に入れる */
export declare const NEUTRAL_RUMBLE: readonly [0, 1, 64, 64, 0, 1, 64, 64];
/** 標準フルレポートの周期（Bluetooth時）と、1レポートあたりのIMUサンプル数 */
export declare const FULL_REPORT_INTERVAL_MS = 15;
export declare const IMU_SAMPLES_PER_REPORT = 3;
export type ButtonName = 'Y' | 'X' | 'B' | 'A' | 'SR(R)' | 'SL(R)' | 'R' | 'ZR' | 'Minus' | 'Plus' | 'RStick' | 'LStick' | 'Home' | 'Capture' | 'Down' | 'Up' | 'Right' | 'Left' | 'SR(L)' | 'SL(L)' | 'L' | 'ZL';
/**
 * 標準入力レポート（0x21/0x30）のボタン配置。
 * byte はレポートIDを除いたデータ上の位置（WebHIDの event.data の添字）。
 */
export declare const BUTTONS: ReadonlyArray<{
    name: ButtonName;
    byte: 2 | 3 | 4;
    mask: number;
    side: 'R' | 'L' | 'shared';
}>;
