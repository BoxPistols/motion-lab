import type { ReactNode } from 'react';
import { Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { mono } from '../theme';
import type { CommandLogEntry } from '@motion-lab/sensors/joycon';
import { hex } from '@motion-lab/sensors/joycon';

export function PageHeader({ stage, title, goal, children }: { stage?: string; title: string; goal: string; children?: ReactNode }) {
  return (
    <Box sx={{ mb: 3 }}>
      {stage && (
        <Typography variant="overline" color="primary" sx={{ fontWeight: 800, letterSpacing: '0.12em' }}>
          {stage}
        </Typography>
      )}
      <Typography variant="h4" component="h1">
        {title}
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 760 }}>
        {goal}
      </Typography>
      {children}
    </Box>
  );
}

export function Section({ title, subtitle, action, children, dense }: { title: string; subtitle?: ReactNode; action?: ReactNode; children: ReactNode; dense?: boolean }) {
  return (
    <Card sx={{ height: '100%', '.MuiBox-root > &, main > &': { height: 'auto' } }}>
      <CardContent sx={{ p: dense ? 2 : 2.5, '&:last-child': { pb: dense ? 2 : 2.5 } }}>
        <Stack direction="row" sx={{ alignItems: 'flex-start', justifyContent: 'space-between', gap: 1, mb: 1.5 }}>
          <Box>
            <Typography variant="h6" component="h2" sx={{ fontSize: 16 }}>
              {title}
            </Typography>
            {subtitle && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          {action}
        </Stack>
        {children}
      </CardContent>
    </Card>
  );
}

export function KV({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.75, m: 0 }}>
      {rows.map(([k, v]) => (
        <Box key={k} sx={{ display: 'contents' }}>
          <Typography component="dt" variant="body2" color="text.secondary">
            {k}
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, fontFamily: mono, wordBreak: 'break-all' }}>
            {v}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export function StatusChip({ ok, label, warn }: { ok: boolean; label: string; warn?: boolean }) {
  return <Chip size="small" color={ok ? 'success' : warn ? 'warning' : 'default'} variant={ok ? 'filled' : 'outlined'} label={label} />;
}

const LEVEL_COLOR: Record<CommandLogEntry['level'], string> = {
  out: 'var(--ml-blue)',
  in: 'var(--ml-green)',
  info: 'var(--ml-muted)',
  warn: 'var(--ml-amber)',
  error: 'var(--ml-red)',
};

export function LogList({ entries, height = 260, empty = 'まだ記録がありません' }: { entries: Array<{ t: number; level: CommandLogEntry['level'] | 'info' | 'warn' | 'error'; message: string; bytes?: Uint8Array }>; height?: number; empty?: string }) {
  return (
    <Box
      sx={{
        height,
        overflow: 'auto',
        fontFamily: mono,
        fontSize: 12,
        bgcolor: 'var(--ml-inset)',
        borderRadius: 1,
        border: 1,
        borderColor: 'divider',
        p: 1,
      }}
      role="log"
      aria-live="polite"
    >
      {entries.length === 0 && <Typography variant="body2" color="text.secondary">{empty}</Typography>}
      {entries.map((e, i) => (
        <Box key={i} sx={{ py: 0.25, borderBottom: '1px solid var(--ml-grid)' }}>
          <Box component="span" sx={{ color: 'text.secondary', mr: 1 }}>
            {new Date(e.t).toLocaleTimeString('ja-JP', { hour12: false })}
          </Box>
          <Box component="span" sx={{ color: LEVEL_COLOR[e.level], whiteSpace: 'pre-wrap' }}>
            {e.message}
          </Box>
          {e.bytes && e.bytes.length > 0 && (
            <Box sx={{ color: 'var(--ml-faint)', pl: 9, wordBreak: 'break-all' }}>{hex(e.bytes)}</Box>
          )}
        </Box>
      ))}
    </Box>
  );
}

export function StageNav({ prev, next }: { prev?: { href: string; label: string }; next?: { href: string; label: string } }) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'space-between', mt: 4, gap: 2 }}>
      {prev ? (
        <Button href={prev.href} startIcon={<ArrowBackIcon />} variant="outlined" color="inherit">
          {prev.label}
        </Button>
      ) : (
        <span />
      )}
      {next && (
        <Button href={next.href} endIcon={<ArrowForwardIcon />} variant="contained">
          {next.label}
        </Button>
      )}
    </Stack>
  );
}

export function Mono({ children }: { children: ReactNode }) {
  return (
    <Box component="span" sx={{ fontFamily: mono }}>
      {children}
    </Box>
  );
}

/** 値を -1..1 の横棒で見せる */
export function Bar({ value, color = 'var(--ml-blue)', label }: { value: number; color?: string; label?: string }) {
  const v = Math.max(-1, Math.min(1, value));
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
      {label && (
        <Typography variant="caption" sx={{ width: 18, fontFamily: mono, color: 'text.secondary' }}>
          {label}
        </Typography>
      )}
      <Box sx={{ position: 'relative', flex: 1, height: 8, bgcolor: 'var(--ml-grid)', borderRadius: 4 }}>
        <Box sx={{ position: 'absolute', left: '50%', top: -2, bottom: -2, width: '1px', bgcolor: 'var(--ml-line-strong)' }} />
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            borderRadius: 4,
            bgcolor: color,
            left: v >= 0 ? '50%' : `${50 + v * 50}%`,
            width: `${Math.abs(v) * 50}%`,
          }}
        />
      </Box>
      <Typography variant="caption" sx={{ width: 48, textAlign: 'right', fontFamily: mono }}>
        {value.toFixed(2)}
      </Typography>
    </Stack>
  );
}

export function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
