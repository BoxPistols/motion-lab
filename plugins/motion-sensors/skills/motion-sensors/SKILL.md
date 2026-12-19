---
name: motion-sensors
description: ブラウザのゲームやツールに、体や機器の動きで操作する入力を組み込むときに使う。Joy-Con（WebHID）、スマホの傾き（DeviceOrientation / DeviceMotion、gyro、accelerometer）、スマホをリモコンにする（WebRTC）、カメラで体の動き（MediaPipe）、Gamepad、キーボードを、MotionFrame という1つの形にそろえる依存なしのモジュールを同梱する。傾けて操作する（tilt）、振って打つ（swing）、手でカーソルを動かす、ラケットや剣の向きをそのまま使う、実機なしで動きを確かめる、新しいセンサー機器（IMU）を段階ごとに確かめて組み込む、といった依頼で読む。ネイティブアプリ（Unity・iOS/Android の SDK）、VR ヘッドセット（WebXR）、マウスやタッチだけの操作には使わない。
---

# モーション入力の組み込み（motion-sensors）

機器ごとの違いを1つのハブで吸収し、ゲームは毎フレーム `hub.poll()` が返す `MotionFrame` だけを読む。機器ごとの処理をゲームに書かない。

```
Joy-Con(WebHID) ─┐
スマホ(この端末) ─┤
スマホリモコン   ─┼─▶ MotionHub ─▶ MotionFrame ─▶ ゲーム
カメラ(MediaPipe)─┤   （デッドゾーン・感度・平滑化・振りの検出を共通でかける）
Gamepad/キーボード┘
```

## まず決めること

### 1. 依頼はどれか

| 依頼 | 進め方 | 読む資料 |
| --- | --- | --- |
| 対応済みの機器で操作を付けたい | 下の「組み込みの手順」 | `references/mapping.md` と、使う機器の `references/devices/*.md` |
| まだ対応していない機器を使いたい | 段階ごとに確かめて組み込む | `references/method.md` → `references/devices/new-device.md` |
| 動きがおかしい・ずれる・つながらない | 確かめるための画面で切り分ける | `references/method.md` の「切り分け」と、その機器の資料 |

### 2. どう動かすか

「何で操作するか」より先に「どう動かすか」を決め、読む値に落とす。

| 動き | 読む値 | 出せる機器 |
| --- | --- | --- |
| 傾ける（迷路・ハンドル・バランス） | `tilt` | すべて |
| 振る（打つ・投げる・振る） | `swing.hit` `swing.peak` `swing.dir` | Joy-Con / スマホ / スマホリモコン / カメラ |
| 指す・なぞる（カーソル） | `pointer` | カメラ |
| 向きをそのまま使う（3Dの剣・ラケット） | `orientation` `angularVelocity` | Joy-Con / スマホ / スマホリモコン |
| 押す | `pressed.primary` など4つ | すべて |

ゲームごとの割り当て（卓球、飛行、投げる、音楽）と実装例は `references/mapping.md`。

### 3. 機器が無い人も遊べるか

モーション機器が無くても、キーボードかGamepadで最後まで遊べる形にする。`tilt` と `buttons` はすべての機器が出す。

## 組み込みの手順

### 1. モジュールを置く

`assets/motion-sensors.js` は依存なしのESモジュール1ファイル（約70KB。先頭に版とライセンスの表記）。対象プロジェクトにコピーし、`LICENSE` も一緒に置く。

- バンドラーがある（Vite / Next.js など）: `src/lib/motion-sensors.js` などに置く。型が欲しければ `assets/types/` も置き、`motion-sensors.d.ts` から `export * from './types/index'` する
- ビルドなしのHTML: 同じフォルダに置き、`<script type="module">` から `import { ... } from './motion-sensors.js'`
- 版は `import { VERSION } from './motion-sensors.js'` で読める。不具合の報告に入れる

外部ライブラリは要らない。カメラは MediaPipe を実行時に読み込み、スマホリモコンで WebRTC を使うときだけ PeerJS を呼び出し側で読み込んで渡す。

### 2. ハブを作り、機器を登録する

```js
import { createDefaultHub, cameraPlugin } from './motion-sensors.js';

const { hub, joycon } = createDefaultHub({ storageKey: 'my-game.motion' }); // Joy-Con / Gamepad / この端末 / キーボード
hub.use(cameraPlugin({ hand: 'right' }));                                  // 必要なものだけ足す
```

既定は「自動」で、使えるものの中から優先度の高い順に選ぶ（Joy-Con 50 → スマホリモコン 40 → カメラ 35 → この端末 30 → Gamepad 20 → キーボード 0）。利用者に選ばせるときは `hub.sources()` を並べて `hub.setActive(id)` を呼ぶ。

### 3. 接続と許可はボタンから

ブラウザの決まりで、機器の選択と許可はクリックの中でしか求められない。ページを開いた直後に呼ばない。HTTPS（か localhost）が要る。

- Joy-Con: `joyConHub.request()`（PCの Chrome / Edge のみ）
- この端末のセンサー: `plugin.connect()`（iPhone の許可ダイアログ）
- カメラ: `camera.connect()`

`plugin.isSupported()` が `{ ok: false, reason }` を返す機器はボタンを出さずに理由を見せる。状態の変化は `hub.subscribe(fn)` で受け取る（React なら `useSyncExternalStore(hub.subscribe, hub.getVersion)`）。

### 4. 毎フレーム1回だけ読む

```js
function tick(dt) {
  const f = hub.poll();                       // 1フレームに1回。複数の場所から呼ばない
  ball.vx += f.tilt.x * G * dt;               // x: 右が+
  ball.vy += f.tilt.y * G * dt;               // y: 下（手前）が+
  if (f.pressed.primary) start();
  if (f.swing.hit) hit(f.swing.peak, f.swing.dir);
  if (collided) hub.feedback(0.6, 80);        // 振動。100ms以上あけて呼ぶ
}
```

センサーは毎秒60〜200回届く。届くたびに画面の状態（React の state など）を書き換えない。

### 5. 構えを登録させる

持ち方は人によって違う。開始前に「構えて水平にする」ボタンを置き、`hub.setNeutral()` を呼ぶ。角度は構えとの差で読む。Joy-Con のジャイロのゼロ点は、止めている間に自動で測り続ける。

### 6. 実機なしで確かめる

同じコードの道筋に、仮想の機器を差し込んで確かめる。やり方は機器ごとの資料にある（Joy-Con は実機と同じバイト列を返す仮想デバイス、カメラは合成した骨格、スマホリモコンは同じブラウザの別タブ）。

報告では **実機で確かめたこと・仮想で確かめたこと・確かめていないこと** を分けて書く。手応え（遅れ・角度・強さ）は自動では確かめられないので、本人に試してもらって聞く。

### 7. 仕上げの確認

- [ ] モーション機器が無くても、キーボードかGamepadで最後まで遊べる
- [ ] 許可・接続はボタンから。断られたとき・非対応のときの文言がある
- [ ] HTTPS で配信する
- [ ] 「水平にする」がある。感度・デッドゾーン・反転を変えられる（`hub.update({...})`）
- [ ] 振動を間引いている
- [ ] 値を外へ送るかどうかを画面に書いてある（カメラの映像は端末の中だけで処理する。スマホリモコンは公開の仲介サーバーを使う）

## 切り分けに使う画面

動きがおかしいときは、ゲームの外で機器だけを確かめる。Motion Lab（https://motion-lab-dev.netlify.app ）は同じモジュールで動いていて、Joy-Con の生の報告、読み解いた値、姿勢、ハブの出力を段ごとに見られる。そこで正しければゲーム側、おかしければ機器側の問題と分けられる。自分のアプリにも、値を写して送れる確認用の表示を用意しておく。

## 新しい機器に対応する

`SensorPlugin` を実装して `hub.use()` に渡せば、ゲーム側は変えなくてよい。進め方は `references/method.md`、書き方は `references/devices/new-device.md`、守る約束事は `references/api.md`。

## 資料

- `references/method.md` — 未知の機器を段階ごとに確かめて組み込む方法と、機器を問わない決まり
- `references/api.md` — MotionFrame・設定・座標・プラグインの約束事・スマホリモコンの通信の形
- `references/mapping.md` — 動きから操作への割り当てと実装例
- `references/devices/` — `joycon.md` `phone.md` `remote-phone.md` `camera.md` `gamepad-keyboard.md` `new-device.md`
- `assets/motion-sensors.js` / `assets/types/` — 同梱のモジュールと型定義
- `templates/controller.html` — スマホリモコンの送り手のページ（ビルドなし）
