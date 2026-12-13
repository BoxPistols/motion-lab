// ビルドしたセンサーモジュールを、Claude Code プラグインの Skill に同梱する
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '../packages/sensors/dist');
const assets = resolve(here, '../../plugins/motion-sensors/skills/motion-sensors/assets');
rmSync(assets, { recursive: true, force: true });
mkdirSync(assets, { recursive: true });
cpSync(resolve(dist, 'motion-sensors.js'), resolve(assets, 'motion-sensors.js'));
cpSync(resolve(dist, 'types'), resolve(assets, 'types'), { recursive: true });
console.log(`同梱しました: ${assets}`);
