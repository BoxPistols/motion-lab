import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
// 1ファイルだけ持ち出されても、版と利用条件が分かるようにする
const banner = `/*! @motion-lab/sensors v${version} | MIT License | https://github.com/BoxPistols/motion-lab */`;

// ビルドの仕組みが無いページ（卓球ゲームの index.html など）からも
// <script type="module"> で読めるよう、依存なしの1ファイルにする
export default defineConfig({
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: () => 'motion-sensors.js' },
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: { output: { banner } },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
