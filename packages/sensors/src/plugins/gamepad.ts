import type { SensorPlugin, SensorProvider } from '../core/types';

type Actuator = { playEffect?: (type: string, params: object) => Promise<unknown> };

function padSource(index: number): SensorPlugin {
  const get = () => (typeof navigator !== 'undefined' ? navigator.getGamepads?.()[index] ?? null : null);
  return {
    id: `gamepad-${index}`,
    kind: 'gamepad',
    get label() {
      return `Gamepad ${index + 1}: ${(get()?.id ?? '').slice(0, 36)}`;
    },
    capabilities: ['tilt', 'stick', 'buttons', 'rumble'],
    priority: 20,
    isSupported: () => ({ ok: typeof navigator !== 'undefined' && 'getGamepads' in navigator }),
    isAvailable: () => !!get()?.connected,
    status: () => ({ status: get() ? 'connected' : 'idle' }),
    describe: () => '左スティックで傾き、A(0)で決定、B(1)でキャンセル、Start(9)でメニュー',
    read() {
      const gp = get();
      if (!gp) return null;
      const stick = { x: gp.axes[0] ?? 0, y: gp.axes[1] ?? 0 };
      const b = (i: number) => !!gp.buttons[i]?.pressed;
      return { tilt: stick, stick, buttons: { primary: b(0), secondary: b(1), tertiary: b(2), menu: b(9) } };
    },
    feedback(strength, ms) {
      const act = (get() as (Gamepad & { vibrationActuator?: Actuator }) | null)?.vibrationActuator;
      void act?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength })?.catch(() => undefined);
    },
  };
}

/** つながっているGamepadをすべて出す（Gamepad API） */
export function gamepadProvider(): SensorProvider {
  const cache = new Map<number, SensorPlugin>();
  return {
    id: 'gamepads',
    sources() {
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
      const out: SensorPlugin[] = [];
      for (const gp of pads) {
        if (!gp) continue;
        if (!cache.has(gp.index)) cache.set(gp.index, padSource(gp.index));
        out.push(cache.get(gp.index)!);
      }
      return out;
    },
    subscribe(fn) {
      if (typeof window === 'undefined') return () => undefined;
      window.addEventListener('gamepadconnected', fn);
      window.addEventListener('gamepaddisconnected', fn);
      return () => {
        window.removeEventListener('gamepadconnected', fn);
        window.removeEventListener('gamepaddisconnected', fn);
      };
    },
  };
}
