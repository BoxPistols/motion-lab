import { Alert, Box, Button, Chip, Grid, Stack, Typography } from '@mui/material';
import { joyConHub as hub } from '@motion-lab/sensors';
import type { JoyConDevice } from '@motion-lab/sensors/joycon';
import { useStore } from '../lib/store/hooks';
import { Bar, Section } from './common';
import { AXIS_COLORS, mono } from '../theme';

// 静止時の加速度の大きさがこの範囲なら、Gへの変換は合っているとみなす
const MAG_OK = [0.9, 1.1] as const;

/** 加速度[G]から、どの軸が上を向いているかを言葉にする（傾きが取れているかを目で確かめるため） */
function upAxis(a: readonly number[]): string {
  const i = [0, 1, 2].reduce((m, k) => (Math.abs(a[k]) > Math.abs(a[m]) ? k : m), 0);
  return `${a[i] >= 0 ? '+' : '−'}${'xyz'[i]}`;
}

function DeviceColumn({ d, index }: { d: JoyConDevice; index: number }) {
  const mode = d.latest?.reportId;
  const raw = d.imuLatest;
  const cor = d.imuCorrected;
  const mag = raw ? Math.hypot(...raw.accel) : null;
  const magOk = mag !== null && mag >= MAG_OK[0] && mag <= MAG_OK[1];
  // IMUが有効になっていないと、0x30のレポートは届き続けるがIMUの6バイトはすべて0になる
  const rawSamples = d.latest?.type === 'full' ? d.latest.imu : null;
  const imuOff = !!rawSamples && rawSamples.every((x) => x.accel.every((v) => v === 0) && x.gyro.every((v) => v === 0));
  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1.5, flexWrap: 'wrap' }}>
        <Typography variant="body1" sx={{ fontWeight: 700 }}>
          {d.label}
        </Typography>
        <Chip size="small" label={mode === 0x30 ? '0x30（IMU付き）' : mode === undefined ? '未受信' : `0x${mode.toString(16)}`} color={mode === 0x30 ? 'success' : 'warning'} variant="outlined" />
        <Chip size="small" label={`IMU補正: ${d.imuCalSource}`} variant="outlined" />
        {(mode !== 0x30 || imuOff) && (
          <Button size="small" variant="contained" onClick={() => d.initialize(index + 1)}>
            初期化する
          </Button>
        )}
      </Stack>
      {imuOff && (
        <Alert severity="error" sx={{ mb: 1.5 }}>
          傾きのセンサーの値が0のままです。レポートは届いていますが、センサーが有効になっていません。
          {d.imuReenableCount > 0
            ? `自動で有効にし直しています（${d.imuReenableCount}回目）。数秒たっても直らないときは、Joy-ConのBluetoothの接続を切ってつなぎ直してください。`
            : '「初期化する」を押してください。'}
        </Alert>
      )}
      {rawSamples && (
        <Typography variant="body2" color="text.secondary" sx={{ fontFamily: mono, mb: 1 }}>
          生値 加速度 {rawSamples[0].accel.join(' ')} / ジャイロ {rawSamples[0].gyro.join(' ')}
        </Typography>
      )}
      {!raw ? (
        <Typography variant="body2" color="text.secondary">
          0x30のレポートが届くと表示されます。
        </Typography>
      ) : (
        <Stack sx={{ gap: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            加速度 [G]（センサーの値）
          </Typography>
          {raw.accel.map((v, i) => (
            <Bar key={i} label={'xyz'[i]} value={v} color={AXIS_COLORS[i]} />
          ))}
          <Typography variant="body2" sx={{ fontFamily: mono }}>
            {raw.accel.map((v) => v.toFixed(2)).join('  ')}
          </Typography>
          <Typography variant="body2" sx={{ fontFamily: mono, color: magOk ? 'success.main' : 'error.main', fontWeight: 700 }}>
            |a| = {mag!.toFixed(3)}（{magOk ? '1G前後で正常' : '1Gからずれています'}）
          </Typography>
          <Typography variant="body2">
            上を向いている軸: センサー <b>{upAxis(raw.accel)}</b>
            {cor && (
              <>
                {' '}/ 向き合わせ後 <b>{upAxis(cor.accel)}</b>
              </>
            )}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontFamily: mono }}>
            角速度 [deg/s] {raw.gyro.map((v) => v.toFixed(0).padStart(5)).join(' ')}
          </Typography>
        </Stack>
      )}
    </Box>
  );
}

/** 接続しているJoy-Conを並べ、加速度の大きさと向きを同時に確かめる */
export default function DualImuCheck() {
  useStore(hub);
  const live = hub.devices.filter((d) => !d.closed);
  if (live.length === 0) return null;
  return (
    <Box sx={{ mb: 3 }}>
      <Section
        title="LとRを並べて確かめる"
        subtitle="2本ともボタン面を上にして机に置くと、向き合わせ後はどちらも+zが上になり、|a|は1.0前後になるはずです。次に上端を持ち上げると+y、右側を持ち上げると+xが上になります。"
      >
        <Grid container spacing={3}>
          {live.map((d, i) => (
            <Grid key={d.id} size={{ xs: 12, md: 6 }}>
              <DeviceColumn d={d} index={i} />
            </Grid>
          ))}
        </Grid>
        {live.length < 2 && (
          <Alert severity="info" sx={{ mt: 2 }}>
            LとRを両方つなぐと、2本を並べて表示します。上の「Joy-Conを選ぶ」で、もう1本を追加してください。
          </Alert>
        )}
      </Section>
    </Box>
  );
}
