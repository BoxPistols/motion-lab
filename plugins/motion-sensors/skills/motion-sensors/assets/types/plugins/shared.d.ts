import { type Quat, type Vec3 } from '../core/math';
/** setNeutral で覚えておく値（基準姿勢での重力の向き） */
export declare const orientationToNeutral: (q: Quat) => Vec3;
