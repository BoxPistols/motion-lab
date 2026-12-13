import { useState } from 'react';
import { IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip } from '@mui/material';
import { useColorScheme } from '@mui/material/styles';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightness';
import CheckIcon from '@mui/icons-material/Check';
import { useResolvedMode } from '../lib/store/sceneColors';

const OPTIONS = [
  { value: 'light', label: 'ライト', icon: <LightModeIcon fontSize="small" /> },
  { value: 'dark', label: 'ダーク', icon: <DarkModeIcon fontSize="small" /> },
  { value: 'system', label: 'OSの設定に合わせる', icon: <SettingsBrightnessIcon fontSize="small" /> },
] as const;

/** ライト / ダーク / OSに合わせる の切り替え。選んだものはブラウザに保存される */
export default function ThemeToggle() {
  const { mode, setMode } = useColorScheme();
  const resolved = useResolvedMode();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const current = OPTIONS.find((o) => o.value === mode) ?? OPTIONS[2];
  return (
    <>
      <Tooltip title={`表示: ${current.label}`}>
        <IconButton color="inherit" onClick={(e) => setAnchor(e.currentTarget)} aria-label={`表示の切り替え（いまは${current.label}）`} aria-haspopup="menu">
          {mode === 'system' ? <SettingsBrightnessIcon /> : resolved === 'light' ? <LightModeIcon /> : <DarkModeIcon />}
        </IconButton>
      </Tooltip>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {OPTIONS.map((o) => (
          <MenuItem
            key={o.value}
            selected={mode === o.value}
            onClick={() => {
              setMode(o.value);
              setAnchor(null);
            }}
          >
            <ListItemIcon>{o.icon}</ListItemIcon>
            <ListItemText>{o.label}</ListItemText>
            {mode === o.value && <CheckIcon fontSize="small" sx={{ ml: 2 }} />}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
