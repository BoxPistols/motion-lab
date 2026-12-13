import { useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Stack, Step, StepLabel, Stepper, Typography } from '@mui/material';
import { applyAxisMap, type AxisMap, IDENTITY_AXIS_MAP, type JoyConDevice } from '@motion-lab/sensors/joycon';
import { fitAxisMap, saveAxisMap } from '@motion-lab/sensors';
import { JoyConFlatArt, StillArt } from './illustrations';
import { useTicker } from '../lib/store/hooks';
import { mono } from '../theme';

type Vec3 = [number, number, number];

/** 加速度（軸の並べ替え前）を少しの間ためて平均する */
async function sampleAccel(d: JoyConDevice, ms = 500): Promise<Vec3 | null> {
  const acc: Vec3 = [0, 0, 0];
  let n = 0;
  const end = performance.now() + ms;
  while (performance.now() < end) {
    const a = d.imuLatest?.accel;
    if (a) {
      acc[0] += a[0];
      acc[1] += a[1];
      acc[2] += a[2];
      n++;
    }
    await new Promise((r) => setTimeout(r, 20));
  }
  return n ? [acc[0] / n, acc[1] / n, acc[2] / n] : null;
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
      const s = await sampleAccel(device);
      if (!s) {
        setError('傾きのセンサーの値が届いていません。Stage 3 で初期化（IMUの有効化と 0x30）をしてください。');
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
    saveAxisMap(device, map);
    // 軸が変わったので、姿勢とジャイロのずれは測り直す
    device.gyroBias.reset();
    const a = device.imuLatest?.accel;
    if (a) device.filter.resetFromAccel(applyAxisMap(a, map));
    await new Promise<void>((res) =>
      device.gyroBias.start(600, (r) => {
        if (r.ok && device.imuCorrected) device.filter.resetFromAccel(device.imuCorrected.accel);
        res();
      }),
    );
    setBusy(false);
    setDone(true);
  };

  const current = device.axisMap;
  const isIdentity = JSON.stringify(current) === JSON.stringify(IDENTITY_AXIS_MAP);

  return (
    <Dialog open={open} onClose={busy ? undefined : close} maxWidth="sm" fullWidth aria-labelledby="axis-wizard-title">
      <DialogTitle id="axis-wizard-title">{device.label} の向きを合わせる</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Joy-Con の傾きのセンサーは、L と R で付いている向きが違います。2つの姿勢を記録して、画面の「右・奥・上」と合わせます。遊ぶときの持ち方で「奥」にしたい側を決めてください。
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
            <JoyConFlatArt />
            <Typography variant="body2">
              遊ぶときに<b>奥（画面の上の方）にしたい側</b>を、20〜40°ほど持ち上げます。そのまま止めて「記録」を押します。
              <br />
              縦に持つならL・Rボタン（肩のボタン）のある端、横に持つなら持ち方に合わせて奥にしたい端を持ち上げます。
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
