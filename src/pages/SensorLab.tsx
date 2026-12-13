import { useRef } from 'react';
import { Alert, Button, Grid, Stack, Typography } from '@mui/material';
import { Bar, KV, PageHeader, Section, StatusChip } from '../components/common';
import Orientation3D from '../components/Orientation3D';
import { LiveChart } from '../components/viz';
import { phoneSensors, phoneTiltScreen, screenAngle } from '@motion-lab/sensors';
import { DEG, qFromAxisAngle, qMul, type Quat } from '@motion-lab/sensors';
import { useStore, useTicker } from '../lib/store/hooks';
import { RingBuffer } from '@motion-lab/sensors';
import { AXIS_COLORS } from '../theme';

/** DeviceOrientation（Z-X'-Y''）を四元数に */
function phoneQuat(): Quat | null {
  const o = phoneSensors.orientation;
  if (o.alpha === null || o.beta === null || o.gamma === null) return null;
  const qz = qFromAxisAngle([0, 0, 1], o.alpha * DEG);
  const qx = qFromAxisAngle([1, 0, 0], o.beta * DEG);
  const qy = qFromAxisAngle([0, 1, 0], o.gamma * DEG);
  return qMul(qMul(qz, qx), qy);
}

export default function SensorLab() {
  useStore(phoneSensors);
  useTicker(20);
  const hist = useRef(new RingBuffer<{ x: number; y: number; z: number }>(150));
  const m = phoneSensors.motion;
  const o = phoneSensors.orientation;
  if (m.accelG) hist.current.push({ x: m.accelG[0], y: m.accelG[1], z: m.accelG[2] });
  const data = hist.current.toArray().map((h, i) => ({ i, ...h }));
  const tilt = o.beta !== null && o.gamma !== null ? phoneTiltScreen(o.beta, o.gamma) : null;
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);

  return (
    <>
      <PageHeader stage="Sensor Lab" title="スマホのセンサー" goal="DeviceOrientation（向き）と DeviceMotion（加速度・角速度）を確かめます。iPhone はHTTPSで開き、ボタンを押して許可する必要があります。" />
      {!window.isSecureContext && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          HTTPでは取得できません。PCで <code>pnpm dev:https</code> を実行し、同じWi-Fiのスマホから https://(PCのIPアドレス):5173 を開いてください（自己署名証明書の警告は「詳細」から進めます）。
        </Alert>
      )}
      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Section title="許可と状態">
            <Stack direction="row" sx={{ gap: 1, alignItems: 'center', mb: 2, flexWrap: 'wrap' }}>
              <Button variant="contained" onClick={() => phoneSensors.request()} disabled={phoneSensors.state === 'granted'}>
                {phoneSensors.state === 'granted' ? '許可済み' : 'センサーを許可'}
              </Button>
              <StatusChip ok={phoneSensors.live} label={phoneSensors.live ? '受信中' : '未受信'} />
            </Stack>
            <KV
              rows={[
                ['状態', phoneSensors.state],
                ['許可ダイアログ', phoneSensors.needsPermission ? '必要（iOS）' : '不要'],
                ['orientation イベント', String(phoneSensors.orientationEvents)],
                ['motion イベント', `${phoneSensors.motionEvents}（間隔 ${m.interval.toFixed(1)}ms）`],
                ['画面の回転', `${screenAngle()}°`],
              ]}
            />
            {phoneSensors.state === 'denied' && (
              <Alert severity="error" sx={{ mt: 2 }}>
                拒否されました。{isIOS ? 'iOSは一度拒否すると、Safariを完全に閉じて開き直すまで再度聞かれません。' : ''}
                {phoneSensors.error}
              </Alert>
            )}
            {phoneSensors.state === 'granted' && !phoneSensors.live && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                許可されましたが、まだ値が届いていません。PCのブラウザではセンサーが無いため届きません（Chrome DevTools の Sensors パネルで擬似的に動かせます）。
              </Typography>
            )}
          </Section>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <Section title="3Dの向き" subtitle="alpha（方位）/ beta（前後）/ gamma（左右）">
            <Orientation3D getQuat={phoneQuat} shape="phone" color="var(--ml-grid)" height={280} />
            <Typography variant="body2" sx={{ mt: 1 }}>
              alpha {o.alpha?.toFixed(1) ?? '—'}° / beta {o.beta?.toFixed(1) ?? '—'}° / gamma {o.gamma?.toFixed(1) ?? '—'}°
            </Typography>
          </Section>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Section title="傾き（画面基準）" subtitle="画面の回転を補正した、ゲームで使う向き">
            {tilt ? (
              <Stack sx={{ gap: 1 }}>
                <Bar label="x" value={tilt.x / 45} color="var(--ml-pink)" />
                <Bar label="y" value={tilt.y / 45} color="var(--ml-blue)" />
                <Typography variant="caption" color="text.secondary">
                  ±45° を ±1 として表示
                </Typography>
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary">
                —
              </Typography>
            )}
          </Section>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <Section title="重力込みの加速度 [m/s²]">
            <LiveChart data={data} height={180} series={[{ key: 'x', color: AXIS_COLORS[0] }, { key: 'y', color: AXIS_COLORS[1] }, { key: 'z', color: AXIS_COLORS[2] }]} domain={[-15, 15]} />
          </Section>
        </Grid>
      </Grid>
    </>
  );
}
