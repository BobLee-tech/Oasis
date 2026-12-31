// 副刊「有风来信」的骨架：报头、日期、最底下写字的那一行。每一篇自己的版面在 plates.ts，登哪些在 pieces.ts，报纸怎么动在 paper.ts。
import { PAPER, PY, rule, SMALL, stock, vert, type G, type Stop } from './press';
import { brush } from './brush';
import { plates } from './plates';
import type { Piece } from './pieces';

export { FULL, PX, PY, sheet, type Stop } from './press';
export const NAME = '有风来信', ASK = '';
/** 留给读报的人的那一行：左端、右端、线的高度（整张里的位置，在最底下） */ export const LINE: [number, number, number] = [480, 1120, PY + 1010];
/* 换了一篇，这几样跟着换；引用的那头读到的总是眼下这一篇 */
/** 栏里写的篇名 */ export let NO = '';
/** 读屏听的全文 */ export let spoken = '';
/** 点出处去看原文 */ export const FROM: { t: string; by: string; url: string }[] = [];
/** 竖屏一次看一块 */ export let TALL: Stop[] = [];
/** 出处印在哪儿：点得到的那一块 [x0, y0, x1, y1]（整张的坐标） */ export let SRC = [0, 0, 0, 0];

const CN = '〇一二三四五六七八九', num = (n: number) => (n < 10 ? CN[n] : `${n < 20 ? '' : CN[Math.floor(n / 10)]}十${n % 10 ? CN[n % 10] : ''}`);
/** 今天，按悉尼的日子算 */ const today = (at = new Date()) => { const f = (loc: string, o: Intl.DateTimeFormatOptions) => Object.fromEntries(new Intl.DateTimeFormat(loc, { timeZone: 'Australia/Sydney', ...o }).formatToParts(at).map((x) => [x.type, x.value])) as Record<string, string>, d = f('en-US', { year: 'numeric', month: 'numeric', day: 'numeric' }), l = f('zh-CN-u-ca-chinese', { month: 'long', day: 'numeric' }), k = +l.day, w = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Australia/Sydney', weekday: 'long' }).format(at);
  return [`${[...d.year].map((c) => CN[+c]).join('')}年${num(+d.month)}月${num(+d.day)}日\u3000${w}`, k ? `农历${l.month}${k <= 10 ? '初' + (k === 10 ? '十' : CN[k]) : k > 20 && k < 30 ? '廿' + CN[k - 20] : num(k)}` : '']; };

/** 把一篇排到纸上 */
export const front = (g: G, p: Piece, im: HTMLImageElement | null) => { g.globalAlpha = 1; stock(g, 11); const day = today(), e = plates[p.plate](g, p, im);
  /* 竖报头：外粗内细两道框，上面是报名，下面是两列日期 */ const x = 1344, w = 166, y = 60, h = 1000; rule(g, x, y, w, h, PAPER); rule(g, x, y, w, 5); rule(g, x, y + h - 5, w, 5); rule(g, x, y, 5, h); rule(g, x + w - 5, y, 5, h); rule(g, x + 11, y + 11, w - 22, 1.4); rule(g, x + 11, y + h - 12.4, w - 22, 1.4); rule(g, x + 11, y + 11, 1.4, h - 22); rule(g, x + w - 12.4, y + 11, 1.4, h - 22);
  brush(g, 'name', NAME, x + w / 2, y + 34, 120, 126); rule(g, x + 11, y + 552, w - 22, 1.4);
  vert(g, day[0].split('\u3000')[0], x + w / 2 + 29, y + 576, SMALL, 33); vert(g, day[1], x + w / 2 - 29, y + 576, SMALL, 33);
  rule(g, LINE[0], LINE[2], LINE[1] - LINE[0], 1.4); TALL = e.see; SRC = e.src;
  NO = p.title; FROM.splice(0, 9, { t: `${p.by}《${p.title}》`, by: p.from, url: p.url }); spoken = [`${NAME}，${day.filter(Boolean).join('，')}。`, p.title, p.by, ...p.body.filter(Boolean), p.from].join('\n');
};
