# Motion Lab

ブラウザでモーション入力を試す検証環境。Joy-Conの最初の接続から、ゲームとして遊べるところまでを7段階で確かめる。

- React 19 / TypeScript / Vite / MUI / React Three Fiber / Recharts
- バックエンドなし。センサーの取得と処理はブラウザ内で完結する

## 起動

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm dev:https    # スマホのセンサーを試すとき（同じLANから https://<PCのIP>:5173）
pnpm test         # アプリとセンサーモジュールのテスト
pnpm typecheck
pnpm build
```

Joy-Con（WebHID）は **PCの Chrome / Edge** でのみ動く。Safari・Firefox・iOSは未対応。

## 段階

| Stage | 画面 | 確かめること |
| --- | --- | --- |
| 1 接続 | `#/joycon/1` | WebHIDで選んで `open()` できるか。HIDのコレクションとレポートID |
| 2 生レポート | `#/joycon/2` | 届くレポートID（0x3F / 0x21 / 0x30）と周期。生ログのJSON保存、貼り付けた16進の解析 |
| 3 サブコマンド | `#/joycon/3` | 0x01で送り0x21でACKが返るか。初期化手順を1つずつ実行、SPI読み出し、ランプ・振動 |
| 4 デコード | `#/joycon/4` | ボタン・スティック（SPIの補正値で -1..1）・IMU（G / deg/s） |
| 5 IMU・姿勢 | `#/joycon/5` | ジャイロのゼロ点補正、軸の並べ替え、Madgwickフィルター、3D表示 |
| 6 統合入力 | `#/input` | Joy-Con / スマホ / カメラ / Gamepad / キーボードを同じ `MotionFrame` にそろえる |
| 7 ゲーム | `#/maze` | Tilt Mazeを統合入力で遊ぶ（Joy-Conなら衝突で振動） |

各段階のチェック項目は概要画面に並び、条件を満たすと自動で記録される。**実機で達成したか、仮想デバイスで達成したかを分けて残す。**

## 仮想Joy-Con

実機が無くても全段階を通せるよう、`VirtualJoyCon` が実機と同じバイト列を返す。

- サブコマンドに0x21で応答（デバイス情報、SPI読み出し、モード切替、IMU有効化など。未知のIDはNACK）
- 0x30モードでは15msごとにIMU 3サンプル付きのレポートを送る。SPIには既定値からずらした工場補正値を書いてある
- 応答の取りこぼし・遅延・ジャイロのずれを注入できる（再送処理やゼロ点補正の確認用）

## センサーモジュール（`packages/sensors` / `@motion-lab/sensors`）

外部入力をプラグインとして1つのハブに登録し、どの機器でも同じ `MotionFrame` を返す。外部ライブラリに依存しない。

| プラグイン | 機器 | 出す値 |
| --- | --- | --- |
| `joyconProvider()` | Joy-Con（WebHID、仮想を含む） | tilt / stick / buttons / orientation / 角速度 / 加速度 / swing / 振動 |
| `remotePhonePlugin()` | スマホをリモコンにする（WebRTC / BroadcastChannel） | tilt / stick / buttons / orientation / 角速度 / swing / 振動 |
| `cameraPlugin()` | カメラ + MediaPipe Pose | tilt / pointer / buttons / swing |
| `deviceMotionPlugin()` | この端末のセンサー | tilt / orientation / 角速度 / 加速度 / buttons / swing |
| `gamepadProvider()` | Gamepad API | tilt / stick / buttons / 振動 |
| `keyboardPlugin()` | キーボード | tilt / stick / buttons |

```js
import { createDefaultHub, cameraPlugin } from '@motion-lab/sensors';
const { hub } = createDefaultHub();
hub.use(cameraPlugin());
const f = hub.poll(); // f.tilt, f.pressed.primary, f.swing.hit, f.pointer ...
```

- `pnpm build:sensors` で `packages/sensors/dist/motion-sensors.js`（依存なしの1ファイル、約67KB）と型定義を作る
- `pnpm build:plugin` でそれを Claude Code プラグイン（`plugins/motion-sensors/`）に同梱する
- スマホリモコンの通信の形は卓球ゲーム（[takkyu-3d-table-tennis](https://github.com/BoxPistols/takkyu-3d-table-tennis)）の `controller.html` と同じ。卓球のスマホページでも操作できる
- 卓球ゲームは、ビルドした `motion-sensors.js` を自分のリポジトリの `vendor/` に置いて使う。モジュールを直したら、卓球側のファイルも差し替える

## 構成

```
packages/sensors/src/core/     MotionHub・型・振りの検出・四元数・フィルター
packages/sensors/src/plugins/  入力機器ごとのプラグイン
packages/sensors/src/joycon/   Joy-Conのプロトコル・デバイス・仮想デバイス
src/lib/sensors.ts             アプリで使うハブ（1つだけ）
src/pages/                     各段階の画面、Camera Lab、スマホリモコン、games/（Tilt Mazeと物理）
```

ゲームは `motion.poll()` だけを読み、機器固有の処理に依存しない。

ほかに `#/camera`（Camera Lab、仮想カメラあり）、`#/remote`（スマホリモコンの受け手）、`#/controller`（スマホで開く送り手）がある。

## 実機で確かめていないこと

この環境にはJoy-Conの実機が無いため、以下は仮想デバイスとテストでのみ確認している。実機で Stage 1 から順に確かめること。

- プロトコルの値はコミュニティの解析資料（dekuNukem/Nintendo_Switch_Reverse_Engineering）に基づく
- IMUの軸の向きは機種（L/R）で異なる可能性がある。Stage 5 の手順で合わせ、機種ごとに保存する
- 振動のエンコードは中立値（320Hz/160Hz/振幅0）と上限値をテストで確認したのみ
- カメラは、Chromiumの擬似カメラ映像でMediaPipeの読み込みと検出ループが回ることまで確認した。人が映った映像での検出精度は未確認
- スマホリモコンは同じブラウザの2つのタブ（BroadcastChannel）で確認した。WebRTC（PeerJS）経由の別端末とはつないでいない

## 公開

Netlify のプロジェクト `motion-lab-dev`（https://motion-lab-dev.netlify.app）。`main` に入ると公開される。設定は `netlify.toml`（build `pnpm build`、publish `dist`）。

## Claude Code プラグイン: motion-sensors

Webゲームにモーション入力（Joy-Con・スマホ・カメラ・Gamepad）を組み込む Skill と、依存なしのセンサーモジュール（1ファイル）をまとめたプラグイン。

```
/plugin install motion-sensors --marketplace BoxPistols/motion-lab
```

中身は `plugins/motion-sensors/`。モジュールを作り直したら `pnpm build:plugin` で同梱し直す。

## 履歴

卓球ゲームのリポジトリ（BoxPistols/takkyu-3d-table-tennis）の `motion-lab/`・`plugins/`・`.claude-plugin/` から、履歴ごと切り出した（#9・#16・#19・#21）。
