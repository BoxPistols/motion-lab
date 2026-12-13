import type { SensorPlugin } from '../core/types';
/**
 * この端末（スマホ・タブレット）のセンサー。DeviceOrientation / DeviceMotion。
 * 決定ボタンは、data-tap-surface 属性を付けた要素へのタップ。
 */
export declare function deviceMotionPlugin(): SensorPlugin;
