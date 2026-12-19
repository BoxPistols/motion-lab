import { gravityInSensor, type Quat, type Vec2, type Vec3 } from '../core/math';
import { quatFromDeviceOrientation, quatFromXYZW, tiltFromOrientation } from '../core/orientation';
import type { ButtonId, SensorPlugin } from '../core/types';

/**
 * スマホをリモコンにする。スマホのページがセンサー値を送り、ゲームの画面が受け取る。
 *
 * メッセージ（JSON）:
 *   スマホ → ゲーム
 *     { t:'hello', face }                  接続した
 *     { t:'s', q:[x,y,z,w], w:[x,y,z] }     姿勢（端末→地球）と角速度 [rad/s]
 *     { t:'cal', q:[x,y,z,w] }              構え（基準姿勢）を登録
 *     { t:'tap', id }                       押した瞬間（id は ButtonId）
 *     { t:'mv', x, y }                      親指パッド（-1..1）
 *     { t:'btn', id, down }                 押しっぱなしのボタン
 *   ゲーム → スマホ
 *     { t:'hit', p }                        反応（スマホが振動する）
 *
 * 受け取りだけ、古い形の { t:'smash' }（primary）と { t:'spin' }（secondary）も読む。
 * 先にこの形で作った送り手（卓球ゲームの controller.html）と混ぜて使えるようにするため。
 */

/** 接続IDの前置きの既定値。公開の仲介サーバーで、ほかのアプリと名前が重ならないようにする */
export const DEFAULT_REMOTE_ID_PREFIX = 'motion-sensors-';

export type RemoteMessage =
  | { t: 'hello'; face?: 'in' | 'out' }
  | { t: 's'; q: number[]; w: number[]; ts?: number }
  | { t: 'cal'; q: number[]; face?: 'in' | 'out' }
  | { t: 'tap'; id: ButtonId }
  | { t: 'smash' }
  | { t: 'spin' }
  | { t: 'mv'; x: number; y?: number }
  | { t: 'btn'; id: ButtonId; down: boolean }
  | { t: 'hit'; p: number }
  | { t: 'fb'; [k: string]: unknown };

/** 送受信の部品。BroadcastChannel・PeerJS・WebSocket など、何でも差し込める */
export interface RemoteTransport {
  send(m: RemoteMessage): void;
  onMessage(fn: (m: RemoteMessage) => void): void;
  onStatus?(fn: (s: 'open' | 'peer-connected' | 'closed' | 'error', detail?: string) => void): void;
  close(): void;
}

/** 同じブラウザの別タブ同士（試験用） */
export function broadcastChannelTransport(name: string): RemoteTransport {
  const bc = new BroadcastChannel(name);
  let handler: ((m: RemoteMessage) => void) | null = null;
  let status: ((s: 'open' | 'peer-connected' | 'closed' | 'error') => void) | null = null;
  bc.onmessage = (e) => handler?.(e.data);
  queueMicrotask(() => status?.('open'));
  return {
    send: (m) => bc.postMessage(m),
    onMessage: (fn) => (handler = fn),
    onStatus: (fn) => (status = fn),
    close: () => bc.close(),
  };
}

/* PeerJS（WebRTC）。PeerJS 本体は呼び出し側で読み込んで渡す（このモジュールは依存しない） */
interface PeerLike {
  on(ev: 'open', fn: (id: string) => void): void;
  on(ev: 'connection', fn: (c: ConnLike) => void): void;
  on(ev: 'error', fn: (e: { type?: string }) => void): void;
  connect(id: string, opts?: object): ConnLike;
  destroy(): void;
}
interface ConnLike {
  open?: boolean;
  on(ev: 'open' | 'close', fn: () => void): void;
  on(ev: 'data', fn: (d: unknown) => void): void;
  on(ev: 'error', fn: (e: unknown) => void): void;
  send(d: unknown): void;
}
export type PeerCtor = new (id?: string, opts?: object) => PeerLike;

/** ゲーム側: id で待ち受ける */
export function peerJsHostTransport(Peer: PeerCtor, id: string): RemoteTransport {
  const peer = new Peer(id, { debug: 0 });
  let conn: ConnLike | null = null;
  let handler: ((m: RemoteMessage) => void) | null = null;
  let status: ((s: 'open' | 'peer-connected' | 'closed' | 'error', d?: string) => void) | null = null;
  peer.on('open', () => status?.('open'));
  peer.on('connection', (c) => {
    conn = c;
    c.on('data', (d) => handler?.(d as RemoteMessage));
    c.on('open', () => status?.('peer-connected'));
    c.on('close', () => status?.('closed'));
  });
  peer.on('error', (e) => status?.('error', e?.type));
  return {
    send: (m) => {
      try {
        if (conn?.open) conn.send(m);
      } catch {
        // 切断中
      }
    },
    onMessage: (fn) => (handler = fn),
    onStatus: (fn) => (status = fn),
    close: () => peer.destroy(),
  };
}

/** スマホ側: ゲームの id へつなぐ */
export function peerJsClientTransport(Peer: PeerCtor, hostId: string): RemoteTransport {
  const peer = new Peer(undefined, { debug: 0 });
  let conn: ConnLike | null = null;
  let handler: ((m: RemoteMessage) => void) | null = null;
  let status: ((s: 'open' | 'peer-connected' | 'closed' | 'error', d?: string) => void) | null = null;
  peer.on('open', () => {
    conn = peer.connect(hostId, { reliable: false, serialization: 'json' });
    conn.on('open', () => status?.('peer-connected'));
    conn.on('data', (d) => handler?.(d as RemoteMessage));
    conn.on('close', () => status?.('closed'));
  });
  peer.on('error', (e) => status?.('error', e?.type));
  return {
    send: (m) => {
      try {
        if (conn?.open) conn.send(m);
      } catch {
        // 切断中
      }
    },
    onMessage: (fn) => (handler = fn),
    onStatus: (fn) => (status = fn),
    close: () => peer.destroy(),
  };
}

const BUTTON_IDS: readonly ButtonId[] = ['primary', 'secondary', 'tertiary', 'menu'];

export function newPairCode(len = 6) {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < len; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export interface RemotePhoneOptions {
  /** 4〜8文字の英小文字と数字。省略すると作る */
  code?: string;
  /** 接続IDの前置き（既定は DEFAULT_REMOTE_ID_PREFIX）。送り手と受け手で同じにする */
  idPrefix?: string;
  /** code から送受信の部品を作る */
  transport: (channelId: string) => RemoteTransport;
  label?: string;
}

export type RemotePhonePlugin = SensorPlugin & {
  readonly code: string;
  readonly channelId: string;
  /** 受信したメッセージ数（デバッグ用） */
  readonly received: number;
  readonly face: 'in' | 'out';
};

/** ゲーム（受け手）側のプラグイン */
export function remotePhonePlugin(opts: RemotePhoneOptions): RemotePhonePlugin {
  const code = opts.code ?? newPairCode();
  const channelId = (opts.idPrefix ?? DEFAULT_REMOTE_ID_PREFIX) + code;
  let transport: RemoteTransport | null = null;
  let st: 'idle' | 'connecting' | 'connected' | 'error' = 'idle';
  let message = '';
  let q: Quat | null = null;
  let w: Vec3 | null = null;
  let lastAt = 0;
  let neutral: Vec3 | null = null;
  let face: 'in' | 'out' = 'out';
  let stick: Vec2 = { x: 0, y: 0 };
  let received = 0;
  const pulseUntil: Partial<Record<ButtonId, number>> = {};
  const held: Partial<Record<ButtonId, boolean>> = {};
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((fn) => fn());
  const now = () => performance.now();

  const onMessage = (m: RemoteMessage) => {
    if (!m || typeof m !== 'object') return;
    received++;
    lastAt = now();
    switch (m.t) {
      case 'hello':
        face = m.face === 'in' ? 'in' : 'out';
        st = 'connected';
        message = 'スマホがつながりました';
        notify();
        break;
      case 's':
        if (Array.isArray(m.q) && m.q.length === 4) q = quatFromXYZW(m.q);
        if (Array.isArray(m.w) && m.w.length === 3) w = [m.w[0], m.w[1], m.w[2]];
        if (st !== 'connected') {
          st = 'connected';
          notify();
        }
        break;
      case 'cal':
        if (Array.isArray(m.q)) neutral = gravityInSensor(quatFromXYZW(m.q));
        notify();
        break;
      case 'tap':
        if (BUTTON_IDS.includes(m.id)) pulseUntil[m.id] = now() + 150;
        break;
      case 'smash':
        pulseUntil.primary = now() + 150;
        break;
      case 'spin':
        pulseUntil.secondary = now() + 150;
        break;
      case 'mv':
        stick = { x: Math.max(-1, Math.min(1, m.x)), y: Math.max(-1, Math.min(1, m.y ?? 0)) };
        break;
      case 'btn':
        if (BUTTON_IDS.includes(m.id)) held[m.id] = !!m.down;
        break;
    }
  };

  return {
    id: `remote-${code}`,
    kind: 'remote-phone',
    label: opts.label ?? `スマホ（リモート ${code}）`,
    capabilities: ['tilt', 'stick', 'buttons', 'orientation', 'angularVelocity', 'swing', 'rumble'],
    priority: 40,
    code,
    channelId,
    get received() {
      return received;
    },
    get face() {
      return face;
    },
    isSupported: () => ({ ok: true }),
    isAvailable: () => st === 'connected' && now() - lastAt < 3000,
    status: () => ({ status: st, message }),
    async connect() {
      if (transport) return;
      st = 'connecting';
      message = 'スマホからの接続を待っています';
      transport = opts.transport(channelId);
      transport.onMessage(onMessage);
      transport.onStatus?.((s, d) => {
        if (s === 'error') {
          st = 'error';
          message = `接続できません（${d ?? '不明'}）`;
        }
        if (s === 'closed') {
          st = 'idle';
          message = '切断されました';
        }
        notify();
      });
      notify();
    },
    async disconnect() {
      transport?.close();
      transport = null;
      st = 'idle';
      notify();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    describe: () => 'スマホを寝かせて傾ける。決定・サブはスマホの画面のボタン',
    read({ settings, now: t }) {
      if (!q) return { stick, buttons: buttonsAt(t) };
      return {
        tilt: tiltFromOrientation(q, neutral, settings.maxTiltDeg),
        stick,
        orientation: q,
        angularVelocity: w ?? undefined,
        buttons: buttonsAt(t),
      };
    },
    setNeutral() {
      if (q) neutral = gravityInSensor(q);
    },
    hasNeutral: () => neutral !== null,
    feedback(strength) {
      transport?.send({ t: 'hit', p: strength });
    },
  };

  function buttonsAt(t: number) {
    const on = (id: ButtonId) => !!held[id] || (pulseUntil[id] ?? 0) > t;
    return { primary: on('primary'), secondary: on('secondary'), tertiary: on('tertiary'), menu: on('menu') };
  }
}

/* ------------------------------------------------------------------ */
/* スマホ側（送り手）                                                    */
/* ------------------------------------------------------------------ */

export interface RemoteControllerOptions {
  transport: RemoteTransport;
  face?: 'in' | 'out';
  /** 'hit' を受けたとき（既定は navigator.vibrate） */
  onFeedback?: (p: number) => void;
}

/**
 * スマホのページで使う送り手。start() はボタンのクリックの中で呼ぶ（iOSのセンサー許可のため）。
 * センサーが断られると start() は例外を投げるが、接続の知らせは先に送るので、ボタンとパッドは使える。
 */
export function createRemoteController(opts: RemoteControllerOptions) {
  const t = opts.transport;
  let q: [number, number, number, number] | null = null;
  let sent = 0;
  const D = Math.PI / 180;
  const onOrientation = (e: DeviceOrientationEvent) => {
    if (e.beta === null && e.alpha === null) return;
    const qq = quatFromDeviceOrientation(e.alpha ?? 0, e.beta ?? 0, e.gamma ?? 0);
    q = [qq[1], qq[2], qq[3], qq[0]];
  };
  const onMotion = (e: DeviceMotionEvent) => {
    const r = e.rotationRate;
    if (!r || !q) return;
    t.send({ t: 's', q, w: [(r.beta ?? 0) * D, (r.gamma ?? 0) * D, (r.alpha ?? 0) * D], ts: performance.now() });
    sent++;
  };
  t.onMessage((m) => {
    if (m.t === 'hit') {
      if (opts.onFeedback) opts.onFeedback(m.p);
      else if (navigator.vibrate) navigator.vibrate(m.p > 0.8 ? 30 : 14);
    }
  });

  return {
    get sent() {
      return sent;
    },
    get hasOrientation() {
      return q !== null;
    },
    async start() {
      type Req = { requestPermission?: () => Promise<'granted' | 'denied'> };
      const M = (window as unknown as { DeviceMotionEvent?: Req }).DeviceMotionEvent;
      const O = (window as unknown as { DeviceOrientationEvent?: Req }).DeviceOrientationEvent;
      // 先に接続を知らせる。センサーが断られても、ボタンとパッドは使える
      t.send({ t: 'hello', face: opts.face ?? 'out' });
      if (typeof M?.requestPermission === 'function' && (await M.requestPermission()) !== 'granted') throw new Error('動きのセンサーが許可されていません');
      if (typeof O?.requestPermission === 'function' && (await O.requestPermission()) !== 'granted') throw new Error('向きのセンサーが許可されていません');
      window.addEventListener('deviceorientation', onOrientation);
      window.addEventListener('devicemotion', onMotion);
    },
    stop() {
      window.removeEventListener('deviceorientation', onOrientation);
      window.removeEventListener('devicemotion', onMotion);
      t.close();
    },
    calibrate() {
      if (q) t.send({ t: 'cal', q, face: opts.face ?? 'out' });
    },
    tap(id: ButtonId) {
      t.send({ t: 'tap', id });
    },
    button(id: ButtonId, down: boolean) {
      t.send({ t: 'btn', id, down });
    },
    move(x: number, y: number) {
      t.send({ t: 'mv', x, y });
    },
    /** センサーが無い環境（PCの試験）で姿勢を直接送る */
    sendPose(qWxyz: Quat, wRad: Vec3 = [0, 0, 0]) {
      q = [qWxyz[1], qWxyz[2], qWxyz[3], qWxyz[0]];
      t.send({ t: 's', q, w: wRad });
      sent++;
    },
  };
}

export type RemoteController = ReturnType<typeof createRemoteController>;
