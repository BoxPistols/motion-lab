import { useRef, useState } from 'react';
import { Alert, Box, Button, Collapse, FormControlLabel, Slider, Stack, Switch, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import SportsEsportsIcon from '@mui/icons-material/SportsEsports';
import type { JoyConDevice } from '@motion-lab/sensors/joycon';
import { VirtualJoyCon } from '@motion-lab/sensors/joycon';
import type { ButtonName } from '@motion-lab/sensors/joycon';
import { useTicker } from '../lib/store/hooks';

const L_BUTTONS: ButtonName[] = ['Up', 'Down', 'Left', 'Right', 'L', 'ZL', 'Minus', 'Capture', 'LStick', 'SL(L)', 'SR(L)'];
const R_BUTTONS: ButtonName[] = ['A', 'B', 'X', 'Y', 'R', 'ZR', 'Plus', 'Home', 'RStick', 'SL(R)', 'SR(R)'];

/** ドラッグで2軸を操作するパッド（-1..1, y は下が+） */
function DragPad({ onChange, size = 150, label, springBack = true }: { onChange: (x: number, y: number) => void; size?: number; label: string; springBack?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const update = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    const y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    setPos({ x, y });
    onChange(x, y);
  };
  const release = () => {
    if (!springBack) return;
    setPos({ x: 0, y: 0 });
    onChange(0, 0);
  };
  return (
    <Stack sx={{ alignItems: 'center', gap: 0.5 }}>
      <Box
        ref={ref}
        role="slider"
        aria-label={label}
        aria-valuetext={`x ${pos.x.toFixed(2)}, y ${pos.y.toFixed(2)}`}
        tabIndex={0}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          update(e);
        }}
        onPointerMove={(e) => e.buttons && update(e)}
        onPointerUp={release}
        onPointerCancel={release}
        sx={{ width: size, height: size, borderRadius: 2, bgcolor: 'var(--ml-well)', border: 2, borderColor: 'var(--ml-line)', position: 'relative', touchAction: 'none', cursor: 'grab' }}
      >
        <Box sx={{ position: 'absolute', left: '50%', top: 8, bottom: 8, width: '1px', bgcolor: 'var(--ml-grid)' }} />
        <Box sx={{ position: 'absolute', top: '50%', left: 8, right: 8, height: '1px', bgcolor: 'var(--ml-grid)' }} />
        <Box
          sx={{
            position: 'absolute',
            width: 22,
            height: 22,
            borderRadius: '50%',
            bgcolor: 'secondary.main',
            left: `calc(${(pos.x + 1) * 50}% - 11px)`,
            top: `calc(${(pos.y + 1) * 50}% - 11px)`,
            pointerEvents: 'none',
          }}
        />
      </Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
    </Stack>
  );
}

/**
 * 仮想Joy-Conの操作パネル。実機の代わりにボタン・スティック・傾きを入れる。
 */
export default function VirtualControls({ device, defaultOpen = true, compact }: { device: JoyConDevice | null; defaultOpen?: boolean; compact?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  useTicker(8);
  if (!device || !(device.hid instanceof VirtualJoyCon)) return null;
  const v = device.hid;
  const buttons = v.side === 'L' ? L_BUTTONS : R_BUTTONS;
  return (
    <Alert
      icon={<SportsEsportsIcon />}
      severity="info"
      variant="outlined"
      sx={{ mb: 3, '& .MuiAlert-message': { width: '100%' } }}
      action={
        <Button size="small" color="inherit" onClick={() => setOpen((o) => !o)}>
          {open ? '閉じる' : '操作パネル'}
        </Button>
      }
    >
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        仮想{v.productName}を使用中
      </Typography>
      <Typography variant="body2" color="text.secondary">
        実機と同じバイト列を生成しています。ここで入れた操作が、HIDレポートとして画面の各処理に流れます。
      </Typography>
      <Collapse in={open}>
        <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 3, mt: 2, alignItems: { md: 'flex-start' } }}>
          <Stack direction="row" sx={{ gap: 2 }}>
            <DragPad
              label="傾き（ドラッグ）"
              springBack={false}
              onChange={(x, y) => {
                v.setMotion('hold');
                // 右へドラッグ → 右側が下がる（y軸まわり+）、下へドラッグ → 上端が上がる（x軸まわり+）
                v.setPose(y * 35, x * 35, 0);
              }}
            />
            {!compact && <DragPad label="スティック" onChange={(x, y) => v.setStick(x, -y)} />}
          </Stack>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary">
              ボタン（押している間ON）
            </Typography>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75, mt: 0.5 }}>
              {buttons.map((b) => (
                <Button
                  key={b}
                  size="small"
                  variant={v.isPressed(b) ? 'contained' : 'outlined'}
                  onPointerDown={() => v.setButton(b, true)}
                  onPointerUp={() => v.setButton(b, false)}
                  onPointerLeave={() => v.isPressed(b) && v.setButton(b, false)}
                  sx={{ minWidth: 52, touchAction: 'none' }}
                >
                  {b}
                </Button>
              ))}
            </Stack>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, mt: 2, flexWrap: 'wrap' }}>
              <Typography variant="caption" color="text.secondary">
                自動の動き
              </Typography>
              <ToggleButtonGroup size="small" exclusive value={v.motion} onChange={(_, m) => m && v.setMotion(m)}>
                <ToggleButton value="hold">止める</ToggleButton>
                <ToggleButton value="wobble">ゆらす</ToggleButton>
                <ToggleButton value="circle">円を描く</ToggleButton>
              </ToggleButtonGroup>
              <Button size="small" onClick={() => v.shake()}>
                振る
              </Button>
              <Button size="small" onClick={() => v.setPose(0, 0, 0)}>
                水平に戻す
              </Button>
            </Stack>
            {!compact && (
              <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 3, mt: 2 }}>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="caption" color="text.secondary">
                    応答を捨てる確率: {(v.faults.dropRate * 100).toFixed(0)}%（再送の確認用）
                  </Typography>
                  <Slider size="small" min={0} max={0.8} step={0.05} value={v.faults.dropRate} onChange={(_, n) => (v.faults.dropRate = n as number)} />
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="caption" color="text.secondary">
                    応答の遅延: {v.faults.latencyMs}ms
                  </Typography>
                  <Slider size="small" min={0} max={400} step={10} value={v.faults.latencyMs} onChange={(_, n) => (v.faults.latencyMs = n as number)} />
                </Box>
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={v.faults.gyroBias[0] !== 0}
                      onChange={(e) => (v.faults.gyroBias = e.target.checked ? [0.9, -0.6, 0.35] : [0, 0, 0])}
                    />
                  }
                  label={<Typography variant="caption">ジャイロのずれ</Typography>}
                />
              </Stack>
            )}
          </Box>
        </Stack>
      </Collapse>
    </Alert>
  );
}
