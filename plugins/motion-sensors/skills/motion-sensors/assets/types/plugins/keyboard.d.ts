import type { Buttons, SensorPlugin } from '../core/types';
export interface KeyboardOptions {
    /** ボタンごとのキー（KeyboardEvent.code） */
    keys?: Partial<Record<keyof Buttons | 'left' | 'right' | 'up' | 'down', string[]>>;
    target?: EventTarget;
}
/** キーボード。どの環境でも使える最後の手段として、優先度は最も低い */
export declare function keyboardPlugin(opts?: KeyboardOptions): SensorPlugin & {
    dispose(): void;
};
