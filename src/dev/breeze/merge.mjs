// 把「风」并进 src/dev/train（5196）。在仓库根目录跑：
//   node src/dev/breeze/merge.mjs        → 只核对，一个字不写
//   node src/dev/breeze/merge.mjs --go   → 先备份再写
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path'; import { PATCH, apply } from './patches.mjs';
const root = resolve(import.meta.dirname, '../../..'), D = `${root}/src/dev`, out = {}, bad = [], same = [];
for (const n of Object.keys(PATCH)) { const t = readFileSync(`${D}/${n}`, 'utf8'); try { const v = apply(n, t); if (v === t) same.push(n); else out[n] = v; } catch (e) { bad.push(e.message); } }
if (bad.length) { console.error(`对不上，什么也没写：\n${bad.join('\n')}`); process.exit(1); }
if (same.length) console.log(`已经并过：${same.join('、')}`);
if (!Object.keys(out).length) process.exit(0);
console.log(`都对得上，要改：${Object.keys(out).join('、')}`);
if (!process.argv.includes('--go')) { console.log('这次只核对，没有写。加 --go 才写。'); process.exit(0); }
const bak = `${root}/output/breeze/before-${new Date().toISOString().slice(0, 19).replace(/\D/g, '')}`; for (const n of Object.keys(out)) { mkdirSync(resolve(`${bak}/${n}`, '..'), { recursive: true }); cpSync(`${D}/${n}`, `${bak}/${n}`); }
for (const [n, v] of Object.entries(out)) writeFileSync(`${D}/${n}`, v);
console.log(`写好了。原来的在 ${bak}`);
