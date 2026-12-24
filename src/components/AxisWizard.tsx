import { useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Stack, Step, StepLabel, Stepper, Typography } from '@mui/material';
import { applyAxisMap, type AxisMap, IDENTITY_AXIS_MAP, type JoyConDevice } from '@motion-lab/sensors/joycon';
import { fitAxisMap, saveAxisMap } from '@motion-lab/sensors';
import { LiftFarEndArt, StillArt } from './illustrations';
import { useTicker } from '../lib/store/hooks';
import { mono } from '../theme';

type Vec3 = [number, number, number];

/**
 * Joy-Conが止まるのを待ってから、加速度（軸の並べ替え前）を0.5秒ためて平均する。
 * 手で持ち上げた姿勢は少し揺れるので、押した瞬間から測ると動きが混ざって失敗しやすいため。
 * 止まらないままtimeoutMsが過ぎたら'moving'を返す。
 */
async function sampleAccel(d: JoyConDevice, windowMs = 500, timeoutMs = 4000): Promise<Vec3 | 'moving' | 'off' | null> {
  const STILL_DPS = 6;
  const end = performance.now() + timeoutMs;
  let buf: Array<{ t: number; a: Vec3 }> = [];
  while (performance.now() < end) {
    const a = d.imuLatest?.accel;
    const g = d.imuCorrected?.gyro;
    if (!a || !g) return null;
    const t = performance.now();
    if (Math.hypot(g[0], g[1], g[2]) < STILL_DPS) buf.push({ t, a: [a[0], a[1], a[2]] });
    else buf = [];
    if (buf.length > 1 && t - buf[0].t >= windowMs) {
      const n = buf.length;
      const avg = [0, 1, 2].map((i) => buf.reduce((s, x) => s + x.a[i], 0) / n) as Vec3;
      // センサーが有効になっていないと生値は0のまま届く（変換後は補正の原点ぶんだけずれた小さな値になり、止まっているように見える）
      const r = d.latest?.type === 'full' ? d.latest.imu : null;
      const off = !!r && r.every((x) => x.accel.every((v) => v === 0) && x.gyro.every((v) => v === 0));
      return off ? 'off' : avg;
    }
    await new Promise((r) => setTimeout(r, 20));
  }
  return 'moving';
}

const axisLabel = (m: AxisMap) =>
  (['x（右）', 'y（前）', 'z（上）'] as const).map((name, i) => `${name} ← センサー ${m.sign[i] > 0 ? '+' : '−'}${'xyz'[m.order[i]]}`);

/**
 * Joy-Con の傾きのセンサーの向きを、2つの静止姿勢から自動で合わせる。
 * Joy-Con (L) と (R) ではセンサーの向きが違い、持ち方（縦・横）でも「前」が変わるため、決め打ちしない。
 */
export default function AxisWizard({ device, open, onClose }: { device: JoyConDevice | null; open: boolean; onClose: () => void }) {
  useTicker(open ? 10 : 1);
  const [step, setStep] = useState(0);
  const [flat, setFlat] = useState<Vec3 | null>(null);
  const [map, setMap] = useState<AxisMap | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const reset = () => {
    setStep(0);
    setFlat(null);
    setMap(null);
    setError('');
    setDone(false);
  };
  const close = () => {
    reset();
    onClose();
  };

  if (!device) return null;
  const hasImu = !!device.imuLatest;

  const record = async () => {
    setBusy(true);
    setError('');
    try {
      let s = await sampleAccel(device);
      if (s === 'off') {
        // センサーが止まっていたら、初期化（IMUの有効化を含む）をやり直してから測り直す
        setError('');
        await device.initialize(1).catch(() => {});
        await new Promise((r) => setTimeout(r, 300));
        s = await sampleAccel(device);
      }
      if (!s) {
        setError('傾きのセンサーの値が届いていません。Stage 3 で初期化（IMUの有効化と 0x30）をしてください。');
        return;
      }
      if (s === 'off') {
        setError('傾きのセンサーの値が0のままです。Joy-Conは届いていますが、センサーを有効にし直しても値が来ません。Joy-ConのBluetoothの接続を切ってつなぎ直し、「Joy-Conを選ぶ」から選び直してください。');
        return;
      }
      if (s === 'moving') {
        setError('Joy-Conが揺れていて、止まるのを待てませんでした。手前の端を机に付けて支え、手を止めてからもう一度「記録」を押してください。');
        return;
      }
      if (step === 0) {
        setFlat(s);
        setStep(1);
      } else if (step === 1 && flat) {
        const r = fitAxisMap(flat, s);
        if (!r.ok) {
          setError(r.reason ?? '向きを決められませんでした。');
          return;
        }
        setMap(r.map!);
        setStep(2);
      }
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    if (!map) return;
    setBusy(true);
    setError('');
    saveAxisMap(device, map);
    // 軸が変わったので、姿勢とジャイロのずれは測り直す
    device.gyroBias.reset();
    const a = device.imuLatest?.accel;
    if (a) device.filter.resetFromAccel(applyAxisMap(a, map));
    const ok = await new Promise<boolean>((res) =>
      device.gyroBias.start(600, (r) => {
        if (r.ok && device.imuCorrected) device.filter.resetFromAccel(device.imuCorrected.accel);
        res(r.ok);
      }),
    );
    setBusy(false);
    if (!ok) {
      setError('Joy-Conが動いていたので、ゼロ点を測れませんでした。机に置いて手を離し、もう一度「仕上げ」を押してください。');
      return;
    }
    setDone(true);
  };

  const current = device.axisMap;
  const isIdentity = JSON.stringify(current) === JSON.stringify(IDENTITY_AXIS_MAP);

  return (
    <Dialog open={open} onClose={busy ? undefined : close} maxWidth="sm" fullWidth aria-labelledby="axis-wizard-title">
      <DialogTitle id="axis-wizard-title">{device.label} の向きを合わせる</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Joy-Con の傾きのセンサーは、L と R で付いている向きが違います。2つの姿勢を記録して、画面の「右・奥・上」と合わせます。「奥」は、画面に近い側（自分から遠い側）の端のことです。
        </Typography>
        <Stepper activeStep={done ? 3 : step} alternativeLabel sx={{ mb: 2 }}>
          {['平らに置く', '奥を持ち上げる', '仕上げ'].map((l) => (
            <Step key={l}>
              <StepLabel>{l}</StepLabel>
            </Step>
          ))}
        </Stepper>

        {!hasImu && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            傾きのセンサーの値が届いていません。先に Stage 3 で初期化してください。
          </Alert>
        )}

        {!done && step === 0 && (
          <Stack sx={{ gap: 1.5 }}>
            <StillArt />
            <Typography variant="body2">
              ボタン面を<b>上</b>にして、机などの平らな所に置き、手を離してから「記録」を押します（0.5秒ほど測ります）。
            </Typography>
          </Stack>
        )}
        {!done && step === 1 && (
          <Stack sx={{ gap: 1.5 }}>
            <LiftFarEndArt />
            <Typography variant="body2">
              机に置いたまま、<b>画面に近い側の端</b>を20〜40°ほど持ち上げます。手前の端は机に付けたままにし、止まったら「記録」を押します。
              <br />
              迷ったら、Joy-Conを縦にして、肩のボタン（LまたはR）のある端を画面の方へ向けて置き、その端を持ち上げてください。ここで持ち上げた端が、迷路などで「奥」になります。
            </Typography>
          </Stack>
        )}
        {!done && step === 2 && map && (
          <Stack sx={{ gap: 1.5 }}>
            <Alert severity="success" variant="outlined">
              向きが分かりました。
              <Box sx={{ fontFamily: mono, fontSize: 12, mt: 0.5 }}>
                {axisLabel(map).map((l) => (
                  <div key={l}>{l}</div>
                ))}
              </Box>
            </Alert>
            <Typography variant="body2">
              もう一度<b>平らに置いて</b>手を離し、「仕上げ」を押します。向きを保存し、止まっているときのずれ（ジャイロのゼロ点）を3秒で測り直します。
            </Typography>
          </Stack>
        )}
        {done && (
          <Alert severity="success">
            合わせました。{device.virtual ? '（仮想デバイスなので保存はしません）' : `この設定は ${device.label} 用に保存され、次につないだときも使われます。`}
            遊ぶ前に、持ちやすい角度で「水平にする」を押してください。
          </Alert>
        )}

        {busy && <LinearProgress sx={{ mt: 2 }} variant={step === 2 ? 'determinate' : 'indeterminate'} value={device.gyroBias.progress * 100} />}
        {busy && step < 2 && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }} aria-live="polite">
            Joy-Conが止まるのを待って測っています。そのまま動かさないでください。
          </Typography>
        )}
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}

        <Stack direction="row" sx={{ gap: 1, alignItems: 'center', mt: 2, flexWrap: 'wrap' }}>
          <Typography variant="caption" color="text.secondary">
            いまの設定:
          </Typography>
          <Chip size="small" variant="outlined" label={isIdentity ? 'そのまま（並べ替えなし）' : '合わせ済み'} />
          {!isIdentity && (
            <Button
              size="small"
              color="inherit"
              disabled={busy}
              onClick={() => {
                saveAxisMap(device, IDENTITY_AXIS_MAP);
                device.gyroBias.reset();
                if (device.imuLatest) device.filter.resetFromAccel(device.imuLatest.accel);
              }}
            >
              元に戻す
            </Button>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        {!done && step > 0 && (
          <Button color="inherit" disabled={busy} onClick={reset}>
            最初から
          </Button>
        )}
        <Box sx={{ flex: 1 }} />
        <Button color="inherit" disabled={busy} onClick={close}>
          {done ? '閉じる' : 'やめる'}
        </Button>
        {!done && step < 2 && (
          <Button variant="contained" disabled={busy || !hasImu} onClick={record}>
            記録
          </Button>
        )}
        {!done && step === 2 && (
          <Button variant="contained" disabled={busy} onClick={finish}>
            仕上げ
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
