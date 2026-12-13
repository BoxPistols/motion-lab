import { type Quat, type Vec3 } from '../core/math';
import type { ButtonId, SensorPlugin } from '../core/types';
/**
 * スマホをリモコンにする。スマホのページがセンサー値を送り、ゲームの画面が受け取る。
 *
 * メッセージは卓球ゲームの controller.html と同じ形（そのまま混ぜて使える）:
 *   スマホ → ゲーム
 *     { t:'hello', face }                  接続した
 *     { t:'s', q:[x,y,z,w], w:[x,y,z] }     姿勢（端末→地球）と角速度 [rad/s]
 *     { t:'cal', q:[x,y,z,w] }              構え（基準姿勢）を登録
 *     { t:'smash' } / { t:'spin' }          決定 / サブ（押した瞬間）
 *     { t:'mv', x, y }                      親指パッド（-1..1）
 *     { t:'btn', id, down }                 押しっぱなしのボタン（Motion Labで追加。卓球側は無視する）
 *   ゲーム → スマホ
 *     { t:'hit', p }                        反応（スマホが振動する）
 */
export type RemoteMessage = {
    t: 'hello';
    face?: 'in' | 'out';
} | {
    t: 's';
    q: number[];
    w: number[];
    ts?: number;
} | {
    t: 'cal';
    q: number[];
    face?: 'in' | 'out';
} | {
    t: 'smash';
} | {
    t: 'spin';
} | {
    t: 'mv';
    x: number;
    y?: number;
} | {
    t: 'btn';
    id: ButtonId;
    down: boolean;
} | {
    t: 'hit';
    p: number;
} | {
    t: 'fb';
    [k: string]: unknown;
};
/** 送受信の部品。BroadcastChannel・PeerJS・WebSocket など、何でも差し込める */
export interface RemoteTransport {
    send(m: RemoteMessage): void;
    onMessage(fn: (m: RemoteMessage) => void): void;
    onStatus?(fn: (s: 'open' | 'peer-connected' | 'closed' | 'error', detail?: string) => void): void;
    close(): void;
}
/** 同じブラウザの別タブ同士（試験用） */
export declare function broadcastChannelTransport(name: string): RemoteTransport;
interface PeerLike {
    on(ev: 'open', fn: (id: string) => void): void;
    on(ev: 'connection', fn: (c: ConnLike) => void): void;
    on(ev: 'error', fn: (e: {
        type?: string;
    }) => void): void;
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
export declare function peerJsHostTransport(Peer: PeerCtor, id: string): RemoteTransport;
/** スマホ側: ゲームの id へつなぐ */
export declare function peerJsClientTransport(Peer: PeerCtor, hostId: string): RemoteTransport;
export declare function newPairCode(len?: number): string;
export interface RemotePhoneOptions {
    /** 4〜8文字の英小文字と数字。省略すると作る */
    code?: string;
    /** 接続IDの前置き。卓球ゲームと同じ 'ttr-' にすると controller.html で操作できる */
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
export declare function remotePhonePlugin(opts: RemotePhoneOptions): RemotePhonePlugin;
export interface RemoteControllerOptions {
    transport: RemoteTransport;
    face?: 'in' | 'out';
    /** 'hit' を受けたとき（既定は navigator.vibrate） */
    onFeedback?: (p: number) => void;
}
/**
 * スマホのページで使う送り手。start() はボタンのクリックの中で呼ぶ（iOSのセンサー許可のため）。
 */
export declare function createRemoteController(opts: RemoteControllerOptions): {
    readonly sent: number;
    readonly hasOrientation: boolean;
    start(): Promise<void>;
    stop(): void;
    calibrate(): void;
    tap(kind: 'primary' | 'secondary'): void;
    button(id: ButtonId, down: boolean): void;
    move(x: number, y: number): void;
    /** センサーが無い環境（PCの試験）で姿勢を直接送る */
    sendPose(qWxyz: Quat, wRad?: Vec3): void;
};
export type RemoteController = ReturnType<typeof createRemoteController>;
export {};
