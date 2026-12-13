import type { Buttons, SensorPlugin } from '../core/types';

export interface KeyboardOptions {
  /** ボタンごとのキー（KeyboardEvent.code） */
  keys?: Partial<Record<keyof Buttons | 'left' | 'right' | 'up' | 'down', string[]>>;
  target?: EventTarget;
}

const DEFAULT_KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  primary: ['Space', 'Enter'],
  secondary: ['ShiftLeft', 'ShiftRight', 'Escape'],
  tertiary: ['KeyE'],
  menu: ['KeyP', 'Tab'],
};

/** キーボード。どの環境でも使える最後の手段として、優先度は最も低い */
export function keyboardPlugin(opts: KeyboardOptions = {}): SensorPlugin & { dispose(): void } {
  const keys = { ...DEFAULT_KEYS, ...opts.keys };
  const down = new Set<string>();
  const target = opts.target ?? (typeof window !== 'undefined' ? window : undefined);
  const onDown = (e: Event) => {
    const k = e as KeyboardEvent;
    const tag = (k.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    down.add(k.code);
  };
  const onUp = (e: Event) => down.delete((e as KeyboardEvent).code);
  const onBlur = () => down.clear();
  target?.addEventListener('keydown', onDown);
  target?.addEventListener('keyup', onUp);
  target?.addEventListener('blur', onBlur);
  const any = (list: string[]) => list.some((c) => down.has(c));

  return {
    id: 'keyboard',
    kind: 'keyboard',
    label: 'キーボード',
    capabilities: ['tilt', 'stick', 'buttons'],
    priority: 0,
    isSupported: () => ({ ok: !!target }),
    isAvailable: () => !!target,
    status: () => ({ status: 'connected' }),
    describe: () => '矢印キー / WASD で傾き、Space で決定、Shift でキャンセル',
    read() {
      const v = { x: (any(keys.right) ? 1 : 0) - (any(keys.left) ? 1 : 0), y: (any(keys.down) ? 1 : 0) - (any(keys.up) ? 1 : 0) };
      return {
        tilt: v,
        stick: v,
        buttons: { primary: any(keys.primary), secondary: any(keys.secondary), tertiary: any(keys.tertiary), menu: any(keys.menu) },
      };
    },
    dispose() {
      target?.removeEventListener('keydown', onDown);
      target?.removeEventListener('keyup', onUp);
      target?.removeEventListener('blur', onBlur);
    },
  };
}
