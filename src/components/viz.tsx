import { Box, Stack, Typography } from '@mui/material';
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { BUTTONS, type ButtonName } from '@motion-lab/sensors/joycon';
import { mono } from '../theme';
import type { Vec2 } from '@motion-lab/sensors';

/** -1..1 の2次元値を円の中の点で見せる */
export function StickView({ value, size = 140, label, deadzone, raw }: { value: Vec2; size?: number; label?: string; deadzone?: number; raw?: string }) {
  const r = size / 2 - 6;
  const cx = size / 2;
  const x = cx + Math.max(-1, Math.min(1, value.x)) * r;
  // 上方向を + として描く
  const y = cx - Math.max(-1, Math.min(1, value.y)) * r;
  return (
    <Stack sx={{ alignItems: 'center', gap: 0.5 }}>
      <svg width={size} height={size} role="img" aria-label={`${label ?? 'スティック'} x=${value.x.toFixed(2)} y=${value.y.toFixed(2)}`}>
        <circle cx={cx} cy={cx} r={r} fill="var(--ml-well)" stroke="var(--ml-line)" strokeWidth={2} />
        {deadzone ? <circle cx={cx} cy={cx} r={r * deadzone} fill="color-mix(in srgb, var(--ml-amber) 14%, transparent)" stroke="color-mix(in srgb, var(--ml-amber) 60%, transparent)" strokeDasharray="3 3" /> : null}
        <line x1={cx - r} y1={cx} x2={cx + r} y2={cx} stroke="var(--ml-grid)" />
        <line x1={cx} y1={cx - r} x2={cx} y2={cx + r} stroke="var(--ml-grid)" />
        <line x1={cx} y1={cx} x2={x} y2={y} stroke="var(--ml-blue)" strokeOpacity={0.5} strokeWidth={2} />
        <circle cx={x} cy={y} r={9} fill="var(--ml-blue)" stroke="var(--ml-blue-soft)" strokeWidth={2} />
      </svg>
      {label && <Typography variant="caption" color="text.secondary">{label}</Typography>}
      <Typography variant="caption" sx={{ fontFamily: mono }}>
        x {value.x.toFixed(2)} / y {value.y.toFixed(2)}
      </Typography>
      {raw && <Typography variant="caption" sx={{ fontFamily: mono, color: 'text.secondary' }}>{raw}</Typography>}
    </Stack>
  );
}

/** 画面座標（y: 下が+）の傾きを見せる */
export function TiltView({ value, raw, size = 200, deadzone }: { value: Vec2; raw?: Vec2; size?: number; deadzone?: number }) {
  const r = size / 2 - 8;
  const c = size / 2;
  const p = (v: Vec2) => ({ x: c + Math.max(-1, Math.min(1, v.x)) * r, y: c + Math.max(-1, Math.min(1, v.y)) * r });
  const a = p(value);
  const b = raw ? p(raw) : null;
  return (
    <svg width={size} height={size} role="img" aria-label={`傾き x=${value.x.toFixed(2)} y=${value.y.toFixed(2)}`}>
      <rect x={8} y={8} width={size - 16} height={size - 16} rx={14} fill="var(--ml-well)" stroke="var(--ml-line)" strokeWidth={2} />
      {deadzone ? <circle cx={c} cy={c} r={r * deadzone} fill="color-mix(in srgb, var(--ml-amber) 14%, transparent)" stroke="color-mix(in srgb, var(--ml-amber) 60%, transparent)" strokeDasharray="3 3" /> : null}
      <line x1={8} y1={c} x2={size - 8} y2={c} stroke="var(--ml-grid)" />
      <line x1={c} y1={8} x2={c} y2={size - 8} stroke="var(--ml-grid)" />
      {b && <circle cx={b.x} cy={b.y} r={6} fill="none" stroke="var(--ml-muted)" strokeWidth={2} strokeDasharray="2 2" />}
      <circle cx={a.x} cy={a.y} r={11} fill="var(--ml-pink)" stroke="var(--ml-pink-soft)" strokeWidth={2} />
    </svg>
  );
}

export function ButtonGrid({ pressed, only }: { pressed: Partial<Record<ButtonName, boolean>>; only?: Array<'L' | 'R' | 'shared'> }) {
  const list = BUTTONS.filter((b) => !only || only.includes(b.side));
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))', gap: 0.75 }}>
      {list.map((b) => {
        const on = !!pressed[b.name];
        return (
          <Box
            key={b.name}
            sx={{
              px: 0.5,
              py: 0.75,
              textAlign: 'center',
              borderRadius: 1,
              fontSize: 12,
              fontWeight: 700,
              fontFamily: mono,
              border: 1,
              borderColor: on ? 'primary.main' : 'divider',
              bgcolor: on ? 'primary.main' : 'transparent',
              color: on ? 'var(--ml-on-accent)' : 'text.secondary',
              transition: 'background-color 60ms',
            }}
            title={`byte ${b.byte} / mask 0x${b.mask.toString(16).padStart(2, '0')}`}
          >
            {b.name}
          </Box>
        );
      })}
    </Box>
  );
}

export interface Series {
  key: string;
  color: string;
  name?: string;
}

/** 時系列グラフ（アニメーションなし） */
export function LiveChart({ data, series, height = 200, domain }: { data: Array<Record<string, number>>; series: Series[]; height?: number; domain?: [number, number] | ['auto', 'auto'] }) {
  return (
    <Box sx={{ width: '100%', height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid stroke="var(--ml-grid)" vertical={false} />
          <XAxis dataKey="i" hide />
          <YAxis domain={domain ?? ['auto', 'auto']} tick={{ fill: 'var(--ml-faint)', fontSize: 11 }} width={48} allowDataOverflow />
          <Tooltip contentStyle={{ background: 'var(--ml-surface)', border: '1px solid var(--ml-line)', color: 'var(--ml-ink)', fontSize: 12 }} labelFormatter={() => ''} formatter={(v) => (typeof v === 'number' ? v.toFixed(3) : String(v))} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {series.map((s) => (
            <Line key={s.key} dataKey={s.key} name={s.name ?? s.key} stroke={s.color} dot={false} strokeWidth={1.6} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </Box>
  );
}

/** バイト列を16列で並べ、範囲ごとに色を付ける */
export function HexView({ bytes, regions = [], reportId }: { bytes: Uint8Array; regions?: Array<{ from: number; to: number; color: string; label: string }>; reportId?: number }) {
  const colorAt = (i: number) => regions.find((r) => i >= r.from && i < r.to)?.color;
  return (
    <Box>
      <Box sx={{ fontFamily: mono, fontSize: 12.5, lineHeight: 1.9, overflowX: 'auto' }}>
        {Array.from({ length: Math.ceil(bytes.length / 16) }, (_, row) => (
          <Box key={row} sx={{ whiteSpace: 'nowrap' }}>
            <Box component="span" sx={{ color: 'var(--ml-line-strong)', mr: 1.5 }}>
              {(row * 16).toString(16).padStart(2, '0')}
            </Box>
            {Array.from(bytes.slice(row * 16, row * 16 + 16)).map((b, j) => {
              const i = row * 16 + j;
              const c = colorAt(i);
              return (
                <Box
                  key={j}
                  component="span"
                  title={`data[${i}] = ${b} (0x${b.toString(16)})${reportId !== undefined ? ` / 実機のバイト位置 ${i + 1}` : ''}`}
                  sx={{ display: 'inline-block', width: '2.6ch', textAlign: 'center', color: c ?? 'var(--ml-muted)', bgcolor: c ? `color-mix(in srgb, ${c} 12%, transparent)` : 'transparent', borderRadius: 0.5, mr: '2px' }}
                >
                  {b.toString(16).padStart(2, '0')}
                </Box>
              );
            })}
          </Box>
        ))}
      </Box>
      {regions.length > 0 && (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5, mt: 1 }}>
          {regions.map((r) => (
            <Stack key={r.label} direction="row" sx={{ alignItems: 'center', gap: 0.5 }}>
              <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: r.color }} />
              <Typography variant="caption" color="text.secondary">
                {r.label} [{r.from}–{r.to - 1}]
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}
    </Box>
  );
}

/** 入力レポートの種類ごとの、バイト範囲の意味 */
export function regionsFor(reportId: number) {
  const header = [
    { from: 0, to: 1, color: 'var(--ml-violet)', label: 'タイマー' },
    { from: 1, to: 2, color: 'var(--ml-amber)', label: '電池/接続' },
    { from: 2, to: 5, color: 'var(--ml-pink)', label: 'ボタン' },
    { from: 5, to: 8, color: 'var(--ml-blue)', label: '左スティック' },
    { from: 8, to: 11, color: 'var(--ml-cyan)', label: '右スティック' },
    { from: 11, to: 12, color: 'var(--ml-faint)', label: '振動' },
  ];
  if (reportId === 0x30 || reportId === 0x31)
    return [
      ...header,
      { from: 12, to: 24, color: 'var(--ml-green)', label: 'IMU #1' },
      { from: 24, to: 36, color: 'var(--ml-green-2)', label: 'IMU #2' },
      { from: 36, to: 48, color: 'var(--ml-green-3)', label: 'IMU #3' },
    ];
  if (reportId === 0x21)
    return [
      ...header,
      { from: 12, to: 13, color: 'var(--ml-red)', label: 'ACK' },
      { from: 13, to: 14, color: 'var(--ml-orange)', label: 'サブコマンドID' },
      { from: 14, to: 48, color: 'var(--ml-green)', label: '応答データ' },
    ];
  if (reportId === 0x3f)
    return [
      { from: 0, to: 2, color: 'var(--ml-pink)', label: 'ボタン' },
      { from: 2, to: 3, color: 'var(--ml-amber)', label: 'ハット' },
      { from: 3, to: 11, color: 'var(--ml-blue)', label: 'スティック/埋め' },
    ];
  return [];
}
