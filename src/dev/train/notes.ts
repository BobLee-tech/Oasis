// 页边的铅笔字：读者留在这篇底下的话，接在文章最后一行后面；站主的回复用朱笔。放不下就续到下一页。
import type { Sheet } from './flow';
import { byHand, line, rows } from './type';
import type { PostResonance } from '../../hooks/usePostResonance';

const LEADISH = '#505058', RED = '#a8402f', X = 184, W = 650, Y0 = 236, Y1 = 1318;
export const withNotes = (g: CanvasRenderingContext2D, S: Sheet[], notes: PostResonance[]): Sheet[] => {
  if (!S.length) return S; const out = S.map((s) => ({ ...s, draw: [...s.draw], links: [...s.links] })); let cur = out[out.length - 1], y = Math.max(cur.end + 74, Y0);
  const room = (h: number) => { if (y + h <= Y1) return; cur = { draw: [], links: [], head: '', n: out.length + 1, of: 0, end: Y0 }; out.push(cur); y = Y0; };
  const text = (s: string, z: number, w: number) => byHand(() => rows(g, s.replace(/\s+/g, ' ').trim(), z, () => w, .02).map((l) => l.k.map((t) => t.t).join('')));
  notes.forEach((n, i) => {
    const z = 38, ld = 54, a = text(n.content, z, W), b = n.reply?.trim() ? text(n.reply, 37, W - 70) : [], h = a.length * ld + 48 + (b.length ? b.length * 52 + 12 : 0); room(Math.min(h, Y1 - Y0)); const y0 = y, tilt = Math.sin(i * 7.3 + n.content.length) * .010, px = Math.sin(i * 3.1) * 14;
    cur.draw.push((c) => byHand(() => { c.translate(X + px, y0); c.rotate(tilt); c.fillStyle = LEADISH; c.globalAlpha = .84; /* 铅笔：同一笔描两遍，错开一丝 */ a.forEach((l, j) => { line(c, l, 0, 38 + j * ld, z, { ls: .02 }); c.globalAlpha = .26; line(c, l, .9, 38.7 + j * ld, z, { ls: .02 }); c.globalAlpha = .84; }); c.globalAlpha = .78; line(c, n.author_name, W, 38 + a.length * ld - 6, 30, { align: 1, ls: .02, max: 420 }); c.globalAlpha = .9; c.fillStyle = RED; b.forEach((l, j) => line(c, l, 70, 38 + a.length * ld + 48 + j * 52, 37, { ls: .02 })); }));
    y += h + 42; cur.end = y - 42;
  });
  room(64); { const y0 = y, t = notes.length ? '你也写一句' : '在页边写一句'; cur.draw.push((c) => byHand(() => { c.fillStyle = RED; c.globalAlpha = .86; const w = line(c, t, X, y0 + 38, 36, { ls: .03 }); c.fillRect(X, y0 + 50, w, 1.6); })); cur.links.push({ x: X - 10, y: y0 - 8, w: 270, h: 72, href: '#note' }); cur.end = y0 + 64; }
  out.forEach((s) => { s.of = out.length; }); return out;
};
