import { JoyConDevice, type HIDDeviceLike, type JoyConDeviceOptions } from './JoyConDevice';
import { RingBuffer } from '../core/RingBuffer';
export interface HubEvent {
    t: number;
    level: 'info' | 'warn' | 'error';
    message: string;
}
export type HidSupport = {
    ok: true;
} | {
    ok: false;
    reason: 'insecure' | 'no-webhid' | 'iframe';
    message: string;
};
export declare function detectHidSupport(): HidSupport;
/**
 * 接続中のJoy-Conをまとめて持つ。画面を移動しても接続を保つため、モジュールに1つだけ置く。
 */
declare class JoyConHub {
    devices: JoyConDevice[];
    readonly events: RingBuffer<HubEvent>;
    version: number;
    private listeners;
    private addedListeners;
    private watching;
    /** デバイスを開いたとき（実機・仮想とも）に呼ばれる */
    onDeviceAdded(fn: (d: JoyConDevice) => void): () => void;
    subscribe: (fn: () => void) => () => void;
    getVersion: () => number;
    private changed;
    log(level: HubEvent['level'], message: string): void;
    /** navigator.hid の接続・切断を監視する */
    watch(): void;
    /** デバイス選択ダイアログを出す（ユーザー操作の中で呼ぶこと） */
    request(): Promise<JoyConDevice[]>;
    /** 以前に許可したデバイスを開き直す */
    restore(): Promise<JoyConDevice[]>;
    add(hid: HIDDeviceLike, opts?: JoyConDeviceOptions): Promise<JoyConDevice | null>;
    addVirtual(side: 'L' | 'R'): Promise<JoyConDevice | null>;
    remove(d: JoyConDevice): Promise<void>;
}
export { JoyConHub };
/** 画面をまたいで共有する既定のハブ */
export declare const joyConHub: JoyConHub;
