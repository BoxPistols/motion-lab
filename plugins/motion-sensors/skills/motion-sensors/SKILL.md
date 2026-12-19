---
name: motion-sensors
description: Webゲームやツールに、体や機器の動きで操作する入力（Joy-Con / スマホの傾き / スマホをリモコンにする / カメラで体の動き / Gamepad / キーボード）を組み込むときに使う。傾けて操作する、振って打つ、手を動かしてカーソルを動かす、どの機器でも同じ操作にそろえる、実機なしで動きを確かめる、といった依頼で読む。同梱のセンサーモジュール（依存なしの1ファイル）を使い、機器ごとの違いを MotionFrame という1つの形に吸収する。
---

# モーション入力の組み込み（motion-sensors）

外部入力をプラグインとして1つのハブに登録し、ゲームは毎フレーム `hub.poll()` の `MotionFrame` だけを読む。機器ごとの処理をゲームに書かない。

```
Joy-Con(WebHID) ─┐
スマホ(この端末) ─┤
スマホリモコン   ─┼─▶ MotionHub ─▶ MotionFrame ─▶ ゲーム
カメラ(MediaPipe)─┤   （デッドゾーン・感度・平滑化・振りの検出を共通でかける）
Gamepad/キーボード┘
```

## 手順

### 1. 操作を決める

依頼から「何で操作するか」ではなく「どう動かすか」を先に決め、MotionFrame のどの値を読むかに落とす。

| 動き | 読む値 | 対応する機器 |
| --- | --- | --- |
| 傾ける（迷路・ハンドル・バランス） | `tilt` | Joy-Con / スマホ / スマホリモコン / カメラ / Gamepad / キーボード |
| 振る（打つ・投げる・振る） | `swing.hit` `swing.peak` `swing.dir` | Joy-Con / スマホ / スマホリモコン / カメラ |
| 指す・なぞる（カーソル・位置合わせ） | `pointer` | カメラ |
| 向きをそのまま使う（3Dの剣・ラケット） | `orientation` `angularVelocity` | Joy-Con / スマホ / スマホリモコン |
| 押す | `pressed.primary` など4つ | すべて |

モーション機器が無い人も遊べるよう、キーボードかGamepadでも同じ操作ができる形にする（`tilt` と `buttons` はすべての機器が出す）。具体例は `references/recipes.md`。

### 2. モジュールを置く

`assets/motion-sensors.js` は依存なしのESモジュール1ファイル（約70KB。先頭に版とライセンスの表記、`import { VERSION }` で版を読める）。対象プロジェクトにコピーする。

- バンドラーがある（Vite / Next.js など）: `src/lib/motion-sensors.js` などに置き、型が欲しければ `assets/types/` も一緒に置いて `motion-sensors.d.ts` から `export * from './types/index'` する
- ビルドなしのHTML: 同じフォルダに置いて `<script type="module">` から `import { ... } from './motion-sensors.js'`

外部ライブラリは要らない。カメラはMediaPipeを実行時にCDNから読み込み、スマホリモコンでWebRTCを使うときだけPeerJSを呼び出し側で読み込んで渡す。

### 3. ハブを作り、プラグインを登録する

```js
import { createDefaultHub, cameraPlugin } from './motion-sensors.js';

const { hub, joycon } = createDefaultHub({ storageKey: 'my-game.motion' }); // Joy-Con / Gamepad / この端末 / キーボード
const camera = cameraPlugin({ hand: 'right' });
hub.use(camera); // 必要なものだけ足す
```

選択は既定で「自動」（使えるものの中で優先度の高い順: Joy-Con 50 → スマホリモコン 40 → カメラ 35 → この端末 30 → Gamepad 20 → キーボード 0）。利用者に選ばせるときは `hub.sources()` を並べ、`hub.setActive(id)` を呼ぶ。

### 4. 接続と許可の画面を作る

ブラウザの決まりで、次はボタンのクリックの中でしか呼べない。ページを開いた直後に自動で呼ばない。

- Joy-Con: `joyConHub.request()`（デバイス選択ダイアログ）。PCのChrome / Edgeのみ
- この端末のセンサー: `plugin.connect()`（iOSの許可ダイアログ）。HTTPSが必要
- カメラ: `camera.connect()`（カメラの許可）。HTTPSが必要

`plugin.isSupported()` が `{ ok: false, reason }` を返す機器は、ボタンを出さずに理由を見せる。接続の状態は `plugin.status()`、変化は `hub.subscribe(fn)` で受け取る（Reactなら `useSyncExternalStore(hub.subscribe, hub.getVersion)`）。

### 5. 毎フレーム読む

```js
function tick(dt) {
  const f = hub.poll();                       // 1フレームに1回だけ呼ぶ（押した瞬間の判定が狂うため）
  ball.vx += f.tilt.x * G * dt;               // x: 右が+
  ball.vy += f.tilt.y * G * dt;               // y: 下（手前）が+
  if (f.pressed.primary) start();
  if (f.swing.hit) hit(f.swing.peak, f.swing.dir);
  if (collided) hub.feedback(0.6, 80);        // 振動（Joy-Con・Gamepad・スマホ）。間引いて呼ぶ
}
```

`poll()` を複数の場所から呼ばない。必要なら1か所で呼び、結果を配る。

### 6. 基準姿勢（水平）を決めさせる

モーション系は持ち方が人によって違う。開始前に「構えて水平にする」ボタンを置き、`hub.setNeutral()` を呼ぶ。未設定かどうかは `hub.activeSource()?.hasNeutral?.()` で分かる。Joy-Conは加えて、置いたまま約3秒でジャイロのゼロ点を補正する（`device.gyroBias.start(600)`）と、姿勢のずれが減る。

### 7. 実機なしで確かめる

実機を用意できないときも、同じコードの道筋で確かめる。確かめた結果を報告するときは、実機で確かめたか、以下の仮想入力で確かめたかを分けて書く。

- Joy-Con: `joyConHub.addVirtual('L')` は実機と同じHIDのバイト列を返す仮想デバイス。`device.hid.setPose(roll, pitch)` `setButton('A', true)` で操作でき、応答の取りこぼし（`faults.dropRate`）も入れられる
- カメラ: `camera.simulate()` のあと `camera.pushLandmarks(syntheticPose({ x, y }))` で骨格を入れる
- スマホリモコン: `broadcastChannelTransport` で同じブラウザの別タブを送り手にする。PCでは `controller.sendPose(q)` で姿勢を送れる
- 自動テスト: `createMotionHub({ now: () => t })` で時刻を固定し、試験用プラグイン（`read()` が値を返すだけのもの）を `hub.use()` する

### 8. 仕上げの確認

- [ ] モーション機器が無くても、キーボードかGamepadで最後まで遊べる
- [ ] 許可・接続はボタンから。断られたとき・非対応のときの文言がある
- [ ] HTTPSで配信する（センサー・カメラ・WebHIDの条件）
- [ ] 「水平にする」がある。感度・デッドゾーン・反転を変えられる（`hub.update({...})`。`storageKey` を渡すと保存される）
- [ ] 振動は間引いている（100ms以上あける）
- [ ] カメラの映像を外へ送っていない、と画面に書いてある

## 新しい機器に対応する

`SensorPlugin` を実装して `hub.use()` に渡すだけで、ゲーム側は変えなくてよい。複数台を出す機器は `SensorProvider`（`sources()` を持つ）にする。書き方と座標の決まりは `references/api.md`。

## 参照

- `references/api.md` — MotionFrame・設定・プラグインの契約・座標の決まり
- `references/devices.md` — 機器ごとの条件と注意（Joy-Conのプロトコル、スマホの許可、リモコンの通信の形、カメラの変換）
- `references/recipes.md` — 傾け・振り・指すの実装例
- `assets/motion-sensors.js` / `assets/types/` — 同梱のモジュールと型定義
