# 新しい機器を足す

進め方は `../method.md` の9つの段。ここでは、段7「1つの形にそろえる」の書き方をまとめる。約束事の全体は `../api.md`。

## どの口から読むか

| 機器 | ブラウザの口 | 条件 |
| --- | --- | --- |
| USB・Bluetooth のゲーム機器（HID） | WebHID（`navigator.hid`） | PC の Chrome / Edge |
| マイコン・自作のセンサー（シリアル） | Web Serial（`navigator.serial`） | PC の Chrome / Edge |
| BLE のセンサー | Web Bluetooth（`navigator.bluetooth`） | Chrome 系。iPhone は不可 |
| MIDI 機器 | Web MIDI（`navigator.requestMIDIAccess`） | Chrome / Edge |
| 別の端末 | WebRTC・WebSocket（`RemoteTransport` を書く） | — |

どれもクリックの中で機器を選ばせ、HTTPS が要る。

## 層を分ける

```
機器 ─▶ 送受信（バイト列） ─▶ 読み解き（数値へ） ─▶ 補正・姿勢 ─▶ プラグイン ─▶ MotionHub
          ↑ ここに仮想の機器を差し込む
```

- 送受信の層を差し替えられるようにする。実機と同じバイト列を返す仮想の機器を作れば、読み解きから上を実機なしで確かめられる（Joy-Con の `joycon.VirtualJoyCon` が例）
- 読み解きは、記録した実物のバイト列でテストする
- 補正と姿勢は、モジュールの部品を使い回せる: `GyroBiasEstimator`（ゼロ点を測り続ける）、`MadgwickFilter`（向きの合成）、`ReportRateMeter`（報告の届き方）、`StillAccelMeter`（止めたときの加速度の大きさ）、`tiltFromOrientation`（向きから傾き）

## プラグインの形

```ts
const myPlugin: SensorPlugin = {
  id: 'my-device',
  kind: 'virtual',
  label: '自作デバイス',
  capabilities: ['tilt', 'buttons'],
  priority: 45,
  isSupported: () => ({ ok: 'serial' in navigator, reason: 'Web Serial が必要です' }),
  isAvailable: () => connected,
  status: () => ({ status: connected ? 'connected' : 'idle' }),
  connect: async () => { /* クリックの中で呼ばれる */ },
  read: ({ settings }) => ({ tilt: { x, y }, buttons: { primary: pressed } }),
  setNeutral: () => { /* 今を基準にする */ },
  hasNeutral: () => true,
  feedback: (strength, ms) => { /* 振動など */ },
  subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  describe: () => '操作の説明',
};
hub.use(myPlugin);
```

- `read()` は毎フレーム呼ばれる。機器のイベントで値を更新しておき、`read()` は最新値を返すだけにする
- 傾きは `tiltFromOrientation(q, neutral, settings.maxTiltDeg)` で出すと、ほかの機器とそろう
- 出せない値は入れない（`undefined`）。`capabilities` と食い違わせない
- 複数台を出す機器は `SensorProvider`（`sources()` を持つ）にする
- 確認用の値（報告の届き方、止めたときの加速度の大きさなど）を外から読めるようにしておく
