# 機器ごとの条件と注意

## 共通

- センサー・カメラ・WebHID は **HTTPS か localhost** でしか使えない
- 許可・機器の選択は **ボタンのクリックの中** で呼ぶ
- iframe の中では許可が通らないことがある（`allow="camera; gyroscope; accelerometer; hid"` が要る）

## Joy-Con（WebHID） — `joyconProvider()` / `joyConHub`

- 対応: PCの Chrome / Edge 89以降。Safari・Firefox・iOS は不可
- 先に OS の Bluetooth 設定でペアリングする。`joyConHub.request()` で選び、`device.initialize()` で初期化する
- 初期化の手順: 0x02 デバイス情報 → 0x10 SPIから補正値 → 0x03 モード0x30 → 0x40 IMU有効化 → 0x48 振動有効化 → 0x30 ランプ
- **モードを先に切り替えてから IMU を有効にする。** 逆の順では、ACK が返っても 0x30 のレポートの IMU の値が 0 のままになることが実機であった。0 が 400ms 続いたら、`device` が 0x40 01 を1秒に1回まで送り直す（`device.imuReenableCount` で回数を見られる）
- 0x30 は約15ms（66Hz）ごと、1レポートにIMU 3サンプル
- 姿勢は Madgwick フィルター（`device.filter`）。地磁気が無いのでヨーはずれる。傾きは重力から出すのでずれない
- ジャイロのゼロ点: 置いたまま `device.gyroBias.start(600)`（約3秒）。動いていると採用しない
- IMU の軸の向きは L/R で違うことがある。`device.axisMap` で並べ替え、平置きで z ≈ +1G、上端を上げて y が+、右側を上げて x が+ になるように合わせる
- Steam・BetterJoy など、コントローラーを掴むアプリがあると開けない
- プロトコルはコミュニティの解析資料（dekuNukem/Nintendo_Switch_Reverse_Engineering）による。書き込み系のサブコマンド（0x11 SPI書き込みなど）は送らない

## この端末のセンサー — `deviceMotionPlugin()`

- iOS 13以降は `DeviceOrientationEvent.requestPermission()` が必要（`connect()` が呼ぶ）。一度拒否されると Safari を閉じるまで聞き直せない
- 傾きは画面の回転（`screen.orientation.angle`）を補正済み
- 決定ボタンは `data-tap-surface` 属性を付けた要素へのタップ
- PCには無い。Chrome DevTools の「Sensors」パネルで擬似的に動かせる

## スマホリモコン — `remotePhonePlugin()` / `createRemoteController()`

ゲームの画面（受け手）とスマホのページ（送り手）を、接続コードでつなぐ。

```js
// ゲーム側
import { Peer } from 'peerjs';
const remote = remotePhonePlugin({ transport: (id) => peerJsHostTransport(Peer, id) });
hub.use(remote);
await remote.connect();            // remote.code をQRコードなどで見せる

// スマホ側（ボタンのクリックの中で）
const ctl = createRemoteController({ transport: peerJsClientTransport(Peer, 'ttr-' + code) });
await ctl.start();                 // センサーの許可を求め、送り始める
ctl.tap('primary'); ctl.calibrate(); ctl.move(x, y);
```

- 通信の形（JSON）:
  - スマホ → ゲーム: `{t:'hello',face}` `{t:'s',q:[x,y,z,w],w:[x,y,z]}`（姿勢は端末→地球、角速度は rad/s）`{t:'cal',q}` `{t:'smash'}` `{t:'spin'}` `{t:'mv',x,y}` `{t:'btn',id,down}`
  - ゲーム → スマホ: `{t:'hit',p}`（スマホが振動する）
- 接続IDは `'ttr-' + code`（`idPrefix` で変えられる）
- 同じブラウザの別タブで試すときは `broadcastChannelTransport`
- PeerJS は接続の仲介に公開サーバー（0.peerjs.com）を使う。社内などで使えないときは、自前の PeerServer か WebSocket の `RemoteTransport` を書く（`send` / `onMessage` / `close` の3つ）

## カメラ — `cameraPlugin()`

- MediaPipe Pose Landmarker を実行時に CDN（jsDelivr）から、モデルを storage.googleapis.com から読む。CSP や社内網で塞がれるときは `loadVision` `wasmBase` `modelUrl` で自前の配信先に替える（npm の `@mediapipe/tasks-vision` を使ってよい）
- 手首の位置を「肩の中点を原点、肩幅を1」にして出す（カメラとの距離・体格に左右されない）。鏡写しで、本人の右 = 画面の右
- `reach`（既定 1.1 肩幅）動かすと pointer が 1。`setNeutral()` で今の手の位置を中心にする
- 両手を頭の上に上げると `primary`
- GPU が使えない端末では検出が遅い（数fps）。`model: 'lite'`（既定）を使う
- 映像は端末の中だけで処理する。外へ送らないことを画面に書く
- 試験: `camera.simulate()` と `camera.pushLandmarks(syntheticPose({ x, y }))`

## Gamepad — `gamepadProvider()`

- ブラウザは最初のボタン入力があるまで Gamepad を見せない。「ボタンを押してください」と案内する
- 左スティック = tilt / stick、0 = primary、1 = secondary、2 = tertiary、9 = menu（標準マッピング）
- 振動は `vibrationActuator`（Chrome系）。無ければ何もしない
- Joy-Con も Gamepad として見えることがあるが、IMU は取れない（IMU は WebHID で）

## キーボード — `keyboardPlugin()`

矢印 / WASD = tilt、Space・Enter = primary、Shift・Esc = secondary、E = tertiary、P・Tab = menu。`keys` で変えられる。
