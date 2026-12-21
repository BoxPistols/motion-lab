import { useEffect, useRef, useState } from 'react';
import { Box, Button, Grid, Slider, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import type { ImuRecording } from '@motion-lab/sensors';
import DeviceBar from '../../components/DeviceBar';
import SensorFailed from '../../components/SensorFailed';
import { KV, PageHeader, Section } from '../../components/common';
import { downloadRecording, useLateralOptions, useLiveAim } from '../../lib/lateralInput';
import { useTicker } from '../../lib/store/hooks';
import { useSceneColors } from '../../lib/store/sceneColors';
import { BALL_R, FIELD, newBreakout, PADDLE, step, type BreakoutState } from './breakoutPhysics';

type Phase = 'ready' | 'playing' | 'clear' | 'over';

const SPEEDS = [
  { value: 7, label: 'ゆっくり' },
  { value: 10, label: 'ふつう' },
  { value: 14, label: 'はやい' },
];
const ROW_COLORS = ['var(--ml-pink)', 'var(--ml-orange)', 'var(--ml-amber)', 'var(--ml-green)', 'var(--ml-blue)'];
const TOUCH = { minHeight: 44 } as const;
/** 下のグラフに出す長さ [ミリ秒] */
const TRACE_MS = 6000;
/** 矢印キーで動く速さ（端から端までが2） [1秒あたり] */
const KEY_SPEED = 2.6;

interface TracePoint {
  t: number;
  p: number;
}
interface Session {
  state: BreakoutState;
  position: number;
  trace: TracePoint[];
  /** 端に届いた回数。同じ側に留まっている間は数えない */
  reached: { left: number; right: number; last: 'left' | 'right' | null };
}

const newSession = (speed: number): Session => ({
  state: newBreakout(speed),
  position: 0,
  trace: [],
  reached: { left: 0, right: 0, last: null },
});

/** 表示の大きさに合わせてcanvasの画素数をそろえ、CSSの1pxを単位にして返す */
function prepare(canvas: HTMLCanvasElement) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const c = canvas.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  return { c, w, h };
}

function drawGame(canvas: HTMLCanvasElement, s: BreakoutState, resolve: (c: string) => string) {
  const { c, w } = prepare(canvas);
  const k = w / FIELD.w;
  const round = (x: number, y: number, bw: number, bh: number, r: number) => {
    c.beginPath();
    c.roundRect(x * k, y * k, bw * k, bh * k, r * k);
    c.fill();
  };
  for (const b of s.bricks) {
    if (!b.alive) continue;
    c.fillStyle = resolve(ROW_COLORS[b.row % ROW_COLORS.length]);
    round(b.x, b.y, b.w, b.h, 0.12);
  }
  c.fillStyle = resolve('var(--ml-ink)');
  round(s.paddleX - PADDLE.w / 2, PADDLE.y, PADDLE.w, PADDLE.h, 0.2);
  c.beginPath();
  c.arc(s.ball.x * k, s.ball.y * k, BALL_R * k, 0, Math.PI * 2);
  c.fill();
}

function drawTrace(canvas: HTMLCanvasElement, trace: TracePoint[], now: number, resolve: (c: string) => string) {
  const { c, w, h } = prepare(canvas);
  const y = (p: number) => h / 2 - p * (h / 2 - 8);
  const x = (t: number) => w - ((now - t) / TRACE_MS) * w;
  c.lineWidth = 1;
  c.strokeStyle = resolve('var(--ml-grid)');
  for (const p of [-1, 0, 1]) {
    c.beginPath();
    c.moveTo(0, y(p));
    c.lineTo(w, y(p));
    c.stroke();
  }
  c.strokeStyle = resolve('var(--ml-blue)');
  c.lineWidth = 2;
  for (let i = 1; i < trace.length; i++) {
    const a = trace[i - 1];
    const b = trace[i];
    c.beginPath();
    c.moveTo(x(a.t), y(a.p));
    c.lineTo(x(b.t), y(b.p));
    c.stroke();
  }
}

export default function Breakout() {
  useTicker(10);
  const [options, setOptions] = useLateralOptions();
  // 球を打つ振りが無いので、速く動かしても止めない
  const { device, sensor, positionAt, recenter, start: startRecording, stop: stopRecording } = useLiveAim({ ...options, swingDeg: Infinity });
  const [speed, setSpeed] = useState(SPEEDS[0].value);
  const [phase, setPhase] = useState<Phase>('ready');
  const [rec, setRec] = useState<ImuRecording | null>(null);
  const { resolve } = useSceneColors();

  const field = useRef<HTMLCanvasElement>(null);
  const graph = useRef<HTMLCanvasElement>(null);
  const session = useRef(newSession(speed));
  const keys = useRef({ left: false, right: false });
  const confirm = useRef({ held: false, space: false });

  const ready = !device || sensor === 'ok';
  const play = () => {
    if (!ready) return;
    session.current = newSession(speed);
    recenter();
    setRec(null);
    startRecording();
    setPhase('playing');
  };
  const finish = (next: Phase) => {
    setRec(stopRecording());
    setPhase(next);
  };

  const frame = useRef<(now: number, dt: number) => void>(() => {});
  frame.current = (now, dt) => {
    const s = session.current;
    // RとZRは、上のほうを握ると遊んでいる間に押してしまうので、決定に使わない
    const buttons = device?.latestStandard?.buttons;
    const held = !!(buttons?.A || buttons?.Right);
    const pressed = (held && !confirm.current.held) || confirm.current.space;
    confirm.current = { held, space: false };
    if (pressed && phase === 'playing') recenter();
    else if (pressed) play();

    if (device) s.position = positionAt(now);
    else {
      const dir = (keys.current.right ? 1 : 0) - (keys.current.left ? 1 : 0);
      s.position = Math.max(-1, Math.min(1, s.position + dir * KEY_SPEED * dt));
    }

    s.trace.push({ t: now, p: s.position });
    while (s.trace.length && now - s.trace[0].t > TRACE_MS) s.trace.shift();
    const side = s.position > 0.98 ? 'right' : s.position < -0.98 ? 'left' : null;
    if (side && side !== s.reached.last) {
      s.reached[side]++;
      s.reached.last = side;
    }

    // 始める前も、腕の動きにラケットが付いてくるのを見せる。当たりの振動は、Joy-Conのセンサーを揺らすので使わない
    const events = step(s.state, s.position, phase === 'playing' ? dt : 0);
    if (events.includes('clear')) finish('clear');
    else if (events.includes('over')) finish('over');

    if (field.current) drawGame(field.current, s.state, resolve);
    if (graph.current) drawTrace(graph.current, s.trace, now, resolve);
  };

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      frame.current(now, dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const set = (down: boolean) => (e: KeyboardEvent) => {
      // スライダーなどを矢印キーで操作しているときは、そちらに任せる
      if ((e.target as HTMLElement).closest?.('input, [role="slider"], [role="combobox"]')) return;
      if (e.key === 'ArrowLeft') keys.current.left = down;
      else if (e.key === 'ArrowRight') keys.current.right = down;
      else if (e.code === 'Space' && down && !e.repeat && !(e.target as HTMLElement).closest?.('button, a')) {
        e.preventDefault(); // 画面が下へ動くのを防ぐ
        confirm.current.space = true;
      }
    };
    const release = () => (keys.current = { left: false, right: false });
    const onDown = set(true);
    const onUp = set(false);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', release);
    };
  }, []);

  const pointAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (device) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * FIELD.w;
    session.current.position = Math.max(-1, Math.min(1, (x - FIELD.w / 2) / (FIELD.w / 2 - PADDLE.w / 2)));
  };

  const s = session.current;
  const left = s.state.bricks.filter((b) => b.alive).length;
  const waiting = phase === 'playing' && s.state.serveIn > 0;

  return (
    <>
      <PageHeader
        title="ブロック崩し"
        goal="Joy-Conを持った腕を左右に振るだけで、ラケットを動かします。球は自動で出て、ラケットで返すたびに少しずつ速くなります。遊びながら、端まで届くか、真ん中に戻るか、なめらかに動くかを確かめられます。"
      />
      <DeviceBar device={device} />
      {device && sensor === 'failed' && <SensorFailed />}

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}>
            <ToggleButtonGroup
              exclusive
              value={speed}
              aria-label="球の速さ"
              disabled={phase === 'playing'}
              onChange={(_, v: number | null) => {
                if (v === null) return;
                setSpeed(v);
                session.current = newSession(v);
                setPhase('ready');
              }}
            >
              {SPEEDS.map((o) => (
                <ToggleButton key={o.value} value={o.value} sx={TOUCH}>
                  {o.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Typography variant="body2" sx={{ ml: 'auto' }}>
              球の速さ {(s.state.speed / s.state.baseSpeed).toFixed(1)}倍・残りの球 {s.state.lives}・残りのブロック {left}
            </Typography>
          </Stack>
          <Box sx={{ position: 'relative', width: '100%', maxWidth: 'calc(70vh * 16 / 18)', mx: 'auto', aspectRatio: `${FIELD.w} / ${FIELD.h}`, border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden', bgcolor: 'var(--ml-inset)' }}>
            <canvas
              ref={field}
              role="img"
              aria-label="ブロック崩しの画面"
              onPointerMove={pointAt}
              onPointerDown={pointAt}
              style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
            />
            {phase !== 'playing' && (
              <Stack sx={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: 1.5, px: 2, textAlign: 'center', bgcolor: 'var(--ml-scrim)' }}>
                <Typography variant="h5" component="p" role="status">
                  {phase === 'clear' ? 'すべて消しました' : phase === 'over' ? `終わり。残りのブロックは${left}個です` : '構えてから始めてください'}
                </Typography>
                <Typography variant="body2">始めたときの構えが、真ん中になります。</Typography>
                <Button variant="contained" size="large" onClick={play} disabled={!ready} sx={TOUCH}>
                  {!ready ? 'センサーを準備しています' : phase === 'ready' ? '始める' : 'もう一度'}
                </Button>
              </Stack>
            )}
            {waiting && (
              <Typography sx={{ position: 'absolute', left: 0, right: 0, top: '58%', textAlign: 'center', pointerEvents: 'none' }}>まもなく球が出ます</Typography>
            )}
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {device
              ? '開始と「ここを真ん中にする」は、Joy-Con (R)のAボタン、(L)の→ボタン、Spaceキーでもできます。'
              : 'Joy-Conをつないでいないときは、左右の矢印キーか、マウス・指で動かせます。'}
          </Typography>
        </Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <Stack sx={{ gap: 2.5 }}>
            <Section title="腕の動き" subtitle="直近6秒の左右の位置です。上が右端、下が左端です。">
              <Box sx={{ height: 140 }}>
                <canvas ref={graph} role="img" aria-label="直近6秒の左右の位置のグラフ" style={{ width: '100%', height: '100%', display: 'block' }} />
              </Box>
              <Box sx={{ mt: 1.5 }}>
                <KV
                  rows={[
                    ['端に届いた回数', `左 ${s.reached.left}回・右 ${s.reached.right}回`],
                  ]}
                />
              </Box>
            </Section>
            <Section title="合わせる">
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography variant="body2" id="bo-width">
                  腕を振る幅
                </Typography>
                <Typography variant="body2">{options.widthCm}cm</Typography>
              </Stack>
              <Slider aria-labelledby="bo-width" value={options.widthCm} min={20} max={80} step={5} onChange={(_, v) => setOptions((o) => ({ ...o, widthCm: v as number }))} />
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                端に届かないときは小さく、動きすぎるときは大きくします。「フットワーク」の画面と同じ設定です。
              </Typography>
              <Button variant="outlined" onClick={recenter} disabled={!device} sx={TOUCH}>
                ここを真ん中にする
              </Button>
            </Section>
            <Section title="この回の記録" subtitle="遊んでいる間の腕の動きを残しています。「フットワーク」の画面で読み込むと、同じ動きで判定し直せます。">
              <Button variant="outlined" disabled={!rec} onClick={() => rec && downloadRecording(rec)} sx={TOUCH}>
                記録をファイルに保存
              </Button>
              {phase === 'playing' && device && (
                <Button color="inherit" onClick={() => finish('over')} sx={{ ...TOUCH, ml: 1 }}>
                  ここで終える
                </Button>
              )}
            </Section>
          </Stack>
        </Grid>
      </Grid>
    </>
  );
}
