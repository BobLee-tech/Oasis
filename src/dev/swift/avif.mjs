// 车厢的贴图各备一份 AVIF（同样的画质，小一半以上），写到 docs/train/swift/<同名文件夹>/。换了新的 cabinNN 就重跑：
//   node src/dev/swift/avif.mjs
// 页面能读 AVIF 就读它，读不了或者没有就读原来的 webp（load.ts 的 best）。
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'; import { resolve } from 'node:path'; import sharp from 'sharp';
const root = resolve(import.meta.dirname, '../../..'), cab = /CAB = '\/docs\/train\/([^']+)'/.exec(readFileSync(`${root}/src/dev/train/world.ts`, 'utf8'))[1], from = `${root}/docs/train/${cab}`, to = `${root}/docs/train/swift/${cab}`; mkdirSync(to, { recursive: true });
let a = 0, b = 0; const list = readdirSync(from).filter((f) => f.endsWith('.webp'));
while (list.length) await Promise.all(list.splice(0, 4).map(async (f) => { const out = to + f.replace('.webp', '.avif'), i = await sharp(from + f).removeAlpha().avif({ quality: /_color/.test(f) ? 76 : 72, effort: 5, chromaSubsampling: /_color/.test(f) ? '4:4:4' : '4:2:0' }).toFile(out); a += statSync(from + f).size; b += i.size; }));
console.log(`${cab} ${(a / 1e6).toFixed(1)} → ${(b / 1e6).toFixed(1)} MB`);
