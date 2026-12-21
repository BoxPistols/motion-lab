import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { broadcastChannelTransport, createRemoteController, DEFAULT_REMOTE_ID_PREFIX, DEG, peerJsClientTransport, qFromEuler, type PeerCtor, type RemoteController } from '@motion-lab/sensors';
import { useTicker } from '../lib/store/hooks';
import { mono } from '../theme';

/** スマホで開く送り手のページ。#/controller?code=xxxx&mode=peer|local */
export default function ControllerPage({ query }: { query: URLSearchParams }) {
  useTicker(5);
  const [code, setCode] = useState(query.get('code') ?? '');
  const [mode, setMode] = useState<'peer' | 'local'>(query.get('mode') === 'local' ? 'local' : 'peer');
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const ctl = useRef<RemoteController | null>(null);
  const [noSensor, setNoSensor] = useState(false);
  const padRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => ctl.current?.stop(), []);

  const connect = async () => {
    setError('');
    if (!/^[a-z0-9]{4,8}$/.test(code)) {
      setError('コードは4〜8文字の英小文字と数字です');
      return;
    }
    const id = DEFAULT_REMOTE_ID_PREFIX + code;
    try {
      let transport;
      if (mode === 'local') transport = broadcastChannelTransport(id);
      else {
        const { Peer } = (await import('peerjs')) as unknown as { Peer: PeerCtor };
        transport = peerJsClientTransport(Peer, id);
      }
      transport.onStatus?.((s, d) => s === 'error' && setError(`接続できません（${d === 'peer-unavailable' ? 'ゲーム画面が見つかりません' : d}）`));
      const c = createRemoteController({ transport, face: 'out' });
      ctl.current = c;
      try {
        await c.start();
      } catch (e) {
        setError((e as Error).message);
      }
      setConnected(true);
      // センサーの無い端末（PCで試すとき）は、画面のパッドで姿勢を送る
      setTimeout(() => setNoSensor(!c.hasOrientation), 1200);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const tiltDrag = (e: React.PointerEvent) => {
    if (!e.buttons || !padRef.current) return;
    const r = padRef.current.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    const y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    ctl.current?.sendPose(qFromEuler(y * 30 * DEG, x * 30 * DEG, 0));
  };

  const big = { py: 3, fontSize: 18, flex: 1, touchAction: 'none' as const };
  return (
    <Box sx={{ maxWidth: 520, mx: 'auto' }}>
      <Typography variant="h5" sx={{ mb: 1 }}>
        スマホリモコン
      </Typography>
      {!connected ? (
        <Stack sx={{ gap: 2 }}>
          <Typography variant="body2" color="text.secondary">
            ゲームの画面に出ている接続コードを入れ、「つなぐ」を押します。センサーの許可を求められたら許可してください。
          </Typography>
          <TextField label="接続コード" value={code} onChange={(e) => setCode(e.target.value.trim().toLowerCase())} slotProps={{ htmlInput: { style: { fontFamily: mono, fontSize: 22, letterSpacing: 3 } } }} />
          <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, v) => v && setMode(v)}>
            <ToggleButton value="peer">別の端末（WebRTC）</ToggleButton>
            <ToggleButton value="local">同じブラウザ（試験）</ToggleButton>
          </ToggleButtonGroup>
          <Button variant="contained" size="large" onClick={connect}>
            つなぐ
          </Button>
        </Stack>
      ) : (
        <Stack sx={{ gap: 2 }}>
          <Typography variant="body2" sx={{ fontFamily: mono }}>
            {code} / 送信 {ctl.current?.sent ?? 0}
          </Typography>
          <Stack direction="row" sx={{ gap: 2 }}>
            <Button variant="contained" color="secondary" sx={big} onPointerDown={() => { ctl.current?.tap('primary'); ctl.current?.button('primary', true); }} onPointerUp={() => ctl.current?.button('primary', false)}>
              決定
            </Button>
            <Button variant="outlined" sx={big} onPointerDown={() => { ctl.current?.tap('secondary'); ctl.current?.button('secondary', true); }} onPointerUp={() => ctl.current?.button('secondary', false)}>
              サブ
            </Button>
          </Stack>
          <Button variant="outlined" onClick={() => ctl.current?.calibrate()}>
            構えを登録（今の姿勢を水平にする）
          </Button>
          {noSensor && (
            <Box>
              <Typography variant="caption" color="text.secondary">
                センサーが無いため、パッドのドラッグで傾きを送ります
              </Typography>
              <Box
                ref={padRef}
                role="slider"
                aria-label="傾きパッド"
                onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); tiltDrag(e); }}
                onPointerMove={tiltDrag}
                onPointerUp={() => ctl.current?.sendPose(qFromEuler(0, 0, 0))}
                sx={{ height: 200, borderRadius: 2, border: 2, borderColor: 'divider', bgcolor: 'var(--ml-well)', touchAction: 'none', mt: 0.5 }}
              />
            </Box>
          )}
        </Stack>
      )}
      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}
    </Box>
  );
}
