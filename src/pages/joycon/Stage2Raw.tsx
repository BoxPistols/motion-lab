import { useMemo, useState } from 'react';
import { Alert, Box, Button, Grid, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import DownloadIcon from '@mui/icons-material/Download';
import DeviceBar, { useSelectedDevice } from '../../components/DeviceBar';
import { downloadJson, PageHeader, Section, StageNav } from '../../components/common';
import { HexView, regionsFor } from '../../components/viz';
import { INPUT_REPORT_LABEL } from '@motion-lab/sensors/joycon';
import type { RawReportEntry } from '@motion-lab/sensors/joycon';
import { hex, hexByte, parseHex, parseInputReport } from '@motion-lab/sensors/joycon';
import { useTicker } from '../../lib/store/hooks';
import { progress } from '../../lib/store/progress';
import { mono } from '../../theme';

function intervalStats(entries: RawReportEntry[], id: number) {
  const ts = entries.filter((e) => e.reportId === id).map((e) => e.t);
  if (ts.length < 3) return null;
  const d = ts.slice(1).map((t, i) => t - ts[i]);
  const mean = d.reduce((a, b) => a + b, 0) / d.length;
  const sd = Math.sqrt(d.reduce((a, b) => a + (b - mean) ** 2, 0) / d.length);
  return { mean, sd, min: Math.min(...d), max: Math.max(...d), n: d.length };
}

function Decoder() {
  const [id, setId] = useState('30');
  const [text, setText] = useState('');
  const result = useMemo(() => {
    if (!text.trim()) return null;
    try {
      const bytes = parseHex(text);
      const rid = Number.parseInt(id, 16);
      const r = parseInputReport(rid, bytes);
      return { ok: true as const, bytes, rid, json: JSON.stringify(r, (_, v) => (v instanceof Uint8Array ? hex(v) : v), 2) };
    } catch (e) {
      return { ok: false as const, message: (e as Error).message };
    }
  }, [id, text]);
  return (
    <Section title="貼り付けて解析" subtitle="別の環境で記録したバイト列（レポートIDを除く）を貼ると、同じパーサーで読みます。">
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5 }}>
        <TextField label="レポートID(16進)" size="small" value={id} onChange={(e) => setId(e.target.value)} sx={{ width: 140 }} slotProps={{ htmlInput: { style: { fontFamily: mono } } }} />
        <TextField label="データ（16進）" size="small" multiline minRows={2} fullWidth value={text} onChange={(e) => setText(e.target.value)} placeholder="1a 8e 00 00 00 ..." slotProps={{ htmlInput: { style: { fontFamily: mono } } }} />
      </Stack>
      {result && !result.ok && <Alert severity="error" sx={{ mt: 1.5 }}>{result.message}</Alert>}
      {result?.ok && (
        <Box sx={{ mt: 1.5 }}>
          <HexView bytes={result.bytes} regions={regionsFor(result.rid)} reportId={result.rid} />
          <Box component="pre" sx={{ fontFamily: mono, fontSize: 11.5, maxHeight: 260, overflow: 'auto', bgcolor: 'var(--ml-inset)', p: 1.5, borderRadius: 1, mt: 1.5 }}>
            {result.json}
          </Box>
        </Box>
      )}
    </Section>
  );
}

export default function Stage2Raw() {
  const device = useSelectedDevice();
  const [paused, setPaused] = useState<RawReportEntry[] | null>(null);
  useTicker(paused ? 2 : 12);

  const entries = paused ?? device?.rawLog.toArray() ?? [];
  const ids = Object.keys(device?.stats.byId ?? {}).map(Number).sort((a, b) => a - b);
  const latestById = new Map<number, RawReportEntry>();
  for (const e of entries) latestById.set(e.reportId, e);
  const recent = entries.slice(-40).reverse();

  return (
    <>
      <PageHeader stage="Stage 2 / Joy-Con Lab" title="生レポートの観察" goal="デコードする前に、届いているバイト列そのものを見ます。レポートIDの種類と周期が想定どおりかを、ここで確かめます。" />
      <DeviceBar device={device} />
      {device && (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Section title="レポートIDごとの集計" subtitle="0x3F: 接続直後の簡易モード / 0x21: サブコマンド応答 / 0x30: IMU付きの常時送信">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>ID</TableCell>
                    <TableCell>意味</TableCell>
                    <TableCell align="right">件数</TableCell>
                    <TableCell align="right">間隔</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {ids.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4}>
                        <Typography variant="body2" color="text.secondary">
                          まだ届いていません。ボタンを押すと 0x3F が届きます。
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                  {ids.map((id) => {
                    const s = intervalStats(entries, id);
                    return (
                      <TableRow key={id}>
                        <TableCell sx={{ fontFamily: mono }}>{hexByte(id)}</TableCell>
                        <TableCell>{INPUT_REPORT_LABEL[id] ?? '不明'}</TableCell>
                        <TableCell align="right" sx={{ fontFamily: mono }}>
                          {device.stats.byId[id]}
                        </TableCell>
                        <TableCell align="right" sx={{ fontFamily: mono, fontSize: 12 }}>
                          {s ? `${s.mean.toFixed(1)}±${s.sd.toFixed(1)}ms` : '—'}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
                0x30 はBluetoothで約15ms（約66Hz）間隔が目安です。ばらつきが大きいときは、無線の混雑やPCのBluetoothの性能を疑います。
              </Typography>
            </Section>
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <Section
              title="IDごとの最新バイト列"
              subtitle="event.data（レポートIDを除いた部分）。カーソルを当てると添字が出ます。"
              action={
                <Stack direction="row" sx={{ gap: 1 }}>
                  <Button size="small" startIcon={paused ? <PlayArrowIcon /> : <PauseIcon />} onClick={() => setPaused(paused ? null : device.rawLog.toArray())}>
                    {paused ? '再開' : '一時停止'}
                  </Button>
                  <Button
                    size="small"
                    startIcon={<DownloadIcon />}
                    onClick={() => {
                      downloadJson(`joycon-raw-${Date.now()}.json`, device.exportRawLog());
                      progress.mark('s2-export', device.virtual);
                    }}
                  >
                    JSON保存
                  </Button>
                </Stack>
              }
            >
              <Stack sx={{ gap: 2.5 }}>
                {[...latestById.entries()].map(([id, e]) => (
                  <Box key={id}>
                    <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
                      {hexByte(id)} {INPUT_REPORT_LABEL[id] ?? ''}（{e.bytes.length}バイト）
                    </Typography>
                    <HexView bytes={e.bytes} regions={regionsFor(id)} reportId={id} />
                  </Box>
                ))}
              </Stack>
            </Section>
          </Grid>
          <Grid size={12}>
            <Section title="受信の流れ（新しい順・40件）" subtitle="Δt は前のレポートからの経過時間です。">
              <Box sx={{ maxHeight: 320, overflow: 'auto', fontFamily: mono, fontSize: 12 }}>
                {recent.map((e, i) => {
                  const prev = recent[i + 1];
                  return (
                    <Box key={`${e.t}-${i}`} sx={{ whiteSpace: 'nowrap', py: 0.25, color: e.reportId === 0x21 ? 'var(--ml-amber)' : e.reportId === 0x3f ? 'var(--ml-pink)' : 'var(--ml-muted)' }}>
                      <Box component="span" sx={{ display: 'inline-block', width: 70 }}>
                        {prev ? `+${(e.t - prev.t).toFixed(1)}` : ''}
                      </Box>
                      <Box component="span" sx={{ display: 'inline-block', width: 48 }}>
                        {hexByte(e.reportId)}
                      </Box>
                      {hex(e.bytes.slice(0, 24))}
                      {e.bytes.length > 24 ? ' …' : ''}
                    </Box>
                  );
                })}
              </Box>
            </Section>
          </Grid>
          <Grid size={12}>
            <Decoder />
          </Grid>
        </Grid>
      )}
      <StageNav prev={{ href: '#/joycon/1', label: 'Stage 1: 接続' }} next={{ href: '#/joycon/3', label: 'Stage 3: サブコマンド' }} />
    </>
  );
}
