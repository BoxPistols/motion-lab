import { type Quat, type Vec3 } from '../core/math';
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
export declare const DEFAULT_REMOTE_ID_PREFIX = "motion-sensors-";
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
    t: 'tap';
    id: ButtonId;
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
export declare function remotePhonePlugin(opts: RemotePhoneOptions): RemotePhonePlugin;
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
export declare function createRemoteController(opts: RemoteControllerOptions): {
    readonly sent: number;
    readonly hasOrientation: boolean;
    start(): Promise<void>;
    stop(): void;
    calibrate(): void;
    tap(id: ButtonId): void;
    button(id: ButtonId, down: boolean): void;
    move(x: number, y: number): void;
    /** センサーが無い環境（PCの試験）で姿勢を直接送る */
    sendPose(qWxyz: Quat, wRad?: Vec3): void;
};
export type RemoteController = ReturnType<typeof createRemoteController>;
export {};
