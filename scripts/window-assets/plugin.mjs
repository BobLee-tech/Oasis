// 构建时把窗边用到的素材按原路径拷进 dist；缺一个就让构建停下，免得线上开出一节缺东西的车厢
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { windowAssets } from './files.mjs';

/** 坐定前一定会用到的字（别的用到才取）。多写一个，浏览器控制台会提醒「预载了没用上」 */
const WORDS = [/^early-zhuque-fangsong-400-/, /^early-zhi-mang-xing-400-/, /^early-noto-serif-sc-400-/, /^homemade-apple-latin-400-normal-/, /^eb-garamond-latin-(400-normal|400-italic|600-normal)-/];
/** 场景那一包和它要的脚本、样式，再加上面那些字 */
const first = (bundle, ctx) => {
  const all = Object.values(bundle), seat = all.find((c) => c.type === 'chunk' && /\/src\/dev\/train\/Seat\.tsx$/.test(c.facadeModuleId ?? '')), entry = all.find((c) => c.type === 'chunk' && c.isEntry);
  if (!seat || !entry) ctx.error('找不到窗边那一包（Seat.tsx）');
  const walk = (c, seen = new Set()) => { if (c?.type === 'chunk' && !seen.has(c)) { seen.add(c); c.imports.forEach((f) => walk(bundle[f], seen)); } return seen; }, had = walk(entry), mine = [...walk(seat)].filter((c) => !had.has(c));
  const css = [...new Set(mine.flatMap((c) => [...(c.viteMetadata?.importedCss ?? [])]))], names = all.map((c) => c.fileName.split('/').pop());
  const words = WORDS.map((w) => { const hit = all.filter((c, i) => w.test(names[i]) && c.fileName.endsWith('.woff2')); if (!hit.length) ctx.error('找不到要先下的字 ' + w); return hit; }).flat();
  return [...mine.map((c) => ['modulepreload', '/' + c.fileName]), ...css.map((f) => ['preload', '/' + f, 'style']), ...words.map((c) => ['preload', '/' + c.fileName, 'font']), ['preload', '/docs/newspaper/huiwen.woff2', 'font']];
};

/** @returns {import('vite').Plugin} */
export default () => {
  let root = '', outDir = '';
  return {
    name: 'oasis-window-assets', apply: 'build',
    configResolved(c) { root = c.root; outDir = resolve(c.root, c.build.outDir); },
    buildStart() { const { lost } = windowAssets(root); if (lost.length) this.error(`窗边缺素材：\n${lost.join('\n')}`); },
    /* 要先下的地址写进 index.html，页面一打开就去要：先脚本、样式、字，再两个模型 */
    transformIndexHtml: { order: 'post', handler(html, { bundle }) {
      const put = (at, list) => { if (!html.includes(at)) this.error('index.html 里找不到 ' + at); html = html.replace(at, () => list.map((x) => JSON.stringify(x)).join(', ')); };
      put('/*oasis-first*/', bundle ? first(bundle, this) : []);
      put('/*oasis-cargo*/', windowAssets(root).files.filter((f) => f.endsWith('.glb') && !f.includes('/pocket/')).map((f) => '/' + f));
      return html;
    } },
    writeBundle() { for (const f of windowAssets(root).files) { const to = resolve(outDir, f); mkdirSync(dirname(to), { recursive: true }); cpSync(resolve(root, f), to); } },
  };
};
