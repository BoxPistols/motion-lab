import { useState, type ReactNode } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardActionArea, Chip, Grid, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { detectHidSupport, joyConHub } from '@motion-lab/sensors';
import { PageHeader, Section, StatusChip } from '../components/common';
import { ApiRouteArt, OsSettingsArt, PairingButtonArt, type OsKind, type PadKind } from '../components/connectArt';
import { useStore, useTicker } from '../lib/store/hooks';
import { selection } from '../lib/store/selection';
import { mono } from '../theme';

/* -------------------------------------------------------------------------- */
/* 選択肢                                                                      */
/* -------------------------------------------------------------------------- */

const PADS: Array<{ key: PadKind; title: string; sub: string; osName: string }> = [
  { key: 'joycon', title: 'Joy-Con', sub: 'Switch（初代）', osName: 'Joy-Con (L)' },
  { key: 'procon', title: 'Proコントローラー', sub: 'Switch', osName: 'Pro Controller' },
  { key: 'dualsense', title: 'DualSense', sub: 'PS5', osName: 'DualSense Wireless Controller' },
  { key: 'ds4', title: 'DUALSHOCK 4', sub: 'PS4', osName: 'Wireless Controller' },
  { key: 'xbox', title: 'Xbox コントローラー', sub: 'Bluetooth 対応のもの', osName: 'Xbox Wireless Controller' },
  { key: 'usb', title: 'USBケーブルでつなぐ', sub: '有線のゲームパッド', osName: '' },
];

const OSES: Array<{ key: OsKind; label: string }> = [
  { key: 'mac', label: 'Mac' },
  { key: 'win11', label: 'Windows 11' },
  { key: 'win10', label: 'Windows 10' },
];

function detectOs(): OsKind {
  const ua = navigator.userAgent;
  if (/Mac/.test(ua) && !/iPhone|iPad/.test(ua)) return 'mac';
  // Windows 10 と 11 は User-Agent では区別できない。多い方の 11 を初期値にする
  return 'win11';
}

const isMobile = () => /iPhone|iPad|Android/.test(navigator.userAgent);

/* -------------------------------------------------------------------------- */
/* 手順                                                                        */
/* -------------------------------------------------------------------------- */

interface Step {
  title: string;
  art?: ReactNode;
  body: ReactNode;
  done?: () => boolean;
  action?: ReactNode;
  note?: ReactNode;
}

function pairText(pad: PadKind): ReactNode {
  switch (pad) {
    case 'joycon':
      return (
        <>
          Joy-Conをレールから外し、レールの側にある<b>小さな丸いボタン（シンクボタン）</b>を2〜3秒長押しします。緑のランプが左右に流れ始めたら、ペアリング待ちです（約30秒で止まるので、その間に次の手順へ）。
          <br />
          L と R は別々につなぎます。まずは片方（L）だけで大丈夫です。
        </>
      );
    case 'procon':
      return <>上の面、USB端子の横にある<b>シンクボタン</b>を長押しします。下のランプが左右に流れ始めたらペアリング待ちです。</>;
    case 'dualsense':
      return <>電源を切った状態で、<b>クリエイトボタン</b>（タッチパッドの左上）と<b>PSボタン</b>を同時に約3秒長押しします。タッチパッドの周りのライトが速く点滅したらペアリング待ちです。</>;
    case 'ds4':
      return <>電源を切った状態で、<b>SHAREボタン</b>と<b>PSボタン</b>を同時に約3秒長押しします。上のライトバーが速く点滅したらペアリング待ちです。</>;
    case 'xbox':
      return (
        <>
          まず<b>Xboxボタン</b>を押して電源を入れます。次に、上の面（USB端子の近く）にある小さな<b>ペアリングボタン</b>を約3秒長押しします。Xboxボタンが速く点滅したらペアリング待ちです。
          <br />
          Bluetoothで使えるのは、Xbox Series X|S 用と、Xbox One 用のうち新しい型（Xboxボタンの周りが本体と同じ一枚の面になっているもの）です。
        </>
      );
    case 'usb':
      return <>付属のUSBケーブルで、コントローラーとPCをつなぎます。PS5 / PS4 / Xbox / Proコントローラーなど多くのゲームパッドは、挿すだけで使えます。</>;
  }
}

function osText(os: OsKind, name: string): ReactNode {
  if (os === 'mac')
    return (
      <>
        画面左上の Appleメニュー → <b>システム設定</b> → 左の一覧の <b>Bluetooth</b> を開きます。Bluetooth がオンになっていることを確かめ、下の「近くのデバイス」に <span style={{ fontFamily: mono }}>{name}</span> が出たら <b>接続</b> を押します。
      </>
    );
  if (os === 'win11')
    return (
      <>
        スタート → <b>設定</b> → <b>Bluetooth とデバイス</b> を開き、Bluetooth をオンにして <b>デバイスの追加</b> → <b>Bluetooth</b> を選びます。一覧に <span style={{ fontFamily: mono }}>{name}</span> が出たら押します。
      </>
    );
  return (
    <>
      スタート → <b>設定</b> → <b>デバイス</b> → <b>Bluetooth とその他のデバイス</b> を開き、<b>Bluetooth またはその他のデバイスを追加する</b> → <b>Bluetooth</b> を選びます。一覧に <span style={{ fontFamily: mono }}>{name}</span> が出たら押します。
    </>
  );
}

const pads = () => (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p);
const realJoyCon = () => joyConHub.devices.find((d) => !d.virtual && !d.closed) ?? null;

function buildSteps(os: OsKind, pad: PadKind): Step[] {
  const info = PADS.find((p) => p.key === pad)!;
  const steps: Step[] = [];
  const hid = detectHidSupport();

  steps.push({
    title: pad === 'joycon' ? 'PCの Chrome か Edge でこのページを開く' : 'PCのブラウザでこのページを開く',
    body:
      pad === 'joycon' ? (
        <>Joy-Conの傾きのセンサーまで使うには、<b>PCの Chrome か Edge</b> が必要です（WebHID という仕組みを使うため）。Safari・Firefox・スマホのブラウザでは、Joy-Conはボタンだけしか使えません。</>
      ) : (
        <>ゲームパッドのボタンとスティックは、Chrome・Edge・Safari・Firefox のどれでも使えます（Gamepad API）。</>
      ),
    done: () => !isMobile() && (pad !== 'joycon' || hid.ok),
    note: !hid.ok && pad === 'joycon' ? <Alert severity="warning" sx={{ mt: 1 }}>{'message' in hid ? hid.message : ''}</Alert> : undefined,
  });

  if (pad === 'usb') {
    steps.push({ title: 'USBケーブルでつなぐ', art: <PairingButtonArt kind="usb" />, body: pairText('usb') });
  } else {
    steps.push({
      title: 'コントローラーをペアリング待ちにする',
      art: <PairingButtonArt kind={pad} />,
      body: (
        <>
          {pad === 'joycon' && <>Switch本体が近くにあるなら、先に<b>本体の電源を切る</b>か、本体の機内モードをオンにします（本体に自動でつながってしまうため）。<br /></>}
          {(pad === 'dualsense' || pad === 'ds4') && <>PS5 / PS4 本体が近くにあるなら、本体の電源を切っておきます。<br /></>}
          {pairText(pad)}
        </>
      ),
    });
    steps.push({
      title: `${os === 'mac' ? 'Mac' : 'Windows'} の設定で接続する`,
      art: <OsSettingsArt os={os} device={info.osName} />,
      body: osText(os, info.osName),
      note: (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          {os === 'mac' ? '「接続済み」' : '「接続済み」または「デバイスの準備が整いました」'}と出たら成功です。{pad === 'joycon' && 'Joy-Con のランプは流れたままでも問題ありません（Motion Lab で初期化すると1つだけ点きます）。'}
        </Typography>
      ),
    });
  }

  if (pad === 'joycon') {
    steps.push({
      title: 'Motion Lab で Joy-Con を選ぶ',
      body: (
        <>
          下のボタンを押すと、ブラウザの一覧が出ます。<span style={{ fontFamily: mono }}>Joy-Con (L)</span> を選んで「接続」を押してください。ここでつながれば、OS側の接続はできています。
        </>
      ),
      done: () => !!realJoyCon(),
      action: (
        <Button
          variant="contained"
          size="small"
          disabled={!hid.ok}
          onClick={async () => {
            const added = await joyConHub.request();
            if (added[0]) selection.select(added[0].id);
          }}
        >
          Joy-Conを選ぶ
        </Button>
      ),
    });
  } else {
    steps.push({
      title: 'ブラウザが見つけたか確かめる',
      body: <>コントローラーの<b>ボタンをどれか1回押して</b>ください（ブラウザは、最初にボタンが押されるまでゲームパッドを見せません）。下に名前が出れば成功です。</>,
      done: () => pads().length > 0,
    });
  }
  return steps;
}

/* -------------------------------------------------------------------------- */
/* 画面                                                                        */
/* -------------------------------------------------------------------------- */

function LiveDetected({ pad }: { pad: PadKind }) {
  const list = pads();
  const j = realJoyCon();
  return (
    <Section title="いま見えている機器" subtitle="ブラウザから見えているものだけが出ます" dense>
      <Stack sx={{ gap: 1 }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="body2">ゲームパッド（Gamepad API）</Typography>
          <StatusChip ok={list.length > 0} label={list.length ? `${list.length}台` : 'なし'} />
        </Stack>
        {list.map((p) => (
          <Typography key={p.index} variant="caption" sx={{ fontFamily: mono, color: 'text.secondary', pl: 1 }}>
            #{p.index} {p.id}
          </Typography>
        ))}
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="body2">Joy-Con（WebHID）</Typography>
          <StatusChip ok={!!j} label={j ? j.label : 'なし'} />
        </Stack>
        {list.length === 0 && pad !== 'joycon' && (
          <Typography variant="caption" color="text.secondary">
            つないだあと、ボタンを1回押すと出ます
          </Typography>
        )}
      </Stack>
    </Section>
  );
}

function StepRow({ n, step }: { n: number; step: Step }) {
  const done = step.done?.() ?? false;
  return (
    <Box sx={{ position: 'relative', pl: { xs: 5, sm: 6 }, pb: 3, '&:before': { content: '""', position: 'absolute', left: { xs: 15, sm: 19 }, top: 40, bottom: 0, width: 2, bgcolor: done ? 'success.main' : 'divider' }, '&:last-of-type:before': { display: 'none' } }}>
      <Box
        aria-label={done ? `手順${n} 完了` : `手順${n}`}
        sx={{ position: 'absolute', left: 0, top: 0, width: { xs: 32, sm: 40 }, height: { xs: 32, sm: 40 }, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 800, bgcolor: done ? 'success.main' : 'background.paper', color: done ? 'success.contrastText' : 'text.secondary', border: 2, borderColor: done ? 'success.main' : 'divider' }}
      >
        {done ? <CheckCircleIcon fontSize="small" /> : n}
      </Box>
      <Card>
        <Box sx={{ p: 2 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1, flexWrap: 'wrap' }}>
            <Typography variant="h6" sx={{ fontSize: 16 }}>
              {step.title}
            </Typography>
            {done && <Chip size="small" color="success" label="できました" />}
          </Stack>
          <Grid container spacing={2}>
            {step.art && <Grid size={{ xs: 12, sm: 6 }}>{step.art}</Grid>}
            <Grid size={{ xs: 12, sm: step.art ? 6 : 12 }}>
              <Typography variant="body2" color="text.secondary" component="div" sx={{ lineHeight: 1.85 }}>
                {step.body}
              </Typography>
              {step.note}
              {step.action && <Box sx={{ mt: 1.5 }}>{step.action}</Box>}
            </Grid>
          </Grid>
        </Box>
      </Card>
    </Box>
  );
}

const TROUBLE: Record<'common' | OsKind | 'joycon' | 'ps' | 'xbox', Array<{ q: string; a: string[] }>> = {
  common: [
    { q: '一覧にコントローラーが出てこない', a: ['ペアリング待ち（ランプの点滅）が止まっていないか確かめ、止まっていたらもう一度長押しする', 'コントローラーを充電する（電池が少ないと見つからないことがある）', 'PCのBluetoothがオンか確かめる。一度オフにしてオンに戻すと直ることがある'] },
    { q: '一度つながったのに、次から使えない', a: ['OSの一覧からそのコントローラーを「削除」（Mac は名前の横の ⓘ → このデバイスの登録を解除）し、最初からペアリングし直す', 'ゲーム機の本体と行き来していると、本体側の情報で上書きされる。PCで使うたびにペアリングし直すのが確実'] },
    { q: 'ボタンを押しても Motion Lab に出ない', a: ['Motion Lab のタブを前に出してから押す（裏のタブではゲームパッドが見えないことがある）', 'Steam など、コントローラーを使う他のアプリを終了する', 'ページを再読み込みしてから、もう一度ボタンを押す'] },
  ],
  mac: [{ q: 'Mac で接続できない・すぐ切れる', a: ['システム設定 → Bluetooth でオンになっているか確かめる', 'Joy-Con を選ぶ一覧に出ないときは、システム設定 → プライバシーとセキュリティ で Chrome に「Bluetooth」や「入力監視」の許可を求められていないか確かめる（求められた場合のみ許可する）'] }],
  win11: [{ q: 'Windows で接続できない', a: ['設定 → Bluetooth とデバイス で、コントローラーが「接続済み」になっているか確かめる', '「ペアリングされていますが、接続されていません」と出たら、一度削除してペアリングし直す', 'PC のBluetooth が古い（4.0 より前）と、うまくつながらないことがある。USB の Bluetooth アダプタを使う方法もある'] }],
  win10: [{ q: 'Windows で接続できない', a: ['設定 → デバイス → Bluetooth とその他のデバイス で「接続済み」になっているか確かめる', '一覧に出ないときは、一度コントローラーを削除してペアリングし直す'] }],
  joycon: [
    { q: 'Joy-Con が「接続済み」なのに Motion Lab で選べない', a: ['PC の Chrome か Edge で開いているか確かめる（Safari・Firefox は不可）', '開けないと出たら、Steam・BetterJoy・DS4Windows など、コントローラーを使うアプリを終了する', '同じ Joy-Con を別のタブの Motion Lab で開いていないか確かめる'] },
    { q: 'Switch 2 の Joy-Con 2 は使える？', a: ['Joy-Con 2 は通信の仕組みが初代と違うため、Motion Lab の Joy-Con Lab は対応していません（初代 Joy-Con の仕組みで作っています）'] },
  ],
  ps: [{ q: 'PS5 / PS4 のコントローラーが本体につながってしまう', a: ['本体の電源を切ってから、ペアリング待ちにし直す'] }],
  xbox: [{ q: 'Xbox コントローラーが一覧に出ない', a: ['Bluetooth 非対応の古い型の可能性がある。USBケーブルでつなぐ', 'Xbox アクセサリ アプリ（Windows）でコントローラーの更新があれば入れる'] }],
};

export default function ConnectGuide() {
  useStore(joyConHub);
  useTicker(4);
  const [os, setOs] = useState<OsKind>(detectOs);
  const [pad, setPad] = useState<PadKind | null>(null);
  const steps = pad ? buildSteps(os, pad) : [];
  const allDone = steps.length > 0 && steps.every((s) => s.done?.() ?? true);
  const trouble = pad
    ? [
        ...TROUBLE.common,
        ...TROUBLE[os],
        ...(pad === 'joycon' ? TROUBLE.joycon : []),
        ...(pad === 'dualsense' || pad === 'ds4' ? TROUBLE.ps : []),
        ...(pad === 'xbox' ? TROUBLE.xbox : []),
      ]
    : TROUBLE.common;

  return (
    <>
      <PageHeader title="コントローラーのつなぎ方" goal="Joy-Con やゲームパッドを、Mac / Windows に Bluetooth（または USB）でつなぐところから説明します。使っているPCとコントローラーを選んでください。" />

      {isMobile() && (
        <Alert severity="info" sx={{ mb: 3 }}>
          この手順は PC（Mac / Windows）向けです。スマホそのものをコントローラーにするときは「スマホリモコン」を使います。
        </Alert>
      )}

      <Section title="まず知っておくこと" subtitle="コントローラーは、まず OS（Mac / Windows）につなぎ、そのあとブラウザから使います。Joy-Con の傾きのセンサーまで使えるのは PC の Chrome / Edge だけです。">
        <ApiRouteArt />
      </Section>

      <Typography variant="h6" sx={{ mt: 4, mb: 1.5 }}>
        1. 使っているPC
      </Typography>
      <ToggleButtonGroup exclusive value={os} onChange={(_, v) => v && setOs(v)} aria-label="使っているPC">
        {OSES.map((o) => (
          <ToggleButton key={o.key} value={o.key} sx={{ px: 2.5 }}>
            {o.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {os !== 'mac' && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
          Windows 10 と 11 は自動では見分けられません。スタートボタンが画面の中央にあれば 11 です。
        </Typography>
      )}

      <Typography variant="h6" sx={{ mt: 3, mb: 1.5 }}>
        2. つなぐコントローラー
      </Typography>
      <Grid container spacing={1.5}>
        {PADS.map((p) => (
          <Grid key={p.key} size={{ xs: 6, sm: 4, lg: 2 }}>
            <Card sx={{ height: '100%', borderColor: pad === p.key ? 'primary.main' : undefined, borderWidth: pad === p.key ? 2 : 1, bgcolor: pad === p.key ? 'var(--ml-tint-blue)' : undefined }}>
              <CardActionArea onClick={() => setPad(p.key)} aria-pressed={pad === p.key} sx={{ p: 1.5, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                <Typography sx={{ fontWeight: 800, fontSize: 14 }}>{p.title}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {p.sub}
                </Typography>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>

      {pad && (
        <Grid container spacing={3} sx={{ mt: 2 }}>
          <Grid size={{ xs: 12, md: 8 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              3. 手順（{OSES.find((o) => o.key === os)?.label} × {PADS.find((p) => p.key === pad)?.title}）
            </Typography>
            {steps.map((s, i) => (
              <StepRow key={`${os}-${pad}-${i}`} n={i + 1} step={s} />
            ))}
            {allDone && (
              <Alert severity="success" sx={{ mt: 1 }}>
                つながりました。次は
                {pad === 'joycon' ? (
                  <>
                    {' '}
                    <Button size="small" href="#/joycon/3" endIcon={<OpenInNewIcon sx={{ fontSize: 14 }} />}>
                      Stage 3 で初期化
                    </Button>
                    か、
                    <Button size="small" href="#/help?path=joycon" endIcon={<OpenInNewIcon sx={{ fontSize: 14 }} />}>
                      使い方ガイドの続き
                    </Button>
                  </>
                ) : (
                  <>
                    {' '}
                    <Button size="small" href="#/gamepad" endIcon={<OpenInNewIcon sx={{ fontSize: 14 }} />}>
                      Controller Lab でボタンを確かめる
                    </Button>
                    か、
                    <Button size="small" href="#/maze" endIcon={<OpenInNewIcon sx={{ fontSize: 14 }} />}>
                      Tilt Maze で遊ぶ
                    </Button>
                  </>
                )}
              </Alert>
            )}
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Stack sx={{ gap: 2, position: { md: 'sticky' }, top: { md: 72 } }}>
              <LiveDetected pad={pad} />
              <Section title="使い終わったら" dense>
                <Typography variant="body2" color="text.secondary" component="div" sx={{ lineHeight: 1.8 }}>
                  {pad === 'joycon' || pad === 'procon' ? (
                    <>Switch に戻すときは、Joy-Con を本体に差し込む（Proコントローラーは USBケーブルで本体ドックにつなぐ）と、本体とのペアリングに戻ります。PCで次に使うときは、もう一度ペアリングします。</>
                  ) : pad === 'usb' ? (
                    <>ケーブルを抜くだけです。</>
                  ) : (
                    <>ゲーム機に戻すときは、ゲーム機と USBケーブルでつなぐと、ゲーム機とのペアリングに戻ります。</>
                  )}
                </Typography>
              </Section>
            </Stack>
          </Grid>
        </Grid>
      )}

      <Box sx={{ mt: 3 }}>
        <Section title="うまくいかないとき" subtitle={pad ? '選んだPCとコントローラーに合わせて出しています' : 'PCとコントローラーを選ぶと、それに合わせた項目が増えます'}>
          {trouble.map((t) => (
            <Accordion key={t.q} disableGutters elevation={0} sx={{ bgcolor: 'transparent', '&:before': { display: 'none' } }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {t.q}
                </Typography>
              </AccordionSummary>
              <AccordionDetails sx={{ px: 0, pt: 0 }}>
                {t.a.map((line) => (
                  <Typography key={line} variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                    ・{line}
                  </Typography>
                ))}
              </AccordionDetails>
            </Accordion>
          ))}
        </Section>
      </Box>
    </>
  );
}
