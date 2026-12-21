import { Alert, Button } from '@mui/material';

/** 初期化しても、センサーの値が届かないとき */
export default function SensorFailed() {
  return (
    <Alert severity="error" variant="outlined" sx={{ mb: 3 }} action={<Button color="inherit" size="small" href="#/joycon/3" sx={{ minHeight: 44 }}>3. サブコマンドを開く</Button>}>
      センサーの値が届いていません。Joy-Conのボタンを押して起きているかを確かめ、「3. サブコマンド」の画面で初期化してください。
    </Alert>
  );
}
