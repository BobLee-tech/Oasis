// 窗边（首页）在线上要读哪些素材：直接从源码里写着的路径推出来，换了新文件夹（cabin29 → cabin30）不用来这里改。
//   素材仍放在 docs/ 下，开发时原样读；构建时只挑用得到的那些，按同样的路径拷进 dist（见 plugin.mjs）。
//   单独跑 `node scripts/window-assets/files.mjs` 会列出来，并报缺哪个。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(import.meta.dirname, '../..');
const SRC = ['src/dev/train', 'src/dev/outside', 'src/dev/incense', 'src/dev/breeze'];

export const windowAssets = (root = ROOT) => {
  const code = SRC.flatMap((d) => readdirSync(resolve(root, d)).filter((f) => /\.tsx?$/.test(f) && f !== 'vite.config.ts').map((f) => readFileSync(resolve(root, d, f), 'utf8')));
  const all = code.join('\n'), out = new Set(), lost = [];
  const add = (p) => { const f = `docs/${p}`; if (existsSync(resolve(root, f)) && statSync(resolve(root, f)).isFile()) out.add(f); else lost.push(f); };
  const dir = (d, ok = () => true) => { const at = resolve(root, 'docs', d); if (!existsSync(at)) { lost.push(`docs/${d}`); return; } readdirSync(at).filter((f) => /\.(webp|woff2?)$/.test(f) && ok(f)).forEach((f) => add(`${d}${f}`)); };
  const ways = readFileSync(resolve(root, 'src/dev/outside/ways.ts'), 'utf8'), named = (f) => new RegExp(`'${f.replace(/(_l)?\.webp$/, '')}(_l)?'`).test(ways);
  const redone = existsSync(resolve(root, 'docs/outside/v8')) ? new Set(readdirSync(resolve(root, 'docs/outside/v8'))) : new Set();
  for (const [, p] of all.matchAll(/['"`(]\/docs\/((?:train|outside|newspaper)\/[^'"`)\s]*)/g)) {
    if (p.endsWith('.glb')) model(p);
    else if (p.startsWith('newspaper/') && p.includes('$')) dir(p.slice(0, p.lastIndexOf('/') + 1));
    else if (p.startsWith('outside/')) dir(p, (f) => named(f) && (/v8|pocket/.test(p) || !redone.has(f)));
    else if (p.endsWith('/')) { dir(p); const less = p.replace(/^train\//, 'train/swift/'), at = resolve(root, 'docs', less); if (less !== p && existsSync(at)) readdirSync(at).filter((f) => f.endsWith('.avif')).forEach((f) => add(less + f)); if (existsSync(resolve(at, 'pocket'))) dir(`${less}pocket/`); /* 手机用的小一号 */ /* 小的那份，浏览器能读就读它 */ if (new RegExp(`'/docs/${p}'`).test(all) && [p, p.replace(/^train\//, 'train/swift/')].some((d) => existsSync(resolve(root, 'docs', d, 'cabin.glb')))) model(`${p}cabin.glb`); /* 仓库里只有压过的那份，两处都要看 */ }
    else add(p);
  }
  // 模型读压过的那份（src/dev/swift/pack.mjs）；没压过才带原件
  function model(p) { const small = p.replace(/^train\//, 'train/swift/'); add(existsSync(resolve(root, 'docs', small)) ? small : p); /* 手机读缩过图的那份（shrink.mjs） */ const tiny = small.replace(/([^/]+)$/, 'pocket/$1'); if (p.endsWith('awan.glb')) add(tiny); }
  // 车厢和她各一个模型，少一个首页就起不来：漏了要停下来说，不能悄悄放过去
  for (const n of ['cabin.glb', 'awan.glb']) if (![...out].some((f) => f.endsWith('/' + n))) lost.push(n);
  return { files: [...out].sort(), lost };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { files, lost } = windowAssets(), size = (f) => statSync(resolve(ROOT, f)).size;
  files.forEach((f) => console.log(`${(size(f) / 1024).toFixed(0).padStart(7)} KB  ${f}`));
  console.log(`共 ${files.length} 个，${(files.reduce((a, f) => a + size(f), 0) / 1048576).toFixed(1)} MB`);
  if (lost.length) { console.error('缺：\n' + lost.join('\n')); process.exitCode = 1; }
}
