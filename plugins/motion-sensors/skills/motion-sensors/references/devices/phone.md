# この端末のセンサー（スマホ・タブレット） — `deviceMotionPlugin()`

- iOS 13以降は `DeviceOrientationEvent.requestPermission()` が必要（`connect()` が呼ぶ）。一度拒否されると Safari を閉じるまで聞き直せない
- 傾きは画面の回転（`screen.orientation.angle`）を補正済み
- 決定ボタンは `data-tap-surface` 属性を付けた要素へのタップ
- PCには無い。Chrome DevTools の「Sensors」パネルで擬似的に動かせる
- 画面が消えないよう、遊んでいる間は `navigator.wakeLock.request('screen')` を取る
- 振動は `navigator.vibrate`（Android のみ。iPhone では無視される）

## 実機なしで確かめる

- Chrome DevTools の「Sensors」パネルで、向きを擬似的に動かせる
- 自動テストでは、試験用のプラグイン（`read()` が値を返すだけのもの）を `hub.use()` する

## どの機器にも共通の条件

- センサー・カメラ・WebHID は **HTTPS か localhost** でしか使えない
- 許可・機器の選択は **ボタンのクリックの中** で求める
- iframe の中では許可が通らないことがある（`allow="camera; gyroscope; accelerometer; hid"` が要る）
