import type { Vec2, Vec3 } from './math';
import type { SwingState } from './types';
/** 角速度の大きさを 0..1 にする目安 [rad/s]。手首を強く振ると 15〜25 rad/s 程度 */
export declare const SWING_FULL_RAD_S = 20;
/** pointer（肩幅単位など）の速さを 0..1 にする目安 [単位/秒] */
export declare const SWING_FULL_POINTER = 6;
/**
 * 振りを見つける。速さが閾値を超えてから下がり始めた瞬間を「当たり」とする。
 * 角速度（Joy-Con・スマホ）でも、位置の変化（カメラ）でも同じ判定を使う。
 */
export declare class SwingDetector {
    private state;
    private prevPointer;
    private prevT;
    private peak;
    private peakDir;
    /** 連続して当たりにしないための休み [ms] */
    cooldownMs: number;
    private lastHit;
    /** 当たりのあと、いったん閾値を下回るまで次を探さない */
    private armed;
    reset(): void;
    update(input: {
        swingSpeed?: number;
        angularVelocity?: Vec3;
        pointer?: Vec2;
    }, now: number, threshold: number): SwingState;
}
