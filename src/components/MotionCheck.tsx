import { useEffect, useRef } from 'react';
import { Alert, Box, Button, Stack, Step, StepContent, StepLabel, Stepper, Typography } from '@mui/material';
import type { JoyConDevice } from '@motion-lab/sensors/joycon';
import { CHECK_STEPS, MotionChecker } from '../lib/motionCheck';
import { useTicker } from '../lib/store/hooks';
import { progress } from '../lib/store/progress';
import { mono } from '../theme';

/**
 * 決まった4つの動きをしてもらい、傾きと回転の向きが合っているかを判定して見せる。
 * 慣れていない人でも、3Dの表示を見比べずに「合っている / 合っていない」が分かるようにする。
 */
export default function MotionCheck({ device, onOpenWizard }: { device: JoyConDevice; onOpenWizard: () => void }) {
  useTicker(20);
  const checker = useRef(new MotionChecker());
  const lastT = useRef(-Infinity);
  const marked = useRef(false);
  const c = checker.current;

  // 機器や軸の設定が変わったら、最初からやり直す
  const axisKey = JSON.stringify(device.axisMap);
  useEffect(() => {
    checker.current.reset();
    lastT.current = -Infinity;
    marked.current = false;
  }, [device, axisKey]);

  // 前の描画から届いたIMUの記録を、すべて判定に流す。始めたときより前の記録は使わない
  const hist = device.imuHistory.toArray();
  if (lastT.current === -Infinity) lastT.current = hist.at(-1)?.t ?? -Infinity;
  for (const h of hist) {
    if (h.t <= lastT.current) continue;
    lastT.current = h.t;
    c.push([h.ax, h.ay, h.az], [h.gx, h.gy, h.gz], h.t);
  }

  useEffect(() => {
    if (c.state.kind === 'passed' && !marked.current) {
      marked.current = true;
      progress.mark('s5-axis', device.virtual);
      progress.mark('s5-3d', device.virtual);
    }
  });

  const hasImu = !!device.imuCorrected;
  const failed = c.state.kind === 'failed' ? c.state.outcome : null;
  const hint = c.state.kind === 'waiting' ? c.state.hint : '';

  return (
    <Box>
      {!hasImu && (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          傾きのセンサーの値が届いていません。先にStage 3で初期化してください。
        </Alert>
      )}
      <Stepper activeStep={c.finished ? CHECK_STEPS.length : c.index} orientation="vertical">
        {CHECK_STEPS.map((s, i) => (
          <Step key={s.id} completed={i < c.index}>
            <StepLabel error={!!failed && i === c.index}>{s.title}</StepLabel>
            <StepContent>
              <Typography variant="body2">{s.instruction}</Typography>
              {hint && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }} aria-live="polite">
                  {hint}
                </Typography>
              )}
            </StepContent>
          </Step>
        ))}
      </Stepper>

      {failed && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {failed.reason}
          <Box sx={{ fontFamily: mono, fontSize: 12, mt: 0.5 }}>{failed.detail}</Box>
        </Alert>
      )}
      {c.state.kind === 'passed' && (
        <Alert severity="success" sx={{ mt: 1.5 }}>
          傾きも回転の向きも合っています。3Dの表示は実物と同じ向きに動きます。
        </Alert>
      )}

      <Stack direction="row" sx={{ gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
        {failed && (
          <Button size="small" variant="contained" onClick={() => c.retry()}>
            この段をやり直す
          </Button>
        )}
        {failed && (
          <Button size="small" variant="outlined" onClick={onOpenWizard}>
            自動で合わせる
          </Button>
        )}
        {(c.index > 0 || failed || c.finished) && (
          <Button
            size="small"
            color="inherit"
            onClick={() => {
              c.reset();
              marked.current = false;
            }}
          >
            最初から
          </Button>
        )}
      </Stack>
    </Box>
  );
}
