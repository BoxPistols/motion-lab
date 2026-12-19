import { NINTENDO_VENDOR_ID } from './constants';
import { JoyConDevice, type HIDDeviceLike, type JoyConDeviceOptions } from './JoyConDevice';
import { loadAxisMap } from './axisStore';
import { VirtualJoyCon } from './VirtualJoyCon';
import { RingBuffer } from '../core/RingBuffer';

export interface HubEvent {
  t: number;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export type HidSupport =
  | { ok: true }
  | { ok: false; reason: 'insecure' | 'no-webhid' | 'iframe'; message: string };

export function detectHidSupport(): HidSupport {
  if (typeof window === 'undefined') return { ok: false, reason: 'no-webhid', message: 'ブラウザ外です' };
  if (!window.isSecureContext)
    return { ok: false, reason: 'insecure', message: 'WebHIDはHTTPSか localhost でしか使えません。' };
  if (!('hid' in navigator))
    return {
      ok: false,
      reason: 'no-webhid',
      message: 'このブラウザはWebHIDに対応していません。PCのChrome / Edge（バージョン89以降）で開いてください。Safari・Firefox・iOSのブラウザは未対応です。',
    };
  if (window.top !== window.self)
    return { ok: false, reason: 'iframe', message: 'iframeの中ではWebHIDが無効なことがあります。新しいタブで開いてください。' };
  return { ok: true };
}

/**
 * 接続中のJoy-Conをまとめて持つ。画面を移動しても接続を保つため、モジュールに1つだけ置く。
 */
class JoyConHub {
  devices: JoyConDevice[] = [];
  readonly events = new RingBuffer<HubEvent>(100);
  version = 0;
  private listeners = new Set<() => void>();
  private addedListeners = new Set<(d: JoyConDevice) => void>();
  private watching = false;

  /** デバイスを開いたとき（実機・仮想とも）に呼ばれる */
  onDeviceAdded(fn: (d: JoyConDevice) => void) {
    this.addedListeners.add(fn);
    return () => {
      this.addedListeners.delete(fn);
    };
  }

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

  log(level: HubEvent['level'], message: string) {
    this.events.push({ t: Date.now(), level, message });
    this.changed();
  }

  /** navigator.hid の接続・切断を監視する */
  watch() {
    if (this.watching || !detectHidSupport().ok) return;
    this.watching = true;
    navigator.hid.addEventListener('connect', (e) => {
      this.log('info', `OSが接続を通知: ${e.device.productName}（許可済みのため自動で開きます）`);
      void this.add(e.device);
    });
    navigator.hid.addEventListener('disconnect', (e) => {
      const d = this.devices.find((x) => x.hid === e.device);
      this.log('warn', `OSが切断を通知: ${e.device.productName}`);
      if (d) {
        d.markDisconnected();
        this.devices = this.devices.filter((x) => x !== d);
        this.changed();
      }
    });
  }

  /** デバイス選択ダイアログを出す（ユーザー操作の中で呼ぶこと） */
  async request() {
    const support = detectHidSupport();
    if (!support.ok) {
      this.log('error', support.message);
      return [];
    }
    this.watch();
    this.log('info', `navigator.hid.requestDevice({ filters: [{ vendorId: 0x057E }] }) を呼びます`);
    let picked: HIDDevice[] = [];
    try {
      picked = await navigator.hid.requestDevice({ filters: [{ vendorId: NINTENDO_VENDOR_ID }] });
    } catch (e) {
      this.log('error', `requestDevice が失敗: ${(e as Error).message}`);
      return [];
    }
    if (picked.length === 0) {
      this.log('warn', 'デバイスが選ばれませんでした。一覧に出ないときは、OSのBluetooth設定でJoy-Conがペアリング済みか確認してください。');
      return [];
    }
    const out: JoyConDevice[] = [];
    for (const hid of picked) {
      const d = await this.add(hid);
      if (d) out.push(d);
    }
    return out;
  }

  /** 以前に許可したデバイスを開き直す */
  async restore() {
    if (!detectHidSupport().ok) return [];
    this.watch();
    const list = await navigator.hid.getDevices();
    const nintendo = list.filter((d) => d.vendorId === NINTENDO_VENDOR_ID);
    this.log('info', `許可済みのデバイス: ${nintendo.length}台`);
    const out: JoyConDevice[] = [];
    for (const hid of nintendo) {
      const d = await this.add(hid);
      if (d) out.push(d);
    }
    return out;
  }

  async add(hid: HIDDeviceLike, opts: JoyConDeviceOptions = {}) {
    const existing = this.devices.find((d) => d.hid === hid);
    if (existing) return existing;
    const d = new JoyConDevice(hid, opts);
    // 仮想デバイスは共通座標で値を作るので、保存した並べ替えは実機にだけ使う
    if (!d.virtual) loadAxisMap(d);
    try {
      await d.open();
    } catch (e) {
      const msg = (e as Error).message;
      this.log(
        'error',
        `${hid.productName} を開けませんでした: ${msg}。他のタブやアプリ（Steamなど）が掴んでいないか確認してください。`,
      );
      return null;
    }
    this.devices = [...this.devices, d];
    this.log('info', `${d.label} を開きました`);
    for (const fn of this.addedListeners) fn(d);
    this.changed();
    return d;
  }

  addVirtual(side: 'L' | 'R') {
    const v = new VirtualJoyCon(side);
    return this.add(v, { virtual: true });
  }

  async remove(d: JoyConDevice) {
    await d.close();
    this.devices = this.devices.filter((x) => x !== d);
    this.log('info', `${d.label} を閉じました`);
    this.changed();
  }
}

export { JoyConHub };

/** 画面をまたいで共有する既定のハブ */
export const joyConHub = new JoyConHub();
