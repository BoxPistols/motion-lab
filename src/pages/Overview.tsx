import { Alert, Box, Button, Card, CardActionArea, CardContent, Checkbox, Chip, Grid, Stack, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import { PageHeader, Section, StatusChip } from '../components/common';
import { ConnectButtons } from '../components/DeviceBar';
import { detectHidSupport, joyConHub as hub } from '@motion-lab/sensors';
import { progress, STAGES } from '../lib/store/progress';
import { useStore } from '../lib/store/hooks';

function Badge({ real, virtual }: { real: boolean; virtual: boolean }) {
  return (
    <Stack direction="row" sx={{ gap: 0.5 }}>
      {real && <Chip size="small" color="primary" label="実機" sx={{ height: 20, fontSize: 11 }} />}
      {virtual && <Chip size="small" color="secondary" label="仮想" sx={{ height: 20, fontSize: 11 }} />}
    </Stack>
  );
}

export default function Overview() {
  useStore(progress);
  useStore(hub);
  const hid = detectHidSupport();

  return (
    <>
      <PageHeader
        title="Motion Lab"
        goal="Joy-Conの最初の接続から、ゲームとして遊べるところまでを7段階で確かめる検証環境です。各段階で何が動けば次へ進んでよいかを、チェック項目として残します。"
      />

      <Alert
        severity="info"
        variant="outlined"
        sx={{ mb: 3 }}
        action={
          <Button color="inherit" variant="outlined" size="small" href="#/help">
            ガイドを開く
          </Button>
        }
      >
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          はじめての方は「使い方ガイド」から
        </Typography>
        <Typography variant="body2" color="text.secondary">
          使う機器（なし / Joy-Con / スマホ / カメラ）を選ぶと、やることが図つきで順番に出て、できた手順にその場でチェックが付きます。
        </Typography>
      </Alert>

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Section title="進め方">
            <Typography variant="body2" color="text.secondary" component="div">
              <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.9 }}>
                <li>
                  <b>実機がある</b>: OSのBluetooth設定でJoy-Conをペアリングし、PCのChrome / Edgeで Stage 1 から進めます。
                </li>
                <li>
                  <b>実機がない・先に流れを掴みたい</b>: 「仮想Joy-Con」を追加します。実機と同じバイト列を作るので、Stage 1〜7 をすべて通せます。
                </li>
                <li>チェックの「自動」は、条件を満たすと記録されます。「目視」は実物と見比べて自分で付けます。</li>
              </ol>
            </Typography>
            <Box sx={{ mt: 2 }}>
              <ConnectButtons size="small" />
            </Box>
          </Section>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Section title="この環境">
            <Stack sx={{ gap: 1 }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography variant="body2">WebHID（Joy-Con）</Typography>
                <StatusChip ok={hid.ok} label={hid.ok ? '使える' : '使えない'} />
              </Stack>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography variant="body2">Gamepad API</Typography>
                <StatusChip ok={'getGamepads' in navigator} label={'getGamepads' in navigator ? '使える' : '使えない'} />
              </Stack>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography variant="body2">スマホのセンサー</Typography>
                <StatusChip ok={window.isSecureContext && 'DeviceOrientationEvent' in window} label={!window.isSecureContext ? 'HTTPSが必要' : 'DeviceOrientationEvent' in window ? 'API あり' : 'API なし'} warn />
              </Stack>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography variant="body2">接続中のJoy-Con</Typography>
                <Typography variant="body2">{hub.devices.length} 台</Typography>
              </Stack>
            </Stack>
            {!hid.ok && (
              <Alert severity="info" variant="outlined" sx={{ mt: 2 }}>
                {hid.message}
              </Alert>
            )}
          </Section>
        </Grid>
      </Grid>

      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Typography variant="h6">検証の段階</Typography>
        <Button size="small" color="inherit" onClick={() => confirm('記録をすべて消しますか？') && progress.reset()}>
          記録を消す
        </Button>
      </Stack>
      <Grid container spacing={2}>
        {STAGES.map((s) => {
          const done = s.checks.filter((c) => progress.get(c.key)).length;
          const all = done === s.checks.length;
          return (
            <Grid key={s.id} size={{ xs: 12, sm: 6, lg: 4 }}>
              <Card sx={{ height: '100%', borderColor: all ? 'success.main' : undefined }}>
                <CardActionArea href={s.route} sx={{ p: 2, pb: 1 }}>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                    {all ? <CheckCircleIcon color="success" fontSize="small" /> : <RadioButtonUncheckedIcon fontSize="small" sx={{ color: 'text.secondary' }} />}
                    <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                      Stage {s.id}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
                      {done}/{s.checks.length}
                    </Typography>
                  </Stack>
                  <Typography variant="h6" sx={{ fontSize: 17 }}>
                    {s.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {s.goal}
                  </Typography>
                </CardActionArea>
                <CardContent sx={{ pt: 0.5 }}>
                  {s.checks.map((c) => {
                    const rec = progress.get(c.key);
                    return (
                      <Stack key={c.key} direction="row" sx={{ alignItems: 'center', gap: 0.5 }}>
                        <Checkbox
                          size="small"
                          checked={!!rec}
                          disabled={c.auto}
                          onChange={() => progress.toggleManual(c.key)}
                          slotProps={{ input: { 'aria-label': c.label } }}
                          sx={{ p: 0.5 }}
                        />
                        <Typography variant="body2" sx={{ flex: 1 }}>
                          {c.label}
                          <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.75 }}>
                            {c.auto ? '自動' : '目視'}
                          </Typography>
                        </Typography>
                        {rec && !c.env && <Badge real={rec.real} virtual={rec.virtual} />}
                      </Stack>
                    );
                  })}
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>
    </>
  );
}
