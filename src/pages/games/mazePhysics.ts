/**
 * Tilt Maze の物理。表示や入力から切り離し、テストできるようにしてある。
 * 座標は「マス」単位。マス (i, j) は [i, i+1] × [j, j+1] を占める。y は下が+。
 */

export interface MazeLevel {
  name: string;
  map: string[];
}

export const LEVELS: MazeLevel[] = [
  {
    name: 'はじめの一歩',
    map: [
      '###########',
      '#S........#',
      '#.........#',
      '#######...#',
      '#.........#',
      '#..O......#',
      '#...#######',
      '#........G#',
      '###########',
    ],
  },
  {
    name: '分かれ道',
    map: [
      '#############',
      '#S..#.......#',
      '#...#...O...#',
      '#...#..###..#',
      '#.......#...#',
      '#####...#...#',
      '#...O...#...#',
      '#.......#...#',
      '#..######...#',
      '#.........#G#',
      '#############',
    ],
  },
  {
    name: '落とし穴の回廊',
    map: [
      '###############',
      '#S....O.......#',
      '#.###...#####.#',
      '#...#.O.#...#.#',
      '###.#...#.#.#.#',
      '#...#####.#...#',
      '#.O.......#.O##',
      '#...###.###...#',
      '#.#...#...O...#',
      '#...#...#...#G#',
      '###############',
    ],
  },
];

export interface Vec {
  x: number;
  y: number;
}

export interface ParsedLevel {
  w: number;
  h: number;
  walls: boolean[][];
  holes: Vec[];
  start: Vec;
  goal: Vec;
}

export function parseLevel(level: MazeLevel): ParsedLevel {
  const h = level.map.length;
  const w = Math.max(...level.map.map((r) => r.length));
  const walls: boolean[][] = [];
  const holes: Vec[] = [];
  let start: Vec = { x: 1.5, y: 1.5 };
  let goal: Vec = { x: w - 1.5, y: h - 1.5 };
  for (let j = 0; j < h; j++) {
    walls.push([]);
    for (let i = 0; i < w; i++) {
      const c = level.map[j][i] ?? '#';
      walls[j].push(c === '#');
      if (c === 'O') holes.push({ x: i + 0.5, y: j + 0.5 });
      if (c === 'S') start = { x: i + 0.5, y: j + 0.5 };
      if (c === 'G') goal = { x: i + 0.5, y: j + 0.5 };
    }
  }
  return { w, h, walls, holes, start, goal };
}

export const BALL_RADIUS = 0.28;
const HOLE_RADIUS = 0.3;
const GOAL_RADIUS = 0.42;
const GRAVITY = 16; // 最大に傾けたときの加速度 [マス/s²]
const FRICTION = 1.1;
const RESTITUTION = 0.35;
const MAX_SPEED = 9;

export interface BallState {
  p: Vec;
  v: Vec;
}

export type StepEvent = { type: 'wall'; speed: number } | { type: 'hole' } | { type: 'goal' };

export function isWall(lv: ParsedLevel, i: number, j: number) {
  if (i < 0 || j < 0 || i >= lv.w || j >= lv.h) return true;
  return lv.walls[j][i];
}

/** 1フレーム進める。tilt は -1..1（x: 右, y: 下） */
export function step(lv: ParsedLevel, b: BallState, tilt: Vec, dt: number): StepEvent[] {
  const events: StepEvent[] = [];
  b.v.x += tilt.x * GRAVITY * dt;
  b.v.y += tilt.y * GRAVITY * dt;
  const f = Math.max(0, 1 - FRICTION * dt);
  b.v.x *= f;
  b.v.y *= f;
  const sp = Math.hypot(b.v.x, b.v.y);
  if (sp > MAX_SPEED) {
    b.v.x *= MAX_SPEED / sp;
    b.v.y *= MAX_SPEED / sp;
  }
  // すり抜けないよう、1回の移動を0.1マス以下に分ける
  const n = Math.max(1, Math.ceil((Math.hypot(b.v.x, b.v.y) * dt) / 0.1));
  const sdt = dt / n;
  let maxImpact = 0;
  for (let s = 0; s < n; s++) {
    b.p.x += b.v.x * sdt;
    b.p.y += b.v.y * sdt;
    maxImpact = Math.max(maxImpact, collide(lv, b));
  }
  if (maxImpact > 1.5) events.push({ type: 'wall', speed: maxImpact });
  for (const hole of lv.holes) {
    if (Math.hypot(b.p.x - hole.x, b.p.y - hole.y) < HOLE_RADIUS) {
      events.push({ type: 'hole' });
      return events;
    }
  }
  if (Math.hypot(b.p.x - lv.goal.x, b.p.y - lv.goal.y) < GOAL_RADIUS) events.push({ type: 'goal' });
  return events;
}

/** 壁との衝突を解消し、ぶつかった速さを返す */
function collide(lv: ParsedLevel, b: BallState): number {
  const r = BALL_RADIUS;
  let impact = 0;
  for (let j = Math.floor(b.p.y - r); j <= Math.floor(b.p.y + r); j++) {
    for (let i = Math.floor(b.p.x - r); i <= Math.floor(b.p.x + r); i++) {
      if (!isWall(lv, i, j)) continue;
      const cx = Math.max(i, Math.min(b.p.x, i + 1));
      const cy = Math.max(j, Math.min(b.p.y, j + 1));
      let dx = b.p.x - cx;
      let dy = b.p.y - cy;
      let d = Math.hypot(dx, dy);
      if (d >= r) continue;
      if (d < 1e-6) {
        // 中心がマスの中に入った場合は、近い辺から押し出す
        const left = b.p.x - i;
        const right = i + 1 - b.p.x;
        const top = b.p.y - j;
        const bottom = j + 1 - b.p.y;
        const m = Math.min(left, right, top, bottom);
        dx = m === left ? -1 : m === right ? 1 : 0;
        dy = m === top ? -1 : m === bottom ? 1 : 0;
        d = 0;
      } else {
        dx /= d;
        dy /= d;
      }
      const pen = r - d;
      b.p.x += dx * pen;
      b.p.y += dy * pen;
      const vn = b.v.x * dx + b.v.y * dy;
      if (vn < 0) {
        b.v.x -= (1 + RESTITUTION) * vn * dx;
        b.v.y -= (1 + RESTITUTION) * vn * dy;
        impact = Math.max(impact, -vn);
      }
    }
  }
  return impact;
}
