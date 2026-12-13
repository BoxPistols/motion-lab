import { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, Grid, Stack, Typography } from '@mui/material';
import { Bar, KV, PageHeader, Section } from '../components/common';
import { useTicker } from '../lib/store/hooks';
import { mono } from '../theme';

type Actuator = { playEffect?: (type: string, params: object) => Promise<unknown> };

export default function ControllerLab() {
  useTicker(30);
  const [log, setLog] = useState<string[]>([]);
  useEffect(() => {
    const on = (e: GamepadEvent) => setLog((l) => [`${new Date().toLocaleTimeString('ja-JP')} ${e.type}: ${e.gamepad.id}`, ...l].slice(0, 20));
    window.addEventListener('gamepadconnected', on);
    window.addEventListener('gamepaddisconnected', on);
    return () => {
      window.removeEventListener('gamepadconnected', on);
      window.removeEventListener('gamepaddisconnected', on);
    };
  }, []);
  const pads = (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p);

  return (
    <>
      <PageHeader stage="Controller Lab" title="Gamepad API" goal="OSがゲームパッドとして認識したコントローラーを読みます。ボタンとスティックは取れますが、Joy-ConのIMUは取れません。IMUが必要なら Joy-Con Lab（WebHID）を使います。" />
      {pads.length === 0 && (
        <Alert severity="info" sx={{ mb: 3 }} action={<Button color="inherit" size="small" href="#/connect">つなぎ方</Button>}>
          ゲームパッドを接続し、ボタンを1回押してください（ブラウザは最初の入力があるまでゲームパッドを公開しません）。つなぎ方が分からないときは「つなぎ方」へ。
        </Alert>
      )}
      <Grid container spacing={2.5}>
        {pads.map((p) => {
          const act = (p as Gamepad & { vibrationActuator?: Actuator }).vibrationActuator;
          return (
            <Grid key={p.index} size={{ xs: 12, md: 6 }}>
              <Section
                title={`#${p.index} ${p.id}`}
                action={
                  act?.playEffect ? (
                    <Button size="small" onClick={() => act.playEffect!('dual-rumble', { duration: 300, strongMagnitude: 0.8, weakMagnitude: 0.6 })}>
                      振動
                    </Button>
                  ) : undefined
                }
              >
                <KV rows={[['mapping', p.mapping || '（非標準）'], ['connected', String(p.connected)], ['timestamp', p.timestamp.toFixed(0)]]} />
                <Typography variant="body2" sx={{ fontWeight: 700, mt: 2, mb: 1 }}>
                  軸
                </Typography>
                <Stack sx={{ gap: 0.75 }}>
                  {p.axes.map((a, i) => (
                    <Bar key={i} label={String(i)} value={a} />
                  ))}
                </Stack>
                <Typography variant="body2" sx={{ fontWeight: 700, mt: 2, mb: 1 }}>
                  ボタン
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))', gap: 0.5 }}>
                  {p.buttons.map((b, i) => (
                    <Box
                      key={i}
                      sx={{ textAlign: 'center', py: 0.5, borderRadius: 1, fontFamily: mono, fontSize: 12, border: 1, borderColor: b.pressed ? 'primary.main' : 'divider', bgcolor: b.pressed ? 'primary.main' : `color-mix(in srgb, var(--ml-blue) ${Math.round(b.value * 50)}%, transparent)`, color: b.pressed ? 'var(--ml-on-accent)' : 'text.secondary' }}
                    >
                      {i}
                    </Box>
                  ))}
                </Box>
              </Section>
            </Grid>
          );
        })}
        <Grid size={12}>
          <Section title="接続イベント">
            {log.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                まだありません
              </Typography>
            ) : (
              <Stack sx={{ gap: 0.5 }}>
                {log.map((l, i) => (
                  <Chip key={i} size="small" variant="outlined" label={l} sx={{ justifyContent: 'flex-start', fontFamily: mono }} />
                ))}
              </Stack>
            )}
          </Section>
        </Grid>
      </Grid>
    </>
  );
}
