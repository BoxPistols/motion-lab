# Joy-Con（WebHID） — `joyconProvider()` / `joyConHub`

- 対応: PCの Chrome / Edge 89以降。Safari・Firefox・iOS は不可
- 先に OS の Bluetooth 設定でペアリングする。`joyConHub.request()` で選び、`device.initialize()` で初期化する
- 初期化の手順: 0x02 デバイス情報 → 0x10 SPIから補正値 → 0x03 モード0x30 → 0x40 IMU有効化 → 0x48 振動有効化 → 0x30 ランプ
- **モードを先に切り替えてから IMU を有効にする。** 逆の順では、ACK が返っても 0x30 のレポートの IMU の値が 0 のままになることが実機であった。0 が 400ms 続いたら、`device` が 0x40 01 を1秒に1回まで送り直す（`device.imuReenableCount` で回数を見られる）
- 傾きは、最初のサンプルで加速度に合わせ、止まっているのに15度以上ずれていたら合わせ直す（水平の向きはなるべく保つ）。利用する側で `filter.resetFromAccel()` を呼ばなくてよい
- 0x30 は約15ms（66Hz）ごと、1レポートにIMU 3サンプル
- 姿勢は Madgwick フィルター（`device.filter`）。地磁気が無いのでヨーはずれる。傾きは重力から出すのでずれない
- ジャイロのゼロ点: 既定で、止めている間に約1秒ごとに測り続ける（`device.gyroBias.auto`）。つないだ直後に動かしていても、あとで止めたときに入る。毎秒5度より大きい値と、前の値から1度以上離れた値は、ゆっくり一定に回している区間かもしれないので採らない（離れた値は5回続いたら採る）。決まりは `new JoyConDevice(hid, { autoGyroBias: { ... } })` で変えられ、`false` で止まる。すぐ測りたいときは `device.gyroBias.start(600, onDone)`（約3秒、止まっていれば必ず採る）
- 姿勢の計算に渡す1サンプルの時間幅は、センサーの間隔 5ms（`IMU_SAMPLE_DT`）で固定する（`device.fixedSampleTime`）。報告が届いた時刻の間隔から求めると、画面の処理が重いときにまとめて届いた報告で時間幅が狂い、振るたびに向きがずれていく
- 確かめるための値: `device.reportRate.latest`（2秒ごとの報告の届き方。毎秒の回数・間隔の最大・まとめて届いた割合）、`device.stillAccel.stats`（止まっているときの加速度の大きさ。1G から外れていたら換算の誤りを疑う。8%以上外れるとログに警告を出す）
- IMU の軸の向きは L/R で違うことがある。`device.axisMap` で並べ替え、平置きで z ≈ +1G、上端を上げて y が+、右側を上げて x が+ になるように合わせる
- Steam・BetterJoy など、コントローラーを掴むアプリがあると開けない
- プロトコルはコミュニティの解析資料（dekuNukem/Nintendo_Switch_Reverse_Engineering）による。書き込み系のサブコマンド（0x11 SPI書き込みなど）は送らない

## 左右2台を同時に読む

`MotionHub` が読むソースは一度に1つ。両手に別々の役を割り当てるときは、`joyConHub.devices` を直接読む。

```js
import { joyConHub, gravityInSensor } from './motion-sensors.js';

// クリックの中で呼ぶ。選択の画面は1回に1台なので、2台なら2回押してもらう
connectButton.onclick = async () => {
  for (const d of await joyConHub.request()) await d.initialize();
};

function readHands() {
  const hands = { left: null, right: null };
  for (const d of joyConHub.devices) {
    if (d.closed || !d.imuCorrected) continue;
    const side = d.kind === 'joycon-left' ? 'left' : d.kind === 'joycon-right' ? 'right' : null;
    if (!side) continue;
    hands[side] = {
      up: gravityInSensor(d.filter.q),              // 機器から見た上の向き
      speedDeg: Math.hypot(...d.imuCorrected.gyro), // 回る速さ [度/秒]
    };
  }
  return hands; // 毎フレーム1回呼ぶ
}
```

- 振りの速さは、2台を足さずに速いほうを使う。足すと、両手で軽く振っただけで強い振りになる
- 同じ Joy-Con が Gamepad API にも見えることがある。両方読むなら、つないだ機器と同じ製品番号のゲームパッドを読み飛ばす

## 実機なしで確かめる

- `joyConHub.addVirtual('L')` は実機と同じHIDのバイト列を返す仮想デバイス。初期化から姿勢の計算まで、実機と同じ道筋を通る
- `device.hid.setPose(roll, pitch)` `setButton('A', true)` で操作できる。応答の取りこぼし（`faults.dropRate`）も入れられる
- Motion Lab（https://motion-lab-dev.netlify.app ）の「Joy-Con」の1〜5で、接続・生の報告・サブコマンド・読み解いた値・姿勢を段ごとに見られる。4では、止めたときの加速度の大きさと報告の届き方も出る

## どの機器にも共通の条件

- センサー・カメラ・WebHID は **HTTPS か localhost** でしか使えない
- 許可・機器の選択は **ボタンのクリックの中** で求める
- iframe の中では許可が通らないことがある（`allow="camera; gyroscope; accelerometer; hid"` が要る）
