import { Component, type ReactNode } from 'react';
import { Alert, Box, Button, Typography } from '@mui/material';

/**
 * 画面の描画に失敗しても真っ白にせず、案内と再読み込みのボタンを出す。
 * よくある原因は、開いたままの間に新しい版が公開されたこと。
 */
export default class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    // 別の画面へ移ったら、エラーの表示を消す
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    const e = this.state.error;
    if (!e) return this.props.children;
    const isUpdate = /dynamically imported module|Importing a module script failed|Loading chunk|error loading dynamically/i.test(e.message);
    return (
      <Box sx={{ maxWidth: 640, mt: 4 }}>
        <Alert
          severity={isUpdate ? 'info' : 'error'}
          action={
            <Button color="inherit" variant="outlined" size="small" onClick={() => window.location.reload()}>
              再読み込み
            </Button>
          }
        >
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {isUpdate ? '新しい版が公開されました' : 'この画面を表示できませんでした'}
          </Typography>
          <Typography variant="body2">
            {isUpdate ? 'ページを開いている間に Motion Lab が更新されました。「再読み込み」を押すと新しい版で開き直します。' : '「再読み込み」を押しても直らないときは、この表示の内容を教えてください。'}
          </Typography>
          {!isUpdate && (
            <Typography variant="caption" component="pre" sx={{ mt: 1, whiteSpace: 'pre-wrap', fontFamily: 'monospace' }}>
              {e.message}
            </Typography>
          )}
        </Alert>
      </Box>
    );
  }
}
