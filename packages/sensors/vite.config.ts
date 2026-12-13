import { defineConfig } from 'vitest/config';

// ビルドの仕組みが無いページ（卓球ゲームの index.html など）からも
// <script type="module"> で読めるよう、依存なしの1ファイルにする
export default defineConfig({
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: () => 'motion-sensors.js' },
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
