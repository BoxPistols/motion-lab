import { type ButtonName } from './constants';
export declare function toBytes(data: DataView | ArrayBuffer | Uint8Array | ArrayLike<number>): Uint8Array;
export declare function hex(bytes: ArrayLike<number>, sep?: string): string;
export declare function hexByte(n: number): string;
/** "30 a1 0x8e ..." のような文字列をバイト列にする。区切りは空白・カンマ・コロン */
export declare function parseHex(text: string): Uint8Array;
/**
 * 出力レポート0x01（振動 + サブコマンド）のデータ部を作る。
 * WebHIDでは sendReport(0x01, data) と呼び、data にレポートIDは含めない。
 * 長さは48バイトに揃える（Windowsは出力レポートの長さが合わないと送れないため）。
 */
export declare function buildSubcommandReport(counter: number, subcommand: number, args?: ArrayLike<number>, rumble?: ArrayLike<number>): Uint8Array;
/** 出力レポート0x10（振動のみ）のデータ部 */
export declare function buildRumbleReport(counter: number, rumble: ArrayLike<number>): Uint8Array;
export declare function spiReadArgs(address: number, length: number): number[];
/**
 * 振動データ（片側4バイト）を周波数と振幅から作る。
 * highHz: 81.75〜1252Hz, lowHz: 40.875〜626Hz, amp: 0〜1
 */
export declare function encodeRumble(highHz: number, lowHz: number, amp: number): number[];
export interface StickRaw {
    x: number;
    y: number;
}
export interface ImuRawSample {
    accel: [number, number, number];
    gyro: [number, number, number];
}
export interface StandardHeader {
    timer: number;
    /** 0(空)〜8(満)。2刻み */
    batteryLevel: number;
    charging: boolean;
    /** 下位4bit: 接続情報 */
    connectionInfo: number;
    buttonBytes: [number, number, number];
    buttons: Record<ButtonName, boolean>;
    leftStick: StickRaw;
    rightStick: StickRaw;
    vibratorReport: number;
}
export type ParsedReport = ({
    type: 'full';
    reportId: 0x30 | 0x31;
    imu: ImuRawSample[];
} & StandardHeader) | ({
    type: 'subcommand-reply';
    reportId: 0x21;
    ack: number;
    subcommand: number;
    reply: Uint8Array;
} & StandardHeader) | {
    type: 'simple';
    reportId: 0x3f;
    buttonBytes: [number, number];
    hat: number;
} | {
    type: 'unknown';
    reportId: number;
    length: number;
};
export declare function parseStick(b0: number, b1: number, b2: number): StickRaw;
export declare function parseButtons(b2: number, b3: number, b4: number): Record<ButtonName, boolean>;
export declare function parseImu(d: Uint8Array, offset?: number): ImuRawSample[];
/**
 * 入力レポートを解釈する。
 * @param reportId WebHIDの event.reportId
 * @param data WebHIDの event.data（レポートIDを含まない）
 */
export declare function parseInputReport(reportId: number, data: DataView | Uint8Array | ArrayLike<number>): ParsedReport;
/** ACKの上位bitが立っていれば成功 */
export declare const isAck: (ack: number) => boolean;
export interface DeviceInfo {
    firmware: string;
    type: number;
    typeLabel: string;
    mac: string;
    useSpiColors: boolean;
}
export declare function parseDeviceInfo(reply: Uint8Array): DeviceInfo;
export interface SpiReadReply {
    address: number;
    length: number;
    data: Uint8Array;
}
export declare function parseSpiReadReply(reply: Uint8Array): SpiReadReply;
export interface StickCalibration {
    xCenter: number;
    yCenter: number;
    /** 中心から上（正方向）への幅 */
    xMax: number;
    yMax: number;
    /** 中心から下（負方向）への幅 */
    xMin: number;
    yMin: number;
}
export declare const DEFAULT_STICK_CAL: StickCalibration;
/** 9バイトを12bit値6つに分解する */
export declare function unpack12bit9(s: ArrayLike<number>): number[];
/** 12bit値6つを9バイトに詰める（仮想デバイスとテスト用） */
export declare function pack12bit9(v: number[]): number[];
/**
 * スティックのキャリブレーション（9バイト）を読む。
 * 左右で並び順が違うことに注意。
 */
export declare function decodeStickCalibration(s: ArrayLike<number>, side: 'L' | 'R'): StickCalibration | null;
export declare function encodeStickCalibration(c: StickCalibration, side: 'L' | 'R'): number[];
/** 生値（0..4095）を -1..1 に直す。上方向が +y */
export declare function applyStickCalibration(raw: StickRaw, cal: StickCalibration): {
    x: number;
    y: number;
};
export interface ImuCalibration {
    accelOrigin: [number, number, number];
    accelSensitivity: [number, number, number];
    gyroOrigin: [number, number, number];
    gyroSensitivity: [number, number, number];
}
export declare const DEFAULT_IMU_CAL: ImuCalibration;
/** IMUキャリブレーション（24バイト = int16 × 12） */
export declare function decodeImuCalibration(s: ArrayLike<number>): ImuCalibration | null;
export declare function encodeImuCalibration(c: ImuCalibration): number[];
export interface ImuSample {
    /** 加速度 [G] */
    accel: [number, number, number];
    /** 角速度 [deg/s] */
    gyro: [number, number, number];
}
/** 生のIMU値を G と deg/s に直す */
export declare function convertImu(raw: ImuRawSample, cal?: ImuCalibration): ImuSample;
/** G と deg/s から生値に戻す（仮想デバイス用） */
export declare function encodeImuRaw(s: ImuSample, cal?: ImuCalibration): ImuRawSample;
