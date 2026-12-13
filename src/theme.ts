import { createTheme } from '@mui/material/styles';

/**
 * 色はトークン（CSS変数 --ml-*）で持ち、ライト/ダークで値を切り替える。
 * 画面・グラフ・SVGの図はこの変数だけを使う。three.js のように CSS変数を読めない所は useSceneColors() を使う。
 * アクセントはライトでは白地で読めるよう濃くする（文字としてのコントラスト比 4.5 以上を目安）。
 */
export const TOKENS = {
  dark: {
    '--ml-inset': '#070C17', // ログ・コード・3Dの背景
    '--ml-well': '#0B1325', // スティックやパッドの地
    '--ml-surface': '#0F172A', // ツールチップなど
    '--ml-grid': '#1E293B', // 細い補助線・バーの地
    '--ml-line': '#334155', // 枠線
    '--ml-line-strong': '#475569',
    '--ml-muted': '#94A3B8', // 補助の文字
    '--ml-faint': '#8291A6', // さらに弱い文字（暗い地でも 4.5 以上）
    '--ml-ink': '#E2E8F0', // 主な文字
    '--ml-on-accent': '#04121F', // アクセント色の上の文字
    '--ml-blue': '#38BDF8',
    '--ml-blue-soft': '#E0F2FE',
    '--ml-pink': '#F472B6',
    '--ml-pink-soft': '#FCE7F3',
    '--ml-amber': '#FBBF24',
    '--ml-green': '#4ADE80',
    '--ml-green-2': '#86EFAC',
    '--ml-green-3': '#BBF7D0',
    '--ml-red': '#F87171',
    '--ml-cyan': '#22D3EE',
    '--ml-violet': '#A78BFA',
    '--ml-orange': '#FB923C',
    '--ml-axis-z': '#60A5FA',
    '--ml-device': '#2563EB', // 図の中の Joy-Con の本体色
    '--ml-device-part': '#0F172A',
    '--ml-appbar': 'rgba(11,18,32,0.9)',
    '--ml-drawer': '#0A1020',
    '--ml-tint-blue': 'rgba(56,189,248,0.10)',
    '--ml-tint-pink': 'rgba(244,114,182,0.12)',
    '--ml-scrim': 'rgba(2,6,23,0.55)', // 画面の上に重ねる半透明
    '--ml-chip-bg': 'rgba(15,23,42,0.85)',
  },
  light: {
    '--ml-inset': '#F1F5F9',
    '--ml-well': '#F8FAFC',
    '--ml-surface': '#FFFFFF',
    '--ml-grid': '#E2E8F0',
    '--ml-line': '#CBD5E1',
    '--ml-line-strong': '#94A3B8',
    '--ml-muted': '#475569',
    '--ml-faint': '#64748B',
    '--ml-ink': '#0F172A',
    '--ml-on-accent': '#FFFFFF',
    '--ml-blue': '#0369A1',
    '--ml-blue-soft': '#FFFFFF',
    '--ml-pink': '#BE185D',
    '--ml-pink-soft': '#FFFFFF',
    '--ml-amber': '#B45309',
    '--ml-green': '#15803D',
    '--ml-green-2': '#16A34A',
    '--ml-green-3': '#22C55E',
    '--ml-red': '#DC2626',
    '--ml-cyan': '#0E7490',
    '--ml-violet': '#6D28D9',
    '--ml-orange': '#C2410C',
    '--ml-axis-z': '#1D4ED8',
    '--ml-device': '#2563EB',
    '--ml-device-part': '#0F172A',
    '--ml-appbar': 'rgba(255,255,255,0.9)',
    '--ml-drawer': '#F8FAFC',
    '--ml-tint-blue': 'rgba(3,105,161,0.08)',
    '--ml-tint-pink': 'rgba(190,24,93,0.08)',
    '--ml-scrim': 'rgba(248,250,252,0.72)',
    '--ml-chip-bg': 'rgba(255,255,255,0.9)',
  },
} as const;

/** CSS変数を参照する文字列。例: v('blue') → 'var(--ml-blue)' */
export const v = (name: string) => `var(--ml-${name})`;

const common = {
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Inter","Hiragino Sans","Noto Sans JP",system-ui,sans-serif',
    h4: { fontWeight: 800, letterSpacing: '-0.01em' },
    h5: { fontWeight: 800 },
    h6: { fontWeight: 700 },
    button: { textTransform: 'none' as const, fontWeight: 700 },
  },
  components: {
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiCard: { defaultProps: { variant: 'outlined' as const } },
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
  },
};

export const theme = createTheme({
  // html 要素に .light / .dark のクラスを付けて切り替える（index.html の最初のスクリプトと合わせる）
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    dark: {
      palette: {
        primary: { main: '#38BDF8', contrastText: '#04121F' },
        secondary: { main: '#F472B6', contrastText: '#1F0614' },
        success: { main: '#4ADE80', contrastText: '#03170A' },
        warning: { main: '#FBBF24' },
        error: { main: '#F87171' },
        background: { default: '#0B1220', paper: '#111A2E' },
        divider: 'rgba(148,163,184,0.16)',
        text: { primary: '#E2E8F0', secondary: '#94A3B8' },
      },
    },
    light: {
      palette: {
        primary: { main: '#0369A1', contrastText: '#FFFFFF' },
        secondary: { main: '#BE185D', contrastText: '#FFFFFF' },
        success: { main: '#15803D', contrastText: '#FFFFFF' },
        warning: { main: '#B45309' },
        error: { main: '#DC2626' },
        background: { default: '#F8FAFC', paper: '#FFFFFF' },
        divider: 'rgba(15,23,42,0.12)',
        text: { primary: '#0F172A', secondary: '#475569' },
      },
    },
  },
  ...common,
});

export const mono = '"JetBrains Mono","SF Mono",ui-monospace,Menlo,Consolas,monospace';

/** グラフの系列色（x/y/z） */
export const AXIS_COLORS = [v('red'), v('green'), v('axis-z')] as const;

/** トークンを CSS として出す（GlobalStyles に渡す） */
export function tokenCss() {
  const block = (t: Record<string, string>) => Object.entries(t).map(([k, val]) => `${k}:${val};`).join('');
  return `:root,:root.dark{${block(TOKENS.dark)}color-scheme:dark;}:root.light{${block(TOKENS.light)}color-scheme:light;}`;
}
