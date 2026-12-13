import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// `pnpm dev:https` で自己署名証明書のHTTPSサーバーを立てる。
// iPhoneのDeviceMotion/DeviceOrientationはHTTPSでないと取得できないため、
// 同じLAN内のiPhoneから https://<PCのIP>:5173 を開いて検証する。
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'https' ? [basicSsl()] : [])],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}));
