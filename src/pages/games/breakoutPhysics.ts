/**
 * ブロック崩しの物理。表示や入力から切り離し、テストできるようにしてある。
 * 座標は左上が原点で、yは下が+。長さの単位は、横の幅を16とした値。
 */
export const FIELD = { w: 16, h: 18 } as const;
export const BALL_R = 0.28;
export const PADDLE = { w: 3.2, h: 0.4, y: 16.6 } as const;
const COLS = 8;
export const ROWS = 5;
const BRICK = { h: 0.7, top: 1.6, gap: 0.12 } as const;
/** 1回に進める距離の上限。ブロックやラケットをすり抜けないため、半径より小さくする */
const MAX_STEP = BALL_R * 0.8;
/** 上下の速さの下限（全体の速さに対する割合）。ほぼ真横に飛び続けるのを防ぐ */
const MIN_VERTICAL = 0.35;
/** ラケットの端で打ったときの、真上からの角度 */
const EDGE_ANGLE = (55 * Math.PI) / 180;
/** ラケットで返すたびに速くする割合。続けて返せるほど難しくなる */
export const SPEED_UP = 1.04;
/** 1つのステージの中での速さの上限（そのステージの最初の速さに対する倍率） */
export const MAX_SPEED_RATIO = 1.8;
/** ステージが進むごとに、最初の速さを上げる割合 */
export const STAGE_SPEED_UP = 1.15;
/** ステージが進んでも超えない速さ（ステージ1の最初の速さに対する倍率）。返せない速さにはしない */
export const MAX_TOTAL_RATIO = 2.5;

/** steady: ずっと同じ速さで、全部消したら終わり / rising: 返すたびに速くなり、全部消すと次のステージへ進む */
export type SpeedMode = 'steady' | 'rising';

export interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  row: number;
  alive: boolean;
}
export interface BreakoutState {
  ball: { x: number; y: number; vx: number; vy: number };
  /** ラケットの中心のx */
  paddleX: number;
  bricks: Brick[];
  lives: number;
  /** 球がラケットの上で待っている残り時間 [秒]。0になると自動で出る */
  serveIn: number;
  mode: SpeedMode;
  /** いまのステージ。1から始まる */
  stage: number;
  /** いまの球の速さ。risingではラケットで返すたびに上がり、落とすとbaseSpeedに戻る */
  speed: number;
  /** いまのステージの最初の速さ */
  baseSpeed: number;
  /** ステージ1の最初の速さ */
  firstSpeed: number;
}
export type BreakoutEvent = 'brick' | 'paddle' | 'wall' | 'miss' | 'clear' | 'over';

export const SERVE_WAIT = 1.5;

function newBricks(): Brick[] {
  const cell = FIELD.w / COLS;
  const bricks: Brick[] = [];
  for (let row = 0; row < ROWS; row++)
    for (let c = 0; c < COLS; c++)
      bricks.push({ x: c * cell + BRICK.gap / 2, y: BRICK.top + row * (BRICK.h + BRICK.gap), w: cell - BRICK.gap, h: BRICK.h, row, alive: true });
  return bricks;
}

export function newBreakout(speed: number, mode: SpeedMode = 'rising'): BreakoutState {
  const s: BreakoutState = {
    ball: { x: 0, y: 0, vx: 0, vy: 0 },
    paddleX: FIELD.w / 2,
    bricks: newBricks(),
    lives: 3,
    serveIn: SERVE_WAIT,
    mode,
    stage: 1,
    speed,
    baseSpeed: speed,
    firstSpeed: speed,
  };
  holdBall(s);
  return s;
}

/** ブロックを並べ直し、少し速くして続ける。残りの球は持ち越す */
export function nextStage(s: BreakoutState) {
  s.stage++;
  s.bricks = newBricks();
  s.baseSpeed = Math.min(s.firstSpeed * MAX_TOTAL_RATIO, s.baseSpeed * STAGE_SPEED_UP);
  s.speed = s.baseSpeed;
  s.serveIn = SERVE_WAIT;
  holdBall(s);
}

/** 左右の位置（-1〜1）を、ラケットの中心のxに直す。端で、ラケットが壁にちょうど付く */
export const paddleXFrom = (position: number) => FIELD.w / 2 + position * (FIELD.w / 2 - PADDLE.w / 2);

function holdBall(s: BreakoutState) {
  s.ball = { x: s.paddleX, y: PADDLE.y - BALL_R, vx: 0, vy: 0 };
}

function setVelocity(s: BreakoutState, vx: number, vy: number) {
  const n = Math.hypot(vx, vy) || 1;
  let uy = vy / n;
  if (Math.abs(uy) < MIN_VERTICAL) uy = MIN_VERTICAL * (uy < 0 ? -1 : 1);
  const ux = Math.sqrt(1 - uy * uy) * (vx < 0 ? -1 : 1);
  s.ball.vx = ux * s.speed;
  s.ball.vy = uy * s.speed;
}

export function step(s: BreakoutState, position: number, dt: number): BreakoutEvent[] {
  const events: BreakoutEvent[] = [];
  s.paddleX = paddleXFrom(Math.max(-1, Math.min(1, position)));
  if (s.lives <= 0 || s.bricks.every((b) => !b.alive)) return events;

  if (s.serveIn > 0) {
    s.serveIn = Math.max(0, s.serveIn - dt);
    holdBall(s);
    if (s.serveIn === 0) setVelocity(s, s.paddleX > FIELD.w / 2 ? -0.35 : 0.35, -1);
    return events;
  }

  const n = Math.max(1, Math.ceil((s.speed * dt) / MAX_STEP));
  for (let i = 0; i < n; i++) {
    move(s, dt / n, events);
    if (s.serveIn > 0 || s.lives <= 0 || events.includes('clear')) break;
  }
  return events;
}

function move(s: BreakoutState, dt: number, events: BreakoutEvent[]) {
  const b = s.ball;
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  if ((b.x < BALL_R && b.vx < 0) || (b.x > FIELD.w - BALL_R && b.vx > 0)) {
    b.x = Math.max(BALL_R, Math.min(FIELD.w - BALL_R, b.x));
    b.vx = -b.vx;
    events.push('wall');
  }
  if (b.y < BALL_R && b.vy < 0) {
    b.y = BALL_R;
    b.vy = -b.vy;
    events.push('wall');
  }

  const half = PADDLE.w / 2;
  if (b.vy > 0 && b.y + BALL_R >= PADDLE.y && b.y - BALL_R <= PADDLE.y + PADDLE.h && Math.abs(b.x - s.paddleX) <= half + BALL_R) {
    // 当たった場所で、返る向きを変える。左右の位置をどれだけ細かく合わせられるかが、遊び方に出る
    const a = Math.max(-1, Math.min(1, (b.x - s.paddleX) / half)) * EDGE_ANGLE;
    b.y = PADDLE.y - BALL_R;
    if (s.mode === 'rising') s.speed = Math.min(s.baseSpeed * MAX_SPEED_RATIO, s.firstSpeed * MAX_TOTAL_RATIO, s.speed * SPEED_UP);
    setVelocity(s, Math.sin(a), -Math.cos(a));
    events.push('paddle');
  }

  for (const k of s.bricks) {
    if (!k.alive) continue;
    const dx = b.x - Math.max(k.x, Math.min(k.x + k.w, b.x));
    const dy = b.y - Math.max(k.y, Math.min(k.y + k.h, b.y));
    if (dx * dx + dy * dy > BALL_R * BALL_R) continue;
    k.alive = false;
    events.push('brick');
    // 横から当たったときだけ、左右を返す
    if (Math.abs(dx) > Math.abs(dy)) b.vx = Math.abs(b.vx) * Math.sign(dx);
    else b.vy = dy === 0 ? -b.vy : Math.abs(b.vy) * Math.sign(dy);
    if (s.bricks.every((x) => !x.alive)) events.push('clear');
    break;
  }

  if (b.y - BALL_R > FIELD.h) {
    s.lives--;
    s.speed = s.baseSpeed;
    events.push('miss');
    if (s.lives <= 0) events.push('over');
    else {
      s.serveIn = SERVE_WAIT;
      holdBall(s);
    }
  }
}
