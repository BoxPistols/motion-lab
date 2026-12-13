import { orientationToNeutral } from './shared';
import { tiltFromOrientation } from '../core/orientation';
import type { Vec3 } from '../core/math';
import type { SensorPlugin, SensorProvider } from '../core/types';
import type { JoyConDevice } from '../joycon/JoyConDevice';
import { type JoyConHub, joyConHub } from '../joycon/hub';

export interface JoyConProviderOptions {
  hub?: JoyConHub;
  /** 傾きをIMUから出すか、スティックから出すか */
  tilt?: 'imu' | 'stick';
}

/**
 * WebHIDでつないだJoy-Con（仮想を含む）を、1台ずつソースとして出す。
 * 接続は joyConHub.request()（ユーザー操作の中で呼ぶ）か addVirtual()。
 */
export function joyconProvider(opts: JoyConProviderOptions = {}): SensorProvider & { options: Required<JoyConProviderOptions> } {
  const options = { hub: opts.hub ?? joyConHub, tilt: opts.tilt ?? 'imu' } as Required<JoyConProviderOptions>;
  const cache = new WeakMap<JoyConDevice, SensorPlugin>();
  // 水平の基準は、登録したときの軸の並べ替えでの値。並べ替えが変わったら使わない
  const neutral = new WeakMap<JoyConDevice, { g: Vec3; axis: string }>();
  const neutralOf = (d: JoyConDevice) => {
    const n = neutral.get(d);
    return n && n.axis === JSON.stringify(d.axisMap) ? n.g : null;
  };

  const make = (d: JoyConDevice): SensorPlugin => ({
    id: d.id,
    kind: d.virtual ? 'virtual' : 'joycon',
    label: d.label,
    capabilities: ['tilt', 'stick', 'buttons', 'orientation', 'angularVelocity', 'acceleration', 'swing', 'rumble'],
    priority: 50,
    isSupported: () => ({ ok: true }),
    isAvailable: () => !d.closed,
    status: () => ({ status: d.closed ? 'idle' : 'connected' }),
    subscribe: (fn) => d.subscribe(fn),
    describe: () =>
      options.tilt === 'imu'
        ? 'ボタン面を上にして平らに持ち、傾ける。A/→/R/ZR/L/ZL で決定、B/↓ でキャンセル、+/− でメニュー'
        : 'スティックで傾き。A/→/R/ZR/L/ZL で決定',
    read({ settings }) {
      const s = d.latestStandard;
      if (!s) return null;
      const b = s.buttons;
      const buttons = {
        primary: b.A || b.Right || b.R || b.ZR || b.L || b.ZL,
        secondary: b.B || b.Down,
        tertiary: b.X || b.Up || b.Y || b.Left,
        menu: b.Plus || b.Minus,
      };
      const st = d.sticks();
      const sv = d.hasLeftStick ? st?.left : st?.right;
      const stick = { x: sv?.x ?? 0, y: -(sv?.y ?? 0) };
      const c = d.imuCorrected;
      if (!c) return { tilt: stick, stick, buttons };
      return {
        tilt: options.tilt === 'stick' ? stick : tiltFromOrientation(d.filter.q, neutralOf(d), settings.maxTiltDeg),
        stick,
        buttons,
        orientation: d.filter.q,
        angularVelocity: c.gyro.map((v) => (v * Math.PI) / 180) as Vec3,
        acceleration: c.accel,
      };
    },
    setNeutral() {
      if (d.imuCorrected) neutral.set(d, { g: orientationToNeutral(d.filter.q), axis: JSON.stringify(d.axisMap) });
    },
    hasNeutral: () => neutralOf(d) !== null,
    feedback(strength, ms) {
      if (!d.closed) void d.rumble(160, 320, strength, ms).catch(() => undefined);
    },
  });

  return {
    id: 'joycon',
    options,
    sources() {
      return options.hub.devices
        .filter((d) => !d.closed)
        .map((d) => {
          let p = cache.get(d);
          if (!p) {
            p = make(d);
            cache.set(d, p);
          }
          return p;
        });
    },
    subscribe: (fn) => options.hub.subscribe(fn),
  };
}
