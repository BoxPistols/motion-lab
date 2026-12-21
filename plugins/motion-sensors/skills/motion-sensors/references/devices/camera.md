# カメラ（MediaPipe） — `cameraPlugin()`

- MediaPipe Pose Landmarker を実行時に CDN（jsDelivr）から、モデルを storage.googleapis.com から読む。CSP や社内網で塞がれるときは `loadVision` `wasmBase` `modelUrl` で自前の配信先に替える（npm の `@mediapipe/tasks-vision` を使ってよい）
- 手首の位置を「肩の中点を原点、肩幅を1」にして出す（カメラとの距離・体格に左右されない）。鏡写しで、本人の右 = 画面の右
- `reach`（既定 1.1 肩幅）動かすと pointer が 1。`setNeutral()` で今の手の位置を中心にする
- 両手を頭の上に上げると `primary`
- GPU が使えない端末では検出が遅い（数fps）。`model: 'lite'`（既定）を使う
- 映像は端末の中だけで処理する。外へ送らないことを画面に書く
- 試験: `camera.simulate()` と `camera.pushLandmarks(syntheticPose({ x, y }))`

## どの機器にも共通の条件

- センサー・カメラ・WebHID は **HTTPS か localhost** でしか使えない
- 許可・機器の選択は **ボタンのクリックの中** で求める
- iframe の中では許可が通らないことがある（`allow="camera; gyroscope; accelerometer; hid"` が要る）
