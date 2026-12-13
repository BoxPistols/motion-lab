import { type ButtonName } from './constants';
import { type ImuCalibration, type StickCalibration } from './protocol';
import type { HIDDeviceLike, HIDInputReportLike } from './JoyConDevice';
import { type Vec3 } from '../core/math';
export interface VirtualFaults {
    /** サブコマンド応答を捨てる確率（0..1）。再送処理の確認用 */
    dropRate: number;
    /** サブコマンド応答までの遅延 [ms] */
    latencyMs: number;
    /** ジャイロのノイズ [deg/s] と加速度のノイズ [G] */
    gyroNoise: number;
    accelNoise: number;
    /** 静止時にも出るジャイロのずれ [deg/s] */
    gyroBias: Vec3;
}
export declare const DEFAULT_FAULTS: VirtualFaults;
/** 仮想デバイスの工場キャリブレーション（あえて既定値からずらしておく） */
export declare const VIRTUAL_IMU_CAL: ImuCalibration;
export declare const VIRTUAL_STICK_CAL_L: StickCalibration;
export declare const VIRTUAL_STICK_CAL_R: StickCalibration;
type Motion = 'hold' | 'wobble' | 'circle';
/**
 * 実機のJoy-Conと同じバイト列を返す仮想HIDデバイス。
 * WebHIDの HIDDevice と同じ形（open / sendReport / inputreport イベント）を持つ。
 */
export declare class VirtualJoyCon implements HIDDeviceLike {
    readonly vendorId = 1406;
    readonly productId: number;
    readonly productName: string;
    readonly collections: HIDCollectionInfo[];
    opened: boolean;
    faults: VirtualFaults;
    /**
     * センサーの取り付けの向き（共通座標 → センサーの軸）。既定はそのまま。
     * 実機の Joy-Con (R) のように向きが違う場合を試すときに差し替える。
     */
    mount: (v: Vec3) => Vec3;
    motion: Motion;
    /** 内部状態（コントローラー側） */
    mode: number;
    imuEnabled: boolean;
    vibrationEnabled: boolean;
    playerLights: number;
    readonly spi: Uint8Array<ArrayBuffer>;
    readonly received: Array<{
        reportId: number;
        bytes: Uint8Array;
    }>;
    /** 操作する側の状態 */
    private pressed;
    private stick;
    private targetPose;
    private pose;
    private shakeUntil;
    private timer;
    private tick;
    private lastSimpleKey;
    private startedAt;
    private listeners;
    constructor(side?: 'L' | 'R');
    get side(): 'L' | 'R';
    addEventListener(_type: 'inputreport', listener: (e: Event & HIDInputReportLike) => void): void;
    removeEventListener(_type: 'inputreport', listener: (e: Event & HIDInputReportLike) => void): void;
    open(): Promise<void>;
    close(): Promise<void>;
    sendReport(reportId: number, data: BufferSource): Promise<void>;
    setButton(name: ButtonName, down: boolean): void;
    isPressed(name: ButtonName): boolean;
    setStick(x: number, y: number): void;
    /** 姿勢を度で指定（roll: x軸, pitch: y軸, yaw: z軸） */
    setPose(rollDeg: number, pitchDeg: number, yawDeg?: number): void;
    setMotion(m: Motion): void;
    shake(ms?: number): void;
    private dispatch;
    private stickBytes;
    private header;
    private handleSubcommand;
    private emitSimple;
    private nextPose;
    private loop;
}
export {};
