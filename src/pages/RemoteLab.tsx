import { useState } from 'react';
import { Alert, Box, Button, Grid, Stack, TextField, Typography } from '@mui/material';
import { BUTTON_IDS } from '@motion-lab/sensors';
import { KV, PageHeader, Section, StatusChip } from '../components/common';
import Orientation3D from '../components/Orientation3D';
import { currentRemote, motion, startRemote, stopRemote } from '../lib/sensors';
import { useStore, useTicker } from '../lib/store/hooks';
import { mono } from '../theme';

export default function RemoteLab() {
  useStore(motion);
  useTicker(20);
  const [busy, setBusy] = useState(false);
  const r = currentRemote();
  const st = r?.status();
  const mode = r?.label.includes('同じブラウザ') ? 'local' : 'peer';
  const url = r ? `${location.origin}${location.pathname}#/controller?code=${r.code}&mode=${mode}` : '';
  const reading = r?.isAvailable() ? r.read({ settings: motion.settings, now: performance.now() }) : null;

  const start = async (m: 'local' | 'peer') => {
    setBusy(true);
    try {
      const p = await startRemote(m);
      motion.setActive(p.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        stage="Remote"
        title="スマホをリモコンにする"
        goal="スマホのページが姿勢・角速度・ボタンを送り、この画面（ゲーム側）が受け取ります。通信の形は卓球ゲームの controller.html と同じなので、どちらのスマホページでも操作できます。"
      />
      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Section title="1. 待ち受けを始める">
            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
              <Button variant="contained" disabled={busy} onClick={() => start('peer')}>
                別の端末から（WebRTC）
              </Button>
              <Button variant="outlined" disabled={busy} onClick={() => start('local')}>
                同じブラウザの別タブから（試験用）
              </Button>
              {r && (
                <Button color="inherit" onClick={() => stopRemote().then(() => motion.setActive('auto'))}>
                  止める
                </Button>
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              WebRTCの接続の仲介に PeerJS の公開サーバー（0.peerjs.com）を使います。センサーの値そのものは端末同士で直接やり取りします。
            </Typography>
            {r && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="body2" color="text.secondary">
                  接続コード
                </Typography>
                <Typography sx={{ fontFamily: mono, fontSize: 32, letterSpacing: 4, color: 'warning.main' }}>{r.code}</Typography>
                <Typography variant="body2" sx={{ mt: 1.5, fontWeight: 700 }}>
                  2. スマホでこのページを開く
                </Typography>
                <TextField size="small" fullWidth value={url} slotProps={{ htmlInput: { readOnly: true, style: { fontFamily: mono, fontSize: 12 } } }} sx={{ mt: 0.5 }} />
                <Stack direction="row" sx={{ gap: 1, mt: 1 }}>
                  <Button size="small" onClick={() => navigator.clipboard?.writeText(url)}>
                    URLをコピー
                  </Button>
                  {mode === 'local' && (
                    <Button size="small" variant="outlined" onClick={() => window.open(url, '_blank')}>
                      別タブで開く
                    </Button>
                  )}
                </Stack>
                {mode === 'peer' && (
                  <Alert severity="info" variant="outlined" sx={{ mt: 1.5 }}>
                    スマホのセンサーはHTTPSでしか使えません。公開したURLか、<code>pnpm dev:https</code> で開いたページで試してください。卓球ゲームのスマホページ（controller.html）にこのコードを入れてもつながります。
                  </Alert>
                )}
              </Box>
            )}
          </Section>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Section title="受け取った値">
            {!r ? (
              <Typography variant="body2" color="text.secondary">
                待ち受けを始めると表示されます。
              </Typography>
            ) : (
              <>
                <KV
                  rows={[
                    ['状態', <StatusChip key="s" ok={r.isAvailable()} label={r.isAvailable() ? '受信中' : st?.message ?? st?.status ?? ''} />],
                    ['受信数', String(r.received)],
                    ['持ち方', r.face === 'out' ? '画面を相手に向ける' : '画面を自分に向ける'],
                    ['傾き', reading?.tilt ? `${reading.tilt.x.toFixed(2)}, ${reading.tilt.y.toFixed(2)}` : '—'],
                    ['スティック', reading?.stick ? `${reading.stick.x.toFixed(2)}, ${reading.stick.y.toFixed(2)}` : '—'],
                    ['ボタン', reading?.buttons ? BUTTON_IDS.filter((b) => reading.buttons?.[b]).join(' ') || '—' : '—'],
                  ]}
                />
                <Box sx={{ mt: 2 }}>
                  <Orientation3D getQuat={() => (r.isAvailable() ? r.read({ settings: motion.settings, now: performance.now() })?.orientation ?? null : null)} shape="phone" color="var(--ml-grid)" height={220} />
                </Box>
                <Stack direction="row" sx={{ gap: 1, mt: 1.5 }}>
                  <Button size="small" variant="outlined" onClick={() => r.setNeutral?.()}>
                    今の姿勢を水平にする
                  </Button>
                  <Button size="small" variant="outlined" onClick={() => r.feedback?.(0.9, 50)}>
                    スマホを振動させる
                  </Button>
                  <Button size="small" href="#/maze">
                    Tilt Mazeで遊ぶ
                  </Button>
                </Stack>
              </>
            )}
          </Section>
        </Grid>
      </Grid>
    </>
  );
}
