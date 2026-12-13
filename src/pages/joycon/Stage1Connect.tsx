import { useEffect } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Grid, Stack, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { ConnectButtons, useSelectedDevice } from '../../components/DeviceBar';
import { KV, LogList, PageHeader, Section, StageNav, StatusChip } from '../../components/common';
import VirtualControls from '../../components/VirtualControls';
import { detectHidSupport, joyConHub as hub } from '@motion-lab/sensors';
import { KIND_LABEL } from '@motion-lab/sensors/joycon';
import { hexByte } from '@motion-lab/sensors/joycon';
import { useStore, useTicker } from '../../lib/store/hooks';
import { progress } from '../../lib/store/progress';
import { selection } from '../../lib/store/selection';

const TROUBLE: Array<{ q: string; a: string[] }> = [
  {
    q: '選択ダイアログにJoy-Conが出てこない',
    a: [
      'Joy-ConはUSBではなくBluetoothでOSとペアリングします。レール横の小さなシンクボタンを長押しし、ランプが流れる状態でOSのBluetooth設定から追加してください。',
      'ペアリング済みでも、Switch本体の近くにあると本体へ再接続されることがあります。本体の電源を切っておきます。',
      '充電グリップ（USB）経由の接続はこの手順の対象外です。',
    ],
  },
  {
    q: 'open() で NotAllowedError / 開けない',
    a: [
      'Steam・BetterJoy・DS4Windowsなど、コントローラーを掴むアプリを終了してください。',
      '同じJoy-Conを別のタブのMotion Labで開いていないか確認してください。',
      'Linuxでは /dev/hidraw* の読み書き権限が必要です（udevルールを追加）。',
    ],
  },
  {
    q: '接続できたがレポートが来ない',
    a: [
      'Joy-Conは接続直後、ボタンが変わったときしか 0x3F を送りません。何かボタンを押してください。',
      '常時データを受け取るには、Stage 3 で入力モードを 0x30 に切り替えます。',
    ],
  },
  {
    q: 'macOS / Windows での注意',
    a: [
      'macOS: Chromeの「Bluetooth」権限（システム設定 > プライバシーとセキュリティ）を許可します。',
      'Windows: 出力レポートは48バイトちょうどでないと送れません。Motion Labは48バイトに揃えて送ります。',
    ],
  },
];

export default function Stage1Connect() {
  useStore(hub);
  useTicker(4);
  const device = useSelectedDevice();
  const support = detectHidSupport();

  useEffect(() => {
    if (support.ok) progress.mark('s1-env');
  }, [support.ok]);

  const env: Array<[string, React.ReactNode]> = [
    ['安全なコンテキスト', <StatusChip key="s" ok={window.isSecureContext} label={window.isSecureContext ? 'HTTPS / localhost' : 'HTTP（不可）'} />],
    ['navigator.hid', <StatusChip key="h" ok={'hid' in navigator} label={'hid' in navigator ? 'あり' : 'なし'} />],
    ['ブラウザ', navigator.userAgent.match(/(Edg|Chrome|Firefox|Safari)\/[\d.]+/)?.[0] ?? navigator.userAgent.slice(0, 40)],
    ['iframe内', window.top !== window.self ? 'はい（制限あり）' : 'いいえ'],
  ];

  return (
    <>
      <PageHeader stage="Stage 1 / Joy-Con Lab" title="接続のデバッグ" goal="WebHIDでJoy-Conを選び、デバイスを開くところまでを確かめます。ここで失敗する原因は、ほとんどがOS側のペアリングか、ブラウザの対応状況です。" />

      {!support.ok && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {support.message} 仮想Joy-Conなら、この環境のままで以降の段階を確かめられます。
        </Alert>
      )}

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Section title="1. 環境の確認">
            <KV rows={env} />
          </Section>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <Section title="2. デバイスを選ぶ" subtitle="ボタンを押すとブラウザの選択ダイアログが出ます（ユーザー操作が必須）。">
            <Alert severity="info" variant="outlined" sx={{ mb: 1.5 }} action={<Button color="inherit" size="small" href="#/connect">つなぎ方</Button>}>
              先に Mac / Windows の Bluetooth 設定で Joy-Con をペアリングしておきます。
            </Alert>
            <ConnectButtons />
            <Button size="small" sx={{ mt: 1.5 }} disabled={!support.ok} onClick={() => hub.restore()}>
              以前に許可したデバイスを開き直す（getDevices）
            </Button>
          </Section>
        </Grid>

        <Grid size={12}>
          <Section title="3. 開いたデバイス" subtitle="WebHIDが返したデバイス情報です。コレクションとレポートIDは、HIDディスクリプタから読み取られたものです。">
            {hub.devices.length === 0 ? (
              <Typography color="text.secondary" variant="body2">
                まだありません
              </Typography>
            ) : (
              <Stack sx={{ gap: 2 }}>
                {hub.devices.map((d) => {
                  const cols = d.hid.collections ?? [];
                  return (
                    <Box key={d.id} sx={{ p: 2, border: 1, borderColor: d === device ? 'primary.main' : 'divider', borderRadius: 1 }}>
                      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1, gap: 1, flexWrap: 'wrap' }}>
                        <Typography sx={{ fontWeight: 700 }}>{d.label}</Typography>
                        <Stack direction="row" sx={{ gap: 1 }}>
                          <StatusChip ok={!d.closed && d.hid.opened} label={d.closed ? '切断' : d.hid.opened ? 'opened' : '未オープン'} />
                          <Button size="small" onClick={() => selection.select(d.id)} disabled={d === device}>
                            {d === device ? '選択中' : '選択'}
                          </Button>
                          <Button size="small" color="inherit" onClick={() => hub.remove(d)}>
                            閉じる
                          </Button>
                        </Stack>
                      </Stack>
                      <KV
                        rows={[
                          ['種類', `${KIND_LABEL[d.kind]}（productId から判定）`],
                          ['vendorId / productId', `${hexByte(d.hid.vendorId)} / 0x${d.hid.productId.toString(16).toUpperCase()}`],
                          ['productName', d.hid.productName || '（空）'],
                          ['受信したレポート', `${d.stats.total} 件 / ${d.stats.hz} Hz`],
                          [
                            'コレクション',
                            cols.length === 0
                              ? d.virtual
                                ? '（仮想デバイスのため無し）'
                                : '（なし）'
                              : cols
                                  .map(
                                    (c) =>
                                      `usagePage 0x${(c.usagePage ?? 0).toString(16)} usage 0x${(c.usage ?? 0).toString(16)} / in: ${(c.inputReports ?? []).map((r) => hexByte(r.reportId ?? 0)).join(' ')} / out: ${(c.outputReports ?? []).map((r) => hexByte(r.reportId ?? 0)).join(' ')}`,
                                  )
                                  .join('\n'),
                          ],
                        ]}
                      />
                    </Box>
                  );
                })}
              </Stack>
            )}
          </Section>
        </Grid>

        {device?.virtual && (
          <Grid size={12}>
            <VirtualControls device={device} defaultOpen={false} />
          </Grid>
        )}

        <Grid size={{ xs: 12, md: 6 }}>
          <Section title="接続イベントの記録" subtitle="requestDevice / open / connect / disconnect">
            <LogList entries={hub.events.latest(80)} height={240} />
          </Section>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Section title="つまずきやすい点">
            {TROUBLE.map((t) => (
              <Accordion key={t.q} disableGutters elevation={0} sx={{ bgcolor: 'transparent', '&:before': { display: 'none' } }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {t.q}
                  </Typography>
                </AccordionSummary>
                <AccordionDetails sx={{ px: 0, pt: 0 }}>
                  {t.a.map((line) => (
                    <Typography key={line} variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
                      ・{line}
                    </Typography>
                  ))}
                </AccordionDetails>
              </Accordion>
            ))}
          </Section>
        </Grid>
      </Grid>

      <StageNav prev={{ href: '#/', label: '概要' }} next={{ href: '#/joycon/2', label: 'Stage 2: 生レポート' }} />
    </>
  );
}
