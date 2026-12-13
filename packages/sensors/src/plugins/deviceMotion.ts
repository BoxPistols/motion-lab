import { DEG, type Vec2 } from '../core/math';
import { quatFromDeviceOrientation } from '../core/orientation';
import type { SensorPlugin } from '../core/types';
import { phoneSensors, phoneTiltScreen } from './deviceMotionStore';

/**
 * この端末（スマホ・タブレット）のセンサー。DeviceOrientation / DeviceMotion。
 * 決定ボタンは、data-tap-surface 属性を付けた要素へのタップ。
 */
export function deviceMotionPlugin(): SensorPlugin {
  let neutral: Vec2 | null = null;
  let tap = false;
  if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement)?.closest?.('[data-tap-surface]')) tap = true;
    });
    window.addEventListener('pointerup', () => (tap = false));
    window.addEventListener('pointercancel', () => (tap = false));
  }
  return {
    id: 'device-motion',
    kind: 'phone',
    label: 'この端末のセンサー',
    capabilities: ['tilt', 'orientation', 'angularVelocity', 'acceleration', 'buttons', 'swing'],
    priority: 30,
    isSupported: () => {
      if (typeof window === 'undefined') return { ok: false, reason: 'ブラウザ外です' };
      if (!window.isSecureContext) return { ok: false, reason: 'HTTPSで開く必要があります' };
      if (!phoneSensors.supported) return { ok: false, reason: 'センサーのAPIがありません' };
      return { ok: true };
    },
    isAvailable: () => phoneSensors.state === 'granted' && phoneSensors.orientation.beta !== null,
    status: () => ({
      status: phoneSensors.state === 'granted' ? 'connected' : phoneSensors.state === 'denied' ? 'error' : phoneSensors.state === 'unsupported' || phoneSensors.state === 'insecure' ? 'unsupported' : 'idle',
      message: phoneSensors.error || undefined,
    }),
    connect: async () => {
      await phoneSensors.request();
    },
    subscribe: (fn) => phoneSensors.subscribe(fn),
    describe: () => '端末を寝かせて傾ける。画面タップで決定。振ると swing が出る',
    read({ settings }) {
      const o = phoneSensors.orientation;
      if (o.beta === null || o.gamma === null) return null;
      const t = phoneTiltScreen(o.beta, o.gamma);
      const n = neutral ?? { x: 0, y: 0 };
      const max = settings.maxTiltDeg;
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      const m = phoneSensors.motion;
      return {
        tilt: { x: clamp((t.x - n.x) / max), y: clamp((t.y - n.y) / max) },
        orientation: quatFromDeviceOrientation(o.alpha ?? 0, o.beta, o.gamma),
        // rotationRate: alpha=z, beta=x, gamma=y（deg/s）
        angularVelocity: m.rotationRate ? [m.rotationRate[1] * DEG, m.rotationRate[2] * DEG, m.rotationRate[0] * DEG] : undefined,
        acceleration: m.accelG ? [m.accelG[0] / 9.80665, m.accelG[1] / 9.80665, m.accelG[2] / 9.80665] : undefined,
        buttons: { primary: tap },
      };
    },
    setNeutral() {
      const o = phoneSensors.orientation;
      if (o.beta !== null && o.gamma !== null) neutral = phoneTiltScreen(o.beta, o.gamma);
    },
    hasNeutral: () => neutral !== null,
    feedback(strength, ms) {
      if (typeof navigator !== 'undefined' && navigator.vibrate && strength > 0.05) navigator.vibrate(ms);
    },
  };
}
