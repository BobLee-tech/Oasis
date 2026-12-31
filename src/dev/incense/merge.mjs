// 把沉香并进 src/dev/train（5196）。在仓库根目录跑：
//   node src/dev/incense/merge.mjs         → 只核对，一个字不写
//   node src/dev/incense/merge.mjs --go    → 先备份再写；写完按提示跑两条命令
//   node src/dev/incense/merge.mjs --base  → 重烘之后，记下这次是照哪一版 train/blender 烘的
import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path'; import { PATCH, apply, cab } from './patches.mjs';
const root = resolve(import.meta.dirname, '../../..'), T = `${root}/src/dev/train`, B = `${T}/blender`, BASE = `${import.meta.dirname}/base.json`, FROM = `${root}/docs/incense/cabin`, NAME = 'cabin28', TO = `${root}/docs/train/${NAME}`;
const read = (f) => readFileSync(f, 'utf8'), sha = (f) => createHash('sha1').update(readFileSync(f)).digest('hex'), bad = [];
const world = read(`${T}/world.ts`), now = /const CAB = '\/docs\/train\/([^/']+)\/'/.exec(world)?.[1];
const state = () => ({ cabin: now, glb: sha(`${root}/docs/train/${now}/cabin.glb`), py: Object.fromEntries(readdirSync(B).filter((f) => f.endsWith('.py') && f !== 'incense.py').sort().map((f) => [f, sha(`${B}/${f}`)])) });
if (process.argv.includes('--base')) { writeFileSync(BASE, JSON.stringify(state(), null, 1)); console.log('记下了', now); process.exit(0); }
if (now === NAME) { console.log('已经并过了'); process.exit(0); }
/* 车厢是整套重烘的：这期间别人若换过车厢素材或 Blender 脚本，直接盖上去会把人家的改动冲掉 */
const was = JSON.parse(read(BASE)), is = state(); if (was.cabin !== is.cabin || was.glb !== is.glb) bad.push(`车厢素材换过了（烘的时候是 ${was.cabin}，现在是 ${is.cabin}），要照新的重烘`); for (const f of new Set([...Object.keys(was.py), ...Object.keys(is.py)])) if (was.py[f] !== is.py[f]) bad.push(`train/blender/${f} 改过了，要照新的重烘`);
if (existsSync(TO)) bad.push(`docs/train/${NAME} 已经有了`);
const out = {}; for (const n of Object.keys(PATCH)) try { const t = apply(n, read(`${T}/${n}`)); out[`${T}/${n}`] = n === 'world.ts' ? cab(t, `/docs/train/${NAME}/`) : t; } catch (e) { bad.push(e.message); }
for (const [f, a, b] of [['pack-cabin.mjs', "['room', 'near', 'table', 'props'].flatMap", "['room', 'near', 'table', 'props', 'incense'].flatMap"], ['pack-bare.mjs']]) { let t = read(`${B}/${f}`); if (!t.includes(`docs/train/${now}/`) || (a && t.split(a).length !== 2)) { bad.push(`train/blender/${f} 对不上`); continue; } t = t.replaceAll(`docs/train/${now}/`, `docs/train/${NAME}/`); out[`${B}/${f}`] = a ? t.replace(a, b) : t; }
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`都对得上：改 ${Object.keys(out).map((f) => f.slice(T.length + 1)).join('、')}；Blender 脚本三处；新素材 docs/train/${NAME}（${now} 留着不动）`);
if (!process.argv.includes('--go')) { console.log('这次只核对，没有写。加 --go 才写。'); process.exit(0); }
const bak = `${root}/output/incense/before-${new Date().toISOString().slice(0, 19).replace(/\D/g, '')}`; mkdirSync(bak, { recursive: true }); cpSync(T, `${bak}/train`, { recursive: true });
cpSync(FROM, TO, { recursive: true }); execFileSync('python3', [`${import.meta.dirname}/blender/prepare.py`, '--go'], { stdio: 'inherit' }); for (const [f, t] of Object.entries(out)) writeFileSync(f, t);
console.log(`写好了。原来的在 ${bak}\n接着跑：\n  node src/dev/swift/pack.mjs\n  node src/dev/swift/pack.mjs --check`);
