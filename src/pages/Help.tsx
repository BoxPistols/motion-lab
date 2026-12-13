import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  Chip,
  Collapse,
  Grid,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import UsbIcon from '@mui/icons-material/Usb';
import PhoneIphoneIcon from '@mui/icons-material/PhoneIphone';
import VideocamIcon from '@mui/icons-material/Videocam';
import TouchAppIcon from '@mui/icons-material/TouchApp';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { BUTTON_IDS, detectHidSupport, joyConHub, poseToReading } from '@motion-lab/sensors';
import { Bar, PageHeader, Section } from '../components/common';
import { TiltView } from '../components/viz';
import {
  ArchitectureArt,
  CameraPoseArt,
  JoyConFlatArt,
  JoyConPairingArt,
  MazeArt,
  PhoneConnectArt,
  StillArt,
  TiltBallArt,
  VirtualDragArt,
} from '../components/illustrations';
import { camera, currentRemote, motion, startRemote } from '../lib/sensors';
import { useStore, useTicker } from '../lib/store/hooks';
import { progress } from '../lib/store/progress';
import { selection } from '../lib/store/selection';
import { mono } from '../theme';

type PathKey = 'none' | 'joycon' | 'phone' | 'camera';

interface Step {
  title: string;
  art?: ReactNode;
  body: ReactNode;
  /** 実際の状態から、この手順が済んだかを判定する */
  done: () => boolean;
  actions?: Array<{ label: string; run?: () => unknown; href?: string; primary?: boolean }>;
  /** うまくいかないとき */
  trouble?: string[];
  /** 自分で確かめて押す（自動では判定できない手順） */
  manualKey?: string;
}

const PATHS: Array<{ key: PathKey; title: string; icon: ReactNode; need: string; time: string; desc: string }> = [
  { key: 'none', title: '機器なしで試す', icon: <TouchAppIcon />, need: 'PCかスマホのブラウザだけ', time: '約5分', desc: '仮想Joy-Conで、最初から遊ぶところまで一通り触る' },
  { key: 'joycon', title: 'Joy-Conで使う', icon: <UsbIcon />, need: 'Joy-Con と PCの Chrome / Edge', time: '約20分', desc: '本物のJoy-ConをBluetoothでつなぎ、傾きで遊ぶ' },
  { key: 'phone', title: 'スマホをリモコンに', icon: <PhoneIphoneIcon />, need: 'PC と スマホ', time: '約5分', desc: 'スマホを傾けて、PCの画面のゲームを操作する' },
  { key: 'camera', title: 'カメラで体を使う', icon: <VideocamIcon />, need: 'カメラ付きのPC', time: '約5分', desc: '手の動きをカメラで読み取って操作する' },
];

const virtualDevice = () => joyConHub.devices.find((d) => d.virtual && !d.closed) ?? null;
const realDevice = () => joyConHub.devices.find((d) => !d.virtual && !d.closed) ?? null;
const initOk = (d: ReturnType<typeof virtualDevice>) => !!d && d.initResults.length > 0 && d.initResults.every((r) => r.ok);

/** ヘルプを開いている間に「両手を上げた」ことがあるか */
let sawRaise = false;

function buildSteps(path: PathKey): Step[] {
  switch (path) {
    case 'none':
      return [
        {
          title: '仮想Joy-Conを追加する',
          art: <JoyConPairingArt />,
          body: '本物と同じデータを作る、画面の中だけのJoy-Conです。機器が無くても、以降の手順がすべて同じ道筋で動きます。',
          done: () => !!virtualDevice(),
          actions: [
            {
              label: 'ここで追加',
              primary: true,
              run: async () => {
                const d = await joyConHub.addVirtual('L');
                if (d) selection.select(d.id);
              },
            },
          ],
        },
        {
          title: '初期化する',
          art: <JoyConPairingArt lit />,
          body: 'Joy-Conに「IMU（傾きのセンサー）を使う」「常にデータを送る」などの指示を順に送ります。6つの手順がすべて成功すれば完了です。',
          done: () => initOk(virtualDevice()),
          actions: [
            { label: 'ここで初期化', primary: true, run: () => virtualDevice()?.initialize(1) },
            { label: '詳しく見る（Stage 3）', href: '#/joycon/3' },
          ],
        },
        {
          title: '傾けてみる',
          art: <VirtualDragArt />,
          body: '「統合入力」の画面の上に出る「傾き（ドラッグ）」の枠をドラッグすると、仮想Joy-Conが傾きます。右のパネル「いまの入力」の点も一緒に動きます。',
          done: () => !!progress.get('s6-source')?.virtual,
          actions: [{ label: '統合入力を開く', href: '#/input', primary: true }],
        },
        {
          title: '迷路で遊ぶ',
          art: <MazeArt />,
          body: '「スタート」を押し、パネルの枠をドラッグしてボールを転がします。黒い穴に落ちるとスタートに戻ります。',
          done: () => !!progress.get('s7-play')?.virtual,
          actions: [{ label: 'Tilt Mazeを開く', href: '#/maze', primary: true }],
        },
        {
          title: 'ゴールまで運ぶ',
          art: <TiltBallArt />,
          body: '緑のゴールに入ればクリアです。ここまでできたら、本物のJoy-Conでも同じことができます。',
          done: () => !!progress.get('s7-clear')?.virtual,
          actions: [{ label: 'Tilt Mazeを開く', href: '#/maze' }],
        },
      ];
    case 'joycon':
      return [
        {
          title: 'PCの Chrome か Edge で開く',
          body: 'Joy-Conとの通信（WebHID）は、PCの Chrome / Edge でしか使えません。Safari・Firefox・スマホのブラウザでは使えません。',
          done: () => detectHidSupport().ok,
          trouble: (() => {
            const sup = detectHidSupport();
            return 'message' in sup ? [sup.message] : [];
          })(),
        },
        {
          title: 'ペアリングして、Joy-Conを選ぶ',
          art: <JoyConPairingArt />,
          body: (
            <>
              レールの側にある小さな丸いボタン（シンクボタン）を、ランプが左右に流れるまで長押しします。
              <br />
              Mac は「システム設定 → Bluetooth」、Windows は「設定 → Bluetooth とデバイス → デバイスの追加」で「Joy-Con (L)」を接続し、下のボタンで選びます。
            </>
          ),
          done: () => !!realDevice(),
          actions: [
            {
              label: 'Joy-Conを選ぶ',
              primary: true,
              run: async () => {
                const added = await joyConHub.request();
                if (added[0]) selection.select(added[0].id);
              },
            },
            { label: 'Mac / Windows でのつなぎ方を詳しく', href: '#/connect' },
          ],
          trouble: [
            '一覧に出ない: OSのBluetooth設定で「接続済み」になっているか確かめる',
            'Switch本体が近くにあると、本体に再接続されてしまう。本体の電源を切る',
            '開けない: Steam・BetterJoy など、コントローラーを使うアプリを終了する',
          ],
        },
        {
          title: '初期化する',
          art: <JoyConPairingArt lit />,
          body: '6つの手順がすべて緑になり、Joy-Conのランプが1つ点けば成功です。',
          done: () => initOk(realDevice()),
          actions: [
            { label: 'ここで初期化', primary: true, run: () => realDevice()?.initialize(1) },
            { label: '詳しく見る（Stage 3）', href: '#/joycon/3' },
          ],
          trouble: ['どれかが赤くなる: その手順の名前とメッセージを控えて、Stage 3 の画面のスクリーンショットを送る'],
        },
        {
          title: '机に置いて、ゼロ点を合わせる',
          art: <StillArt />,
          body: '傾きのセンサーは、止まっていても少しずれた値を出します。机に置いて3秒待つと、そのずれを差し引けるようになります。',
          done: () => !!realDevice()?.gyroBias.calibrated,
          actions: [
            {
              label: 'ここで開始（3秒触らない）',
              primary: true,
              run: () => {
                const d = realDevice();
                d?.gyroBias.start(600, (r) => {
                  if (r.ok && d.imuCorrected) d.filter.resetFromAccel(d.imuCorrected.accel);
                });
              },
            },
          ],
          trouble: ['「採用しませんでした」と出る: 手が触れていた。置いたまま、もう一度押す'],
        },
        {
          title: '向きが合っているか確かめる',
          art: <JoyConFlatArt />,
          body: 'Stage 5 の画面で、手に持って傾けたときに3DのJoy-Conが同じ向きに動くか見ます。逆に動くときは、同じ画面の「軸の向きを合わせる」で直せます。',
          done: () => !!progress.get('s5-3d'),
          manualKey: 's5-3d',
          actions: [{ label: 'Stage 5を開く', href: '#/joycon/5', primary: true }],
        },
        {
          title: '迷路で遊ぶ',
          art: <MazeArt />,
          body: 'Joy-Conをボタン面を上にして平らに持ち、持ちやすい角度で「水平にする」を押してから「スタート」。傾けてボールを運びます。',
          done: () => !!progress.get('s7-play')?.real,
          actions: [{ label: 'Tilt Mazeを開く', href: '#/maze', primary: true }],
        },
      ];
    case 'phone': {
      const r = currentRemote();
      const url = r ? `${location.origin}${location.pathname}#/controller?code=${r.code}&mode=peer` : '';
      return [
        {
          title: 'PCで待ち受けを始める',
          art: <PhoneConnectArt code={r?.code} />,
          body: 'このページをPCで開いて、下のボタンを押します。接続コードが出ます。',
          done: () => !!currentRemote(),
          actions: [
            {
              label: '待ち受けを始める',
              primary: true,
              run: async () => {
                const p = await startRemote('peer');
                motion.setActive(p.id);
              },
            },
          ],
        },
        {
          title: 'スマホでURLを開いて「つなぐ」',
          body: r ? (
            <>
              スマホのブラウザで次のURLを開き、「つなぐ」を押してセンサーを許可します。
              <Box sx={{ mt: 1, p: 1.5, bgcolor: 'var(--ml-inset)', borderRadius: 1, fontFamily: mono, fontSize: 12, wordBreak: 'break-all' }}>{url}</Box>
              <Typography variant="body2" sx={{ mt: 1 }}>
                コードで入れる場合: スマホで <span style={{ fontFamily: mono }}>{location.origin}{location.pathname}#/controller</span> を開き、
                <span style={{ fontFamily: mono, color: 'var(--ml-amber)', fontSize: 18, letterSpacing: 2, marginLeft: 4 }}>{r.code}</span>
              </Typography>
            </>
          ) : (
            '先に「待ち受けを始める」を押してください。'
          ),
          done: () => !!currentRemote()?.isAvailable(),
          actions: r ? [{ label: 'URLをコピー', run: () => navigator.clipboard?.writeText(url) }] : undefined,
          trouble: [
            '「ゲーム画面が見つかりません」: PCの待ち受けが止まっている。PCでもう一度「待ち受けを始める」',
            'iPhoneでセンサーを拒否した: Safariを完全に閉じて開き直すと、もう一度聞かれる',
            '会社や学校のWi-Fiでつながらない: スマホをモバイル回線にして試す',
          ],
        },
        {
          title: '構えて「水平にする」',
          art: <TiltBallArt device="phone" />,
          body: 'スマホを持ちやすい角度で寝かせて持ち、下のボタンかスマホの「構えを登録」を押します。その姿勢が傾き0になります。',
          done: () => !!currentRemote()?.hasNeutral?.(),
          actions: [{ label: 'ここで水平にする', primary: true, run: () => currentRemote()?.setNeutral?.() }],
        },
        {
          title: '迷路で遊ぶ',
          art: <MazeArt />,
          body: 'スマホを傾けてボールを運びます。スマホの「決定」でスタートできます。',
          done: () => !!progress.get('s7-play'),
          actions: [{ label: 'Tilt Mazeを開く', href: '#/maze', primary: true }],
        },
      ];
    }
    case 'camera':
      return [
        {
          title: 'カメラを使う',
          art: <CameraPoseArt mode="frame" />,
          body: '下のボタンを押してカメラを許可します。映像はこのPCの中だけで処理し、外へは送りません。初回は認識モデルの読み込みに数秒かかります。',
          done: () => camera.isAvailable(),
          actions: [
            { label: 'カメラを使う', primary: true, run: () => camera.connect?.() },
            { label: 'カメラが無いので仮想カメラで', run: () => camera.simulate() },
          ],
          trouble: ['「許可されていません」: アドレスバーの左のアイコンからカメラを許可して、もう一度押す'],
        },
        {
          title: '上半身を映す',
          art: <CameraPoseArt mode="frame" />,
          body: '肩から腰までが映る位置（カメラから1〜2m）に立ちます。Camera Lab の画面で、体に青い線が重なれば認識できています。',
          done: () => {
            const lms = camera.landmarks;
            return !!lms && (poseToReading(lms, null, camera.options)?.confidence ?? 0) > 0.5;
          },
          actions: [{ label: 'Camera Labを開く', href: '#/camera', primary: true }],
          trouble: ['認識しない: 部屋を明るくする。背中側に強い光（窓）が入らない向きにする'],
        },
        {
          title: '手の位置を中心にする',
          art: <CameraPoseArt mode="move" />,
          body: '右手を胸の前に構えて、下のボタンを押します。そこから右手を動かした方向が、傾き（ボールの転がる向き）になります。',
          done: () => !!camera.hasNeutral?.(),
          actions: [{ label: 'ここで中心にする', primary: true, run: () => camera.setNeutral?.() }],
        },
        {
          title: '両手を上げて「決定」を試す',
          art: <CameraPoseArt mode="raise" />,
          body: '両手を頭より上に上げると「決定」ボタンを押したことになります。右のパネルの primary が光れば成功です。',
          done: () => sawRaise,
        },
        {
          title: '迷路で遊ぶ',
          art: <MazeArt />,
          body: '両手を上げてスタートし、右手を動かしてボールを運びます。',
          done: () => !!progress.get('s7-play'),
          actions: [{ label: 'Tilt Mazeを開く', href: '#/maze', primary: true }],
        },
      ];
  }
}

function StepCard({ n, step, current, done }: { n: number; step: Step; current: boolean; done: boolean }) {
  const [openTrouble, setOpenTrouble] = useState(false);
  const [busy, setBusy] = useState(false);
  const trouble = step.trouble?.filter(Boolean) ?? [];
  return (
    <Box
      sx={{
        position: 'relative',
        pl: { xs: 5, sm: 6 },
        pb: 3,
        '&:before': { content: '""', position: 'absolute', left: { xs: 15, sm: 19 }, top: 40, bottom: 0, width: 2, bgcolor: done ? 'success.main' : 'divider' },
        '&:last-of-type:before': { display: 'none' },
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: { xs: 32, sm: 40 },
          height: { xs: 32, sm: 40 },
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          fontWeight: 800,
          bgcolor: done ? 'success.main' : current ? 'primary.main' : 'background.paper',
          color: done || current ? 'var(--ml-on-accent)' : 'text.secondary',
          border: 2,
          borderColor: done ? 'success.main' : current ? 'primary.main' : 'divider',
          transition: 'all .3s',
        }}
        aria-label={done ? `手順${n} 完了` : `手順${n}`}
      >
        {done ? <CheckCircleIcon fontSize="small" /> : n}
      </Box>
      <Card sx={{ borderColor: current ? 'primary.main' : undefined, opacity: done && !current ? 0.75 : 1, transition: 'all .3s' }}>
        <Box sx={{ p: 2 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1, flexWrap: 'wrap' }}>
            <Typography variant="h6" sx={{ fontSize: 16 }}>
              {step.title}
            </Typography>
            {done && <Chip size="small" color="success" label="できました" />}
            {current && !done && <Chip size="small" color="primary" label="いまここ" />}
          </Stack>
          <Grid container spacing={2}>
            {step.art && <Grid size={{ xs: 12, sm: 5 }}>{step.art}</Grid>}
            <Grid size={{ xs: 12, sm: step.art ? 7 : 12 }}>
              <Typography variant="body2" color="text.secondary" component="div" sx={{ lineHeight: 1.8 }}>
                {step.body}
              </Typography>
              <Stack direction="row" sx={{ gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
                {step.actions?.map((a) =>
                  a.href ? (
                    <Button key={a.label} size="small" variant={a.primary ? 'contained' : 'outlined'} href={a.href} endIcon={<OpenInNewIcon sx={{ fontSize: 14 }} />}>
                      {a.label}
                    </Button>
                  ) : (
                    <Button
                      key={a.label}
                      size="small"
                      variant={a.primary ? 'contained' : 'outlined'}
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await a.run?.();
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {a.label}
                    </Button>
                  ),
                )}
                {step.manualKey && (
                  <Button size="small" color={done ? 'inherit' : 'success'} variant="text" onClick={() => progress.toggleManual(step.manualKey!)}>
                    {done ? '確認を取り消す' : '確認できた'}
                  </Button>
                )}
                {trouble.length > 0 && (
                  <Button size="small" color="inherit" onClick={() => setOpenTrouble((o) => !o)}>
                    うまくいかないとき
                  </Button>
                )}
              </Stack>
              {busy && <LinearProgress sx={{ mt: 1 }} />}
              <Collapse in={openTrouble}>
                <Alert severity="warning" variant="outlined" sx={{ mt: 1.5 }}>
                  {trouble.map((t) => (
                    <Typography key={t} variant="body2" sx={{ mb: 0.5 }}>
                      ・{t}
                    </Typography>
                  ))}
                </Alert>
              </Collapse>
            </Grid>
          </Grid>
        </Box>
      </Card>
    </Box>
  );
}

/** 今の入力をそのまま見せる小さなパネル */
function LivePanel({ steps, doneFlags }: { steps: Step[]; doneFlags: boolean[] }) {
  const f = motion.poll();
  if (f.buttons.primary && f.kind === 'camera') sawRaise = true;
  const doneCount = doneFlags.filter(Boolean).length;
  return (
    <Stack sx={{ gap: 2, position: { md: 'sticky' }, top: { md: 72 } }}>
      <Section title="進み具合" dense>
        <Typography variant="h4" sx={{ fontWeight: 800 }}>
          {doneCount}
          <Typography component="span" color="text.secondary">
            {' '}
            / {steps.length}
          </Typography>
        </Typography>
        <LinearProgress variant="determinate" value={(doneCount / steps.length) * 100} sx={{ mt: 1, height: 8, borderRadius: 4 }} color={doneCount === steps.length ? 'success' : 'primary'} />
        {doneCount === steps.length && (
          <Alert severity="success" sx={{ mt: 1.5 }}>
            すべてできました
          </Alert>
        )}
      </Section>
      <Section title="いまの入力" subtitle={f.sourceId ? f.sourceLabel : '入力がありません'} dense>
        <Stack sx={{ alignItems: 'center' }}>
          <TiltView value={f.tilt} raw={f.rawTilt} size={150} />
        </Stack>
        <Box sx={{ mt: 1 }}>
          <Bar label="x" value={f.tilt.x} color="var(--ml-pink)" />
          <Bar label="y" value={f.tilt.y} color="var(--ml-pink)" />
          <Bar label="sw" value={f.swing.speed} color={f.swing.active ? 'var(--ml-amber)' : 'var(--ml-faint)'} />
        </Box>
        <Stack direction="row" sx={{ gap: 0.5, mt: 1, flexWrap: 'wrap' }}>
          {BUTTON_IDS.map((b) => (
            <Chip key={b} size="small" label={b} color={f.buttons[b] ? 'primary' : 'default'} />
          ))}
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          機器が無くても、キーボードの矢印キーで点が動きます
        </Typography>
      </Section>
    </Stack>
  );
}

const GLOSSARY: Array<[string, string]> = [
  ['傾き（tilt）', '機器をどれだけ傾けたか。-1〜1 の数で、ボールの転がる向きと強さになる'],
  ['水平にする（基準）', '今の持ち方を「傾き0」として覚えること。持ち方は人によって違うので、遊ぶ前に毎回押すとよい'],
  ['ゼロ点補正', '止まっていてもセンサーが出してしまう小さなずれを測って、差し引くこと（Joy-Con）'],
  ['振り（swing）', '機器や手を速く振ったこと。振りきった瞬間に1回だけ反応する'],
  ['デッドゾーン', '中心付近の小さな傾きを0とみなす範囲。手のふるえで勝手に動かないようにする'],
  ['仮想Joy-Con / 仮想カメラ', '本物の代わりに、画面の中で同じデータを作るもの。機器が無くても手順を確かめられる'],
  ['WebHID', 'ブラウザからJoy-Conなどの機器と直接やり取りする仕組み。PCの Chrome / Edge で使える'],
];

const FAQ: Array<{ q: string; a: string[] }> = [
  { q: 'ボールが勝手に転がる', a: ['持ちやすい角度で「水平にする」を押す', '「統合入力」でデッドゾーンを少し大きくする'] },
  { q: '動きが逆になる', a: ['「統合入力」の「x反転」「y反転」を切り替える', 'Joy-Conは Stage 5 の「軸の向きを合わせる」で直せる'] },
  { q: '反応が遅い・ふらつく', a: ['「統合入力」の「平滑化」を調整する（大きいほど速いが、ふらつきやすい）'] },
  { q: '別の機器に切り替えたい', a: ['「統合入力」の「入力ソース」で選ぶ。「自動」は Joy-Con → スマホ → カメラ → … の順で選ぶ'] },
  { q: '記録（チェック）を消したい', a: ['概要の画面の「記録を消す」'] },
];

export default function Help() {
  useStore(motion);
  useStore(joyConHub);
  useStore(progress);
  useTicker(10);
  const readPath = () => (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('path') as PathKey) || null;
  const [initial] = useState(readPath);
  const [path, setPath] = useState<PathKey | null>(initial);
  const stepsRef = useRef<HTMLDivElement>(null);

  // ガイドを開いたまま ?path= だけが変わったとき（別の画面のリンクなど）も切り替える
  useEffect(() => {
    const on = () => setPath(readPath());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    if (path && path !== initial) stepsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [path, initial]);

  const steps = path ? buildSteps(path) : [];
  const doneFlags = steps.map((s) => {
    try {
      return s.done();
    } catch {
      return false;
    }
  });
  const currentIdx = doneFlags.findIndex((d) => !d);
  const active = motion.activeSource();

  return (
    <>
      <PageHeader title="使い方ガイド" goal="使う機器を選ぶと、やることが順番に出ます。操作すると、その手順にその場でチェックが付きます。" />

      {/* Section は親の高さいっぱいに伸びるので、包んで中身の高さにする */}
      <Box>
        <Section title="Motion Lab の仕組み" subtitle="どの機器の動きも、いったん MotionHub に集まり、同じ形の値になってゲームに渡ります。いま使われている機器からの線が光ります。">
          <ArchitectureArt active={active?.kind ?? null} />
        </Section>
      </Box>

      <Typography variant="h6" sx={{ mt: 4, mb: 1.5 }}>
        何で試しますか？
      </Typography>
      <Grid container spacing={2}>
        {PATHS.map((p) => {
          const on = path === p.key;
          return (
            <Grid key={p.key} size={{ xs: 12, sm: 6, lg: 3 }}>
              <Card sx={{ height: '100%', borderColor: on ? 'primary.main' : undefined, borderWidth: on ? 2 : 1, bgcolor: on ? 'var(--ml-tint-blue)' : undefined }}>
                <CardActionArea
                  onClick={() => {
                    setPath(p.key);
                    history.replaceState(null, '', `#/help?path=${p.key}`);
                  }}
                  sx={{ p: 2, height: '100%', alignItems: 'flex-start', display: 'flex', flexDirection: 'column', gap: 1 }}
                  aria-pressed={on}
                >
                  <Box sx={{ color: on ? 'primary.main' : 'text.secondary', '& svg': { fontSize: 32 } }}>{p.icon}</Box>
                  <Typography sx={{ fontWeight: 800 }}>{p.title}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {p.desc}
                  </Typography>
                  <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap', mt: 'auto' }}>
                    <Chip size="small" variant="outlined" label={p.need} />
                    <Chip size="small" variant="outlined" label={p.time} />
                  </Stack>
                </CardActionArea>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      <Box ref={stepsRef} sx={{ scrollMarginTop: 72 }} />
      {path && (
        <Grid container spacing={3} sx={{ mt: 2 }}>
          <Grid size={{ xs: 12, md: 8 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              {PATHS.find((p) => p.key === path)?.title}：やること
            </Typography>
            {steps.map((s, i) => (
              <StepCard key={`${path}-${i}`} n={i + 1} step={s} current={i === currentIdx} done={doneFlags[i]} />
            ))}
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <LivePanel steps={steps} doneFlags={doneFlags} />
          </Grid>
        </Grid>
      )}

      <Grid container spacing={2.5} sx={{ mt: 3 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Section title="困ったとき">
            {FAQ.map((f) => (
              <Accordion key={f.q} disableGutters elevation={0} sx={{ bgcolor: 'transparent', '&:before': { display: 'none' } }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {f.q}
                  </Typography>
                </AccordionSummary>
                <AccordionDetails sx={{ px: 0, pt: 0 }}>
                  {f.a.map((line) => (
                    <Typography key={line} variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                      ・{line}
                    </Typography>
                  ))}
                </AccordionDetails>
              </Accordion>
            ))}
          </Section>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Section title="ことば">
            <Box component="dl" sx={{ m: 0 }}>
              {GLOSSARY.map(([k, v]) => (
                <Box key={k} sx={{ mb: 1.25 }}>
                  <Typography component="dt" variant="body2" sx={{ fontWeight: 700 }}>
                    {k}
                  </Typography>
                  <Typography component="dd" variant="body2" color="text.secondary" sx={{ m: 0 }}>
                    {v}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Section>
        </Grid>
      </Grid>
    </>
  );
}
