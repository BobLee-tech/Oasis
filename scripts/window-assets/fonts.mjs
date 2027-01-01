// 首页坐定之前要用的字，按字体各合成一个小文件，不必为几百个字去下上百片切片（原来约 11 MB，现在不到 1 MB）。
//   这一步在真页面上记下「坐定之前画了哪些字、用哪个字体」，写到 fonts.json；再由 fonts.py 从切片里挑字合并，
//   生成 src/dev/train/fonts/*.woff2 与 early.css。别的字（文章正文等）照旧走切片。
//   信、小书、报纸的字改了要重跑，不跑也不会错字，只是那几个字回到切片、慢一点：
//     node scripts/window-assets/fonts.mjs [地址] [playwright-core 所在的 node_modules]
//     python3 scripts/window-assets/fonts.py（要 pip install fonttools brotli）
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [, , base = 'http://localhost:5182', mods = process.cwd() + '/node_modules'] = process.argv;
const { chromium } = createRequire(resolve(mods) + '/')('playwright-core');
const glyphs = Object.fromEntries([...readFileSync(resolve(import.meta.dirname, '../../src/dev/train/almanac.ts'), 'utf8').split('GLYPHS =')[1].matchAll(/(song|fang): '([^']+)'/g)].map((m) => [m[1], m[2]]));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] }), out = {};
for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const p = await b.newPage({ viewport });
  await p.addInitScript(() => {
    const seen = window.__seen = new Map(), note = (font, text) => { if (window.__stop) return; let s = seen.get(font); if (!s) seen.set(font, s = new Set()); for (const c of String(text)) s.add(c); };
    for (const k of ['fillText', 'strokeText', 'measureText']) for (const C of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) { const f = C.prototype[k]; C.prototype[k] = function (t, ...a) { note(this.font, t); return f.call(this, t, ...a); }; }
    const load = FontFaceSet.prototype.load; FontFaceSet.prototype.load = function (f, t = ' ') { note(f, t); return load.call(this, f, t); };
    const id = setInterval(() => { if (document.querySelector('.train[data-ready]')) { window.__stop = true; clearInterval(id); } }, 5);
  });
  await p.goto(base + '/'); await p.waitForFunction(() => window.__stop, null, { timeout: 60000 });
  const got = await p.evaluate((glyphs) => {
    /* 页面上写着的字（给键盘和读屏用的那些）也算 */ for (const e of document.querySelectorAll('.train *')) { const t = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(''); if (!t.trim() || /^(STYLE|SCRIPT)$/.test(e.tagName)) continue; const f = getComputedStyle(e), k = `${f.fontStyle} ${f.fontWeight} 10px ${f.fontFamily}`; let s = window.__seen.get(k); if (!s) window.__seen.set(k, s = new Set()); for (const c of t) s.add(c); }
    const faces = []; const walk = (rs, at) => { for (const r of rs) { if (r instanceof CSSFontFaceRule) { const g = (k) => r.style.getPropertyValue(k), u = [...g('src').matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1]).find((x) => /woff2/.test(x)); if (!u || /early-/.test(u)) continue; faces.push({ fam: g('font-family').replace(/["']/g, ''), w: +(g('font-weight') || 400) || 400, st: g('font-style') || 'normal', u: new URL(u, at).pathname, r: (g('unicode-range') || 'U+0-10FFFF').split(',').map((x) => x.trim().slice(2).split('-').map((h) => parseInt(h, 16))).map(([a, z]) => [a, z ?? a]) }); } else if (r.cssRules) walk(r.cssRules, at); } };
    for (const s of document.styleSheets) { try { walk(s.cssRules, s.href ?? location.href); } catch { /* 别处的样式表 */ } }
    /* 杯子上的日历天天换字：一年里会用到的都带上 */ window.__seen.set('600 11px "Noto Serif SC"', new Set(glyphs.song)); window.__seen.set('400 11px "Zhuque Fangsong"', new Set(glyphs.fang));
    const pick = {}; const x = document.createElement('canvas').getContext('2d');
    for (const [font, chars] of window.__seen) { x.font = '10px serif'; x.font = font; const el = document.createElement('i'); el.style.font = font; const fams = el.style.fontFamily.split(',').map((f) => f.trim().replace(/["']/g, '')).map((f) => ({ 'Early Zhuque': 'Zhuque Fangsong', 'Early Mang': 'Zhi Mang Xing', 'Early Song': 'Noto Serif SC', 'Early Kai': 'LXGW WenKai Screen' })[f] ?? f), w = +el.style.fontWeight || (el.style.fontWeight === 'bold' ? 700 : 400), it = el.style.fontStyle || 'normal';
      for (const c of chars) { const n = c.codePointAt(0); for (const f of fams) { const all = faces.filter((q) => q.fam === f && q.r.some(([a, z]) => n >= a && n <= z)); if (!all.length) continue; const st = all.filter((q) => q.st === it), pool = st.length ? st : all, best = pool.reduce((a, q) => (Math.abs(q.w - w) < Math.abs(a.w - w) ? q : a)); const k = `${f}|${best.w}|${best.st}`; ((pick[k] ??= {})[best.u] ??= []).push(n); break; } } }
    return pick; }, glyphs);
  for (const [k, us] of Object.entries(got)) for (const [u, ns] of Object.entries(us)) { const s = ((out[k] ??= {})[u] ??= new Set()); ns.forEach((n) => s.add(n)); }
  await p.close();
}
await b.close();
writeFileSync(resolve(import.meta.dirname, 'fonts.json'), JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, us]) => [k, Object.fromEntries(Object.entries(us).map(([u, s]) => [u, [...s].sort((a, z) => a - z)]))]))));
for (const [k, us] of Object.entries(out)) console.log(k, Object.keys(us).length, '片', Object.values(us).reduce((a, s) => a + s.size, 0), '字');
