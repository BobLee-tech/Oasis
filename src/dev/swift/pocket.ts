// 手机和平板用的小一号：一页网页能占的内存很少，贴图、画布照电脑那样摆，系统会直接把页面关掉。
//   图在 docs/train/swift/<夹>/pocket/ 和 docs/outside/pocket/，由 shrink.mjs 从原图缩出来；换了素材重跑。
/** index.html 里先要模型那几行用的是同一句判断，改了两处一起改 */
export const POCKET = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** 画好就不再改的画布：手机上缩成 k 倍，大的那张当场还给系统 */
export const lean = (c: HTMLCanvasElement, k = .5): HTMLCanvasElement => { if (!POCKET) return c; const s = document.createElement('canvas'); s.width = Math.round(c.width * k); s.height = Math.round(c.height * k); const g = s.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height); c.width = c.height = 0; return s; };
