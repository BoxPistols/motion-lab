import {
  broadcastChannelTransport,
  cameraPlugin,
  createDefaultHub,
  joyConHub,
  peerJsHostTransport,
  remotePhonePlugin,
  type PeerCtor,
  type RemotePhonePlugin,
} from '@motion-lab/sensors';

/**
 * Motion Lab 全体で使うセンサーモジュール。
 * ゲームや検証画面は motion.poll() だけを読む。
 */
export const { hub: motion, joycon: joyconSource } = createDefaultHub({ storageKey: 'motion-lab.motion.v1' });

/** カメラは使うときに connect() / simulate() する */
export const camera = cameraPlugin({ hand: 'right' });
motion.use(camera);

/** スマホリモコン（受け手）。方式を選んで開始する */
let remote: RemotePhonePlugin | null = null;
let removeRemote: (() => void) | null = null;

export function currentRemote() {
  return remote;
}

export async function startRemote(mode: 'local' | 'peer') {
  await stopRemote();
  let transport;
  if (mode === 'local') {
    transport = broadcastChannelTransport;
  } else {
    // PeerJS は大きいので、使うときに読み込む
    const { Peer } = (await import('peerjs')) as unknown as { Peer: PeerCtor };
    transport = (id: string) => peerJsHostTransport(Peer, id);
  }
  remote = remotePhonePlugin({ transport, label: mode === 'local' ? 'スマホ（同じブラウザ）' : 'スマホ（リモート）' });
  removeRemote = motion.use(remote);
  await remote.connect!();
  return remote;
}

export async function stopRemote() {
  await remote?.disconnect?.();
  removeRemote?.();
  remote = null;
  removeRemote = null;
}

/** 選択中のソースが仮想デバイスか（進捗の記録で、実機と分けるため） */
export function activeIsVirtual() {
  const s = motion.activeSource();
  if (!s) return false;
  if (s.kind === 'virtual') return true;
  if (s.kind === 'camera') return camera.simulated;
  if (s.kind === 'remote-phone') return remote?.label.includes('同じブラウザ') ?? false;
  return joyConHub.devices.some((d) => d.id === s.id && d.virtual);
}
