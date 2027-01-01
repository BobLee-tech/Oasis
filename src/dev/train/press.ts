// 印刷间。照民国报纸副刊的样子排，整份报纸的规矩都在这里，各篇只在规矩里变化：
// 全部竖排，从右往左读。右边一条竖报头，框里是报名和日期，每一期都在同一个地方。
// 两种字：报名和标题是毛笔写的（brush.ts），诗文和小字用汇文仿宋：小 32、中 44、大 64。不加粗、不拉长，句读居中。
// 一种墨，颜色只从画里来。每期一幅真画，通栏，左右印到纸边；画和字要有关系，不是配在底下的插图。
import { canvas } from './things';
import { SONG } from './type';

export type G = CanvasRenderingContext2D;
/** 半张报纸：一整张是上下两半 */ export const PX = 1600, PY = 1100;
export const INK = '#1d1b17', PAPER = '#f3efe4', SMALL = 32, TEXT = 44, BIG = 64;
/** 停在哪一处：看上半还是下半，以及那一半上的哪一块（以半张的 1600×1100 计） */ export interface Stop { s: 0 | 1; x: number; y: number; w: number; h: number }
/** 翻开以后：整张报纸，四边都看得见 */ export const FULL: Stop = { s: 1, x: PX / 2, y: 0, w: PX, h: PY * 2 };
/** 竖屏先凑近看诗文，再翻开看整张 */ export const see = (x0: number, x1: number): Stop[] => [{ s: 0, x: (x0 + x1) / 2, y: 560, w: x1 - x0, h: PY }, FULL];
/** 汇文仿宋：照民国铅字印本描出来的仿宋，笔画有轻有重，是当年压印的样子。只含报纸用到的字，加新篇目后重跑 output/newspaper/subset.py，再跑 scripts/window-assets/huiwen.py */
const FONT = 'Huiwen Fangsong', FACE = `"${FONT}", ${SONG}, serif`; let got: Promise<unknown> | null = null;
export const type = () => (got ??= new FontFace(FONT, 'url(/docs/newspaper/huiwen.woff2)').load().then((f) => document.fonts.add(f)).catch(() => null));
export const SONG_FACE = FACE;
/** 落一个字（或一行）：油墨往外洇一点，字越小洇得越显 */ const ink = (g: G, t: string, x: number, y: number, z: number) => { g.fillText(t, x, y); g.strokeStyle = INK; g.lineWidth = z <= SMALL ? 1 : .7; g.lineJoin = 'round'; g.strokeText(t, x, y); };
/** 纸只织一次：每换一篇都重画五千根纤维，显卡要停三百毫秒 */ let sheet0: HTMLCanvasElement | null = null; const weave = (g: G, s: number) => { let q = s; const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; g.fillStyle = PAPER; g.fillRect(0, 0, PX, PY * 2); for (let i = 0; i < 5200; i += 1) { g.fillStyle = i % 3 ? `rgba(92,84,66,${.03 + r() * .05})` : 'rgba(255,255,252,.20)'; g.save(); g.translate(r() * PX, r() * PY * 2); g.rotate(r() * 3.2); g.fillRect(0, 0, 3 + r() * 13, .9); g.restore(); } };
export const stock = (g: G, s: number) => { const S = g.canvas.width / PX; if (!sheet0 || sheet0.width !== g.canvas.width) { sheet0 = canvas(g.canvas.width, g.canvas.height); const h = sheet0.getContext('2d')!; h.scale(S, S); weave(h, s); } g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(sheet0, 0, 0); g.restore(); };
export const rule = (g: G, x: number, y: number, w: number, h: number, c = INK) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
/** 画通栏印上去，左右到纸边，正片叠底；给了 w 就只印这么宽，左边在 x。返回底边 */ export const plate = (g: G, im: HTMLImageElement, y: number, w = PX, x = 0) => { const h = w * im.height / im.width; g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(im, x, y, w, h); g.restore(); return y + h; };
const CLOSE = /[，。！？；：、）」』》”’…—]/, OPEN = /[（「『《“‘]/, LOWP = /[，。、；：]/;
/** 断行：一行放 n 个字宽。标点不落行首，句末的点号可以悬出去 */ const wrap = (t: string, n: number, ind: number) => { const out: string[] = []; let cur = ''; for (const c of t) { const lim = n - (out.length ? 0 : ind); if (cur.length >= lim && !(LOWP.test(c) && cur.length < lim + 1)) { if ((CLOSE.test(c) && !CLOSE.test(cur[cur.length - 1])) || OPEN.test(cur[cur.length - 1])) { const k = cur[cur.length - 1]; out.push(cur.slice(0, -1)); cur = k; } else { out.push(cur); cur = ''; } } cur += c; } if (cur) out.push(cur); return out; };
/** 竖着写一行：x 是这一列的中线，y 是头一个字的顶，ls 是字与字的距离。省略号、破折号转过来。返回末尾 */ export const vert = (g: G, t: string, x: number, y: number, z: number, ls: number) => { g.fillStyle = INK; g.font = `400 ${z}px ${FACE}`; g.textAlign = 'center'; for (const c of t) { if (/[…—]/.test(c)) { g.save(); g.translate(x, y + ls / 2); g.rotate(Math.PI / 2); ink(g, c, 0, z * .36, z); g.restore(); } else ink(g, c, x, y + z * .88 - (LOWP.test(c) ? z * .12 : 0), z); y += ls; } g.textAlign = 'left'; return y; };
/** 竖排一段：一列放 n 个字，从 x 往左，列距 pitch。返回下一列的中线 */ export const vblock = (g: G, t: string, x: number, y: number, n: number, ls: number, pitch: number) => { wrap(t, n, 0).forEach((c) => { vert(g, c, x, y, TEXT, ls); x -= pitch; }); return x; };
export const sheet = (S: number) => { const c = canvas(PX * S, PY * 2 * S), g = c.getContext('2d')!; g.scale(S, S); return { c, g }; };
