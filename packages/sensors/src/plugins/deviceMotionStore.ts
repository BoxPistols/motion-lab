/**
 * スマホの DeviceOrientation / DeviceMotion をまとめて持つ。
 * iOS 13以降はユーザー操作の中で requestPermission() を呼ぶ必要がある。
 */

export type PermissionState = 'idle' | 'granted' | 'denied' | 'unsupported' | 'insecure';

export interface OrientationReading {
  alpha: number | null;
  beta: number | null;
  gamma: number | null;
  absolute: boolean;
}

export interface MotionReading {
  accel: [number, number, number] | null;
  accelG: [number, number, number] | null;
  rotationRate: [number, number, number] | null;
  interval: number;
}

type PermissionFn = () => Promise<'granted' | 'denied'>;

class PhoneSensors {
  state: PermissionState = 'idle';
  orientation: OrientationReading = { alpha: null, beta: null, gamma: null, absolute: false };
  motion: MotionReading = { accel: null, accelG: null, rotationRate: null, interval: 0 };
  orientationEvents = 0;
  motionEvents = 0;
  lastEventAt = 0;
  version = 0;
  error = '';
  private listening = false;
  private listeners = new Set<() => void>();

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  getVersion = () => this.version;

  private changed() {
    this.version++;
    for (const fn of this.listeners) fn();
  }

  get supported() {
    return typeof window !== 'undefined' && ('DeviceOrientationEvent' in window || 'DeviceMotionEvent' in window);
  }

  get needsPermission() {
    const O = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: PermissionFn } }).DeviceOrientationEvent;
    return typeof O?.requestPermission === 'function';
  }

  /** ボタンのクリックなど、ユーザー操作の中で呼ぶ */
  async request() {
    if (!window.isSecureContext) {
      this.state = 'insecure';
      this.error = 'センサーはHTTPSでしか使えません。pnpm dev:https で起動し、https:// で開いてください。';
      this.changed();
      return this.state;
    }
    if (!this.supported) {
      this.state = 'unsupported';
      this.changed();
      return this.state;
    }
    try {
      if (this.needsPermission) {
        const O = (window as unknown as { DeviceOrientationEvent: { requestPermission: PermissionFn } }).DeviceOrientationEvent;
        const M = (window as unknown as { DeviceMotionEvent?: { requestPermission?: PermissionFn } }).DeviceMotionEvent;
        const o = await O.requestPermission();
        const m = typeof M?.requestPermission === 'function' ? await M.requestPermission() : 'granted';
        this.state = o === 'granted' && m === 'granted' ? 'granted' : 'denied';
      } else {
        this.state = 'granted';
      }
    } catch (e) {
      this.state = 'denied';
      this.error = (e as Error).message;
    }
    if (this.state === 'granted') this.listen();
    this.changed();
    return this.state;
  }

  private listen() {
    if (this.listening) return;
    this.listening = true;
    window.addEventListener('deviceorientation', (e) => {
      this.orientation = { alpha: e.alpha, beta: e.beta, gamma: e.gamma, absolute: e.absolute };
      this.orientationEvents++;
      this.lastEventAt = performance.now();
      this.version++;
    });
    window.addEventListener('devicemotion', (e) => {
      const v = (a: DeviceMotionEventAcceleration | null) =>
        a && a.x !== null ? ([a.x ?? 0, a.y ?? 0, a.z ?? 0] as [number, number, number]) : null;
      const r = e.rotationRate;
      this.motion = {
        accel: v(e.acceleration),
        accelG: v(e.accelerationIncludingGravity),
        rotationRate: r && r.alpha !== null ? [r.alpha ?? 0, r.beta ?? 0, r.gamma ?? 0] : null,
        interval: e.interval,
      };
      this.motionEvents++;
      this.lastEventAt = performance.now();
      this.version++;
    });
  }

  /** 最後のイベントから1秒以内なら「動いている」 */
  get live() {
    return this.lastEventAt > 0 && performance.now() - this.lastEventAt < 1000;
  }
}

export const phoneSensors = new PhoneSensors();
export type { PhoneSensors };

/** 画面の回転角（0/90/180/270） */
export function screenAngle(): number {
  const a = (screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) as number;
  return ((a % 360) + 360) % 360;
}

/**
 * beta/gamma を「画面から見た傾き」（x: 右, y: 下）に直す。単位は度。
 * 端末を寝かせて持ち、下がった側へボールが転がる向き。
 */
export function phoneTiltScreen(beta: number, gamma: number, angle = screenAngle()): { x: number; y: number } {
  switch (angle) {
    case 90:
      return { x: beta, y: -gamma };
    case 180:
      return { x: -gamma, y: -beta };
    case 270:
      return { x: -beta, y: gamma };
    default:
      return { x: gamma, y: beta };
  }
}
