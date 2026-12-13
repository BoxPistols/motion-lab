import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, FormControlLabel, Grid, Slider, Stack, Switch, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { POSE, poseToReading, syntheticPose, type PoseLandmark, type Vec2 } from '@motion-lab/sensors';
import { Bar, KV, PageHeader, Section, StatusChip } from '../components/common';
import { TiltView } from '../components/viz';
import { camera, motion } from '../lib/sensors';
import { useStore, useTicker } from '../lib/store/hooks';
import { mono } from '../theme';

const BONES: Array<[number, number]> = [
  [POSE.L_SHOULDER, POSE.R_SHOULDER],
  [POSE.L_SHOULDER, POSE.L_ELBOW],
  [POSE.L_ELBOW, POSE.L_WRIST],
  [POSE.R_SHOULDER, POSE.R_ELBOW],
  [POSE.R_ELBOW, POSE.R_WRIST],
];

/** 骨格を鏡写しで描く（本人の右手が画面の右） */
function Skeleton({ lms, width, height }: { lms: PoseLandmark[] | null; width: number; height: number }) {
  if (!lms) return null;
  const p = (i: number) => ({ x: (1 - lms[i].x) * width, y: lms[i].y * height });
  const hand = camera.options.hand === 'right' ? POSE.R_WRIST : POSE.L_WRIST;
  return (
    <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }} aria-hidden>
      {BONES.map(([a, b]) => (
        <line key={`${a}-${b}`} x1={p(a).x} y1={p(a).y} x2={p(b).x} y2={p(b).y} stroke="var(--ml-blue)" strokeWidth={4} strokeLinecap="round" />
      ))}
      {[POSE.NOSE, POSE.L_SHOULDER, POSE.R_SHOULDER, POSE.L_ELBOW, POSE.R_ELBOW, POSE.L_WRIST, POSE.R_WRIST].map((i) => (
        <circle key={i} cx={p(i).x} cy={p(i).y} r={i === hand ? 11 : 6} fill={i === hand ? 'var(--ml-pink)' : 'var(--ml-ink)'} />
      ))}
    </svg>
  );
}

export default function CameraLab() {
  useStore(motion);
  useTicker(30);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoHost = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 640, h: 360 });
  const [wrist, setWrist] = useState<Vec2>({ x: 0.45, y: 0.9 });
  const [raise, setRaise] = useState(false);
  const st = camera.status();

  // 仮想カメラ: 画面上で手首を動かした位置から骨格を作って流す
  useEffect(() => {
    if (camera.simulated) camera.pushLandmarks(syntheticPose(wrist, { hand: camera.options.hand, aspect: size.w / size.h, raiseBoth: raise }));
  });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: Math.round((el.clientWidth * 9) / 16) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 本物のカメラの映像を画面に出す（鏡写し）
  useEffect(() => {
    const v = camera.video;
    if (!v || camera.simulated || !videoHost.current) return;
    Object.assign(v.style, { width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' });
    videoHost.current.appendChild(v);
    return () => {
      v.remove();
    };
  }, [st.status]);

  const reading = camera.landmarks ? poseToReading(camera.landmarks, null, camera.options) : null;
  const frameActive = motion.activeSource()?.id === camera.id;

  const drag = (e: React.PointerEvent) => {
    if (!camera.simulated || !e.buttons) return;
    const r = stageRef.current!.getBoundingClientRect();
    // 画面の位置 → 肩幅単位（syntheticPose の逆）
    const sw = 0.18 * size.h; // 肩幅[px]（syntheticPose は画像の高さの0.18を肩幅にする）
    const mx = 0.5 * size.w;
    const my = 0.45 * size.h;
    setWrist({ x: (e.clientX - r.left - mx) / sw, y: (e.clientY - r.top - my) / sw });
  };

  return (
    <>
      <PageHeader stage="Camera Lab" title="カメラで体の動きを読む" goal="MediaPipe Pose Landmarker で肩と手首を追い、手首の位置を肩幅単位（カメラとの距離に左右されない）で出します。映像は端末の中だけで処理します。" />
      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Section
            title="映像と骨格"
            subtitle={camera.simulated ? '仮想カメラ: 枠の中をドラッグすると手首が動きます' : '本人から見て右手がピンクの点（鏡写し）'}
            action={
              <Stack direction="row" sx={{ gap: 1 }}>
                <Button size="small" variant="contained" onClick={() => camera.connect!()} disabled={st.status === 'connecting'}>
                  カメラを使う
                </Button>
                <Button size="small" variant="outlined" onClick={() => camera.simulate()}>
                  仮想カメラ
                </Button>
                {st.status !== 'idle' && (
                  <Button size="small" color="inherit" onClick={() => camera.disconnect!()}>
                    止める
                  </Button>
                )}
              </Stack>
            }
          >
            <Box
              ref={stageRef}
              onPointerDown={(e) => {
                (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                drag(e);
              }}
              onPointerMove={drag}
              sx={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', bgcolor: 'var(--ml-inset)', borderRadius: 1, overflow: 'hidden', touchAction: 'none', cursor: camera.simulated ? 'crosshair' : 'default' }}
            >
              <Box ref={videoHost} sx={{ position: 'absolute', inset: 0 }} />
              <Skeleton lms={camera.landmarks} width={size.w} height={size.h} />
              {st.status === 'idle' && (
                <Stack sx={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', color: 'text.secondary' }}>
                  <Typography variant="body2">「カメラを使う」か「仮想カメラ」を押してください</Typography>
                </Stack>
              )}
            </Box>
            {st.message && (
              <Alert severity={st.status === 'error' ? 'error' : 'info'} sx={{ mt: 1.5 }}>
                {st.message}
              </Alert>
            )}
            {camera.simulated && (
              <FormControlLabel sx={{ mt: 1 }} control={<Switch checked={raise} onChange={(e) => setRaise(e.target.checked)} />} label="両手を頭の上に上げる（決定）" />
            )}
          </Section>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Stack sx={{ gap: 2.5 }}>
            <Section title="出力">
              <Stack sx={{ alignItems: 'center', mb: 1.5 }}>
                <TiltView value={reading?.pointer ?? { x: 0, y: 0 }} size={170} />
              </Stack>
              <Bar label="x" value={reading?.pointer?.x ?? 0} color="var(--ml-pink)" />
              <Bar label="y" value={reading?.pointer?.y ?? 0} color="var(--ml-pink)" />
              <Box sx={{ mt: 1.5 }}>
                <KV
                  rows={[
                    ['状態', <StatusChip key="s" ok={camera.isAvailable()} label={camera.isAvailable() ? '検出中' : st.status} />],
                    ['検出の頻度', `${camera.fps} fps`],
                    ['確かさ', (reading?.confidence ?? 0).toFixed(2)],
                    ['決定（両手）', reading?.buttons?.primary ? 'ON' : 'OFF'],
                    ['ハブで選択中', frameActive ? 'はい' : 'いいえ'],
                  ]}
                />
              </Box>
            </Section>
            <Section title="調整">
              <Typography variant="body2">操作する手</Typography>
              <ToggleButtonGroup size="small" exclusive value={camera.options.hand} onChange={(_, v) => v && (camera.options.hand = v)} sx={{ mb: 1.5 }}>
                <ToggleButton value="right">右手</ToggleButton>
                <ToggleButton value="left">左手</ToggleButton>
              </ToggleButtonGroup>
              <Typography variant="body2">
                動かす幅: <span style={{ fontFamily: mono }}>{camera.options.reach.toFixed(1)} 肩幅</span>
              </Typography>
              <Slider size="small" min={0.4} max={2.5} step={0.1} value={camera.options.reach} onChange={(_, v) => (camera.options.reach = v as number)} aria-label="動かす幅" />
              <Button size="small" variant="outlined" onClick={() => camera.setNeutral?.()} disabled={!camera.landmarks}>
                今の手の位置を中心にする
              </Button>
            </Section>
          </Stack>
        </Grid>
      </Grid>
    </>
  );
}
