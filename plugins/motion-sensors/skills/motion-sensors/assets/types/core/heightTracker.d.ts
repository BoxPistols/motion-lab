import type { Vec3 } from './math';
export declare class HeightTracker {
    private height;
    private velocity;
    private moved;
    private calm;
    private gravity;
    get heightCm(): number;
    /** いまの高さを0にする */
    recenter(): void;
    reset(): void;
    /** up は本体から見た上の向き（長さ1）、speed は角速度の大きさ [度/秒] */
    push(accel: Vec3, up: Vec3, speed: number, dt: number): void;
    private limit;
}
