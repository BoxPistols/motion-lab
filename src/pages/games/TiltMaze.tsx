import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Alert, Box, Button, Chip, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ReplayIcon from '@mui/icons-material/Replay';
import { PageHeader, StageNav } from '../../components/common';
import VirtualControls from '../../components/VirtualControls';
import AxisWizard from '../../components/AxisWizard';
import { IDENTITY_AXIS_MAP } from '@motion-lab/sensors/joycon';
import { joyConHub, type MotionFrame } from '@motion-lab/sensors';
import { activeIsVirtual, motion } from '../../lib/sensors';
import { useStore, useTicker } from '../../lib/store/hooks';
import { progress } from '../../lib/store/progress';
import { mono } from '../../theme';
import { useSceneColors } from '../../lib/store/sceneColors';
import { BALL_RADIUS, LEVELS, parseLevel, step, type BallState, type ParsedLevel } from './mazePhysics';

type Phase = 'ready' | 'playing' | 'falling' | 'cleared';

interface Game {
  level: number;
  lv: ParsedLevel;
  ball: BallState;
  phase: Phase;
  startedAt: number;
  elapsed: number;
  falls: number;
  fallT: number;
  frame: MotionFrame | null;
  lastRumble: number;
}

const BEST_KEY = 'motion-lab.maze.best';
const VISUAL_TILT = 11 * (Math.PI / 180);

function loadBest(): Record<number, number> {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function newGame(level: number): Game {
  const lv = parseLevel(LEVELS[level]);
  return { level, lv, ball: { p: { ...lv.start }, v: { x: 0, y: 0 } }, phase: 'ready', startedAt: 0, elapsed: 0, falls: 0, fallT: 0, frame: null, lastRumble: 0 };
}

/** 入力元に振動などの反応を返す（Joy-Con・Gamepad・スマホ。対応していない機器では何もしない） */
function feedback(g: Game, amp: number, ms: number) {
  const now = performance.now();
  if (now - g.lastRumble < 120) return;
  g.lastRumble = now;
  motion.feedback(amp, ms);
}

/** 画面の縦横比に合わせ、盤面全体が入る距離にカメラを置く */
function CameraFit({ w, h }: { w: number; h: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const v = (cam.fov * Math.PI) / 180;
    const aspect = size.width / Math.max(1, size.height);
    const hfov = 2 * Math.atan(Math.tan(v / 2) * aspect);
    const dist = Math.max((h / 2 + 1) / Math.tan(v / 2), (w / 2 + 0.8) / Math.tan(hfov / 2)) * 1.05;
    const dir = new THREE.Vector3(0, 1, 0.55).normalize();
    cam.position.copy(dir.multiplyScalar(dist));
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height, w, h]);
  return null;
}

function Board({ game, onPhase }: { game: React.RefObject<Game>; onPhase: (p: Phase) => void }) {
  const sc = useSceneColors();
  const tiltRef = useRef<THREE.Group>(null);
  const ballRef = useRef<THREE.Mesh>(null);
  const g = game.current;
  const lv = g.lv;
  const ox = -lv.w / 2;
  const oz = -lv.h / 2;

  const walls = useMemo(() => {
    const out: Array<[number, number]> = [];
    for (let j = 0; j < lv.h; j++) for (let i = 0; i < lv.w; i++) if (lv.walls[j][i]) out.push([i, j]);
    return out;
  }, [lv]);

  useFrame((_, rawDt) => {
    const gm = game.current;
    const dt = Math.min(rawDt, 1 / 30);
    const f = motion.poll();
    gm.frame = f;

    if (gm.phase === 'ready' && f.pressed.primary) {
      gm.phase = 'playing';
      gm.startedAt = performance.now();
      progress.mark('s7-play', activeIsVirtual());
      onPhase('playing');
    } else if (gm.phase === 'cleared' && f.pressed.primary) {
      onPhase('cleared');
    }

    if (gm.phase === 'playing') {
      gm.elapsed = (performance.now() - gm.startedAt) / 1000;
      for (const ev of step(gm.lv, gm.ball, f.tilt, dt)) {
        if (ev.type === 'wall') feedback(gm, Math.min(0.8, ev.speed / 8), 60);
        if (ev.type === 'hole') {
          gm.phase = 'falling';
          gm.fallT = 0;
          gm.falls++;
          feedback(gm, 0.9, 260);
          onPhase('falling');
        }
        if (ev.type === 'goal') {
          gm.phase = 'cleared';
          feedback(gm, 0.5, 150);
          progress.mark('s7-clear', activeIsVirtual());
          const best = loadBest();
          if (!best[gm.level] || gm.elapsed < best[gm.level]) {
            best[gm.level] = gm.elapsed;
            try {
              localStorage.setItem(BEST_KEY, JSON.stringify(best));
            } catch {
              // 保存できなくても続ける
            }
          }
          onPhase('cleared');
        }
      }
    } else if (gm.phase === 'falling') {
      gm.fallT += dt;
      if (gm.fallT > 0.7) {
        gm.ball = { p: { ...gm.lv.start }, v: { x: 0, y: 0 } };
        gm.phase = 'playing';
        onPhase('playing');
      }
    }

    // 盤面を傾ける（入力そのものを見せる）
    if (tiltRef.current) {
      const t = gm.phase === 'ready' || gm.phase === 'cleared' ? { x: 0, y: 0 } : f.tilt;
      tiltRef.current.rotation.x += (t.y * VISUAL_TILT - tiltRef.current.rotation.x) * 0.3;
      tiltRef.current.rotation.z += (-t.x * VISUAL_TILT - tiltRef.current.rotation.z) * 0.3;
    }
    if (ballRef.current) {
      const sink = gm.phase === 'falling' ? Math.min(1, gm.fallT / 0.35) : 0;
      ballRef.current.position.set(ox + gm.ball.p.x, BALL_RADIUS - sink * 0.6, oz + gm.ball.p.y);
      ballRef.current.scale.setScalar(1 - sink * 0.5);
      ballRef.current.rotation.x += gm.ball.v.y * dt / BALL_RADIUS;
      ballRef.current.rotation.z -= gm.ball.v.x * dt / BALL_RADIUS;
    }
  });

  return (
    <group ref={tiltRef}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[lv.w, lv.h]} />
        <meshStandardMaterial color={sc.floor} roughness={0.9} />
      </mesh>
      {walls.map(([i, j]) => (
        <mesh key={`${i}-${j}`} position={[ox + i + 0.5, 0.3, oz + j + 0.5]} castShadow receiveShadow>
          <boxGeometry args={[1, 0.6, 1]} />
          <meshStandardMaterial color={sc.wall} roughness={0.6} />
        </mesh>
      ))}
      {lv.holes.map((h, k) => (
        <mesh key={k} position={[ox + h.x, 0.005, oz + h.y]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.36, 32]} />
          <meshBasicMaterial color={sc.hole} />
        </mesh>
      ))}
      <mesh position={[ox + lv.goal.x, 0.006, oz + lv.goal.y]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 32]} />
        <meshStandardMaterial color={sc.goal} emissive={sc.goalGlow} emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[ox + lv.start.x, 0.004, oz + lv.start.y]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.4, 32]} />
        <meshBasicMaterial color={sc.start} />
      </mesh>
      <mesh ref={ballRef} castShadow>
        <sphereGeometry args={[BALL_RADIUS, 32, 16]} />
        <meshStandardMaterial color={sc.ball} metalness={0.3} roughness={0.25} />
      </mesh>
    </group>
  );
}

export default function TiltMaze() {
  useStore(motion);
  useTicker(10);
  const [level, setLevel] = useState(0);
  const [phase, setPhase] = useState<Phase>('ready');
  const game = useRef<Game>(newGame(0));
  const [seed, setSeed] = useState(0);
  const sc = useSceneColors();

  const restart = (lvIndex = level) => {
    game.current = newGame(lvIndex);
    setLevel(lvIndex);
    setPhase('ready');
    setSeed((s) => s + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyR') restart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const g = game.current;
  const best = loadBest()[level];
  const active = motion.activeSource();
  const [wizard, setWizard] = useState(false);
  const activeDevice = joyConHub.devices.find((d) => d.id === active?.id) ?? null;
  const lv = g.lv;

  return (
    <>
      <PageHeader stage="Stage 7 / Experiments" title="Tilt Maze" goal="盤面を傾けてボールをゴール（緑）へ運びます。黒い穴に落ちるとスタートに戻ります。入力は Stage 6 の Input Manager から受け取るので、Joy-Con・スマホ・Gamepad・キーボードのどれでも遊べます。" />

      {activeDevice?.virtual && <VirtualControls device={activeDevice} compact defaultOpen />}

      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center', mb: 1.5 }}>
        <ToggleButtonGroup size="small" exclusive value={level} onChange={(_, v) => v !== null && restart(v)}>
          {LEVELS.map((l, i) => (
            <ToggleButton key={i} value={i}>
              {i + 1}. {l.name}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <Box sx={{ flex: 1 }} />
        <Chip size="small" variant="outlined" label={`入力: ${active?.label ?? 'なし'}`} />
        {activeDevice && (
          <Button size="small" onClick={() => setWizard(true)}>
            Joy-Conの向きを合わせる
          </Button>
        )}
        <Button size="small" href="#/input">
          入力を調整
        </Button>
      </Stack>
      <AxisWizard device={activeDevice} open={wizard} onClose={() => setWizard(false)} />
      {activeDevice && !activeDevice.virtual && JSON.stringify(activeDevice.axisMap) === JSON.stringify(IDENTITY_AXIS_MAP) && (
        <Alert severity="warning" variant="outlined" sx={{ mb: 1.5 }} action={<Button color="inherit" variant="outlined" size="small" onClick={() => setWizard(true)}>合わせる</Button>}>
          {activeDevice.label} の傾きの向きをまだ合わせていません。{activeDevice.kind === 'joycon-right' ? 'Joy-Con (R) は、このままだと傾けた向きと逆に転がります。' : ''}2つの姿勢を記録するだけで合わせられます。
        </Alert>
      )}

      <Box sx={{ position: 'relative', borderRadius: 2, overflow: 'hidden', border: 1, borderColor: 'divider', bgcolor: 'var(--ml-inset)', height: { xs: 420, md: 560 } }} data-tap-surface>
        <Canvas key={seed} shadows camera={{ position: [0, 12, 7], fov: 42 }} dpr={[1, 2]}>
          <color attach="background" args={[sc.bg]} />
          <ambientLight intensity={0.55} />
          <directionalLight position={[4, 12, 6]} intensity={1.5} castShadow shadow-mapSize={[1024, 1024]} />
          <CameraFit w={lv.w} h={lv.h} />
          <Board game={game} onPhase={setPhase} />
        </Canvas>

        <Stack direction="row" sx={{ position: 'absolute', top: 12, left: 12, gap: 1, pointerEvents: 'none', zIndex: 2 }}>
          <Chip label={`⏱ ${g.elapsed.toFixed(2)}s`} sx={{ fontFamily: mono, bgcolor: 'var(--ml-chip-bg)' }} />
          <Chip label={`落ちた ${g.falls}`} sx={{ bgcolor: 'var(--ml-chip-bg)' }} />
          {best !== undefined && <Chip label={`ベスト ${best.toFixed(2)}s`} sx={{ fontFamily: mono, bgcolor: 'var(--ml-chip-bg)' }} />}
        </Stack>
        <Button size="small" startIcon={<ReplayIcon />} onClick={() => restart()} sx={{ position: 'absolute', top: 10, right: 10, bgcolor: 'var(--ml-chip-bg)', zIndex: 2 }} color="inherit">
          やり直す (R)
        </Button>

        {(phase === 'ready' || phase === 'cleared') && (
          <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', bgcolor: 'var(--ml-scrim)' }}>
            <Stack sx={{ alignItems: 'center', gap: 1.5, textAlign: 'center', px: 2 }}>
              <Typography variant="h5">{phase === 'ready' ? LEVELS[level].name : `クリア！ ${g.elapsed.toFixed(2)}秒`}</Typography>
              <Typography variant="body2" color="text.secondary">
                {phase === 'ready'
                  ? '決定ボタン（Space / Joy-ConのA / Gamepadのボタン0 / スマホのボタン / 画面タップ / カメラなら両手を上げる）で開始'
                  : `落ちた回数 ${g.falls}`}
              </Typography>
              <Stack direction="row" sx={{ gap: 1 }}>
                {phase === 'ready' ? (
                  <Button
                    variant="contained"
                    onClick={() => {
                      game.current.phase = 'playing';
                      game.current.startedAt = performance.now();
                      progress.mark('s7-play', activeIsVirtual());
                      setPhase('playing');
                    }}
                  >
                    スタート
                  </Button>
                ) : (
                  <>
                    <Button variant="outlined" onClick={() => restart()}>
                      もう一度
                    </Button>
                    {level < LEVELS.length - 1 && (
                      <Button variant="contained" onClick={() => restart(level + 1)}>
                        次のステージ
                      </Button>
                    )}
                  </>
                )}
              </Stack>
            </Stack>
          </Box>
        )}
      </Box>

      {active?.setNeutral && (
        <Alert
          severity={active.hasNeutral?.() ? 'success' : 'info'}
          variant="outlined"
          sx={{ mt: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => motion.setNeutral()}>
              {active.hasNeutral?.() ? '水平にし直す' : '水平にする'}
            </Button>
          }
        >
          {active.hasNeutral?.()
            ? '登録した姿勢を傾き0として扱っています。持ち方を変えたら、その角度で「水平にし直す」を押します。'
            : '持ちやすい角度で「水平にする」を押すと、その姿勢を傾き0として扱います。'}
        </Alert>
      )}
      <StageNav prev={{ href: '#/input', label: 'Stage 6: 統合入力' }} next={{ href: '#/', label: '概要に戻る' }} />
    </>
  );
}
