import { useState } from 'react';
import { Alert, Box, Button, Grid, LinearProgress, MenuItem, Select, Slider, Stack, Typography } from '@mui/material';
import DeviceBar, { useSelectedDevice } from '../../components/DeviceBar';
import AxisWizard from '../../components/AxisWizard';
import MotionCheck from '../../components/MotionCheck';
import { KV, PageHeader, Section, StageNav, StatusChip } from '../../components/common';
import Orientation3D from '../../components/Orientation3D';
import { LiveChart } from '../../components/viz';
import { type AxisMap, IDENTITY_AXIS_MAP, type JoyConDevice } from '@motion-lab/sensors/joycon';
import type { GyroBiasResult } from '@motion-lab/sensors';
import { qToEuler } from '@motion-lab/sensors';
import { saveAxisMap } from '@motion-lab/sensors/joycon';
import { useTicker } from '../../lib/store/hooks';
import { progress } from '../../lib/store/progress';
import { AXIS_COLORS, mono } from '../../theme';

function AxisEditor({ device }: { device: JoyConDevice }) {
  const m = device.axisMap;
  const set = (next: AxisMap) => saveAxisMap(device, next);
  const opts = ['+x', '-x', '+y', '-y', '+z', '-z'];
  const valueOf = (i: number) => `${m.sign[i] > 0 ? '+' : '-'}${'xyz'[m.order[i]]}`;
  return (
    <Stack sx={{ gap: 1 }}>
      {[0, 1, 2].map((i) => (
        <Stack key={i} direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          <Typography sx={{ width: 120, fontFamily: mono, fontSize: 13 }}>共通座標 {'xyz'[i]} ←</Typography>
          <Select
            size="small"
            value={valueOf(i)}
            onChange={(e) => {
              const v = e.target.value as string;
              const order = [...m.order] as AxisMap['order'];
              const sign = [...m.sign] as AxisMap['sign'];
              order[i] = 'xyz'.indexOf(v[1]) as 0 | 1 | 2;
              sign[i] = v[0] === '+' ? 1 : -1;
              set({ order, sign });
            }}
            sx={{ width: 160, fontFamily: mono }}
            aria-label={`共通座標${'xyz'[i]}に使うセンサー軸`}
          >
            {opts.map((o) => (
              <MenuItem key={o} value={o} sx={{ fontFamily: mono }}>
                センサー {o}
              </MenuItem>
            ))}
          </Select>
        </Stack>
      ))}
      <Button size="small" sx={{ alignSelf: 'flex-start' }} onClick={() => set(IDENTITY_AXIS_MAP)}>
        そのまま（並べ替えなし）に戻す
      </Button>
    </Stack>
  );
}

const AUTO_REASON = {
  none: 'まだ測っていません',
  accepted: '止まっていたので採りました',
  moving: '動いていたので採りませんでした',
  'too-large': '値が大きすぎるので採りませんでした（ゆっくり回していたとみなす）',
  holding: '前の値から離れているので、同じ値が続くのを待っています',
} as const;

export default function Stage5Imu() {
  const device = useSelectedDevice();
  useTicker(15);
  const [bias, setBias] = useState<GyroBiasResult | null>(null);
  const [wizard, setWizard] = useState(false);

  const c = device?.imuCorrected;
  const e = device ? qToEuler(device.filter.q) : null;
  const hist = device?.imuHistory.toArray() ?? [];
  const step = Math.max(1, Math.floor(hist.length / 150));
  const data = hist.filter((_, i) => i % step === 0).map((h, i) => ({ i, ...h }));
  const amag = c ? Math.hypot(...c.accel) : 0;
  const flatOk = c ? Math.abs(amag - 1) < 0.08 && c.accel[2] > 0.9 : false;

  return (
    <>
      <PageHeader
        stage="Stage 5 / Joy-Con Lab"
        title="IMUから姿勢を出す"
        goal="ジャイロのゼロ点を補正し、Madgwickフィルターで姿勢（四元数）を求めます。センサーの軸の向きは機種で違うため、平置き・傾けの確認をしながら共通座標（x: 右 / y: 前 / z: 上）に合わせます。"
      />
      <DeviceBar device={device} />
      {device && !c && (
        <Alert severity="warning" sx={{ mb: 3 }} action={<Button href="#/joycon/3" color="inherit" size="small">Stage 3へ</Button>}>
          IMUのデータがまだありません。Stage 3 で初期化（IMU有効化 → 0x30）を実行してください。
        </Alert>
      )}
      {device && c && !device.virtual && JSON.stringify(device.axisMap) === JSON.stringify(IDENTITY_AXIS_MAP) && (
        <Alert severity="warning" variant="outlined" sx={{ mb: 3 }} action={<Button color="inherit" variant="outlined" size="small" onClick={() => setWizard(true)}>自動で合わせる</Button>}>
          {device.label}の傾きの向きをまだ合わせていません。
          {device.kind === 'joycon-right' ? 'Joy-Con (R)は、このままだとボタン面を上にしても3Dが裏返しに表示されます。' : '3Dの向きが実物と違うことがあります。'}
          「自動で合わせる」で、2つの姿勢を記録して合わせてください。
        </Alert>
      )}
      {device && (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Section
              title="3Dの姿勢"
              subtitle="黄色い帯が上端（前方向）、赤・緑・青の線が共通座標の x・y・z です。"
              action={
                <Button size="small" onClick={() => c && device.filter.resetFromAccel(c.accel)}>
                  姿勢をリセット
                </Button>
              }
            >
              <Orientation3D getQuat={() => device.filter.q} shape="joycon" color={device.kind === 'joycon-right' ? 'var(--ml-red)' : 'var(--ml-blue)'} height={320} />
              {e && (
                <Typography variant="body2" sx={{ fontFamily: mono, mt: 1 }}>
                  roll {(e.roll * 57.3).toFixed(1)}° / pitch {(e.pitch * 57.3).toFixed(1)}° / yaw {(e.yaw * 57.3).toFixed(1)}°
                </Typography>
              )}
              <Typography variant="caption" color="text.secondary">
                地磁気センサーが無いため、ヨー（水平方向の向き）は少しずつずれます。ずれたら「姿勢をリセット」を押します。
              </Typography>
            </Section>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Stack sx={{ gap: 2.5 }}>
              <Section title="1. ジャイロのゼロ点補正" subtitle="机に置いて動かさずに押します（約3秒）。">
                <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
                  <Button
                    variant="contained"
                    size="small"
                    disabled={!c || device.gyroBias.collectingManual}
                    onClick={() =>
                      device.gyroBias.start(600, (r) => {
                        setBias(r);
                        if (r.ok) {
                          progress.mark('s5-bias', device.virtual);
                          if (device.imuCorrected) device.filter.resetFromAccel(device.imuCorrected.accel);
                        }
                      })
                    }
                  >
                    補正を開始
                  </Button>
                  <Button size="small" onClick={() => device.gyroBias.reset()}>
                    補正を消す
                  </Button>
                  <StatusChip ok={device.gyroBias.calibrated} label={device.gyroBias.calibrated ? '補正済み' : '未補正'} />
                </Stack>
                {device.gyroBias.collectingManual && <LinearProgress variant="determinate" value={device.gyroBias.progress * 100} sx={{ mt: 1.5 }} />}
                {device.gyroBias.auto && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
                    押さなくても、止めている間に約1秒ごとに測っています。直近: {AUTO_REASON[device.gyroBias.lastAuto?.reason ?? 'none']}
                  </Typography>
                )}
                {bias && (
                  <Alert severity={bias.ok ? 'success' : 'error'} sx={{ mt: 1.5 }}>
                    {bias.ok ? '採用しました' : '動きが大きいため採用しませんでした。置いたまま、もう一度押してください。'}
                    <Box sx={{ fontFamily: mono, fontSize: 12 }}>
                      平均 {bias.bias.map((v) => v.toFixed(2)).join(', ')} deg/s
                      <br />
                      ばらつき {bias.std.map((v) => v.toFixed(2)).join(', ')}
                    </Box>
                  </Alert>
                )}
              </Section>
              <Section title="2. 軸の向きを合わせる" subtitle="ボタン面を上にして平らに置き、z ≈ +1G になるようにします。">
                <Alert severity="info" variant="outlined" sx={{ mb: 1.5 }} action={<Button color="inherit" variant="outlined" size="small" onClick={() => setWizard(true)}>自動で合わせる</Button>}>
                  2つの姿勢（平置き・奥を持ち上げる）を記録すると、自動で合わせます。Joy-Con (R) は L とセンサーの向きが違うので、まずこれを使ってください。
                </Alert>
                <AxisWizard device={device} open={wizard} onClose={() => setWizard(false)} />
                <Stack direction="row" sx={{ gap: 1, mb: 1.5, alignItems: 'center' }}>
                  <StatusChip ok={flatOk} label={flatOk ? '平置き: z ≈ +1G' : '平置きで z が +1G になっていません'} warn />
                </Stack>
                {c && (
                  <Box sx={{ mb: 1.5 }}>
                    <KV
                      rows={[
                        ['加速度 [G]', c.accel.map((v) => v.toFixed(3)).join('  ')],
                        ['角速度 [deg/s]', c.gyro.map((v) => v.toFixed(1)).join('  ')],
                        ['|a|', amag.toFixed(3)],
                      ]}
                    />
                  </Box>
                )}
                <AxisEditor device={device} />
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  確認の手順: ①平置きで z ≈ +1 ②上端（L・Rボタンのある端）を持ち上げると y が + ③右側を持ち上げると x が +。合わない軸の符号や並びを変えます。Joy-Con (L) と (R) では向きが違うことがあり、機種ごとに保存します。
                </Typography>
              </Section>
              <Section title="3. 反応が正しいか確かめる" subtitle="4つの動きをすると、傾きと回転の向きが合っているかを判定します。">
                <MotionCheck device={device} onOpenWizard={() => setWizard(true)} />
              </Section>
              <Section title="4. フィルターの強さ" subtitle="β: 加速度で傾きを補正する強さ">
                <Slider
                  size="small"
                  min={0}
                  max={0.5}
                  step={0.01}
                  value={device.filter.beta}
                  valueLabelDisplay="auto"
                  onChange={(_, v) => (device.filter.beta = v as number)}
                  aria-label="フィルターのβ"
                />
                <Typography variant="caption" color="text.secondary">
                  0に近い: ジャイロ任せ（なめらかだがずれる）/ 大きい: 傾きの戻りが速いが、振ったときに揺れる。0.05〜0.1 が目安。
                </Typography>
              </Section>
            </Stack>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Section title="加速度 [G]">
              <LiveChart data={data} series={[{ key: 'ax', color: AXIS_COLORS[0], name: 'x' }, { key: 'ay', color: AXIS_COLORS[1], name: 'y' }, { key: 'az', color: AXIS_COLORS[2], name: 'z' }]} domain={[-2, 2]} />
            </Section>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Section title="角速度 [deg/s]（ゼロ点補正後）">
              <LiveChart data={data} series={[{ key: 'gx', color: AXIS_COLORS[0], name: 'x' }, { key: 'gy', color: AXIS_COLORS[1], name: 'y' }, { key: 'gz', color: AXIS_COLORS[2], name: 'z' }]} domain={['auto', 'auto']} />
            </Section>
          </Grid>
        </Grid>
      )}
      <StageNav prev={{ href: '#/joycon/4', label: 'Stage 4: デコード' }} next={{ href: '#/input', label: 'Stage 6: 統合入力' }} />
    </>
  );
}
