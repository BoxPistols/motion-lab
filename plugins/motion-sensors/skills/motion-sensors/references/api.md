# API

## 座標の決まり

| 値 | 基準 | 範囲・単位 |
| --- | --- | --- |
| `tilt` `stick` `pointer` | 画面。x は右が+、y は下（手前）が+ | -1..1 |
| `orientation` | センサー座標 → 地球座標（z が上）の回転 | 四元数 `[w, x, y, z]` |
| センサー座標 | x 右 / y 前（端末の上端）/ z 上（画面・ボタン面） | — |
| `angularVelocity` | センサー座標 | rad/s |
| `acceleration` | センサー座標。静止時は上向きに約1 | G |

three.js で姿勢を表示するときは `object.quaternion.set(q[1], q[2], q[3], q[0])` とし、親を x軸まわりに -90° 回す（地球の z上 → three.js の y上）。

## MotionFrame

```ts
interface MotionFrame {
  sourceId: string | null;      // 選ばれているソース
  sourceLabel: string;
  kind: SourceKind | null;      // 'joycon' | 'virtual' | 'gamepad' | 'phone' | 'remote-phone' | 'camera' | 'keyboard'
  capabilities: Capability[];   // このソースが出せる値
  t: number;
  tilt: Vec2;                   // デッドゾーン・感度・カーブ・平滑化・反転の後
  rawTilt: Vec2;                // それらをかける前
  stick: Vec2;                  // デッドゾーンのみ
  buttons: { primary; secondary; tertiary; menu };  // 押している間 true
  pressed: { ... };             // このフレームで押された
  released: { ... };            // このフレームで離された
  orientation: Quat | null;
  angularVelocity: Vec3 | null;
  acceleration: Vec3 | null;
  pointer: Vec2 | null;
  swing: { speed: 0..1; dir: Vec2; active: boolean; hit: boolean; peak: number };
  confidence: number;           // 0..1（カメラの検出の確かさなど）
}
```

`swing.hit` は、速さが `swingThreshold` を超えてから山を過ぎた1フレームだけ true になる。いったん閾値を下回るまで次は出ない（1回の振りで1回）。

速さの元: プラグインが `swingSpeed` を出していればそれ、無ければ角速度の大きさ（20 rad/s で 1）、それも無ければ `pointer` の移動の速さ（6 単位/秒で 1）。

## MotionHub

```ts
const hub = createMotionHub({ settings?, storageKey?, now? });
hub.use(pluginOrProvider)      // 戻り値を呼ぶと登録を外す
hub.all() / hub.sources()      // 全部 / 今使えるもの（優先度順）
hub.activeSource()
hub.setActive('auto' | id)
hub.update({ deadzone: 0.1 })  // 設定を変える（storageKey があれば保存）
hub.setNeutral()               // 選択中のソースの今の姿勢を傾き0にする
hub.feedback(strength, ms)     // 振動など
hub.poll(): MotionFrame        // 毎フレーム1回
hub.subscribe(fn) / hub.getVersion()   // React の useSyncExternalStore に渡せる
```

`createDefaultHub()` は Joy-Con / Gamepad / この端末 / キーボードを登録済みのハブと、Joy-Conのプロバイダー（`joycon.options.tilt = 'imu' | 'stick'`）を返す。

### 設定（MotionSettings）

| 名前 | 既定 | 意味 |
| --- | --- | --- |
| `deadzone` | 0.06 | 円形のデッドゾーン |
| `sensitivity` | 1 | 倍率 |
| `curve` | 1 | 1より大きいと中心付近が鈍い |
| `maxTiltDeg` | 25 | モーション系で、この角度を傾き1とする |
| `smoothing` | 0.35 | 0..1、小さいほどなめらか（遅れる） |
| `invertX` `invertY` `swapXY` | false | |
| `swingThreshold` | 0.35 | 振りとみなす速さ |

## プラグインの約束事

書き方の例は `devices/new-device.md`。守ること:

- `read()` は軽くする（毎フレーム呼ばれる）。センサーのイベントで値を更新しておき、`read()` は最新値を返すだけにする
- 値の座標は上の決まりに合わせる。傾きは `tiltFromOrientation(q, neutral, settings.maxTiltDeg)` を使うと他の機器とそろう
- 出せない値は入れない（`undefined`）。`capabilities` と食い違わせない
- 接続・許可は `connect()` に寄せ、作った時点では求めない
- 優先度（`priority`）は既存の機器との並び（Joy-Con 50、スマホリモコン 40、カメラ 35、この端末 30、Gamepad 20、キーボード 0）を見て決める

## スマホリモコンの通信の形

JSON を1件ずつ送る。

| 向き | 中身 | 意味 |
| --- | --- | --- |
| スマホ → ゲーム | `{t:'hello', face}` | 接続した（`face` は画面を自分に向けて持つか `'in'`、外へ向けるか `'out'`） |
| スマホ → ゲーム | `{t:'s', q:[x,y,z,w], w:[x,y,z], ts}` | 姿勢（端末 → 地球の四元数）と角速度（rad/s、端末の x・y・z 軸まわり） |
| スマホ → ゲーム | `{t:'cal', q}` | 「構えを登録」を押した。この姿勢を基準にする |
| スマホ → ゲーム | `{t:'tap', id}` | ボタンを押した瞬間（`id` は primary / secondary / tertiary / menu） |
| スマホ → ゲーム | `{t:'btn', id, down}` | ボタンを押している・離した |
| スマホ → ゲーム | `{t:'mv', x, y}` | 親指パッド（-1..1） |
| ゲーム → スマホ | `{t:'hit', p}` | 反応。`p`（0..1）の強さでスマホが振動する |

受け手は、古い形の `{t:'smash'}`（primary）と `{t:'spin'}`（secondary）も読む。

姿勢は、ブラウザの `deviceorientation` の角度（alpha・beta・gamma）を W3C の決まり（Z → X' → Y'' の順の回転）で四元数に直したもの。オイラー角のまま送らない（真上を向いたときなどに値が飛ぶ）。
