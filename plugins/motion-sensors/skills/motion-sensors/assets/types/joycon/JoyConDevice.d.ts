import { type ControllerKind } from './constants';
import { type DeviceInfo, type ImuCalibration, type ImuSample, type ParsedReport, type StandardHeader, type StickCalibration } from './protocol';
import { ReportRateMeter, StillAccelMeter } from '../core/diagnostics';
import { GyroBiasEstimator, MadgwickFilter, type GyroBiasAutoOptions } from '../core/filters';
import type { Vec3 } from '../core/math';
import { RingBuffer } from '../core/RingBuffer';
/** 実機の HIDDevice と仮想デバイスの共通部分 */
export interface HIDInputReportLike {
    reportId: number;
    data: DataView;
}
export interface HIDDeviceLike {
    readonly opened: boolean;
    readonly vendorId: number;
    readonly productId: number;
    readonly productName: string;
    readonly collections?: readonly HIDCollectionInfo[];
    open(): Promise<void>;
    close(): Promise<void>;
    sendReport(reportId: number, data: BufferSource): Promise<void>;
    addEventListener(type: 'inputreport', listener: (e: Event & HIDInputReportLike) => void): void;
    removeEventListener(type: 'inputreport', listener: (e: Event & HIDInputReportLike) => void): void;
}
export interface RawReportEntry {
    t: number;
    reportId: number;
    bytes: Uint8Array;
}
export type LogLevel = 'out' | 'in' | 'info' | 'warn' | 'error';
export interface CommandLogEntry {
    t: number;
    level: LogLevel;
    message: string;
    bytes?: Uint8Array;
}
export interface SubcommandResult {
    subcommand: number;
    ack: number;
    ok: boolean;
    reply: Uint8Array;
    roundTripMs: number;
    attempts: number;
}
export interface InitStepResult {
    key: string;
    label: string;
    ok: boolean;
    detail: string;
    ms: number;
}
/** センサーの軸 → Motion Labの共通座標（x: 右, y: 前, z: 上）への並べ替えと符号 */
export interface AxisMap {
    order: [0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2];
    sign: [1 | -1, 1 | -1, 1 | -1];
}
export declare const IDENTITY_AXIS_MAP: AxisMap;
export declare const applyAxisMap: (v: Vec3, m: AxisMap) => Vec3;
export interface ImuHistoryEntry {
    t: number;
    ax: number;
    ay: number;
    az: number;
    gx: number;
    gy: number;
    gz: number;
}
export type SubcommandError = Error & {
    subcommand: number;
};
/** 1サンプルの時間幅 [秒]。1回の報告に、5msおきの3サンプルが載る */
export declare const IMU_SAMPLE_DT: number;
export interface JoyConDeviceOptions {
    virtual?: boolean;
    /**
     * ジャイロのゼロ点を、止めている間に測り続けるか。既定は true。
     * 細かい決まりを変えるときはオブジェクトで渡す。false なら gyroBias.start() で測ったときだけ変わる
     */
    autoGyroBias?: boolean | GyroBiasAutoOptions;
}
export declare class JoyConDevice {
    readonly id: string;
    readonly hid: HIDDeviceLike;
    readonly kind: ControllerKind;
    readonly virtual: boolean;
    readonly connectedAt: number;
    /** UIが再描画すべき変化があるたびに増える */
    version: number;
    closed: boolean;
    readonly rawLog: RingBuffer<RawReportEntry>;
    readonly cmdLog: RingBuffer<CommandLogEntry>;
    readonly imuHistory: RingBuffer<ImuHistoryEntry>;
    stats: {
        total: number;
        byId: Record<number, number>;
        hz: number;
        firstAt: number;
        lastAt: number;
    };
    latest: ParsedReport | null;
    latestStandard: StandardHeader | null;
    lastSimple: {
        buttonBytes: [number, number];
        hat: number;
    } | null;
    deviceInfo: DeviceInfo | null;
    stickCal: {
        L: StickCalibration | null;
        R: StickCalibration | null;
        source: 'factory' | 'user' | 'none';
    };
    imuCal: ImuCalibration | null;
    imuCalSource: 'factory' | 'user' | 'none';
    initResults: InitStepResult[];
    /** IMU処理 */
    readonly filter: MadgwickFilter;
    readonly gyroBias: GyroBiasEstimator;
    private readonly tiltAligner;
    axisMap: AxisMap;
    imuLatest: ImuSample | null;
    /** バイアス補正・軸変換後の値 */
    imuCorrected: ImuSample | null;
    imuSampleCount: number;
    /**
     * 姿勢の計算に使う1サンプルの時間幅を、センサーの間隔（IMU_SAMPLE_DT）で固定するか。既定は true。
     * false にすると、報告が届いた時刻の間隔から求める（以前の動き）。画面の処理が重いと報告がまとめて届き、
     * 速く回している間のサンプルに違う時間幅が掛かって、振るたびに向きがずれていく
     */
    fixedSampleTime: boolean;
    /** 0x30 の報告の届き方（2秒ごと） */
    readonly reportRate: ReportRateMeter;
    /** 止まっているときの加速度の大きさ（換算の誤りを見つけるため） */
    readonly stillAccel: StillAccelMeter;
    private accelWarned;
    /** 0x30のレポートが届いているのにIMUの生値がすべて0のとき、IMUを有効にし直した回数 */
    imuReenableCount: number;
    private imuZeroSince;
    private imuReenableAt;
    private imuReenabling;
    private imuWatch;
    private counter;
    private queue;
    private pending;
    private hzWindow;
    private lastFullAt;
    private readonly sampleClock;
    private listeners;
    private imuSampleListeners;
    private reportListeners;
    private readonly onInput;
    constructor(hid: HIDDeviceLike, opts?: JoyConDeviceOptions);
    get label(): string;
    /** Lのスティックを持つか（Joy-Con Rには無い） */
    get hasLeftStick(): boolean;
    get hasRightStick(): boolean;
    /**
     * IMUの1サンプルごとに呼ぶ。t は、報告が届いた時刻のばらつきをならし、5msおきのサンプルの時刻に割り戻したもの [ms]。
     * accel [G] と gyroDeg [deg/s] は共通座標で、ゼロ点を引いたあと。記録や、左右の位置の判定（LateralAim）に使う
     */
    onImuSample(fn: (t: number, accel: Vec3, gyroDeg: Vec3) => void): () => void;
    subscribe(fn: () => void): () => boolean;
    onReport(fn: (r: ParsedReport, d: JoyConDevice) => void): () => boolean;
    private changed;
    log(level: LogLevel, message: string, bytes?: Uint8Array): void;
    open(): Promise<void>;
    close(): Promise<void>;
    /** OS側で切断されたとき */
    markDisconnected(): void;
    private handleReport;
    private processImu;
    private warnAccel;
    /**
     * IMUが止まっていたら有効にし直す。
     * 実機では、初期化でACKが返っても、0x30のレポートのIMUの値がすべて0のままになることがある
     * （MacでOSやブラウザのゲームパッドの機能が同じJoy-Conを扱い、あとから止める場合も含む）。
     * 0が続いたら0x40 01を送り直す。送りすぎないよう、1秒に1回まで
     */
    private watchImu;
    /** スティックを -1..1 で返す */
    sticks(): {
        left: {
            x: number;
            y: number;
        };
        right: {
            x: number;
            y: number;
        };
    } | null;
    /**
     * サブコマンドを送り、0x21の応答を待つ。
     * 1つずつ順に送る（同じIDの応答を取り違えないため）。
     */
    sendSubcommand(subcommand: number, args?: ArrayLike<number>, opts?: {
        timeoutMs?: number;
        retries?: number;
        quiet?: boolean;
    }): Promise<SubcommandResult>;
    private sendSubcommandNow;
    readSpi(address: number, length: number): Promise<Uint8Array>;
    requestDeviceInfo(): Promise<DeviceInfo>;
    setInputMode(mode: number): Promise<SubcommandResult>;
    enableImu(on?: boolean): Promise<SubcommandResult>;
    enableVibration(on?: boolean): Promise<SubcommandResult>;
    /** 下位4bit: 点灯、上位4bit: 点滅 */
    setPlayerLights(mask: number): Promise<SubcommandResult>;
    rumble(highHz?: number, lowHz?: number, amp?: number, durationMs?: number): Promise<void>;
    readCalibration(): Promise<{
        stick: {
            L: StickCalibration | null;
            R: StickCalibration | null;
            source: 'factory' | 'user' | 'none';
        };
        imu: ImuCalibration | null;
    }>;
    /**
     * 標準的な初期化手順。各手順の成否を記録し、失敗しても次へ進む。
     * Stage 3 の画面で1手順ずつ確かめられるよう、結果を配列で返す。
     */
    initialize(playerIndex?: number): Promise<InitStepResult[]>;
    private expectAck;
    /** ログ用: 生レポートをJSONにする */
    exportRawLog(): {
        device: {
            productName: string;
            vendorId: number;
            productId: number;
            kind: ControllerKind;
            virtual: boolean;
            deviceInfo: DeviceInfo | null;
            stickCal: {
                L: StickCalibration | null;
                R: StickCalibration | null;
                source: 'factory' | 'user' | 'none';
            };
            imuCal: ImuCalibration | null;
        };
        exportedAt: string;
        reports: {
            t: number;
            id: number;
            hex: string;
        }[];
    };
}
