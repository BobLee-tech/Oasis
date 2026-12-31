import type { Plugin } from 'vite';

/** 构建时把窗边（首页）用到的素材从 docs/ 拷进 dist，路径不变；缺文件就停下。 */
export default function windowAssets(): Plugin;
