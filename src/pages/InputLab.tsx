import { useRef, useState } from 'react';
import { Alert, Box, Button, Chip, FormControlLabel, Grid, Radio, RadioGroup, Slider, Stack, Switch, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { BUTTON_IDS, DEFAULT_SETTINGS, joyConHub, type MotionSettings, RingBuffer, type SensorPlugin, type SourceKind } from '@motion-lab/sensors';
import { Bar, PageHeader, Section, StageNav } from '../components/common';
import { LiveChart, TiltView } from '../components/viz';
import VirtualControls from '../components/VirtualControls';
import { ConnectButtons } from '../components/DeviceBar';
import { activeIsVirtual, camera, joyconSource, motion } from '../lib/sensors';
import { useStore, useTicker } from '../lib/store/hooks';
import { progress } from '../lib/store/progress';
import { mono } from '../theme';

const KIND_LABEL: Record<SourceKind, string> = {
  joycon: 'Joy-Con',
  virtual: '仮想',
  gamepad: 'Gamepad',
  phone: 'この端末',
  'remote-phone': 'スマホ',
  camera: 'カメラ',
  keyboard: 'キーボード',
};

function SettingSlider({ label, k, min, max, step, format }: { label: string; k: keyof MotionSettings; min: number; max: number; step: number; format?: (v: number) => string }) {
  const v = motion.settings[k] as number;
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
        <Typography variant="body2">{label}</Typography>
        <Typography variant="body2" sx={{ fontFamily: mono }}>
          {format ? format(v) : v}
        </Typography>
      </Stack>
      <Slider size="small" min={min} max={max} step={step} value={v} onChange={(_, n) => motion.update({ [k]: n as number })} aria-label={label} />
    </Box>
  );
}

function SourceRow({ s, active }: { s: SensorPlugin; active: boolean }) {
  const sup = s.isSupported();
  const avail = sup.ok && s.isAvailable();
  const st = s.status();
  const [busy, setBusy] = useState(false);
  return (
    <Box sx={{ p: 1.5, border: 1, borderColor: active ? 'primary.main' : 'divider', borderRadius: 1, opacity: sup.ok ? 1 : 0.6 }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Radio size="small" value={s.id} disabled={!avail} sx={{ p: 0.5 }} slotProps={{ input: { 'aria-label': s.label } }} />
        <Chip size="small" label={KIND_LABEL[s.kind]} variant="outlined" />
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {s.label}
        </Typography>
        <Box sx={{ flex: 1 }} />
        <Chip size="small" color={avail ? 'success' : st.status === 'error' ? 'error' : 'default'} variant={avail ? 'filled' : 'outlined'} label={avail ? '使用可' : !sup.ok ? '非対応' : st.status === 'connecting' ? '接続中' : '未接続'} />
        {s.connect && sup.ok && !avail && (
          <Button
            size="small"
            variant="outlined"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await s.connect!();
              } finally {
                setBusy(false);
              }
            }}
          >
            接続
          </Button>
        )}
      </Stack>
      <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap', mt: 1, pl: 4.5 }}>
        {s.capabilities.map((c) => (
          <Chip key={c} size="small" label={c} sx={{ height: 20, fontSize: 11, fontFamily: mono }} />
        ))}
      </Stack>
      {(!sup.ok || st.message) && (
        <Typography variant="caption" color={sup.ok ? 'text.secondary' : 'warning.main'} sx={{ display: 'block', mt: 0.5, pl: 4.5 }}>
          {sup.reason ?? st.message}
        </Typography>
      )}
    </Box>
  );
}

export default function InputLab() {
  useStore(motion);
  useStore(joyConHub);
  useTicker(30);
  const history = useRef(new RingBuffer<{ x: number; y: number; rx: number; sw: number }>(180));
  const hits = useRef(0);
  const frame = motion.poll();
  if (frame.swing.hit) hits.current++;
  history.current.push({ x: frame.tilt.x, y: frame.tilt.y, rx: frame.rawTilt.x, sw: frame.swing.speed });
  if (frame.sourceId && Math.hypot(frame.tilt.x, frame.tilt.y) > 0.2) progress.mark('s6-source', activeIsVirtual());
  const data = history.current.toArray().map((h, i) => ({ i, ...h }));
  const all = motion.all();
  const active = motion.activeSource();
  const s = motion.settings;
  const activeDevice = joyConHub.devices.find((d) => d.id === active?.id) ?? null;

  return (
    <>
      <PageHeader
        stage="Stage 6 / 統合"
        title="センサーモジュール：入力をひとつの形にそろえる"
        goal="Joy-Con・スマホ（この端末 / リモコン）・カメラ・Gamepad・キーボードを、プラグインとして同じハブに登録します。ゲームはどれを使っても同じ MotionFrame（傾き・ボタン・振り・位置・姿勢）だけを読みます。"
      />
      <Box component="pre" sx={{ fontFamily: mono, fontSize: 12.5, bgcolor: 'var(--ml-inset)', p: 2, borderRadius: 1, border: 1, borderColor: 'divider', overflowX: 'auto', mb: 3 }}>
        {`import { createDefaultHub, cameraPlugin } from '@motion-lab/sensors';

const { hub } = createDefaultHub();   // Joy-Con / Gamepad / この端末 / キーボード
hub.use(cameraPlugin());              // 足したい入力はプラグインで追加

function tick() {
  const f = hub.poll();                // どの機器でも同じ形
  ball.vx += f.tilt.x * G * dt;        // 傾き（x: 右, y: 手前が+）
  if (f.pressed.primary) jump();       // 決定ボタン
  if (f.swing.hit) hit(f.swing.peak);  // 振った瞬間
  if (bump) hub.feedback(0.6, 80);     // 振動を返す（対応機器のみ）
}`}
      </Box>

      {activeDevice?.virtual && <VirtualControls device={activeDevice} compact />}

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Section title="入力ソース（プラグイン）" subtitle="「自動」は使えるものの中で優先度の高い順: Joy-Con → スマホリモコン → カメラ → この端末 → Gamepad → キーボード">
            <RadioGroup value={motion.activeId} onChange={(e) => motion.setActive(e.target.value)}>
              <FormControlLabel value="auto" control={<Radio size="small" />} label={`自動（今は: ${motion.sources()[0]?.label ?? 'なし'}）`} sx={{ mb: 1 }} />
              <Stack sx={{ gap: 1 }}>
                {all.map((src) => (
                  <SourceRow key={src.id} s={src} active={src.id === active?.id} />
                ))}
              </Stack>
            </RadioGroup>
            <Stack direction="row" sx={{ gap: 1, mt: 2, flexWrap: 'wrap', alignItems: 'center' }}>
              {joyConHub.devices.length === 0 && <ConnectButtons size="small" />}
              {!camera.isAvailable() && (
                <Button size="small" onClick={() => camera.simulate()}>
                  仮想カメラを使う
                </Button>
              )}
              <Button size="small" href="#/camera">
                Camera Lab
              </Button>
              <Button size="small" href="#/remote">
                スマホリモコン
              </Button>
            </Stack>
          </Section>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Section
            title="出力（MotionFrame）"
            subtitle="点線の丸: 処理前 / ピンク: デッドゾーン・感度・平滑化の後"
            action={
              <Stack direction="row" sx={{ gap: 1 }}>
                {active?.setNeutral && (
                  <Button
                    size="small"
                    variant="contained"
                    onClick={() => {
                      motion.setNeutral();
                      progress.mark('s6-neutral', activeIsVirtual());
                    }}
                  >
                    水平にする
                  </Button>
                )}
                {active?.feedback && (
                  <Button size="small" variant="outlined" onClick={() => motion.feedback(0.7, 200)}>
                    振動を返す
                  </Button>
                )}
              </Stack>
            }
          >
            {active?.describe && (
              <Alert severity="info" variant="outlined" sx={{ mb: 2, py: 0 }}>
                {active.describe()}
              </Alert>
            )}
            <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 3, alignItems: 'center' }}>
              <TiltView value={frame.tilt} raw={frame.rawTilt} deadzone={s.deadzone} size={180} />
              <Stack sx={{ flex: 1, gap: 1, width: '100%' }}>
                <Bar label="x" value={frame.tilt.x} color="var(--ml-pink)" />
                <Bar label="y" value={frame.tilt.y} color="var(--ml-pink)" />
                <Bar label="sw" value={frame.swing.speed} color={frame.swing.active ? 'var(--ml-amber)' : 'var(--ml-faint)'} />
                <Stack direction="row" sx={{ gap: 0.75, mt: 0.5, flexWrap: 'wrap' }}>
                  {BUTTON_IDS.map((b) => (
                    <Chip key={b} size="small" color={frame.buttons[b] ? 'primary' : 'default'} label={b} />
                  ))}
                </Stack>
                <Typography variant="caption" sx={{ fontFamily: mono, color: 'text.secondary' }}>
                  swing.hit {hits.current}回{frame.swing.peak ? ` / 最後の山 ${frame.swing.peak.toFixed(2)}` : ''}
                  <br />
                  pointer {frame.pointer ? `${frame.pointer.x.toFixed(2)}, ${frame.pointer.y.toFixed(2)}` : '—'} / 姿勢 {frame.orientation ? 'あり' : '—'} / 確かさ {frame.confidence.toFixed(2)}
                  <br />
                  source: {frame.sourceLabel}
                </Typography>
              </Stack>
            </Stack>
            <Box sx={{ mt: 2 }}>
              <LiveChart
                data={data}
                height={150}
                domain={[-1, 1]}
                series={[
                  { key: 'rx', color: 'var(--ml-faint)', name: 'x（処理前）' },
                  { key: 'x', color: 'var(--ml-pink)', name: 'x' },
                  { key: 'y', color: 'var(--ml-blue)', name: 'y' },
                  { key: 'sw', color: 'var(--ml-amber)', name: 'swing' },
                ]}
              />
            </Box>
          </Section>
        </Grid>
        <Grid size={12}>
          <Section
            title="共通の調整"
            subtitle="この設定は全ソースにかかり、ブラウザに保存されます。"
            action={
              <Button size="small" onClick={() => motion.update(DEFAULT_SETTINGS)}>
                初期値に戻す
              </Button>
            }
          >
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <SettingSlider label="デッドゾーン" k="deadzone" min={0} max={0.4} step={0.01} format={(v) => `${Math.round(v * 100)}%`} />
                <SettingSlider label="感度" k="sensitivity" min={0.3} max={3} step={0.05} format={(v) => `×${v.toFixed(2)}`} />
                <SettingSlider label="カーブ（1=直線）" k="curve" min={0.5} max={3} step={0.1} format={(v) => v.toFixed(1)} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <SettingSlider label="平滑化（小さいほどなめらか）" k="smoothing" min={0.05} max={1} step={0.05} format={(v) => v.toFixed(2)} />
                <SettingSlider label="最大の傾き（モーション系）" k="maxTiltDeg" min={8} max={60} step={1} format={(v) => `±${v}°`} />
                <SettingSlider label="振りとみなす速さ" k="swingThreshold" min={0.1} max={0.9} step={0.05} format={(v) => v.toFixed(2)} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <Stack direction="row" sx={{ flexWrap: 'wrap' }}>
                  <FormControlLabel control={<Switch size="small" checked={s.invertX} onChange={(e) => motion.update({ invertX: e.target.checked })} />} label="x反転" />
                  <FormControlLabel control={<Switch size="small" checked={s.invertY} onChange={(e) => motion.update({ invertY: e.target.checked })} />} label="y反転" />
                  <FormControlLabel control={<Switch size="small" checked={s.swapXY} onChange={(e) => motion.update({ swapXY: e.target.checked })} />} label="xy入替" />
                </Stack>
                <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mt: 1 }}>
                  <Typography variant="body2">Joy-Conの傾き</Typography>
                  <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={joyconSource.options.tilt}
                    onChange={(_, v) => {
                      if (v) {
                        joyconSource.options.tilt = v;
                        motion.update({});
                      }
                    }}
                  >
                    <ToggleButton value="imu">IMU</ToggleButton>
                    <ToggleButton value="stick">スティック</ToggleButton>
                  </ToggleButtonGroup>
                </Stack>
              </Grid>
            </Grid>
          </Section>
        </Grid>
      </Grid>
      <StageNav prev={{ href: '#/joycon/5', label: 'Stage 5: IMU・姿勢' }} next={{ href: '#/maze', label: 'Stage 7: Tilt Maze' }} />
    </>
  );
}
