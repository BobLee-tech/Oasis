// 池底的画从哪来：文章自己的封面优先。图床没开跨域，WebGL 读不到，所以先问同源的 /__img/ 要一份；
//   要不到（没配转发）就放一幅资源包里的画，只在池底用，文章页里不冒充封面。
import { COVER_PACKS } from '../../data/coverPacks';
import { parseFocus, resolveCover, stripCoverDef, stripFocus } from '../../lib/coverImage';
import type { BlogPost } from '../../hooks/useGarden';

const SPARE = ['ajisai', 'yatsuhashi', 'misaka', 'yanagi-sakura', 'awa', 'kiku-1', 'gaifu', 'komami', 'kintai', 'asagao', 'shosho', 'tsuru'].map((id) => COVER_PACKS.flatMap((p) => p.items).find((x) => x.id === id)!).map((x) => x.src + (x.focus ? `#focus=${x.focus.join(',')}` : ''));
export const near = (src: string) => src.replace(/^https:\/\/img\.boblee\.dev\//, '/__img/');
export interface Art { im: HTMLImageElement; fx: number; fy: number }
const cache = new Map<string, Promise<Art>>();
const load = (src: string): Promise<Art> => { const url = near(stripFocus(src)), f = parseFocus(src); const im = new Image(); /* 别处来的图要对方点头才能画进书里，不点头就换备用的那幅 */ im.crossOrigin = 'anonymous'; im.src = url; return im.decode().then(() => ({ im, fx: f ? (f[0] + f[2]) / 2 : .5, fy: f ? (f[1] + f[3]) / 2 : .38 })); };
/** 第 i 篇池底那幅；own 是它自己的封面（可能没有） */
export const artOf = (posts: BlogPost[], p: BlogPost): Promise<Art> => {
  const own = resolveCover(p.content), key = `${p.id}|${own ?? ''}`, hit = cache.get(key); if (hit) return hit; const all = posts.map((q) => resolveCover(q.content)).filter(Boolean).map((s) => stripFocus(s!)), free = SPARE.filter((s) => !all.includes(stripFocus(s))), spare = free[posts.indexOf(p) % free.length];
  const got = own ? load(own).catch(() => load(spare)) : load(spare); cache.set(key, got); return got;
};
/** 文章页顶上那幅：正文里已经有了就不重复放 */
export const heroOf = (p: BlogPost) => { const own = resolveCover(p.content); if (!own || stripCoverDef(p.content).includes(stripFocus(own))) return null; const f = parseFocus(own); return { src: stripFocus(own), at: f ? `${((f[0] + f[2]) / 2) * 100}% ${((f[1] + f[3]) / 2) * 100}%` : '50% 38%' }; };
