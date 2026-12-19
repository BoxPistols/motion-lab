// ビルドしたセンサーモジュールを、Claude Code プラグインの Skill に同梱する
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '../packages/sensors/dist');
const assets = resolve(here, '../plugins/motion-sensors/skills/motion-sensors/assets');
rmSync(assets, { recursive: true, force: true });
mkdirSync(assets, { recursive: true });
// .map は同梱しないので、それを指す行は外す
const js = readFileSync(resolve(dist, 'motion-sensors.js'), 'utf8').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n');
writeFileSync(resolve(assets, 'motion-sensors.js'), js);
cpSync(resolve(dist, 'types'), resolve(assets, 'types'), { recursive: true });
// スキルのフォルダだけを持ち出しても利用条件が付いてくるように
cpSync(resolve(here, '../LICENSE'), resolve(assets, '../LICENSE'));
console.log(`同梱しました: ${assets}`);
