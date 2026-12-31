// 把 patches.mjs 里的改动写进源码。Bob 点头后才跑：
//   node src/dev/swift/apply.mjs           只核对，不写
//   node src/dev/swift/apply.mjs --write   写进 src/dev/train（先全部对上才动手；写过的再跑会报对不上）
// 换别的目录：CODE=src/dev/motion node src/dev/swift/apply.mjs
import { readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path'; import { spawnSync } from 'node:child_process'; import { patch, PATCHES } from './patches.mjs';
const dir = resolve(import.meta.dirname, '../../..', process.env.CODE ?? 'src/dev/train'), out = [...new Set(PATCHES.map((p) => p[0]))].map((n) => [resolve(dir, n), patch(n, readFileSync(resolve(dir, n), 'utf8'))]);
const old = spawnSync(process.execPath, [resolve(import.meta.dirname, 'pack.mjs'), '--check'], { stdio: 'inherit' }).status; if (old) { console.error('先跑 pack.mjs，再来'); process.exit(1); }
if (process.argv.includes('--write')) out.forEach(([p, c]) => writeFileSync(p, c));
console.log(process.argv.includes('--write') ? '已写入' : '都对得上，没有写', out.map((o) => o[0]).join('\n'));
