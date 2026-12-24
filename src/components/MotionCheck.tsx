import { useEffect, useRef } from 'react';
import { Alert, Box, Button, Stack, Step, StepContent, StepLabel, Stepper, Typography } from '@mui/material';
import type { JoyConDevice } from '@motion-lab/sensors/joycon';
import { CHECK_STEPS, MotionChecker, ZeroPointGate, type Vec3 } from '../lib/motionCheck';
import { downloadJson } from './common';
import { useTicker } from '../lib/store/hooks';
import { progress } from '../lib/store/progress';
import { mono } from '../theme';

/** 判定が外れた原因を調べるための記録。機器を特定する番号（MACアドレス）は入れない */
function snapshot(device: JoyConDevice, step: string | null, detail: string) {
  return {
    kind: device.kind,
    virtual: device.virtual,
    step,
    detail,
    axisMap: device.axisMap,
    gyroBias: { bias: device.gyroBias.bias, calibrated: device.gyroBias.calibrated, lastAuto: device.gyroBias.lastAuto },
    imuCal: device.imuCal,
    imuCalSource: device.imuCalSource,
    reports: device.exportRawLog().reports,
    corrected: device.imuHistory.toArray(),
  };
}

/**
 * 決まった4つの動きをしてもらい、傾きと回転の向きが合っているかを判定して見せる。
 * 慣れていない人でも、3Dの表示を見比べずに「合っている / 合っていない」が分かるようにする。
 */
export default function MotionCheck({ device, onOpenWizard }: { device: JoyConDevice; onOpenWizard: () => void }) {
  useTicker(20);
  const checker = useRef(new MotionChecker());
  const marked = useRef(false);
  const zero = useRef(new ZeroPointGate());
  const c = checker.current;
  const evidence = useRef<ReturnType<typeof snapshot> | null>(null);

  // 機器や軸の設定が変わったら、最初からやり直す
  const axisKey = JSON.stringify(device.axisMap);
  useEffect(() => {
    checker.current.reset();
    zero.current.reset();
    marked.current = false;
  }, [device, axisKey]);

  // 届いた時刻の間隔で積み上げると、報告がまとめて届いたときに角度がずれるので、時刻をならした1サンプルずつの値を使う
  useEffect(() => {
    let buf: Array<{ a: Vec3; g: Vec3 }> = [];
    return device.onImuSample((t, a, g) => {
      buf.push({ a, g });
      // 1サンプルずつでは揺れで「止まった」と認めにくいので、1つの報告ぶん（3サンプル）を平均する
      if (buf.length < 3) return;
      const mean = (k: 'a' | 'g') => [0, 1, 2].map((i) => buf.reduce((s, x) => s + x[k][i], 0) / buf.length) as Vec3;
      // ゼロ点を測り終えるまでの値は、ずれを含むので判定に使わない
      if (zero.current.ready) checker.current.push(mean('a'), mean('g'), t);
      buf = [];
    });
  }, [device]);

  // 生のレポートは数秒で上書きされるので、外れた瞬間に写しておく
  if (c.state.kind !== 'failed') evidence.current = null;
  else evidence.current ??= snapshot(device, c.step, c.state.outcome.detail);

  useEffect(() => {
    if (device.imuCorrected) {
      const recent = device.imuHistory.toArray().slice(-40);
      zero.current.poll(device.gyroBias, recent.map((h) => [h.gx, h.gy, h.gz]));
    }
  });

  useEffect(() => {
    if (c.state.kind === 'passed' && !marked.current) {
      marked.current = true;
      progress.mark('s5-axis', device.virtual);
      progress.mark('s5-3d', device.virtual);
    }
  });

  const hasImu = !!device.imuCorrected;
  const failed = c.state.kind === 'failed' ? c.state.outcome : null;
  const measuring = hasImu && !zero.current.ready;
  const hint = measuring ? '回転のゼロ点を測っています。机に置いたまま、触らずに待ってください' : c.state.kind === 'waiting' ? c.state.hint : '';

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
        {failed && (
          <Button size="small" variant="outlined" onClick={() => evidence.current && downloadJson(`joycon-check-${Date.now()}.json`, evidence.current)}>
            記録を保存
          </Button>
        )}
        {(c.index > 0 || failed || c.finished) && (
          <Button
            size="small"
            color="inherit"
            onClick={() => {
              c.reset();
              zero.current.reset();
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
