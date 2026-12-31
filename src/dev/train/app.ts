// 手机里的一件作品。做成那件作品自己的 app：各有各的颜色、标题字和一张活的示意卡，共用一副骨架。
//   色底上放着演示 → 一张圆角的纸盖上来：图标、名字、奖项、「打开」→ 一句话 → 一段话 → 示意卡 → 一个取舍 → 我做的部分 → 去处与另外两件。
// 文字是从 data/projects.ts 删改出来的（COPY）：每件只留四段，一段最多三句。事实都在那份数据里，没验证过的照实说。
// 只画看得见的那一屏；演示由屏幕的着色器贴在色底上（film()），纸往上滑时盖住它。
import * as T from 'three';
import { canvas, seg, texOf } from './things';
import { SONG } from './type';
import { PROJECTS } from '../../data/projects';
import { H, SYS, W, wrap, type G } from './screen';

const { damp, clamp, lerp } = T.MathUtils, X0 = 56, X1 = W - 56, CW = X1 - X0, INK = '#17181c', SOFT = 'rgba(23,24,28,.62)', LINE = 'rgba(23,24,28,.10)', SERIF = `"EB Garamond", ${SONG}, serif`;
/** 纸盖在哪儿、圆角多大、页头多高 */ const TOP = 836, RAD = 60, BAR = 226;

type Box = [number, number, number, number];
interface Look { /** 按钮与能点的字 */ c: string; /** 色底，上到下 */ sky: [string, string]; sheet: string; /** 取舍那张卡 */ deep: string; lime: string; /** 标题字 */ face: string; wt: string; /** 演示：放在屏上哪里、圆角、取原片哪一块（1200×900）、放哪几秒 */ at: Box; r: number; from: Box; cut: [number, number] }
const LOOK: Record<string, Look> = {
  adaptiq: { c: '#5145e0', sky: ['#7a5cf3', '#4338cf'], sheet: '#f8f8fd', deep: '#2b2380', lime: '#cfc9ff', face: SYS, wt: '600', at: [44, 306, W - 88, 431], r: 26, from: [268, 186, 841, 470], cut: [2.9, 7.3] },
  athena: { c: '#1f4a78', sky: ['#0d1a2e', '#27507e'], sheet: '#f8f5ec', deep: '#12243b', lime: '#e9d9ae', face: SERIF, wt: '500', at: [44, 292, W - 88, 459], r: 22, from: [105, 160, 998, 595], cut: [2.9, 6.8] },
  akeso: { c: '#23262a', sky: ['#c8e878', '#55b077'], sheet: '#f8f9f1', deep: '#1f2420', lime: '#cdf24a', face: SYS, wt: '800', at: [(W - 452) / 2, 226, 452, 941], r: 74, from: [190, 78, 340, 708], cut: [3, 9.1] },
};
interface Copy { say: string; body: string; pick: string; why: string; mine: string; then: string }
const COPY: Record<string, Copy> = {
  adaptiq: { say: '报告让 AI 起草，\n老师说了算。', body: '学情报告原本靠老师手写，家长读完，还是看不出孩子有没有进步。现在 AI 先写一稿，老师改过、确认了，家长才看得到。', pick: '不写正确率，只分三级', why: '题做得少的时候，一次作业就能让正确率大起大落。所以只写掌握、巩固中、待加强，代价是没有精确的百分比。', mine: '我是合伙人，做产品和全栈。三个人的团队，交付给了国内一家教育机构，合作已经结束。', then: '家长有没有读，后台能看到；读了有没有用，还没有验证。' },
  athena: { say: '谁卡住了，图上看得见。', body: '一件事卡住了，往往要等到开站会才有人知道。Athena 会在 Discord 上来问你，你照常回一句话，图谱就自己更新。', pick: '不另做一个\n填进度的地方', why: '为了报进度再打开一个新工具，很难坚持。大家本来就在 Discord 里，就在那里问。代价是话说得含糊时，要再追问，或者人工改。', mine: '我做前端和全栈。五个人，在 Atlassian × Mistral × AISoc 的黑客松上，拿了 SIG 赛道冠军。', then: '' },
  akeso: { say: '难的事，\n放在状态最好的时候。', body: '每天花 20 秒，记下精力、睡眠、饮食和饮水。Akeso 算出这一天的高峰和低谷，再把要做的事排进去。', pick: '规则来排，模型只管措辞', why: '健康建议说错了，代价很高。所以排什么由固定的规则决定，模型只负责把话说好。代价是遇到新情况，得先补规则。', mine: '我做产品设计和后端。四个人，进了 ICON UNSW × Lyra 的决赛。', then: '回头看，每天手动记录很难坚持。换成可穿戴设备的数据也许更好，这一点还没有验证。' },
};

/** 去处：网址，或者园里的一篇 */ export type Go = { go: string };
type Item = { y: number; h: number; /** 示意卡：露出大半张才开演 */ show?: boolean; draw(g: G, y: number, k: number): void }; type To = Go | { next: number }; type Hit = { y: number; h: number; x0: number; x1: number; to: To };
/** 屏幕着色器要的：演示的框、圆角、取原片哪一块、纸的上沿、暗下去多少 */ export interface Film { at: Box; r: number; from: Box; cut: [number, number]; top: number; dim: number; rad: number }

const rr = (g: G, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
/** 浮起来的一块：两层影子，近的实、远的虚 */
const card = (g: G, x: number, y: number, w: number, h: number, r: number, col: string | CanvasGradient) => { g.save(); g.fillStyle = col; g.shadowColor = 'rgba(28,30,60,.10)'; g.shadowBlur = 54; g.shadowOffsetY = 22; rr(g, x, y, w, h, r); g.fill(); g.shadowColor = 'rgba(28,30,60,.10)'; g.shadowBlur = 6; g.shadowOffsetY = 2; g.fill(); g.restore(); };
const chev = (g: G, x: number, y: number, s: number, d = 1) => { g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - s * .5 * d, y - s); g.lineTo(x + s * .5 * d, y); g.lineTo(x - s * .5 * d, y + s); g.stroke(); };

/* ---- 三张示意卡：照着各自的界面重画，字放大到看得清 ---- */
type Demo = { h: number; draw(g: G, y: number, k: number): void };
/** Adaptiq：老师划掉一句，补上一句，点确认 */
const edit = (L: Look): Demo => ({ h: 596, draw(g, y, k) {
  card(g, X0, y, CW, 596, 44, '#fff'); const x = X0 + 48, a = seg(k, .15, .5), b = seg(k, .42, .72), ok = seg(k, .74, .9); g.font = `600 36px ${SYS}`; g.fillStyle = INK; g.fillText('本期小结', x, y + 84);
  g.textAlign = 'right'; g.font = `500 32px ${SYS}`; g.globalAlpha *= 1 - ok; g.fillStyle = '#c0711a'; g.fillText('AI 草稿', X1 - 48, y + 84); g.globalAlpha = 1; g.save(); g.globalAlpha = ok; g.fillStyle = '#0f8a5f'; g.fillText('老师已确认', X1 - 48, y + 84); g.restore(); g.textAlign = 'left';
  const line = (s: string, t: number, on: number, add: boolean) => { g.font = `${add ? 500 : 400} 42px ${SYS}`; const w = g.measureText(s).width; if (add) { g.save(); g.fillStyle = '#dcf5e8'; rr(g, x - 10, t - 47, (w + 20) * on, 66, 12); g.fill(); g.beginPath(); g.rect(x - 10, t - 60, (w + 20) * on, 90); g.clip(); g.fillStyle = '#0c6b4a'; g.fillText(s, x, t); g.restore(); } else { g.fillStyle = `rgba(23,24,28,${lerp(.92, .40, on)})`; g.fillText(s, x, t); if (on > 0) { g.strokeStyle = '#d0493c'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, t - 14); g.lineTo(x + w * on, t - 14); g.stroke(); } } };
  line('已经完全掌握主旨题的', y + 176, seg(a, 0, .6), false); line('解题方法。', y + 242, seg(a, .6, 1), false); line('主旨题已能独立找到', y + 326, seg(b, 0, .5), true); line('中心句。', y + 394, seg(b, .5, 1), true);
  const press = 1 - .03 * Math.sin(Math.PI * seg(k, .7, .86)); g.save(); g.translate(W / 2, y + 506); g.scale(press, press); g.fillStyle = L.c; rr(g, -(CW - 96) / 2, -44, CW - 96, 88, 26); g.fill(); g.fillStyle = '#fff'; g.font = `600 36px ${SYS}`; g.textAlign = 'center'; g.fillText('确认并发布', 0, 13); g.restore(); } });
/** Athena：Discord 上回一句，图谱上那颗星亮起来 */
const orbit = (still: HTMLImageElement): Demo => ({ h: 640, draw(g, y, k) {
  card(g, X0, y, CW, 640, 44, '#f1eee3'); const q = still.naturalWidth / 1920, z = 1.32, cx = 989, cy = 776, px = X0 + CW * .5, py = y + 205; g.save(); rr(g, X0, y, CW, 640, 44); g.clip(); g.imageSmoothingQuality = 'high'; /* 只取星图那一片，右下的另一扇窗不要 */ const ix = (v: number) => px + (v - cx) * z, iy = (v: number) => py + (v - cy) * z; g.beginPath(); g.moveTo(ix(640), iy(600)); g.lineTo(ix(1290), iy(600)); g.lineTo(ix(1290), iy(826)); g.lineTo(ix(1050), iy(826)); g.lineTo(ix(1050), iy(910)); g.lineTo(ix(640), iy(910)); g.clip(); g.drawImage(still, 640 * q, 600 * q, 650 * q, 312 * q, ix(640), iy(600), 650 * z, 312 * z);
  for (const [a, b, l, w] of [[770, 824, 1040, 260], [852, 908, 640, 410]]) { const f = g.createLinearGradient(0, iy(a), 0, iy(b)); f.addColorStop(0, 'rgba(241,238,227,0)'); f.addColorStop(1, '#f1eee3'); g.fillStyle = f; g.fillRect(ix(l), iy(a), w * z, (b - a + 4) * z); } g.restore();
  const hit = seg(k, .58, .82); if (hit > 0) { g.save(); g.strokeStyle = '#c2412d'; g.lineWidth = 6; g.globalAlpha = hit; g.beginPath(); g.arc(px, py - 1, lerp(96, 68, hit), 0, 7); g.stroke(); g.fillStyle = '#c2412d'; rr(g, px - 104, y + 296, 208, 60, 30); g.fill(); g.fillStyle = '#fff'; g.font = `600 32px ${SYS}`; g.textAlign = 'center'; g.fillText('法务卡住了', px, y + 337); g.restore(); }
  const s = seg(k, .12, .4); if (s > 0) { const h = 214, t = y + 390 + 30 * (1 - s) ** 3; g.save(); g.globalAlpha = s; card(g, X0 + 36, t, CW - 72, h, 34, '#12243b'); g.fillStyle = 'rgba(255,255,255,.66)'; g.font = `500 30px ${SYS}`; g.fillText('Discord', X0 + 76, t + 60); g.fillStyle = '#fff'; g.font = `400 42px "EB Garamond", serif`; g.fillText('“Runbook’s done, but legal', X0 + 76, t + 118); g.fillText('never got back to me — blocked.”', X0 + 76, t + 170); g.restore(); } } });
/** Akeso：一天的精力，难的事落在最高处 */
const curve = (): Demo => ({ h: 640, draw(g, y, k) {
  const bg = g.createLinearGradient(0, y, 0, y + 640); bg.addColorStop(0, '#58b768'); bg.addColorStop(1, '#3f9f54'); card(g, X0, y, CW, 640, 44, bg); g.fillStyle = INK; g.font = `800 168px ${SYS}`; g.fillText('80', X0 + 44, y + 190); { const w = g.measureText('80').width; g.font = `600 38px ${SYS}`; g.fillText('今天的精力', X0 + 66 + w, y + 184); }
  const x = (h: number) => X0 + 44 + (CW - 88) * (h - 7) / 14, e = (h: number) => .34 + .62 * Math.exp(-(((h - 11) / 2.1) ** 2)) - .20 * Math.exp(-(((h - 15) / 1.3) ** 2)) + .24 * Math.exp(-(((h - 18) / 1.7) ** 2)), v = (h: number) => y + 520 - 190 * e(h), to = 7 + 14 * seg(k, .14, .75), base = y + 540;
  const zone = (a: number, b: number, col: string, o: number) => { if (o <= 0) return; g.save(); g.globalAlpha = o; g.beginPath(); g.moveTo(x(a), base); for (let h = a; h <= b + .01; h += .1) g.lineTo(x(h), v(h)); g.lineTo(x(b), base); g.closePath(); g.fillStyle = col; g.fill(); g.restore(); }; zone(7, to, 'rgba(255,255,255,.16)', 1); zone(10, 12, '#cdf24a', seg(k, .5, .75)); zone(14, 16, 'rgba(23,24,28,.26)', seg(k, .6, .85));
  g.strokeStyle = INK; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let h = 7; h <= to; h += .08) { if (h === 7) g.moveTo(x(h), v(h)); else g.lineTo(x(h), v(h)); } g.stroke();
  const t = seg(k, .7, 1); g.save(); g.globalAlpha = t; g.fillStyle = INK; g.textAlign = 'center'; g.font = `700 34px ${SYS}`; g.fillText('难的事', x(11), y + 596); g.fillText('轻松点', x(15), y + 596); g.restore(); } });

export const work = (i: number, still: HTMLImageElement, icon: (n: number) => HTMLCanvasElement) => {
  const p = PROJECTS[i], L = LOOK[p.id], C = COPY[p.id], c = canvas(W, H), g = c.getContext('2d')!, tex = texOf(c), m = canvas(8, 8).getContext('2d')!, items: Item[] = [], hits: Hit[] = [], live = p.links.find((l) => l.live)?.href;
  let y = TOP;
  const put = (h: number, draw: Item['draw']) => { items.push({ y, h, draw }); y += h; }, gap = (h: number) => { y += h; }, hit = (h: number, to: To, x0 = X0, x1 = X1, y0 = y) => { hits.push({ y: y0, h, x0, x1, to }); };
  const cutUp = (s: string, f: string, w: number) => { m.font = f; if (s.includes('\n')) return s.split('\n'); let q = wrap(m, s, w); /* 末行别只剩一两个字 */ for (let d = 24; d < 200 && q.length > 1 && q[q.length - 1].length < 5; d += 24) { const u = wrap(m, s, w - d); if (u.length > q.length) break; q = u; } return q.map((r) => r.trim()); };
  const para = (s: string, f: string, lh: number, col: string, w = CW) => { const q = cutUp(s, f, w), z = +(/(\d+)px/.exec(f)?.[1] ?? 40); put(q.length * lh, (u, t) => { u.font = f; u.fillStyle = col; q.forEach((r, n) => u.fillText(r, X0, t + (n + .5) * lh + z * .36)); }); };
  const tile = (u: G, n: number, x: number, t: number, z: number) => { u.save(); u.shadowColor = 'rgba(20,24,50,.22)'; u.shadowBlur = z * .16; u.shadowOffsetY = z * .05; u.fillStyle = '#fff'; rr(u, x, t, z, z, z * .23); u.fill(); u.restore(); u.save(); rr(u, x, t, z, z, z * .23); u.clip(); u.imageSmoothingQuality = 'high'; u.drawImage(icon(n), x, t, z, z); u.restore(); };
  const title = (z: number) => `${L.wt} ${z}px ${L.face}`, body = `400 39px ${SYS}`, serif = L.face === SERIF;

  /* 名片：图标、名字、奖项、打开 */ gap(56); if (live) hit(100, { go: live }, X1 - 176, X1, y + 26);
  put(152, (u, t) => { tile(u, i, X0, t, 152); u.fillStyle = INK; u.font = title(serif ? 74 : 62); u.fillText(p.title, X0 + 186, t + 72); u.font = `500 34px ${SYS}`; u.fillStyle = SOFT; u.fillText(p.honor, X0 + 187, t + 126); if (!live) return; u.fillStyle = L.c; rr(u, X1 - 160, t + 36, 160, 80, 40); u.fill(); u.fillStyle = '#fff'; u.font = `600 36px ${SYS}`; u.textAlign = 'center'; u.fillText('打开', X1 - 80, t + 89); u.textAlign = 'left'; });
  gap(62); para(C.say, title(serif ? 66 : 60), 86, INK); gap(24); para(C.body, body, 66, SOFT);
  /* 示意卡 */ gap(64); { const d = p.id === 'adaptiq' ? edit(L) : p.id === 'athena' ? orbit(still) : curve(); put(d.h, d.draw); items[items.length - 1].show = true; } gap(26); para('示意图，内容取自演示数据', `400 30px ${SYS}`, 44, 'rgba(23,24,28,.46)');
  /* 取舍：整张深色 */ gap(58); { const f = title(serif ? 60 : 52), a = cutUp(C.pick, f, CW - 104), b = cutUp(C.why, body, CW - 104), h = 60 + a.length * 74 + 26 + b.length * 64 + 58; put(h, (u, t) => { card(u, X0, t, CW, h, 44, L.deep); u.fillStyle = L.lime; u.font = f; a.forEach((r, n) => u.fillText(r, X0 + 52, t + 60 + (n + .5) * 74 + 20)); u.fillStyle = 'rgba(255,255,255,.80)'; u.font = body; b.forEach((r, n) => u.fillText(r, X0 + 52, t + 60 + a.length * 74 + 26 + (n + .5) * 64 + 14)); }); }
  /* 我做的部分 */ gap(84); para('我做的部分', title(serif ? 60 : 52), 74, INK); gap(18); para(C.mine, body, 66, SOFT); if (C.then) { gap(24); para(C.then, body, 66, SOFT); } gap(26); para(`${p.when}\u2002\u2002${p.stack.replaceAll(' · ', '、')}`, `400 32px ${SYS}`, 50, 'rgba(23,24,28,.46)');
  /* 去处：一组，点得开的都在这里 */ const rows: { t: string; to: To; out: boolean }[] = [...(p.posts ?? []).map((q) => ({ t: `读《${q.title}》`, to: { go: `#/garden/${q.id}` }, out: false })), ...p.links.filter((l) => l.href && !l.live && !/介绍页/.test(l.label)).map((l) => ({ t: l.label === 'Devpost 获奖页' ? '获奖页' : l.label, to: { go: l.href! }, out: true }))];
  if (rows.length) { gap(60); const R = 118, h = rows.length * R; rows.forEach((r, n) => hit(R, r.to, X0, X1, y + n * R)); put(h, (u, t) => { card(u, X0, t, CW, h, 40, '#fff'); rows.forEach((r, n) => { const v = t + n * R; if (n) { u.fillStyle = LINE; u.fillRect(X0 + 44, v, CW - 44, 2); } u.fillStyle = INK; u.font = `500 39px ${SYS}`; u.fillText(r.t, X0 + 44, v + 73); u.strokeStyle = 'rgba(23,24,28,.38)'; u.lineWidth = 5; if (r.out) { const x = X1 - 46, q = v + 59; u.lineCap = u.lineJoin = 'round'; u.beginPath(); u.moveTo(x - 20, q + 10); u.lineTo(x, q - 10); u.moveTo(x - 16, q - 10); u.lineTo(x, q - 10); u.lineTo(x, q + 6); u.stroke(); } else chev(u, X1 - 52, v + 59, 14); }); }); }
  /* 另外两件 */ gap(72); [1, 2].forEach((d) => { const n = (i + d) % PROJECTS.length, q = PROJECTS[n]; hit(160, { next: n }); put(160, (u, t) => { tile(u, n, X0, t + 20, 120); u.fillStyle = INK; u.font = `${LOOK[q.id].wt} ${LOOK[q.id].face === SERIF ? 54 : 46}px ${LOOK[q.id].face}`; u.fillText(q.title, X0 + 154, t + 74); u.fillStyle = SOFT; u.font = `400 34px ${SYS}`; u.fillText(q.honor, X0 + 155, t + 122); u.strokeStyle = 'rgba(23,24,28,.38)'; u.lineWidth = 5; chev(u, X1 - 12, t + 80, 15); }); }); gap(130);

  const full = y, max = full - H, seen = items.map(() => 0); let pos = 0, to = 0, bar = 0, dirty = true, quiet = 0, moved = false;
  /** 宋体分片下载，画布上的字得先叫它来 */ if (serif) void document.fonts.load(`500 60px ${SERIF}`, C.say + C.pick + '我做的部分' + p.title).then(() => { dirty = true; });
  const stars = Array.from({ length: 70 }, (_, n) => { const r = (k: number) => { const s = Math.sin((n + 1) * k) * 43758.5; return s - Math.floor(s); }; return [r(12.9) * W, r(78.2) * 1000, 1 + 2.2 * r(37.7) ** 3, .2 + .7 * r(93.9)]; });
  const film: Film = { at: [...L.at], r: L.r, from: L.from, cut: L.cut, top: TOP, dim: 0, rad: RAD };
  const lay = () => { /* 纸往上走，演示慢半拍跟着、往后退；往下拽过头，演示跟着放大 */ const up = Math.max(0, pos), z = pos < 0 ? 1 - pos / 1100 : 1 - Math.min(.08, up / 6000), [x, t, w, h] = L.at; film.at = [x + w * (1 - z) / 2, t - up * .30 + (pos < 0 ? -pos * .25 : 0), w * z, h * z]; film.r = L.r * z; film.top = TOP - pos; film.dim = clamp(up / TOP, 0, 1) * .38; };
  const draw = () => { lay(); g.globalAlpha = 1; g.textAlign = 'left'; const s = g.createLinearGradient(0, 0, W * .35, TOP + 120); s.addColorStop(0, L.sky[0]); s.addColorStop(1, L.sky[1]); g.fillStyle = s; g.fillRect(0, 0, W, H);
    if (film.top > -RAD) { if (serif) { g.fillStyle = '#fff'; for (const [x, t, r, a] of stars) { g.globalAlpha = a; g.beginPath(); g.arc(x, t - Math.max(0, pos) * .15, r, 0, 7); g.fill(); } g.globalAlpha = 1; } else { const [x, t, r] = p.id === 'adaptiq' ? [W * .9, 120, 620] : [W * .5, 520, 560], l = g.createRadialGradient(x, t, 0, x, t, r); l.addColorStop(0, 'rgba(255,255,255,.30)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, W, H); }
      { const [x, t, w, h] = film.at; g.save(); g.shadowColor = 'rgba(8,10,40,.42)'; g.shadowBlur = 80; g.shadowOffsetY = 34; g.fillStyle = '#222'; rr(g, x, t, w, h, film.r); g.fill(); g.restore(); } if (film.dim) { g.fillStyle = `rgba(0,0,0,${film.dim})`; g.fillRect(0, 0, W, H); } }
    /* 纸 */ g.save(); g.shadowColor = 'rgba(8,10,40,.26)'; g.shadowBlur = 50; g.shadowOffsetY = -8; g.fillStyle = L.sheet; rr(g, 0, Math.max(-RAD, film.top), W, H + RAD * 2, RAD); g.fill(); g.restore();
    items.forEach((it, n) => { const t = it.y - pos, k = seen[n]; if (t > H + 60 || t + it.h < 60 || k <= 0) return; g.save(); g.globalAlpha = seg(k, 0, it.show ? .1 : .3); it.draw(g, t + 34 * (1 - Math.min(1, k * (it.show ? 9 : 2.2))) ** 3, k); g.restore(); });
    /* 页头：名片滑过去，名字收到正中 */ const o = seg(pos, TOP - 70, TOP + 60), d = seg(film.top, 250, 110); if (o > 0) { g.globalAlpha = o; g.fillStyle = L.sheet; g.fillRect(0, 0, W, BAR - 6); g.fillStyle = LINE; g.fillRect(0, BAR - 6, W, 2); g.textAlign = 'center'; g.font = title(serif ? 50 : 42); g.fillStyle = INK; g.fillText(p.title, W / 2, 178 + 14 * (1 - o)); g.textAlign = 'left'; g.globalAlpha = 1; }
    /* 返回 */ g.fillStyle = d > .5 ? 'rgba(23,24,28,.07)' : i === 2 ? 'rgba(23,24,28,.12)' : 'rgba(255,255,255,.20)'; g.beginPath(); g.arc(92, 164, 40, 0, 7); g.fill(); g.strokeStyle = d > .5 || i === 2 ? INK : '#fff'; g.lineWidth = 6; chev(g, 89, 164, 16, -1);
    { /* 页脚化开一点，横条底下不压字 */ const f = g.createLinearGradient(0, H - 84, 0, H - 22); f.addColorStop(0, `${L.sheet}00`); f.addColorStop(1, `${L.sheet}f2`); g.fillStyle = f; g.fillRect(0, H - 84, W, 84); }
    if (bar > .01) { const h = Math.max(90, (H - 420) * H / full), t = 260 + (H - 420 - h) * clamp(pos / max, 0, 1); g.fillStyle = `rgba(23,24,28,${.28 * bar})`; rr(g, W - 14, t, 6, h, 3); g.fill(); }
    tex.needsUpdate = true; };
  lay();
  return {
    tex, film, open() { pos = to = 0; bar = 0; moved = false; seen.fill(0); dirty = true; lay(); }, /** 到头了还拽，跟着走一点，松手弹回来 */ scroll(d: number) { const n = to + d; to = n < 0 ? Math.max(-150, to + d * .32) : n > max ? Math.min(max + 110, to + d * .32) : n; quiet = 0; moved = true; }, /** 演示还看得见 */ seen: () => film.top > 260, /** 状态栏的字：0 白，1 黑 */ ink: () => (i === 2 ? 1 : seg(film.top, 120, 40)),
    at(x: number, q: number): To | null { if (q < (pos > TOP - 40 ? BAR : film.top)) return null; const t = q + pos; return hits.find((h) => t >= h.y && t < h.y + h.h && x > h.x0 - 16 && x < h.x1 + 16)?.to ?? null; },
    frame(dt: number, calm: boolean) { quiet += dt; if (quiet > .09) to = clamp(to, 0, max); if (pos !== to) { pos = calm ? to : damp(pos, to, to === 0 || to === max ? 11 : 15, dt); if (Math.abs(pos - to) < .4) pos = to; dirty = true; } const b = quiet < .9 && moved ? 1 : 0; if (bar !== b) { bar = Math.abs(bar - b) < .02 ? b : damp(bar, b, 9, dt); dirty = true; }
      items.forEach((it, n) => { if (seen[n] >= 1 || it.y - pos > H - Math.min(120, it.h * .4)) return; if (!moved && n && seen[n - 1] < .12) return; const lid = it.show && it.y + it.h * .62 > pos + H ? .11 : 1; if (seen[n] >= lid && !calm) return; seen[n] = calm || it.y + it.h < pos ? 1 : Math.min(lid, seen[n] + dt / (it.show ? 2.6 : .7)); dirty = true; }); if (dirty) { dirty = false; draw(); } },
  };
};
