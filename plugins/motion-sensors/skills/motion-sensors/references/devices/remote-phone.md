# スマホリモコン — `remotePhonePlugin()` / `createRemoteController()`

ゲームの画面（PC・タブレット、受け手）と、スマホで開く送り手のページを、接続コードでつなぐ。スマホのセンサーで、大きな画面のゲームを操作できる。

## 構成

- **2台（基本）**: ゲームの画面と、スマホの送り手のページを WebRTC で直接つなぐ。最初の接続だけ PeerJS の公開の仲介サーバー（0.peerjs.com）を使う
- **1台**: スマホでゲームの画面を開き、その端末のセンサーを使う（`devices/phone.md`）。画面は AirPlay などでテレビに映す
- **試験**: 同じブラウザの2つのタブを `broadcastChannelTransport` でつなぐ。仲介サーバーも実機も要らない

## ゲーム側（受け手）

```js
import { Peer } from 'peerjs'; // ビルドなしなら <script src="https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js"> の window.Peer
const remote = remotePhonePlugin({ transport: (id) => peerJsHostTransport(Peer, id) });
hub.use(remote);
await remote.connect();            // remote.code（6文字）を QR コードなどで見せる
```

- QR コードには、送り手のページの URL とコードを入れる（例: `controller.html#code=abc234`）。QR は `qrcode-generator`（https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js ）で作れる
- コードは紛らわしい文字（i l o 0 1）を使わずに作る（`newPairCode()`）
- 仲介サーバーで同じ名前が使われていたら（`unavailable-id`）、新しいコードで作り直す
- 値が3秒途絶えると「使えない」扱いになり、選択が「自動」なら次の機器へ切り替わる

## スマホ側（送り手）

ビルドなしのひな形が `templates/controller.html` にある。`motion-sensors.js` と同じフォルダに置き、HTTPS で配信する。自分で書くときは:

```js
// ボタンのクリックの中で
const ctl = createRemoteController({ transport: peerJsClientTransport(Peer, DEFAULT_REMOTE_ID_PREFIX + code) });
await ctl.start();                 // iPhone のセンサーの許可を求め、送り始める
ctl.tap('primary'); ctl.calibrate(); ctl.move(x, y); ctl.button('primary', true);
```

- iPhone は `DeviceMotionEvent.requestPermission()` と `DeviceOrientationEvent.requestPermission()` をクリックの中で呼ぶ必要がある（`start()` が呼ぶ）。「接続する」ボタンで、許可と接続をまとめて行う
- 画面が消えないよう `navigator.wakeLock.request('screen')` を取る
- 画面に置くのは、接続の状態、持ち方の図、「接続する」「構えを登録」、親指で押せる大きなボタンまで
- センサーの無い PC で試すときは `ctl.sendPose(q, w)` で姿勢を送る

## 通信

- 送信は `reliable: false`（古い値を再送しても意味がない）。`peerJsClientTransport` はそうしている
- 通信の形は `api.md` の「スマホリモコンの通信の形」
- 接続IDは `DEFAULT_REMOTE_ID_PREFIX + code`。送り手と受け手で前置き（`idPrefix`）をそろえる。公開の仲介サーバーはほかのアプリと共有なので、アプリごとに変えてよい
- 社内網などで公開の仲介サーバーを使えないときは、自前の PeerServer を立てるか、WebSocket で `RemoteTransport`（`send` / `onMessage` / `close` の3つ）を書く
- 接続コードを知っている人は誰でも送り手になれる。コードを画面の外へ出さない。センサーの値が仲介サーバーを通るのは最初の接続の手続きだけで、値そのものは端末どうしで直接やり取りする、と画面に書く

## 先に作った送り手と混ぜて使う

受け手は、古い形の `{t:'smash'}`（primary）と `{t:'spin'}`（secondary）も読む。この形で送る送り手（3D卓球ゲームの controller.html など）とつなぐときは、受け手の `idPrefix` を送り手に合わせる（卓球なら `'ttr-'`）。

## 実機なしで確かめる

- 2つのタブで `broadcastChannelTransport(DEFAULT_REMOTE_ID_PREFIX + code)` を使う。ひな形は URL に `local=1` を付けるとこの形になる
- Motion Lab（https://motion-lab-dev.netlify.app ）の「スマホリモコン」で、受け手の値を見ながら試せる
