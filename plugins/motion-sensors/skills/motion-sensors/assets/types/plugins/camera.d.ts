import { type Vec2 } from '../core/math';
import type { SensorPlugin, SensorReading } from '../core/types';
/**
 * ウェブカメラ + MediaPipe Pose Landmarker。
 * 肩・手首の位置から、手の位置（pointer）・傾き（tilt）・振り（swing）を出す。
 * 映像は端末の中だけで処理し、外へ送らない。
 */
export interface PoseLandmark {
    x: number;
    y: number;
    z?: number;
    visibility?: number;
}
export declare const POSE: {
    readonly NOSE: 0;
    readonly L_SHOULDER: 11;
    readonly R_SHOULDER: 12;
    readonly L_ELBOW: 13;
    readonly R_ELBOW: 14;
    readonly L_WRIST: 15;
    readonly R_WRIST: 16;
};
export interface PoseMapOptions {
    /** どちらの手で操作するか（本人から見て） */
    hand: 'right' | 'left';
    /** 基準から何肩幅動かすと 1 になるか */
    reach: number;
    /** 映像の 横/縦（正規化座標の縦横の尺度をそろえる） */
    aspect: number;
}
export declare const DEFAULT_POSE_MAP: PoseMapOptions;
/** 手を胸の前に構えたときの位置（肩の中点から、肩幅単位） */
export declare const DEFAULT_NEUTRAL: (hand: 'right' | 'left') => Vec2;
/**
 * 骨格から、肩の中点を原点・肩幅を1とした手首の位置を出す。鏡写し（本人が右へ動かすと +x）。
 * 見えていなければ null。
 */
export declare function wristRelative(lms: PoseLandmark[], opts?: PoseMapOptions): {
    rel: Vec2;
    confidence: number;
} | null;
/** 骨格 → SensorReading（純粋な関数。テストと仮想カメラで使う） */
export declare function poseToReading(lms: PoseLandmark[], neutral: Vec2 | null, opts?: PoseMapOptions): SensorReading | null;
/** 肩幅単位の位置から、仮想カメラ用の骨格を作る */
export declare function syntheticPose(wrist: Vec2, opts?: {
    hand?: 'right' | 'left';
    aspect?: number;
    raiseBoth?: boolean;
}): PoseLandmark[];
interface VisionModule {
    FilesetResolver: {
        forVisionTasks(base: string): Promise<unknown>;
    };
    PoseLandmarker: {
        createFromOptions(files: unknown, opts: object): Promise<{
            detectForVideo(v: HTMLVideoElement, t: number): {
                landmarks: PoseLandmark[][];
            };
            close(): void;
        }>;
    };
}
export interface CameraPluginOptions extends Partial<PoseMapOptions> {
    model?: 'lite' | 'full';
    /** MediaPipe の読み込みを差し替える（npm の @mediapipe/tasks-vision を使うときなど） */
    loadVision?: () => Promise<VisionModule>;
    wasmBase?: string;
    modelUrl?: string;
    /** 自分で用意した video 要素を使う（映像を画面に出したいとき） */
    video?: HTMLVideoElement;
}
export type CameraPlugin = SensorPlugin & {
    readonly video: HTMLVideoElement | null;
    readonly landmarks: PoseLandmark[] | null;
    readonly fps: number;
    readonly simulated: boolean;
    options: PoseMapOptions;
    /** カメラ無しで動かす（骨格を pushLandmarks で入れる） */
    simulate(): void;
    pushLandmarks(lms: PoseLandmark[] | null): void;
};
export declare function cameraPlugin(opts?: CameraPluginOptions): CameraPlugin;
export {};
