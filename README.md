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

- `pnpm build:sensors` で `packages/sensors/dist/motion-sensors.js`（依存なしの1ファイル、約70KB）と型定義を作る
- `pnpm build:plugin` でそれを Claude Code プラグイン（`plugins/motion-sensors/`）に同梱する
- スマホリモコンの通信の形は、卓球ゲーム（[takkyu-3d-table-tennis](https://github.com/BoxPistols/takkyu-3d-table-tennis)）の `controller.html` を元にしている。0.4.0 から接続IDの前置きを分けたので、そのままではつながらない（受け手の `idPrefix: 'ttr-'` でつながる）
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

## 確かめた範囲

実機・仮想デバイス・未確認を分けて書く。仮想デバイスは実機と同じバイト列を返すが、実機のくせ（届き方の乱れ、補正値の個体差）までは再現しない。

| 機器 | 実機 | 仮想・テスト | 残っていること |
| --- | --- | --- | --- |
| Joy-Con R（PCの Chrome） | 接続、初期化、Tilt Maze まで遊べた | 全段階 | 平置きのときの加速度の大きさが 1G からずれる（下の「既知の不具合」） |
| Joy-Con L（PCの Chrome） | 未確認 | 全段階 | 軸の向きを Stage 5 で合わせて保存する |
| スマホのセンサー（この端末） | 未確認 | Chrome DevTools の擬似センサー | iOS の許可の流れ |
| スマホリモコン | 元にした通信の形（姿勢・角速度・構え）は、卓球の本番で使われている。このモジュールの送り手と受け手の組み合わせは未確認 | 同じブラウザの2つのタブ（BroadcastChannel） | Motion Lab の `#/controller` と別端末の組み合わせ |
| カメラ（MediaPipe Pose） | 未確認 | Chromium の擬似カメラ映像で、読み込みと検出が回る | 人が映った映像での精度 |
| Gamepad / キーボード | 未確認 | テスト | なし |

- Joy-Con（WebHID）は **PCの Chrome / Edge** でのみ動く。Safari・Firefox・iOS は使えない。Joy-Con 2 は対象外
- プロトコルの値はコミュニティの解析資料（[dekuNukem/Nintendo_Switch_Reverse_Engineering](https://github.com/dekuNukem/Nintendo_Switch_Reverse_Engineering)）に基づく
- 振動のエンコードは、中立値（320Hz / 160Hz / 振幅0）と上限値をテストで確かめたのみ

### 既知の不具合

- **Joy-Con の加速度の大きさが、置いたときに 1G からずれる。** 工場の補正値から G へ直す式に疑いがあり、実機の生値で確かめている。ずれが大きいと、重力による向きの補正が止まる

## 公開

| 公開先 | 中身 | 出し方 |
| --- | --- | --- |
| Netlify（[motion-lab-dev.netlify.app](https://motion-lab-dev.netlify.app)） | 検証用の画面 | `main` に入ると公開される。設定は `netlify.toml` |
| `plugins/motion-sensors/` | Claude Code のプラグイン（スキルとモジュールの1ファイル） | `pnpm build:plugin` で作り直して、コミットする |

### 版の上げ方

版の元は `packages/sensors/package.json`。5か所（ルートとモジュールの package.json、plugin.json、marketplace.json、`packages/sensors/src/version.ts`）を1回でそろえる。

```bash
node scripts/set-version.mjs 0.3.0   # 5か所を書き換える
pnpm build:plugin                    # 同梱し直す（先頭の版の表記も変わる）
# CHANGELOG.md に追記して、PR にする
```

CI は `node scripts/set-version.mjs --check` で、5か所がそろっているかを確かめる。同梱した `motion-sensors.js` の先頭には版とライセンスが入り、`import { VERSION }` で版を読める。

## Claude Code プラグイン: motion-sensors

Webゲームにモーション入力（Joy-Con・スマホ・カメラ・Gamepad）を組み込むスキルと、依存なしのセンサーモジュール（1ファイル）をまとめたプラグイン。以前のスキル phone-motion-controller の中身も取り込んだので、そちらは使わない。

```
/plugin marketplace add BoxPistols/motion-lab
/plugin install motion-sensors@motion-lab
```

いまはリポジトリが非公開なので、入れられるのはこのリポジトリを読める人だけ。中身は `plugins/motion-sensors/`。モジュールを作り直したら `pnpm build:plugin` で同梱し直す。

スキルの中身は3つの層に分かれている。

| 層 | ファイル | 持ち運べる範囲 |
| --- | --- | --- |
| 方法 | `references/method.md` | 機器も言語も問わない（未知の機器を9つの段で確かめて組み込む） |
| 約束事 | `references/api.md` `references/mapping.md` | ブラウザのアプリ全般（MotionFrame、座標、プラグイン、割り当て） |
| 機器ごと | `references/devices/*.md` | その機器だけ |

入口の `SKILL.md` は、依頼の種類と動かし方から、どの資料を読むかを決めるだけにしている。

### スキルの試し方

```bash
cd plugins/motion-sensors
claude plugin eval . --runs 1 --no-publish
```

`evals/` に、発火して正しく答えるべき4題（傾きの迷路、自作のシリアルの IMU、スマホリモコン、Joy-Con の向きの流れ）と、発火すべきでない1題（フォームの検証）がある。

## ライセンス

MIT（`LICENSE`）。任天堂の公式のものではない。Joy-Con は任天堂の商標。

## 履歴

卓球ゲームのリポジトリ（BoxPistols/takkyu-3d-table-tennis）の `motion-lab/`・`plugins/`・`.claude-plugin/` から、履歴ごと切り出した（#9・#16・#19・#21）。
