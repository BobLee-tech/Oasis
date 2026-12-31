// 每一篇自己的版面。规矩（竖排、右边的竖报头、三级字号、一种墨、一幅通栏的画）在 press.ts。
// 上半张：诗文在 x 90 到 1270、y 96 到 1040 之间，再往右是报头。折口在 1100。最底下是写字的那一行。
import { BIG, PY, SMALL, TEXT, plate, rule, see, vblock, vert, type G, type Stop } from './press';
import { brush } from './brush';
import type { Piece } from './pieces';

type Done = { see: Stop[]; src: number[] };
type Im = HTMLImageElement | null;
const TOP = 110, END = 1044, LS = 37;
/** 竖着的字里不用书名号 */ const bare = (t: string) => t.replace(/[《》]/g, '');
/** 作者、出处，挨着的两列小字，底边对齐。返回点得到的那一块 */ const sign = (g: G, p: Piece, x: number, end = END): number[] => { const f = bare(p.from); vert(g, p.by, x, end - p.by.length * LS, SMALL, LS); vert(g, f, x - 54, end - f.length * LS, SMALL, LS); return [x - 86, end - Math.max(f.length, p.by.length) * LS - 16, x + 34, end + 16]; };
/** 画家和画名，竖在画的边上，也是挨着的两列，底边对齐 */ const art = (g: G, p: Piece, x: number, end: number) => { const [by, t] = (p.art ?? '').replace('》', '').split('《'); vert(g, by, x, end - by.length * LS, SMALL, LS); if (t) vert(g, t, x - 54, end - t.length * LS, SMALL, LS); };

export const plates = {
  /** 夏夜追凉：标题一直排到底，四句诗一句一列，字距放得很开；翻开，柳条从折口垂下来，蝉停在满月前面 */
  zhuiliang(g: G, p: Piece, im: Im): Done {
    brush(g, p.id, p.title, 1140, TOP - 16, 250, 240); p.body.forEach((t, i) => vert(g, t, 900 - i * 136, TOP, BIG, 116)); const src = sign(g, p, 300);
    if (im) plate(g, im, PY + 24); art(g, p, 1500, PY + 1040);
    return { see: see(200, 1270), src };
  },
  /** 火车：两个大字；六句从顶上起，「走吧」以后的三句低下去，和最长的那句一起落到底；翻开是一扇横着的车窗，桥正从窗外过去 */
  huoche(g: G, p: Piece, im: Im): Done {
    const k = p.body.findIndex((t) => t.startsWith('走吧')), ls = 60, base = TOP + 15 * ls; brush(g, p.id, p.title, 1130, TOP - 16, 330, 312); const src = sign(g, p, 1157, base + 4);
    p.body.forEach((t, i) => vert(g, t, 910 - i * 84 - (i >= k ? 70 : 0), i < k ? TOP : base - t.length * ls, TEXT, ls));
    if (im) plate(g, im, PY + 84); art(g, p, 1500, PY + 1040);
    return { see: see(120, 1280), src };
  },
  /** 好的故事：一列一道界栏，像翻开的线装书；字底下就是那条河，从上半张一直流到下半张 */
  gushi(g: G, p: Piece, im: Im): Done {
    if (im) plate(g, im, 930); const x0 = 958, w = 86, n = 16, ls = 49; brush(g, p.id, p.title, 1150, TOP - 14, 192, 166); const x = vblock(g, p.body[0], x0, TOP + 14, n, ls, w), y1 = TOP + n * ls + 60, src = sign(g, p, 1177, y1);
    for (let q = x0 + w / 2; q > x; q -= w) rule(g, q - .7, TOP, 1.4, y1 - TOP); rule(g, x + w / 2, TOP, x0 - x, 1.4); rule(g, x + w / 2, y1, x0 - x, 1.4);
    /* 画的名字写在水面空处，像题款 */ art(g, p, 1500, PY + 690);
    return { see: see(90, 1250), src };
  },
  /** 记承天寺夜游：题目一直排到底；翻开是竹和柏，两个人正往亭子上走 */
  chengtian(g: G, p: Piece, im: Im): Done {
    if (im) plate(g, im, PY + 24); brush(g, p.id, p.title, 1160, TOP - 12, 168, 156); let x = 976; for (const t of p.body) x = vblock(g, t, x, TOP, 14, 64, 88) - 34; const src = sign(g, p, 166);
    art(g, p, 1510, PY + 1040);
    return { see: see(80, 1270), src };
  },
  /** 雨景：前八句说雨，齐头排；最后两句是云里飘下来的那声鸟啼，隔开，低下去。翻开是空空的天，几只鸟，岸上一个人在听 */
  yujing(g: G, p: Piece, im: Im): Done {
    if (im) plate(g, im, PY - 36); const ls = 64, base = TOP + 14.6 * ls; brush(g, p.id, p.title, 1140, TOP - 30, 320, 300); const src = sign(g, p, 1167, base);
    p.body.forEach((t, i) => vert(g, t, 916 - i * 82 - (i > 7 ? 54 : 0), i < 8 ? TOP : base - t.length * ls, TEXT, ls));
    art(g, p, 170, PY + 1040);
    return { see: see(80, 1290), src };
  },
  /** 书事：二十个字，四列，隔得很开，像坐着看院子；翻开就是那个院子，柳树底下一间屋，屋里的人也在看 */
  shushi(g: G, p: Piece, im: Im): Done {
    if (im) plate(g, im, PY + 30); brush(g, p.id, p.title, 1130, TOP - 20, 330, 306); const src = sign(g, p, 1157);
    p.body.forEach((t, i) => vert(g, t, 846 - i * 176, TOP + 6, BIG, 158)); art(g, p, 1510, PY + 1040);
    return { see: see(180, 1290), src };
  },
  /** 雨中三句：三句各是一首，一列一首，高高低低像雨脚；翻开是一条横着的雨，人都往雨里跑 */
  santoka(g: G, p: Piece, im: Im): Done {
    const ls = 57; brush(g, p.id, p.title, 1140, TOP - 16, 250, 238); [0, 196, 0].forEach((d, i) => vert(g, p.body[i], 868 - i * 206, TOP + d, TEXT, ls)); const src = sign(g, p, 232);
    if (im) plate(g, im, PY + 84); art(g, p, 1510, PY + 1060);
    return { see: see(130, 1280), src };
  },
  /** 造一片草原：要的东西越说越少，字也越排越短，左边空出来；翻开只有一株花，一只蜂 */
  caoyuan(g: G, p: Piece, im: Im): Done {
    if (im) plate(g, im, PY + 10); brush(g, p.id, p.title, 1155, TOP - 14, 196, 186); const ls = 56; p.body.forEach((t, i) => vert(g, t, 950 - i * 112 - (i > 2 ? 56 : 0), TOP, TEXT, ls)); const src = sign(g, p, 232);
    art(g, p, 1510, PY + 1040);
    return { see: see(150, 1280), src };
  },
  /** 后花园：两大段满满当当，什么都活着；最后一句抬头看天，挪到翻开以后那片空着的天上 */
  houhuayuan(g: G, p: Piece, im: Im): Done {
    if (im) plate(g, im, PY + 24, 1400); brush(g, p.id, p.title, 1160, TOP - 14, 226, 216); const src = sign(g, p, 1187); let x = 968; for (const t of p.body.slice(0, -1)) x = vblock(g, t, x, TOP, 16, 56, 76) - 26;
    const [a, b] = p.body[p.body.length - 1].split(/(?<=，)/); vert(g, a, 1376, PY + 110, BIG, 80); vert(g, b, 1246, PY + 110 + 80 * 4, BIG, 80); art(g, p, 1510, PY + 1040);
    return { see: see(80, 1290), src };
  },
  /** 项脊轩志：只有一句。「今已」另起，低下去，隔着这些年；翻开是那棵树，已经亭亭如盖 */
  pipa(g: G, p: Piece, im: Im): Done {
    const [a = '', b = '', c = ''] = p.body[0].match(/[^，。]+[，。]/g) ?? [], ls = 92; brush(g, p.id, p.title, 1150, TOP - 16, 250, 238); vert(g, a, 880, TOP, BIG, ls); vert(g, b, 736, TOP, BIG, ls); vert(g, c, 448, TOP + 10 * ls - c.length * ls, BIG, ls); const src = sign(g, p, 226);
    if (im) plate(g, im, PY + 10, 700, 150); art(g, p, 1510, PY + 1040);
    return { see: see(130, 1280), src };
  },
  /** 秋日：三节。一节比一节低一点，日头往下沉；翻开满树都黄了，叶子落了一地 */
  qiuri(g: G, p: Piece, im: Im): Done {
    if (im) plate(g, im, PY + 24); brush(g, p.id, p.title, 1150, TOP - 20, 290, 276); const src = sign(g, p, 1177); let x = 962, d = 0; for (const t of p.body) { if (!t) { x -= 34; d += 44; continue; } vert(g, t, x, TOP + d, TEXT, 53); x -= 70; }
    art(g, p, 1510, PY + 1050);
    return { see: see(80, 1290), src };
  },
  /** 冬天：窗里三张脸，那一段排得紧紧的；省略号隔开；翻开是夜里的大雪，屋子一间挨一间 */
  dongtian(g: G, p: Piece, im: Im): Done {
    brush(g, p.id, p.title, 1140, TOP - 20, 320, 300); const src = sign(g, p, 1167); let x = 926; for (const t of p.body) { if (t === '……') { x -= 40; continue; } x = vblock(g, t, x, TOP, 16, 57, 88); }
    if (im) plate(g, im, PY + 70); art(g, p, 1510, PY + 1060);
    return { see: see(130, 1290), src };
  },
  /** 湖心亭看雪：字少，列距放到最宽，满纸是白的；翻开是远山、一道堤、一只小船 */
  huxinting(g: G, p: Piece, im: Im): Done {
    if (im) plate(g, im, PY - 34); brush(g, p.id, p.title, 1155, TOP - 14, 200, 186); let x = 940; for (const t of p.body) x = vblock(g, t, x, TOP, 12, 74, 116) - 20; const src = sign(g, p, 180);
    art(g, p, 1510, PY + 1066);
    return { see: see(90, 1280), src };
  },
} satisfies Record<string, (g: G, p: Piece, im: Im) => Done>;
