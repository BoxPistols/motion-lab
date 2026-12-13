import type { SensorProvider } from '../core/types';
import { type JoyConHub } from '../joycon/hub';
export interface JoyConProviderOptions {
    hub?: JoyConHub;
    /** 傾きをIMUから出すか、スティックから出すか */
    tilt?: 'imu' | 'stick';
}
/**
 * WebHIDでつないだJoy-Con（仮想を含む）を、1台ずつソースとして出す。
 * 接続は joyConHub.request()（ユーザー操作の中で呼ぶ）か addVirtual()。
 */
export declare function joyconProvider(opts?: JoyConProviderOptions): SensorProvider & {
    options: Required<JoyConProviderOptions>;
};
