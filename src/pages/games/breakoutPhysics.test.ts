import { describe, expect, it } from 'vitest';
import { BALL_R, FIELD, MAX_SPEED_RATIO, MAX_TOTAL_RATIO, newBreakout, nextStage, PADDLE, paddleXFrom, SERVE_WAIT, STAGE_SPEED_UP, step, type BreakoutEvent, type BreakoutState } from './breakoutPhysics';

const DT = 1 / 60;
/** ラケットの中心をxに置くための、左右の位置 */
const positionFor = (x: number) => (x - FIELD.w / 2) / (FIELD.w / 2 - PADDLE.w / 2);

function served(speed = 9): BreakoutState {
  const s = newBreakout(speed);
  s.serveIn = 0;
  return s;
}

describe('breakoutPhysics', () => {
  it('左右の位置が端のとき、ラケットが壁にちょうど付く', () => {
    expect(paddleXFrom(-1) - PADDLE.w / 2).toBeCloseTo(0, 5);
    expect(paddleXFrom(1) + PADDLE.w / 2).toBeCloseTo(FIELD.w, 5);
  });

  it('待っている間、球はラケットと一緒に動き、時間が来ると上へ出る', () => {
    const s = newBreakout(9);
    step(s, 0.5, DT);
    expect(s.ball.x).toBeCloseTo(paddleXFrom(0.5), 5);
    for (let t = 0; t < SERVE_WAIT + DT; t += DT) step(s, 0.5, DT);
    expect(s.ball.vy).toBeLessThan(0);
  });

  it('ラケットの右寄りで打つと右へ、左寄りで打つと左へ返る', () => {
    for (const side of [1, -1]) {
      const s = served();
      s.ball = { x: FIELD.w / 2 + side, y: PADDLE.y - BALL_R - 0.05, vx: 0, vy: 9 };
      expect(step(s, 0, DT)).toContain('paddle');
      expect(Math.sign(s.ball.vx)).toBe(side);
      expect(s.ball.vy).toBeLessThan(0);
    }
  });

  it('ブロックに当たると1つ消えて、跳ね返る', () => {
    const s = served();
    s.ball = { x: 1, y: 7, vx: 0, vy: -9 };
    let hit: BreakoutEvent[] = [];
    for (let i = 0; i < 60 && !hit.includes('brick'); i++) hit = step(s, 0, DT);
    expect(s.bricks.filter((b) => !b.alive)).toHaveLength(1);
    expect(s.ball.vy).toBeGreaterThan(0);
  });

  it('3回落とすと終わる', () => {
    const s = newBreakout(9);
    const seen: BreakoutEvent[] = [];
    for (let i = 0; i < 60 * 60 && !seen.includes('over'); i++) seen.push(...step(s, s.ball.x > FIELD.w / 2 ? -1 : 1, DT));
    expect(seen.filter((e) => e === 'miss')).toHaveLength(3);
    expect(s.lives).toBe(0);
  });

  it('描画が遅れて時間幅が大きくなっても、ラケットをすり抜けない', () => {
    const s = served(16);
    s.ball = { x: FIELD.w / 2, y: 13, vx: 0, vy: 16 };
    const seen: BreakoutEvent[] = [];
    for (let i = 0; i < 5; i++) seen.push(...step(s, 0, 0.1));
    expect(seen).toContain('paddle');
    expect(seen).not.toContain('miss');
  });

  it.each([7, 10, 14])('球を追い続ければ、速さ%sでも1度も落とさずに全部消せる', (speed) => {
    const s = newBreakout(speed);
    const seen: BreakoutEvent[] = [];
    for (let i = 0; i < 60 * 600 && !seen.includes('clear'); i++) {
      // 打つ場所を少しずつずらして、同じ道筋の繰り返しを避ける
      const aim = Math.sin(i / 47) * PADDLE.w * 0.4;
      seen.push(...step(s, Math.max(-1, Math.min(1, positionFor(s.ball.x + aim))), DT));
      expect(s.ball.x).toBeGreaterThanOrEqual(BALL_R - 1e-9);
      expect(s.ball.x).toBeLessThanOrEqual(FIELD.w - BALL_R + 1e-9);
    }
    expect(seen).toContain('clear');
    expect(seen).not.toContain('miss');
  });

  it('ラケットで返すたびに速くなり、上限で止まり、落とすと最初の速さに戻る', () => {
    const s = newBreakout(10);
    let hits = 0;
    for (let i = 0; i < 20000 && hits < 30; i++) {
      if (step(s, (s.ball.x - FIELD.w / 2) / (FIELD.w / 2 - PADDLE.w / 2), DT).includes('paddle')) hits++;
      s.bricks.forEach((b) => (b.alive = b === s.bricks[0]));
      if (hits === 3) expect(s.speed).toBeCloseTo(10 * 1.04 ** 3, 5);
    }
    expect(hits).toBe(30);
    expect(s.speed).toBeCloseTo(10 * MAX_SPEED_RATIO, 5);
    expect(Math.hypot(s.ball.vx, s.ball.vy)).toBeCloseTo(s.speed, 5);
    for (let i = 0; i < 2000 && s.lives === 3; i++) step(s, s.ball.x < FIELD.w / 2 ? 1 : -1, DT);
    expect(s.lives).toBe(2);
    expect(s.speed).toBe(10);
  });

  it('ずっと同じ速さのモードでは、返しても速くならない', () => {
    const s = newBreakout(10, 'steady');
    let hits = 0;
    for (let i = 0; i < 20000 && hits < 5; i++) if (step(s, positionFor(s.ball.x), DT).includes('paddle')) hits++;
    expect(hits).toBe(5);
    expect(s.speed).toBe(10);
  });

  it('次のステージでは、ブロックが戻って少し速くなり、残りの球は変わらない', () => {
    const s = newBreakout(10);
    s.lives = 2;
    s.speed = 17;
    s.bricks.forEach((b) => (b.alive = false));
    nextStage(s);
    expect(s).toMatchObject({ stage: 2, lives: 2, serveIn: SERVE_WAIT });
    expect(s.bricks.every((b) => b.alive)).toBe(true);
    expect(s.speed).toBeCloseTo(10 * STAGE_SPEED_UP, 5);
  });

  it('ステージがいくつ進んでも、速さは上限を超えない', () => {
    const s = newBreakout(14);
    for (let i = 0; i < 20; i++) nextStage(s);
    expect(s.baseSpeed).toBeCloseTo(14 * MAX_TOTAL_RATIO, 5);
    for (let i = 0; i < 2000; i++) step(s, positionFor(s.ball.x), DT);
    expect(s.speed).toBeLessThanOrEqual(14 * MAX_TOTAL_RATIO + 1e-9);
  });
});
