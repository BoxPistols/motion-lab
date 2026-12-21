import { Suspense, useState, type ReactNode } from 'react';
import { AppBar, Box, Chip, LinearProgress, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, ListSubheader, Toolbar, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import MenuIcon from '@mui/icons-material/Menu';
import DashboardIcon from '@mui/icons-material/Dashboard';
import UsbIcon from '@mui/icons-material/Usb';
import DataArrayIcon from '@mui/icons-material/DataArray';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import TuneIcon from '@mui/icons-material/Tune';
import ThreeDRotationIcon from '@mui/icons-material/ThreeDRotation';
import HubIcon from '@mui/icons-material/Hub';
import ExtensionIcon from '@mui/icons-material/Extension';
import PhoneIphoneIcon from '@mui/icons-material/PhoneIphone';
import SportsEsportsIcon from '@mui/icons-material/SportsEsports';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HelpOutlineIcon from '@mui/icons-material/HelpOutlineOutlined';
import SettingsRemoteIcon from '@mui/icons-material/SettingsRemote';
import BluetoothIcon from '@mui/icons-material/Bluetooth';
import VideocamIcon from '@mui/icons-material/Videocam';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import ViewComfyIcon from '@mui/icons-material/ViewComfy';
import MenuBookIcon from '@mui/icons-material/MenuBookOutlined';
import { useHashRoute, useStore } from './lib/store/hooks';
import { joyConHub as hub, VERSION } from '@motion-lab/sensors';
import { progress, STAGES } from './lib/store/progress';
import ThemeToggle from './components/ThemeToggle';
import ErrorBoundary from './components/ErrorBoundary';
import { lazyPage } from './lib/lazyPage';
import Overview from './pages/Overview';
import Stage1Connect from './pages/joycon/Stage1Connect';

// 3D（three.js）とグラフ（Recharts）を使う画面は、開いたときに読み込む
const Stage2Raw = lazyPage(() => import('./pages/joycon/Stage2Raw'));
const Stage3Subcommands = lazyPage(() => import('./pages/joycon/Stage3Subcommands'));
const Stage4Decode = lazyPage(() => import('./pages/joycon/Stage4Decode'));
const Stage5Imu = lazyPage(() => import('./pages/joycon/Stage5Imu'));
const InputLab = lazyPage(() => import('./pages/InputLab'));
const TiltMaze = lazyPage(() => import('./pages/games/TiltMaze'));
const FootworkLab = lazyPage(() => import('./pages/FootworkLab'));
const Breakout = lazyPage(() => import('./pages/games/Breakout'));
const SensorLab = lazyPage(() => import('./pages/SensorLab'));
const ControllerLab = lazyPage(() => import('./pages/ControllerLab'));
const CameraLab = lazyPage(() => import('./pages/CameraLab'));
const RemoteLab = lazyPage(() => import('./pages/RemoteLab'));
const ControllerPage = lazyPage(() => import('./pages/ControllerPage'));
const Help = lazyPage(() => import('./pages/Help'));
const ConnectGuide = lazyPage(() => import('./pages/ConnectGuide'));
const Glossary = lazyPage(() => import('./pages/Glossary'));

const DRAWER = 264;

interface NavItem {
  route: string;
  label: string;
  icon: ReactNode;
  stage?: number;
  render: () => ReactNode;
}

const NAV: Array<{ group: string; items: NavItem[] }> = [
  {
    group: '',
    items: [
      { route: '/', label: '概要', icon: <DashboardIcon />, render: () => <Overview /> },
      { route: '/help', label: '使い方ガイド', icon: <HelpOutlineIcon />, render: () => <Help /> },
      { route: '/connect', label: 'コントローラーのつなぎ方', icon: <BluetoothIcon />, render: () => <ConnectGuide /> },
      { route: '/glossary', label: '用語と基礎', icon: <MenuBookIcon />, render: () => <Glossary /> },
    ],
  },
  {
    group: 'Joy-Con Lab',
    items: [
      { route: '/joycon/1', label: '1. 接続', icon: <UsbIcon />, stage: 1, render: () => <Stage1Connect /> },
      { route: '/joycon/2', label: '2. 生レポート', icon: <DataArrayIcon />, stage: 2, render: () => <Stage2Raw /> },
      { route: '/joycon/3', label: '3. サブコマンド', icon: <SwapHorizIcon />, stage: 3, render: () => <Stage3Subcommands /> },
      { route: '/joycon/4', label: '4. デコード', icon: <TuneIcon />, stage: 4, render: () => <Stage4Decode /> },
      { route: '/joycon/5', label: '5. IMU・姿勢', icon: <ThreeDRotationIcon />, stage: 5, render: () => <Stage5Imu /> },
    ],
  },
  {
    group: '統合とゲーム',
    items: [
      { route: '/input', label: '6. 統合入力', icon: <HubIcon />, stage: 6, render: () => <InputLab /> },
      { route: '/maze', label: '7. Tilt Maze', icon: <ExtensionIcon />, stage: 7, render: () => <TiltMaze /> },
      { route: '/footwork', label: 'フットワーク', icon: <DirectionsWalkIcon />, render: () => <FootworkLab /> },
      { route: '/breakout', label: 'ブロック崩し', icon: <ViewComfyIcon />, render: () => <Breakout /> },
    ],
  },
  {
    group: 'センサーモジュール',
    items: [
      { route: '/sensor', label: 'Sensor Lab（この端末）', icon: <PhoneIphoneIcon />, render: () => <SensorLab /> },
      { route: '/remote', label: 'スマホリモコン', icon: <SettingsRemoteIcon />, render: () => <RemoteLab /> },
      { route: '/camera', label: 'Camera Lab', icon: <VideocamIcon />, render: () => <CameraLab /> },
      { route: '/gamepad', label: 'Controller Lab（Gamepad）', icon: <SportsEsportsIcon />, render: () => <ControllerLab /> },
    ],
  },
];

function stageDone(id?: number) {
  if (!id) return false;
  const s = STAGES.find((x) => x.id === id);
  return !!s && s.checks.every((c) => progress.get(c.key));
}

export default function App() {
  const route = useHashRoute();
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up('md'));
  const [open, setOpen] = useState(false);
  useStore(progress);
  useStore(hub);

  const all = NAV.flatMap((g) => g.items);
  const [path, qs] = route.split('?');
  const current = all.find((i) => i.route === path) ?? all[0];

  // スマホで開く送り手のページは、ナビゲーション無しで全画面に出す
  if (path === '/controller') {
    return (
      <Box sx={{ p: 2, pt: 3 }}>
        <ErrorBoundary resetKey={path}>
        <Suspense fallback={<LinearProgress />}>
          <ControllerPage query={new URLSearchParams(qs ?? '')} />
        </Suspense>
        </ErrorBoundary>
      </Box>
    );
  }

  const nav = (
    <Box sx={{ py: 1 }}>
      {NAV.map((g) => (
        <List key={g.group} dense subheader={g.group ? <ListSubheader sx={{ bgcolor: 'transparent', lineHeight: '32px' }}>{g.group}</ListSubheader> : undefined}>
          {g.items.map((i) => (
            <ListItemButton key={i.route} href={`#${i.route}`} selected={i === current} onClick={() => setOpen(false)} sx={{ mx: 1, borderRadius: 1 }}>
              <ListItemIcon sx={{ minWidth: 36 }}>{i.icon}</ListItemIcon>
              <ListItemText primary={i.label} />
              {stageDone(i.stage) && <CheckCircleIcon color="success" sx={{ fontSize: 16 }} />}
            </ListItemButton>
          ))}
        </List>
      ))}
      <Divider sx={{ my: 1 }} />
      <Typography variant="caption" color="text.secondary" sx={{ px: 2.5, display: 'block' }}>
        Motion Lab v{VERSION}
      </Typography>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar position="fixed" elevation={0} sx={{ zIndex: (t) => t.zIndex.drawer + 1, bgcolor: 'var(--ml-appbar)', color: 'text.primary', backdropFilter: 'blur(8px)', borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar variant="dense">
          {!wide && (
            <IconButton edge="start" color="inherit" onClick={() => setOpen(true)} aria-label="メニューを開く" sx={{ mr: 1 }}>
              <MenuIcon />
            </IconButton>
          )}
          <Box component="a" href="#/" sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'inherit', textDecoration: 'none' }}>
            <Box sx={{ width: 22, height: 22, borderRadius: '50%', border: '3px solid', borderColor: 'primary.main', display: 'grid', placeItems: 'center' }}>
              <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'secondary.main' }} />
            </Box>
            <Typography sx={{ fontWeight: 800 }}>Motion Lab</Typography>
          </Box>
          <Box sx={{ flex: 1 }} />
          <Chip size="small" variant="outlined" label={`Joy-Con ${hub.devices.length}台`} color={hub.devices.length ? 'primary' : 'default'} sx={{ mr: 0.5 }} />
          <ThemeToggle />
          <IconButton color="inherit" href="#/help" aria-label="使い方ガイド">
            <HelpOutlineIcon />
          </IconButton>
        </Toolbar>
      </AppBar>
      <Drawer
        variant={wide ? 'permanent' : 'temporary'}
        open={wide || open}
        onClose={() => setOpen(false)}
        sx={{ width: DRAWER, flexShrink: 0, '& .MuiDrawer-paper': { width: DRAWER, boxSizing: 'border-box', bgcolor: 'var(--ml-drawer)', borderColor: 'divider' } }}
      >
        <Toolbar variant="dense" />
        {nav}
      </Drawer>
      <Box component="main" sx={{ flex: 1, minWidth: 0, px: { xs: 2, md: 4 }, pt: { xs: 9, md: 10 }, pb: 6, maxWidth: 1280, mx: 'auto' }}>
        <ErrorBoundary resetKey={path}>
          <Suspense fallback={<LinearProgress sx={{ mt: 2 }} />}>{current.render()}</Suspense>
        </ErrorBoundary>
      </Box>
    </Box>
  );
}
