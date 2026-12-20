import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Grid, Slider, Stack, TextField, Typography } from '@mui/material';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DEFAULT_LATERAL_AIM_OPTIONS, LateralAim, parseImuRecording, trackLateralAim, type ImuRecording, type ImuSampleRow, type LateralAimOptions } from '@motion-lab/sensors';
import DeviceBar, { useSelectedDevice } from '../components/DeviceBar';
import { KV, PageHeader, Section } from '../components/common';
import { useTicker } from '../lib/store/hooks';
import { mono } from '../theme';

/** グラフに描く点の上限。多すぎると描画が重くなる */
const CHART_POINTS = 1500;
const TOUCH = { minHeight: 44 } as const;

const SLIDERS: Array<{ key: keyof LateralAimOptions; label: string; min: number; max: number; step: number; format: (v: number) => string; help: string }> = [
  { key: 'rangeDeg', label: '端までの角度', min: 10, max: 90, step: 1, format: (v) => `${v}度`, help: '構えからこの角度だけ腕を回すと、位置が端になります。小さいほど、少しの動きで大きく動きます。' },
  { key: 'swingDeg', label: '振りとみなす回転の速さ', min: 150, max: 1500, step: 10, format: (v) => `${v}度/秒`, help: 'これより速く回っている間は振りとみなし、位置を動かしません。' },
  { key: 'settleMs', label: '振りのあと止める時間', min: 0, max: 800, step: 50, format: (v) => `${v}ミリ秒`, help: '振り終わりの戻りで位置が動かないよう、振りのあとしばらく止めます。' },
  { key: 'deadbandDeg', label: '無視する遅い回転', min: 0, max: 15, step: 0.5, format: (v) => `${v}度/秒`, help: 'これより遅い回転は足しません。止まっているのに位置が少しずつずれるときに上げます。' },
];

/** いまの機器から、腕の向きで左右の位置を出す。記録中なら、サンプルを記録にためる */
function useLiveAim(options: LateralAimOptions) {
  const device = useSelectedDevice();
  const [recording, setRecording] = useState(false);
  const live = useRef({ position: 0, yawDeg: 0, rate: 0, frozen: false });
  const rows = useRef<ImuSampleRow[]>([]);
  const aim = useRef(new LateralAim(options));
  aim.current.options = options;
  const recordingRef = useRef(false);
  recordingRef.current = recording;

  useEffect(() => {
    if (!device) return;
    aim.current.reset();
    return device.onImuSample((t, a, g) => {
      if (recordingRef.current) rows.current.push([t, a[0], a[1], a[2], g[0], g[1], g[2]]);
      const f = aim.current.push(t, a, g);
      live.current = { position: f.position, yawDeg: f.yawDeg, rate: f.rate, frozen: f.frozen };
    });
  }, [device]);

  const start = () => {
    rows.current = [];
    setRecording(true);
  };
  const stop = (): ImuRecording | null => {
    setRecording(false);
    if (!device || rows.current.length === 0) return null;
    return { v: 1, kind: device.kind, note: `Motion Labで記録（${new Date().toLocaleString('ja-JP')}）`, sampleDt: 0.005, samples: rows.current };
  };
  return { device, live: live.current, recenter: () => aim.current.recenter(), recording, recordedCount: () => rows.current.length, start, stop };
}

function positionLabel(p: number): string {
  if (Math.abs(p) < 0.05) return '真ん中';
  return `${p > 0 ? '右' : '左'}へ${Math.round(Math.abs(p) * 100)}%`;
}

function PositionTrack({ position }: { position: number }) {
  const pct = 50 + position * 45;
  const label = positionLabel(position);
  return (
    <Box>
      <Box role="img" aria-label={`左右の位置: ${label}`} sx={{ position: 'relative', height: 48, border: 1, borderColor: 'divider', borderRadius: 1 }}>
        <Box sx={{ position: 'absolute', left: '50%', top: 6, bottom: 6, width: '1px', bgcolor: 'divider' }} />
        <Box sx={{ position: 'absolute', top: 10, width: 28, height: 28, ml: '-14px', borderRadius: '50%', bgcolor: 'primary.main', left: `${pct}%` }} />
      </Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', mt: 0.5 }}>
        <Typography variant="body2" color="text.secondary">左端</Typography>
        <Typography variant="body1" sx={{ fontWeight: 700 }}>{label}</Typography>
        <Typography variant="body2" color="text.secondary">右端</Typography>
      </Stack>
    </Box>
  );
}

function downloadRecording(rec: ImuRecording) {
  const blob = new Blob([JSON.stringify(rec)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `imu-${rec.kind}-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function ReplayChart({ rec, options }: { rec: ImuRecording; options: LateralAimOptions }) {
  const frames = useMemo(() => trackLateralAim(rec.samples, options), [rec, options]);
  const t0 = rec.samples[0][0];
  const data = useMemo(() => {
    const every = Math.max(1, Math.ceil(frames.length / CHART_POINTS));
    const out: Array<{ s: number; position: number; frozen: number | null }> = [];
    for (let i = 0; i < frames.length; i += every) {
      const f = frames[i];
      out.push({ s: (f.t - t0) / 1000, position: f.position, frozen: f.frozen ? f.position : null });
    }
    return out;
  }, [frames, t0]);
  const yaws = frames.map((f) => f.yawDeg);
  const durationS = (rec.samples[rec.samples.length - 1][0] - t0) / 1000;

  return (
    <Stack sx={{ gap: 2 }}>
      <KV
        rows={[
          ['記録', `${rec.kind} / ${rec.samples.length}サンプル / ${durationS.toFixed(1)}秒`],
          ['向きの幅', `右へ${Math.max(0, -Math.min(...yaws)).toFixed(0)}度・左へ${Math.max(0, Math.max(...yaws)).toFixed(0)}度`],
          ['止めた時間', `${((frames.filter((f) => f.frozen).length * rec.sampleDt)).toFixed(1)}秒（振りの最中と直後）`],
        ]}
      />
      <Box sx={{ width: '100%', height: 280 }} role="img" aria-label="左右の位置のグラフ。振りで止めたところを太い線で重ねています">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 16, right: 12, bottom: 4, left: -8 }}>
            <CartesianGrid stroke="var(--ml-grid)" vertical={false} />
            <XAxis dataKey="s" type="number" domain={['dataMin', 'dataMax']} tick={{ fill: 'var(--ml-faint)', fontSize: 12 }} tickFormatter={(v: number) => `${v.toFixed(0)}秒`} />
            <YAxis domain={[-1.1, 1.1]} ticks={[-1, 0, 1]} tick={{ fill: 'var(--ml-faint)', fontSize: 12 }} width={52} tickFormatter={(v: number) => (v === 1 ? '右端' : v === -1 ? '左端' : '中')} />
            <Tooltip contentStyle={{ background: 'var(--ml-surface)', border: '1px solid var(--ml-line)', color: 'var(--ml-ink)', fontSize: 12 }} labelFormatter={(v) => `${Number(v).toFixed(2)}秒`} formatter={(v) => (typeof v === 'number' ? positionLabel(v) : String(v))} />
            <ReferenceLine y={0} stroke="var(--ml-faint)" strokeDasharray="4 4" />
            <Line dataKey="position" name="左右の位置" stroke="var(--ml-ink)" dot={false} strokeWidth={1.4} isAnimationActive={false} />
            <Line dataKey="frozen" name="振りで止めたところ" stroke="var(--ml-faint)" dot={false} strokeWidth={3} isAnimationActive={false} connectNulls={false} />
          </LineChart>
        </ResponsiveContainer>
      </Box>
      <Typography variant="body2" color="text.secondary">
        黒い線が左右の位置（右が上）です。太い薄い線は、振りの最中と直後で、位置を動かさなかったところです。
      </Typography>
    </Stack>
  );
}

export default function FootworkLab() {
  useTicker(15);
  const [options, setOptions] = useState<LateralAimOptions>(DEFAULT_LATERAL_AIM_OPTIONS);
  const { device, live, recenter, recording, recordedCount, start, stop } = useLiveAim(options);
  const [rec, setRec] = useState<ImuRecording | null>(null);
  const [paste, setPaste] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = (text: string) => {
    try {
      setRec(parseImuRecording(JSON.parse(text)));
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <>
      <PageHeader
        title="フットワーク"
        goal="座ったまま、Joy-Conを持った腕を左右に動かした量から、左右の位置を出します。腕を左右に動かすと、Joy-Conは肩を中心に回るので、その回転（上向きの軸のまわりの向き）を使います。姿勢の計算は使わないので、強く振ったあとも位置はずれません。動きを記録しておけば、設定を変えながら同じ動きで比べられます。"
      />
      <DeviceBar device={device} />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Section
            title="いまの位置"
            subtitle="Joy-Conを胸の前で構えてから「ここを真ん中にする」を押し、腕を左右に動かしてください。"
            action={
              <Button size="small" onClick={recenter} sx={TOUCH}>
                ここを真ん中にする
              </Button>
            }
          >
            <PositionTrack position={live.position} />
            <Box sx={{ mt: 2 }}>
              <KV
                rows={[
                  ['構えからの向き', <span style={{ fontFamily: mono }}>{live.yawDeg.toFixed(1)}度</span>],
                  ['上向きの軸のまわりの回転', <span style={{ fontFamily: mono }}>{live.rate.toFixed(0)}度/秒</span>],
                  ['振り', live.frozen ? '振りの最中か直後（位置を止めています）' : '—'],
                ]}
              />
            </Box>
          </Section>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Section title="記録" subtitle="記録した動きは、下の「再生」で判定し直せます。ファイルに保存しておけば、あとで同じ動きを読み込めます。">
            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
              {recording ? (
                <Button
                  variant="contained"
                  color="error"
                  sx={TOUCH}
                  onClick={() => {
                    const r = stop();
                    if (r) setRec(r);
                  }}
                >
                  記録を止める（{recordedCount()}サンプル）
                </Button>
              ) : (
                <Button variant="contained" sx={TOUCH} disabled={!device} onClick={start}>
                  記録を始める
                </Button>
              )}
              <Button variant="outlined" sx={TOUCH} disabled={!rec} onClick={() => rec && downloadRecording(rec)}>
                記録をファイルに保存
              </Button>
              <Button variant="outlined" component="label" sx={TOUCH}>
                ファイルを読み込む
                <input
                  hidden
                  type="file"
                  accept="application/json,.json"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) load(await f.text());
                    e.target.value = '';
                  }}
                />
              </Button>
            </Stack>
            <TextField
              label="記録のJSONを貼り付ける"
              placeholder='{"v":1,"kind":"joycon-right","sampleDt":0.005,"samples":[[t,ax,ay,az,gx,gy,gz],…]}'
              multiline
              minRows={2}
              maxRows={4}
              fullWidth
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
            />
            <Button size="small" sx={{ ...TOUCH, mt: 1 }} disabled={!paste.trim()} onClick={() => load(paste)}>
              貼り付けた記録を読み込む
            </Button>
            {loadError && (
              <Alert severity="error" sx={{ mt: 1 }}>
                読み込めませんでした。{loadError}
              </Alert>
            )}
          </Section>
        </Grid>

        <Grid size={{ xs: 12, md: 8 }}>
          <Section title="再生" subtitle="記録した動きを、右の設定で判定し直した結果です。設定を動かすと、すぐに描き直します。">
            {rec ? (
              <ReplayChart rec={rec} options={options} />
            ) : (
              <Typography variant="body2" color="text.secondary">
                記録するか、記録を読み込むと表示します。
              </Typography>
            )}
          </Section>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Section
            title="判定の設定"
            subtitle="いまの位置と、再生の両方に効きます。"
            action={
              <Button size="small" onClick={() => setOptions(DEFAULT_LATERAL_AIM_OPTIONS)} sx={TOUCH}>
                初期値に戻す
              </Button>
            }
          >
            <Stack sx={{ gap: 2 }}>
              {SLIDERS.map((s) => (
                <Box key={s.key}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                    <Typography variant="body2" id={`fw-${s.key}`}>
                      {s.label}
                    </Typography>
                    <Typography variant="body2" sx={{ fontFamily: mono }}>
                      {s.format(options[s.key])}
                    </Typography>
                  </Stack>
                  <Slider
                    aria-labelledby={`fw-${s.key}`}
                    value={options[s.key]}
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    onChange={(_, v) => setOptions((o) => ({ ...o, [s.key]: v as number }))}
                  />
                  <Typography variant="body2" color="text.secondary">
                    {s.help}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </Section>
        </Grid>
      </Grid>
    </>
  );
}
