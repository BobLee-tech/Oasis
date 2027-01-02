// 校样：还没发表的一篇，照书里的样子排出来看一眼。字体、分页、题图、纸，全用书自己的（flow.ts、things.ts 的 book），
//   所以校样上怎么断页、怎么配图，发表以后书里就是那样。排法和 Seat.tsx 的 ready1 对着：那边改了图、字体、题图的规矩，这里跟着改。
import '../yimai/fonts';
import '@fontsource/noto-serif-sc/400.css';
import '@fontsource/noto-serif-sc/600.css';
import '@free-fonts/zhuque-fangsong/zhuque-fangsong.css';
import '@fontsource/zhi-mang-xing/index.css';
import 'lxgw-wenkai-screen-webfont/lxgwwenkaigbscreen.css';
import './fonts/early.css';
import type { BlogPost } from '../../hooks/useGarden';
import { resolveCover, stripCoverDef, stripFocus } from '../../lib/coverImage';
import { artOf, near } from '../qushui2/covers';
import { flowing, pictures, BODY, MONO, type Sheet } from './flow';
import { mount, paints } from './paint';
import { book, type Leaf } from './things';
import { need } from './type';
import { dayOf, plain } from './plain';

export interface Galley {
  /** 一共几个对开 */
  spreads: number;
  /** 正文里有几张图进不了书：地址不对，或者那边的网站不让别处用 */
  missing: number;
  /** 画出第 n 个对开的左右两页；date 换了就照新的写 */
  draw: (n: number, date: number) => [HTMLCanvasElement, HTMLCanvasElement];
}

const late = (ms: number) => new Promise<void>((k) => setTimeout(k, ms));
/** n：在书里排第几篇，题图页的版式跟着它走 */
export const galley = async (p: BlogPost, all: BlogPost[], n: number): Promise<Galley> => {
  const md = stripCoverDef(p.content), ch = [...new Set(md + p.title + '0123456789年月日目录')].join(''), heads = p.title + (md.match(/^#+ .*$/gm) ?? []).join('') + '目录0123456789年月日';
  const im = new Map<string, HTMLImageElement>(), srcs = [...new Set(pictures(md))], cover = resolveCover(p.content);
  const words = Promise.all([need('fang', heads), need('pen', heads), need('song', ch), ...[`32px ${BODY}`, '32px "LXGW WenKai Screen"', '38px "EB Garamond"', 'italic 38px "EB Garamond"', `27px ${MONO}`].map((f) => document.fonts.load(f, ch))]).catch(() => []);
  const pics = Promise.all(srcs.map(async (src) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = near(stripFocus(src)); await i.decode().then(() => im.set(src, i), () => undefined); }));
  let art: Awaited<ReturnType<typeof artOf>> | undefined;
  const face = artOf([p, ...all.filter((q) => q.id !== p.id)], p).then((a) => { art = a; }, () => undefined);
  await Promise.all([Promise.race([words, late(6000)]), Promise.race([Promise.all([pics, face]), late(8000)])]);
  const first = pictures(md)[0], made = new Map<string, HTMLCanvasElement>(), skip = first && cover && stripFocus(first) === stripFocus(cover) && md.indexOf(first) < 600 ? first : undefined;
  const sheets: Sheet[] = await flowing(document.createElement('canvas').getContext('2d')!, md, (src) => { const i = im.get(src); if (!i) return undefined; let c = made.get(src); if (!c) { c = mount(i, 1182, src.length + n); made.set(src, c); } return { im: c, w: c.width, h: c.height }; }, skip, () => true);
  const bk = book(paints()), base: Leaf = { title: p.title, date: '', text: plain(p.content).slice(0, 620), n, art: art?.im, fx: art?.fx, fy: art?.fy };
  return { spreads: 1 + Math.ceil(Math.max(0, sheets.length - 1) / 2), missing: srcs.length - im.size, draw: (k, date) => bk.proof({ ...base, date: dayOf(date), sub: k, pg: [k ? sheets[2 * k - 1] : undefined, sheets[2 * k]] }) };
};
