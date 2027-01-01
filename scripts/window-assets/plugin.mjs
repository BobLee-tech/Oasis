// 构建时把窗边用到的素材按原路径拷进 dist；缺一个就让构建停下，免得线上开出一节缺东西的车厢
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { windowAssets } from './files.mjs';

/** @returns {import('vite').Plugin} */
export default () => {
  let root = '', outDir = '';
  return {
    name: 'oasis-window-assets', apply: 'build',
    configResolved(c) { root = c.root; outDir = resolve(c.root, c.build.outDir); },
    buildStart() { const { lost } = windowAssets(root); if (lost.length) this.error(`窗边缺素材：\n${lost.join('\n')}`); },
    /* 两个模型的地址写进 index.html，页面一打开就去要 */ transformIndexHtml(html) { const at = '/*oasis-cargo*/'; if (!html.includes(at)) this.error('index.html 里找不到 ' + at); return html.replace(at, windowAssets(root).files.filter((f) => f.endsWith('.glb')).map((f) => JSON.stringify('/' + f)).join(', ')); },
    writeBundle() { for (const f of windowAssets(root).files) { const to = resolve(outDir, f); mkdirSync(dirname(to), { recursive: true }); cpSync(resolve(root, f), to); } },
  };
};
