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
    writeBundle() { for (const f of windowAssets(root).files) { const to = resolve(outDir, f); mkdirSync(dirname(to), { recursive: true }); cpSync(resolve(root, f), to); } },
  };
};
