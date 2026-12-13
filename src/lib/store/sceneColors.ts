import { useColorScheme } from '@mui/material/styles';
import { TOKENS } from '../../theme';

/** 今のモード（OSに合わせる場合は、OSの設定を解決した値） */
export function useResolvedMode(): 'light' | 'dark' {
  const { mode, systemMode } = useColorScheme();
  const m = mode === 'system' ? systemMode : mode;
  return m === 'light' ? 'light' : 'dark';
}

/**
 * three.js など CSS変数を読めない所で使う色。'var(--ml-x)' も実際の色に直す。
 * モードが変わると返り値が変わるので、使う側は再描画される。
 */
export function useSceneColors() {
  const mode = useResolvedMode();
  const t = TOKENS[mode] as Record<string, string>;
  const resolve = (c: string) => {
    const m = /^var\((--ml-[\w-]+)\)$/.exec(c.trim());
    return m ? (t[m[1]] ?? c) : c;
  };
  return {
    mode,
    resolve,
    bg: t['--ml-inset'],
    gridMain: t['--ml-line'],
    gridSub: t['--ml-grid'],
    floor: mode === 'dark' ? '#1E293B' : '#E2E8F0',
    wall: mode === 'dark' ? '#475569' : '#64748B',
    hole: '#020617',
    goal: mode === 'dark' ? '#4ADE80' : '#22C55E',
    goalGlow: mode === 'dark' ? '#22C55E' : '#16A34A',
    start: t['--ml-blue'],
    ball: mode === 'dark' ? '#F472B6' : '#DB2777',
  };
}
