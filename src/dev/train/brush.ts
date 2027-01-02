// 毛笔写的报名和标题。龙藏体（SIL OFL）打底，在 output/newspaper/brush/brush.html 里顺着笔画拉出飞白、墨色和毛边，烤成一行一张长图：
// 从左到右一格一个字，一格 512，字身 400，透明底。加新篇目要先烤它的标题。
import { INK, SONG_FACE, type G } from './press';

const CELL = 512, EM = 400, got = new Map<string, HTMLImageElement | null>();
/** 先把这几行字取来，画的时候才有。取不到也不耽误报纸，标题就用正文的字 */
export const fetchInk = (ids: string[]) => Promise.all(ids.filter((k) => !got.get(k)).map((k) => new Promise<void>((ok) => { const i = new Image(); i.fetchPriority = 'high'; i.onload = () => { got.set(k, i); ok(); }; i.onerror = () => ok(); i.src = `/docs/newspaper/brush/${k}.webp`; })));
/** 竖着写一行：x 是中线，y 是头一个字的顶，z 是字的大小，ls 是字与字的距离 */
export const brush = (g: G, id: string, s: string, x: number, y: number, z: number, ls: number) => { const im = got.get(id), w = z * CELL / EM; [...s].forEach((c, i) => { const cy = y + i * ls + z / 2; if (im) g.drawImage(im, i * CELL, 0, CELL, CELL, x - w / 2, cy - w / 2, w, w); else { g.fillStyle = INK; g.font = `${z}px ${SONG_FACE}`; g.textAlign = 'center'; g.fillText(c, x, cy + z * .36); g.textAlign = 'left'; } }); };
