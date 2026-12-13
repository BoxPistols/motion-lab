# 実装例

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

- 開始前に「水平にする」（`hub.setNeutral()`）
- `maxTiltDeg` は 20〜30° が持ちやすい。スマホは 25° 前後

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

- 姿勢でラケット面の向きを決めるなら `f.orientation` を使う（three.js へは `set(q[1], q[2], q[3], q[0])`）
- 振りの判定が敏感すぎる・鈍すぎるときは `hub.update({ swingThreshold })`
- カメラでは手首の移動の速さで同じ `swing` が出る

## 指して選ぶ（カーソル・位置合わせ）

```js
const f = hub.poll();
if (f.pointer) {
  cursor.x = (f.pointer.x * 0.5 + 0.5) * width;
  cursor.y = (f.pointer.y * 0.5 + 0.5) * height;
}
```

- `pointer` を出すのはカメラだけ。ほかの機器では `tilt` を積分してカーソルを動かす形にすると、どの機器でも使える:
  `cursor.x += f.tilt.x * speed * dt`

## どの機器でも遊べるようにする

```js
const caps = hub.activeSource()?.capabilities ?? [];
if (!caps.includes('swing')) showHint('Space で打つ');      // 振れない機器はボタンで代わり
const shoot = f.swing.hit || f.pressed.primary;
```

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

センサーは毎秒60〜200回届く。届くたびに setState しない。
