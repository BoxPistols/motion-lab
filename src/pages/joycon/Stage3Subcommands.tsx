import { useState } from 'react';
import { Alert, Box, Button, Checkbox, FormControlLabel, Grid, LinearProgress, Slider, Stack, TextField, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import DeviceBar, { useSelectedDevice } from '../../components/DeviceBar';
import { KV, LogList, PageHeader, Section, StageNav } from '../../components/common';
import { HexView } from '../../components/viz';
import { INPUT_REPORT } from '@motion-lab/sensors/joycon';
import type { JoyConDevice } from '@motion-lab/sensors/joycon';
import { hexByte, parseHex } from '@motion-lab/sensors/joycon';
import { useTicker } from '../../lib/store/hooks';
import { progress } from '../../lib/store/progress';
import { mono } from '../../theme';

function useRunner(device: JoyConDevice | null) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn: (d: JoyConDevice) => Promise<unknown>) => {
    if (!device) return;
    setBusy(true);
    setError('');
    try {
      const r = await fn(device);
      if (r && typeof r === 'object' && 'ok' in r && (r as { ok: boolean }).ok) progress.mark('s3-ack', device.virtual);
      return r;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

export default function Stage3Subcommands() {
  const device = useSelectedDevice();
  useTicker(8);
  const { busy, error, run } = useRunner(device);
  const [custom, setCustom] = useState({ id: '02', args: '' });
  const [spi, setSpi] = useState({ addr: '6000', len: '16' });
  const [spiResult, setSpiResult] = useState<{ addr: number; bytes: Uint8Array } | null>(null);
  const [lights, setLights] = useState([true, false, false, false]);
  const [rumble, setRumble] = useState({ hi: 320, lo: 160, amp: 0.5 });

  const init = device?.initResults ?? [];

  return (
    <>
      <PageHeader
        stage="Stage 3 / Joy-Con Lab"
        title="サブコマンドで会話する"
        goal="出力レポート 0x01 でサブコマンドを送り、入力レポート 0x21 の応答（ACK）を確かめます。応答は同じサブコマンドIDで返り、届かなければ再送します。"
      />
      <DeviceBar device={device} />
      {device && (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Section
              title="初期化手順"
              subtitle="ゲームで使うための標準手順。1つ失敗しても次へ進み、どこで止まるかを見ます。"
              action={
                <Button
                  variant="contained"
                  size="small"
                  disabled={busy}
                  onClick={() =>
                    run(async (d) => {
                      const r = await d.initialize(1);
                      if (r.some((x) => x.ok)) progress.mark('s3-ack', d.virtual);
                      if (r.every((x) => x.ok)) progress.mark('s3-init', d.virtual);
                    })
                  }
                >
                  実行
                </Button>
              }
            >
              {busy && <LinearProgress sx={{ mb: 1.5 }} />}
              {init.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  0x02 デバイス情報 → 0x10 補正値の読み出し → 0x40 IMU有効化 → 0x48 振動有効化 → 0x03 モード0x30 → 0x30 ランプ
                </Typography>
              ) : (
                <Stack sx={{ gap: 1 }}>
                  {init.map((s) => (
                    <Stack key={s.key} direction="row" sx={{ gap: 1, alignItems: 'flex-start' }}>
                      {s.ok ? <CheckCircleIcon color="success" fontSize="small" /> : <ErrorIcon color="error" fontSize="small" />}
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {s.label}
                          <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                            {s.ms.toFixed(0)}ms
                          </Typography>
                        </Typography>
                        <Typography variant="caption" color={s.ok ? 'text.secondary' : 'error'} sx={{ fontFamily: mono, wordBreak: 'break-all' }}>
                          {s.detail}
                        </Typography>
                      </Box>
                    </Stack>
                  ))}
                </Stack>
              )}
            </Section>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Section title="個別のコマンド">
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
                <Button size="small" variant="outlined" disabled={busy} onClick={() => run((d) => d.requestDeviceInfo().then(() => ({ ok: true })))}>
                  0x02 デバイス情報
                </Button>
                <Button size="small" variant="outlined" disabled={busy} onClick={() => run((d) => d.setInputMode(INPUT_REPORT.FULL))}>
                  0x03 → 0x30
                </Button>
                <Button size="small" variant="outlined" disabled={busy} onClick={() => run((d) => d.setInputMode(INPUT_REPORT.SIMPLE_HID))}>
                  0x03 → 0x3F
                </Button>
                <Button size="small" variant="outlined" disabled={busy} onClick={() => run((d) => d.enableImu(true))}>
                  0x40 IMU ON
                </Button>
                <Button size="small" variant="outlined" disabled={busy} onClick={() => run((d) => d.enableImu(false))}>
                  0x40 IMU OFF
                </Button>
                <Button size="small" variant="outlined" disabled={busy} onClick={() => run((d) => d.readCalibration().then(() => ({ ok: true })))}>
                  補正値を読む
                </Button>
              </Stack>
              {device.deviceInfo && (
                <Box sx={{ mt: 2 }}>
                  <KV
                    rows={[
                      ['種類', device.deviceInfo.typeLabel],
                      ['ファームウェア', device.deviceInfo.firmware],
                      ['MAC', device.deviceInfo.mac],
                      ['SPIの色を使う', device.deviceInfo.useSpiColors ? 'はい' : 'いいえ'],
                    ]}
                  />
                </Box>
              )}
              <Stack direction="row" sx={{ gap: 1, mt: 2.5, alignItems: 'center', flexWrap: 'wrap' }}>
                <TextField label="サブコマンドID" size="small" value={custom.id} onChange={(e) => setCustom({ ...custom, id: e.target.value })} sx={{ width: 120 }} slotProps={{ htmlInput: { style: { fontFamily: mono } } }} />
                <TextField label="引数（16進）" size="small" value={custom.args} onChange={(e) => setCustom({ ...custom, args: e.target.value })} sx={{ flex: 1, minWidth: 140 }} slotProps={{ htmlInput: { style: { fontFamily: mono } } }} />
                <Button
                  size="small"
                  variant="contained"
                  disabled={busy}
                  onClick={() =>
                    run((d) => {
                      const id = Number.parseInt(custom.id, 16);
                      const args = custom.args.trim() ? Array.from(parseHex(custom.args)) : [];
                      return d.sendSubcommand(id, args);
                    })
                  }
                >
                  送信
                </Button>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                未知のIDを送るとNACK（ACKの最上位bitが0）が返るか、応答が来ません。書き込み系（0x11 SPI書き込みなど）は本体の設定を壊す恐れがあるため送らないでください。
              </Typography>
              {error && (
                <Alert severity="error" sx={{ mt: 1.5 }}>
                  {error}
                </Alert>
              )}
            </Section>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Section title="SPIフラッシュを読む（0x10）" subtitle="1回の要求で最大0x1Dバイト。長い範囲は分割して読みます。">
              <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                <TextField label="アドレス(16進)" size="small" value={spi.addr} onChange={(e) => setSpi({ ...spi, addr: e.target.value })} sx={{ width: 140 }} slotProps={{ htmlInput: { style: { fontFamily: mono } } }} />
                <TextField label="バイト数" size="small" value={spi.len} onChange={(e) => setSpi({ ...spi, len: e.target.value })} sx={{ width: 100 }} />
                <Button
                  size="small"
                  variant="contained"
                  disabled={busy}
                  onClick={() =>
                    run(async (d) => {
                      const addr = Number.parseInt(spi.addr, 16);
                      const len = Math.min(256, Math.max(1, Number.parseInt(spi.len, 10) || 16));
                      const bytes = await d.readSpi(addr, len);
                      setSpiResult({ addr, bytes });
                      return { ok: true };
                    })
                  }
                >
                  読む
                </Button>
              </Stack>
              <Stack direction="row" sx={{ gap: 0.5, mt: 1, flexWrap: 'wrap' }}>
                {[
                  ['6000', 16, 'シリアル'],
                  ['6020', 24, 'IMU工場補正'],
                  ['603D', 18, 'スティック工場補正'],
                  ['6050', 12, '本体色'],
                  ['8010', 22, 'スティックユーザー補正'],
                  ['8026', 26, 'IMUユーザー補正'],
                ].map(([a, l, name]) => (
                  <Button key={a as string} size="small" onClick={() => setSpi({ addr: a as string, len: String(l) })}>
                    {name}
                  </Button>
                ))}
              </Stack>
              {spiResult && (
                <Box sx={{ mt: 1.5 }}>
                  <Typography variant="caption" color="text.secondary">
                    0x{spiResult.addr.toString(16).toUpperCase()} から {spiResult.bytes.length} バイト
                  </Typography>
                  <HexView bytes={spiResult.bytes} />
                </Box>
              )}
            </Section>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Section title="出力の確認：ランプと振動" subtitle="実機ではランプの点灯と振動が目と手で確かめられます。">
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                {lights.map((on, i) => (
                  <FormControlLabel
                    key={i}
                    control={<Checkbox checked={on} onChange={(e) => setLights(lights.map((x, j) => (j === i ? e.target.checked : x)))} />}
                    label={`P${i + 1}`}
                  />
                ))}
                <Button size="small" variant="outlined" disabled={busy} onClick={() => run((d) => d.setPlayerLights(lights.reduce((m, on, i) => (on ? m | (1 << i) : m), 0)))}>
                  0x30 ランプを送る
                </Button>
              </Stack>
              <Box sx={{ mt: 2 }}>
                <Typography variant="caption" color="text.secondary">
                  高い帯域 {rumble.hi}Hz / 低い帯域 {rumble.lo}Hz / 振幅 {rumble.amp.toFixed(2)}
                </Typography>
                <Slider size="small" min={82} max={1252} value={rumble.hi} onChange={(_, v) => setRumble({ ...rumble, hi: v as number })} aria-label="高い帯域の周波数" />
                <Slider size="small" min={41} max={626} value={rumble.lo} onChange={(_, v) => setRumble({ ...rumble, lo: v as number })} aria-label="低い帯域の周波数" />
                <Slider size="small" min={0} max={1} step={0.05} value={rumble.amp} onChange={(_, v) => setRumble({ ...rumble, amp: v as number })} aria-label="振幅" />
                <Stack direction="row" sx={{ gap: 1 }}>
                  <Button size="small" variant="outlined" disabled={busy} onClick={() => run((d) => d.enableVibration(true))}>
                    0x48 振動を有効化
                  </Button>
                  <Button size="small" variant="contained" disabled={busy} onClick={() => run((d) => d.rumble(rumble.hi, rumble.lo, rumble.amp, 300))}>
                    300ms 振動
                  </Button>
                </Stack>
              </Box>
              {device.virtual && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  仮想デバイスの状態: ランプ {hexByte((device.hid as unknown as { playerLights: number }).playerLights)} / 振動 {(device.hid as unknown as { vibrationEnabled: boolean }).vibrationEnabled ? '有効' : '無効'}
                </Typography>
              )}
            </Section>
          </Grid>

          <Grid size={12}>
            <Section title="送受信の記録" subtitle="→ 送信（先頭10バイト + 引数） / ← 応答（応答データの先頭）">
              <LogList entries={device.cmdLog.latest(120)} height={300} />
            </Section>
          </Grid>
        </Grid>
      )}
      <StageNav prev={{ href: '#/joycon/2', label: 'Stage 2: 生レポート' }} next={{ href: '#/joycon/4', label: 'Stage 4: デコード' }} />
    </>
  );
}
