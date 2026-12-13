import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CssBaseline, GlobalStyles, ThemeProvider } from '@mui/material';
import { theme, tokenCss } from './theme';
import { joyConHub as hub } from '@motion-lab/sensors';
import { progress } from './lib/store/progress';
import App from './App';
import { reloadOnceForUpdate } from './lib/lazyPage';

// Vite が部品の先読みに失敗したとき（公開し直して古いファイルが消えたとき）は、新しい版を取りにいく
window.addEventListener('vite:preloadError', (e) => {
  if (reloadOnceForUpdate()) e.preventDefault();
});

// 検証の進捗を記録する（センサーモジュールは画面の都合を知らないので、ここでつなぐ）
hub.onDeviceAdded((d) => {
  progress.mark('s1-open', d.virtual);
  const off = d.onReport((r, dev) => {
    progress.mark('s2-report', dev.virtual);
    if (r.type === 'full') {
      progress.mark('s4-full', dev.virtual);
      off();
    }
  });
});

// 以前に許可したJoy-Conがあれば開き直し、接続・切断の通知を受け取る
hub.watch();
void hub.restore();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme} defaultMode="system">
      <CssBaseline enableColorScheme />
      <GlobalStyles styles={tokenCss()} />
      <App />
    </ThemeProvider>
  </StrictMode>,
);
