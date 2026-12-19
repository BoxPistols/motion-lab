# Gamepad とキーボード

モーション機器が無い人のための代わりの入力。どちらも `tilt` と `buttons` を出すので、ゲームのコードを変えずに遊べる。

## Gamepad — `gamepadProvider()`

- ブラウザは最初のボタン入力があるまで Gamepad を見せない。「ボタンを押してください」と案内する
- 左スティック = tilt / stick、0 = primary、1 = secondary、2 = tertiary、9 = menu（標準マッピング）
- 振動は `vibrationActuator`（Chrome系）。無ければ何もしない
- Joy-Con も Gamepad として見えることがあるが、IMU は取れない（IMU は WebHID で）

## キーボード — `keyboardPlugin()`

矢印 / WASD = tilt、Space・Enter = primary、Shift・Esc = secondary、E = tertiary、P・Tab = menu。`keys` で変えられる。
