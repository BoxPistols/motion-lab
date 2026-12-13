import { Alert, Box, Button, Chip, MenuItem, Select, Stack, Typography } from '@mui/material';
import UsbIcon from '@mui/icons-material/Usb';
import { joyConHub as hub, detectHidSupport } from '@motion-lab/sensors';
import type { JoyConDevice } from '@motion-lab/sensors/joycon';
import { INPUT_REPORT_LABEL } from '@motion-lab/sensors/joycon';
import { hexByte } from '@motion-lab/sensors/joycon';
import { useStore, useTicker } from '../lib/store/hooks';
import { selection } from '../lib/store/selection';
import VirtualControls from './VirtualControls';

const BATTERY = ['空', '空', '危険', '危険', '少', '少', '中', '中', '満'];

export function useSelectedDevice() {
  useStore(hub);
  useStore(selection);
  return selection.current();
}

export function ConnectButtons({ size = 'medium' }: { size?: 'small' | 'medium' }) {
  const support = detectHidSupport();
  return (
    <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
      <Button
        variant="contained"
        size={size}
        startIcon={<UsbIcon />}
        disabled={!support.ok}
        onClick={async () => {
          const added = await hub.request();
          if (added[0]) selection.select(added[0].id);
        }}
      >
        Joy-Conを選ぶ
      </Button>
      <Button
        variant="outlined"
        size={size}
        onClick={async () => {
          const d = await hub.addVirtual('L');
          if (d) selection.select(d.id);
        }}
      >
        仮想Joy-Con (L) を追加
      </Button>
      <Button
        variant="outlined"
        size={size}
        onClick={async () => {
          const d = await hub.addVirtual('R');
          if (d) selection.select(d.id);
        }}
      >
        仮想 (R)
      </Button>
    </Stack>
  );
}

/** Joy-Con Labの各画面の上に出す。選択・状態・仮想デバイスの操作 */
export default function DeviceBar({ device, showVirtual = true }: { device: JoyConDevice | null; showVirtual?: boolean }) {
  useTicker(4);
  if (!device) {
    return (
      <Alert severity="warning" variant="outlined" sx={{ mb: 3 }}>
        <Typography variant="body2" sx={{ fontWeight: 700, mb: 1 }}>
          デバイスが接続されていません
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          実機が無い場合は、仮想Joy-Conで同じ手順を確かめられます。
        </Typography>
        <ConnectButtons size="small" />
      </Alert>
    );
  }
  const live = hub.devices.filter((d) => !d.closed);
  const mode = device.latest?.reportId;
  const st = device.latestStandard;
  return (
    <>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ gap: 1.5, alignItems: { sm: 'center' }, mb: 2, p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}
      >
        <Select size="small" value={device.id} onChange={(e) => selection.select(e.target.value)} sx={{ minWidth: 220 }} aria-label="デバイスの選択">
          {live.map((d) => (
            <MenuItem key={d.id} value={d.id}>
              {d.label}
            </MenuItem>
          ))}
        </Select>
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Chip size="small" color={device.virtual ? 'secondary' : 'primary'} label={device.virtual ? '仮想' : '実機'} />
          <Chip size="small" variant="outlined" label={mode !== undefined ? `${hexByte(mode)} ${INPUT_REPORT_LABEL[mode] ?? ''}` : 'レポート待ち'} />
          <Chip size="small" variant="outlined" label={`${device.stats.hz} Hz`} color={device.stats.hz > 50 ? 'success' : 'default'} />
          {st && <Chip size="small" variant="outlined" label={`電池 ${BATTERY[st.batteryLevel] ?? st.batteryLevel}${st.charging ? '・充電中' : ''}`} />}
          {device.deviceInfo && <Chip size="small" variant="outlined" label={`FW ${device.deviceInfo.firmware}`} />}
        </Stack>
        <Box sx={{ flex: 1 }} />
        <Button size="small" color="inherit" onClick={() => hub.remove(device)}>
          切断
        </Button>
      </Stack>
      {showVirtual && <VirtualControls device={device} defaultOpen={false} />}
    </>
  );
}
