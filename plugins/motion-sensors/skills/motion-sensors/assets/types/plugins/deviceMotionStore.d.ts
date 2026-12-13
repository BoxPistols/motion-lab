/**
 * スマホの DeviceOrientation / DeviceMotion をまとめて持つ。
 * iOS 13以降はユーザー操作の中で requestPermission() を呼ぶ必要がある。
 */
export type PermissionState = 'idle' | 'granted' | 'denied' | 'unsupported' | 'insecure';
export interface OrientationReading {
    alpha: number | null;
    beta: number | null;
    gamma: number | null;
    absolute: boolean;
}
export interface MotionReading {
    accel: [number, number, number] | null;
    accelG: [number, number, number] | null;
    rotationRate: [number, number, number] | null;
    interval: number;
}
declare class PhoneSensors {
    state: PermissionState;
    orientation: OrientationReading;
    motion: MotionReading;
    orientationEvents: number;
    motionEvents: number;
    lastEventAt: number;
    version: number;
    error: string;
    private listening;
    private listeners;
    subscribe: (fn: () => void) => () => void;
    getVersion: () => number;
    private changed;
    get supported(): boolean;
    get needsPermission(): boolean;
    /** ボタンのクリックなど、ユーザー操作の中で呼ぶ */
    request(): Promise<"denied" | "granted" | "insecure" | "unsupported">;
    private listen;
    /** 最後のイベントから1秒以内なら「動いている」 */
    get live(): boolean;
}
export declare const phoneSensors: PhoneSensors;
export type { PhoneSensors };
/** 画面の回転角（0/90/180/270） */
export declare function screenAngle(): number;
/**
 * beta/gamma を「画面から見た傾き」（x: 右, y: 下）に直す。単位は度。
 * 端末を寝かせて持ち、下がった側へボールが転がる向き。
 */
export declare function phoneTiltScreen(beta: number, gamma: number, angle?: number): {
    x: number;
    y: number;
};
