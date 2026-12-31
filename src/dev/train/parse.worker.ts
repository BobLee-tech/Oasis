// 把一篇文章拆成段落、标题、列表：长文要三四十毫秒，放到别的线程，翻书时不停
import { characterEntities } from 'character-entities';
/* 认 &amp; 这类字符，拆字的库在浏览器里靠网页本身。这里没有网页，给它一张表 */
Object.assign(self, { document: { createElement: () => ({ innerHTML: '', get textContent() { const k = this.innerHTML.slice(1, -1); return Object.hasOwn(characterEntities, k) ? characterEntities[k] : this.innerHTML; } }) } });
const ready = import('./parse');
onmessage = async ({ data }: MessageEvent<{ id: number; md: string }>) => { let tree: unknown = null; try { tree = (await ready).parse(data.md); } catch { /* 那边自己再拆一遍 */ } postMessage({ id: data.id, tree }); };
