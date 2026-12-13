import { describe, expect, it } from 'vitest';
import { BALL_RADIUS, isWall, LEVELS, parseLevel, step, type BallState } from './mazePhysics';

/** 幅優先探索で、スタートからゴールまで穴を通らずに行けるか */
function reachable(idx: number) {
  const lv = parseLevel(LEVELS[idx]);
  const holeSet = new Set(lv.holes.map((h) => `${Math.floor(h.x)},${Math.floor(h.y)}`));
  const start = [Math.floor(lv.start.x), Math.floor(lv.start.y)];
  const goal = `${Math.floor(lv.goal.x)},${Math.floor(lv.goal.y)}`;
  const seen = new Set([start.join(',')]);
  const q = [start];
  while (q.length) {
    const [i, j] = q.shift()!;
    if (`${i},${j}` === goal) return true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${i + di},${j + dj}`;
      if (seen.has(k) || isWall(lv, i + di, j + dj) || holeSet.has(k)) continue;
      seen.add(k);
      q.push([i + di, j + dj]);
    }
  }
  return false;
}

describe('Tilt Maze', () => {
  it.each(LEVELS.map((l, i) => [l.name, i] as const))('%s は穴を避けてゴールできる', (_, i) => {
    expect(reachable(i)).toBe(true);
  });

  it('壁を通り抜けず、ぶつかると wall イベントが出る', () => {
    const lv = parseLevel(LEVELS[0]);
    const b: BallState = { p: { ...lv.start }, v: { x: 0, y: 0 } };
    let hit = false;
    // 上の壁へ傾け続ける
    for (let k = 0; k < 240; k++) {
      const ev = step(lv, b, { x: 0, y: -1 }, 1 / 60);
      if (ev.some((e) => e.type === 'wall')) hit = true;
    }
    expect(b.p.y).toBeGreaterThanOrEqual(1 + BALL_RADIUS - 1e-6);
    expect(hit).toBe(true);
  });

  it('傾けなければ止まる', () => {
    const lv = parseLevel(LEVELS[0]);
    const b: BallState = { p: { x: 5.5, y: 1.5 }, v: { x: 3, y: 0 } };
    for (let k = 0; k < 600; k++) step(lv, b, { x: 0, y: 0 }, 1 / 60);
    expect(Math.hypot(b.v.x, b.v.y)).toBeLessThan(0.01);
  });

  it('穴の上に来ると hole', () => {
    const lv = parseLevel(LEVELS[0]);
    const h = lv.holes[0];
    const b: BallState = { p: { x: h.x + 0.1, y: h.y }, v: { x: 0, y: 0 } };
    expect(step(lv, b, { x: 0, y: 0 }, 1 / 60).some((e) => e.type === 'hole')).toBe(true);
  });
});

/** 穴を避けた最短経路（マスの中心の列） */
function path(idx: number) {
  const lv = parseLevel(LEVELS[idx]);
  const holeSet = new Set(lv.holes.map((h) => `${Math.floor(h.x)},${Math.floor(h.y)}`));
  const s = `${Math.floor(lv.start.x)},${Math.floor(lv.start.y)}`;
  const g = `${Math.floor(lv.goal.x)},${Math.floor(lv.goal.y)}`;
  const prev = new Map<string, string | null>([[s, null]]);
  const q = [s];
  while (q.length) {
    const k = q.shift()!;
    if (k === g) break;
    const [i, j] = k.split(',').map(Number);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = `${i + di},${j + dj}`;
      if (prev.has(n) || isWall(lv, i + di, j + dj) || holeSet.has(n)) continue;
      prev.set(n, k);
      q.push(n);
    }
  }
  const out: Array<{ x: number; y: number }> = [];
  for (let k: string | null | undefined = g; k; k = prev.get(k)) {
    const [i, j] = k.split(',').map(Number);
    out.unshift({ x: i + 0.5, y: j + 0.5 });
  }
  return { lv, points: out };
}

describe('物理込みでクリアできる', () => {
  it.each(LEVELS.map((l, i) => [l.name, i] as const))('%s を経路追従でクリアできる（穴に落ちない）', (_, idx) => {
    const { lv, points } = path(idx);
    const b: BallState = { p: { ...lv.start }, v: { x: 0, y: 0 } };
    let wp = 1;
    let cleared = false;
    let fell = false;
    for (let t = 0; t < 60 * 90 && !cleared && !fell; t++) {
      const target = points[Math.min(wp, points.length - 1)];
      const dx = target.x - b.p.x;
      const dy = target.y - b.p.y;
      if (Math.hypot(dx, dy) < 0.3 && wp < points.length - 1) wp++;
      const clampT = (v: number) => Math.max(-1, Math.min(1, v));
      const tilt = { x: clampT(dx * 1.2 - b.v.x * 0.5), y: clampT(dy * 1.2 - b.v.y * 0.5) };
      for (const e of step(lv, b, tilt, 1 / 60)) {
        if (e.type === 'goal') cleared = true;
        if (e.type === 'hole') fell = true;
      }
    }
    expect(fell).toBe(false);
    expect(cleared).toBe(true);
  });
});
