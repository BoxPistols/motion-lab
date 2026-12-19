// 版を1か所の操作でそろえる。
//   node scripts/set-version.mjs 0.3.0   … 5か所を書き換える
//   node scripts/set-version.mjs --check … 5か所がそろっているかを確かめる（CIで使う）
// 版の元は packages/sensors/package.json。
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const at = (p) => resolve(root, p);
const json = (p) => JSON.parse(readFileSync(at(p), 'utf8'));
const save = (p, v) => writeFileSync(at(p), JSON.stringify(v, null, 2) + '\n');

const VERSION_TS = 'packages/sensors/src/version.ts';
const read = {
  'package.json': () => json('package.json').version,
  'packages/sensors/package.json': () => json('packages/sensors/package.json').version,
  'plugins/motion-sensors/.claude-plugin/plugin.json': () => json('plugins/motion-sensors/.claude-plugin/plugin.json').version,
  '.claude-plugin/marketplace.json': () => json('.claude-plugin/marketplace.json').plugins.find((p) => p.name === 'motion-sensors').version,
  [VERSION_TS]: () => /VERSION = '([^']+)'/.exec(readFileSync(at(VERSION_TS), 'utf8'))?.[1],
};

const arg = process.argv[2];
if (!arg || arg === '--check') {
  const want = read['packages/sensors/package.json']();
  const bad = Object.entries(read).map(([p, f]) => [p, f()]).filter(([, v]) => v !== want);
  for (const [p, v] of bad) console.error(`版がそろっていません: ${p} は ${v}（正は ${want}）`);
  if (bad.length) process.exit(1);
  console.log(`版はそろっています: ${want}`);
} else {
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(arg)) throw new Error(`版の形が違います: ${arg}`);
  for (const p of ['package.json', 'packages/sensors/package.json', 'plugins/motion-sensors/.claude-plugin/plugin.json']) {
    const v = json(p);
    v.version = arg;
    save(p, v);
  }
  const m = json('.claude-plugin/marketplace.json');
  m.plugins.find((p) => p.name === 'motion-sensors').version = arg;
  save('.claude-plugin/marketplace.json', m);
  writeFileSync(at(VERSION_TS), `// scripts/set-version.mjs が書き込む。手で直さない\nexport const VERSION = '${arg}';\n`);
  console.log(`版を ${arg} にしました。CHANGELOG.md に追記し、pnpm build:plugin で同梱し直してください`);
}
