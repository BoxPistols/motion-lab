# 動きから操作への割り当て

## 割り当ての考え方

- 「何で操作するか」ではなく「どう動かすか」から決める。読む値は SKILL.md の表のとおり
- 傾きは構えとの差で読む（開始前に `hub.setNeutral()`）。持ちやすい最大の角度は 20〜30°。スマホは 25° 前後
- 振りは瞬間の値ではなく、直近 0.15〜0.2 秒の最大値を使う。打つ瞬間より少し前が一番速いため。`swing.hit` と `swing.peak` はこの形で出る
- 位置はセンサーでは正確に取れない。取れるのは向きと回転の速さだけ。位置が要るゲームは自動で寄せるか、スティックやカメラと組み合わせる
- 振れない機器（キーボード・Gamepad）では、ボタンで同じ操作ができるようにする

## ゲームごとの割り当て

| 用途 | 向き・傾き | 回転の速さ・振り | ボタン |
| --- | --- | --- | --- |
| 迷路・玉転がし | 盤面の傾き（`tilt`） | 使わない | 開始・やり直し |
| 卓球・テニスのラケット | 面の角度（開く・かぶせる）を `orientation` から | 先端の速さ＝打球の強さと向き。速さ＝角速度×腕の長さ（肩から約0.45m＋手から先0.15m） | スマッシュなど |
| 剣・バット | 刃の向きを `orientation` から | `swing.hit` で当たり判定、`swing.peak` で強さ | 構え直し |
| 飛行（ドローン・飛行機） | 前後の傾き＝前進・後退、左右の傾き＝旋回 | 使わないか、急な操作の判定 | 上昇・下降、カメラ |
| 投げる（ボール・ダーツ） | 狙う方向 | 振りの最大値＝球の速さ | 捕球（タイミング判定） |
| 音楽（MIDI） | 角度を CC（フィルター・ワウ・音程） | 振り下ろし＝発音、速さ＝ベロシティ | 録音・重ね録り |

音楽では、画面側で Web MIDI（`navigator.requestMIDIAccess`、Chrome・Edge のみ）に出す。Mac では IAC バス経由で DAW へ送れる。

## 傾けて転がす（迷路・玉転がし）

```js
const f = hub.poll();
ball.vx += f.tilt.x * 16 * dt;   // 最大に傾けたときの加速度
ball.vy += f.tilt.y * 16 * dt;
ball.vx *= 1 - 1.1 * dt;         // 摩擦
// 盤面の見た目も傾けると、入力が伝わったことが分かる
board.rotation.x = f.tilt.y * 0.2;
board.rotation.z = -f.tilt.x * 0.2;
if (hitWall) hub.feedback(Math.min(0.8, impact / 8), 60);
```

## 振って打つ（ラケット・剣・投げる）

```js
const f = hub.poll();
if (f.swing.hit) {
  const power = f.swing.peak;          // 0..1
  const dir = f.swing.dir;             // 振った向き（画面基準）
  hitBall(power, dir);
  hub.feedback(0.4 + power * 0.5, 40);
}
```

- 判定が敏感すぎる・鈍すぎるときは `hub.update({ swingThreshold })`
- カメラでは手首の移動の速さで同じ `swing` が出る

## 向きをそのまま使う（3Dのラケット・剣）

```js
// three.js。orientation は [w, x, y, z]（センサー → 地球、z が上）
const q = new THREE.Quaternion(f.orientation[1], f.orientation[2], f.orientation[3], f.orientation[0]);
rel.copy(neutralQ).invert().multiply(q);          // 構えからの回転（構えたときの機器の座標で表す）
face.set(0, 0, 1).applyQuaternion(rel);           // 画面・ボタン面の向き（ラケット面）
omega.set(...f.angularVelocity).applyQuaternion(rel);
tipV.crossVectors(omega, leverArm);               // 先端の速さ[m/s] = 角速度 × 腕の長さ
```

- 構えは、ボタンを押したときの `f.orientation` を `neutralQ` として持っておく。`leverArm` も構えたときの機器の座標で置く（例: 機器の上端の方向へ 0.6m なら `(0, 0.6, 0)`）
- 画面に表示するときは `object.quaternion` に `q` を入れ、親を x軸まわりに -90° 回す（地球の z上 → three.js の y上）
- 右利きのフォアハンドなら、縦の軸まわりの回転で先端が左へ動く。自動テストでは、合成した姿勢と角速度を流して、この向きになるかを確かめる

## 指して選ぶ（カーソル・位置合わせ）

```js
const f = hub.poll();
if (f.pointer) {
  cursor.x = (f.pointer.x * 0.5 + 0.5) * width;
  cursor.y = (f.pointer.y * 0.5 + 0.5) * height;
}
```

`pointer` を出すのはカメラだけ。ほかの機器では `tilt` を積分してカーソルを動かすと、どの機器でも使える（`cursor.x += f.tilt.x * speed * dt`）。

## どの機器でも遊べるようにする

```js
const caps = hub.activeSource()?.capabilities ?? [];
if (!caps.includes('swing')) showHint('Space で打つ');      // 振れない機器はボタンで代わり
const shoot = f.swing.hit || f.pressed.primary;
```

選択を「自動」にしておくと、機器から値が途絶えたとき（スマホリモコンは3秒）に、次に優先度の高い機器へ切り替わる。キーボードは常に残る。

## React で使う

```tsx
const version = useSyncExternalStore(hub.subscribe, hub.getVersion); // 接続・設定の変化で再描画
useEffect(() => {
  let raf = requestAnimationFrame(function loop() {
    const f = hub.poll();     // 毎フレームの値は state に入れず、ref や three.js のオブジェクトへ直接書く
    step(f);
    raf = requestAnimationFrame(loop);
  });
  return () => cancelAnimationFrame(raf);
}, []);
```
