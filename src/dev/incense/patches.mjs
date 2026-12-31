// 沉香要动 src/dev/train 的哪几处。试看页在内存里改（vite.config.ts），并入时写回文件（merge.mjs），两边用同一份，所以看到的就是并进去的。
// 每条是 [原文, 改成]；原文必须正好出现一次，对不上就报错，不会悄悄改坏。
export const CABIN = '/docs/incense/cabin/';
export const PATCH = {
  'place.ts': [['  card: { x: -.262, z: -.706 },', '  card: { x: -.262, z: -.706 },\n  /** 香炉，与 blender/incense.py 的 AT 一致 */ incense: { x: -.168, z: -.640 },']],
  'world.ts': [
    ["import { teacup } from './cup';", "import { teacup } from './cup';\nimport { incense } from '../incense/incense';"],
    ["| 'card' | 'phone'; export type Hit = ", "| 'card' | 'phone' | 'incense'; export type Hit = 'incense' | "],
    ["pack(CAB + 'desk', true)])", "pack(CAB + 'desk', true), pack(CAB + 'incense')])"],
    ['const [cab, girl, room, near, table, props, desk] =', 'const [cab, girl, room, near, table, props, desk, inc0] ='],
    ['= { room, near, table, props };', '= { room, near, table, props, incense: inc0 };'],
    ['enamel: [.12, 0] };', 'enamel: [.12, 0], ibronze: [.52, 1], ialoes: [.62, 0] };'],
    ['sc.add(steam); const tg = tag();', 'sc.add(steam); /* 一炉沉香 */ const inc = incense(cab.scene); sc.add(inc.root); const tg = tag();'],
    ["shell('tea', [-.258, .785, -.518], [.135, .09, .135])", "shell('tea', [-.258, .785, -.518], [.135, .09, .135]), shell('incense', [PLACE.incense.x, .790, PLACE.incense.z], [.074, .11, .074])"],
    ["tea: { p: V(-.181, .872, -.280), t: V(-.2435, .7835, -.4735), f: 28, k: .05 },", "tea: { p: V(-.181, .872, -.280), t: V(-.2435, .7835, -.4735), f: 28, k: .05 }, incense: { p: V(-.085, .945, -.262), t: V(-.186, .820, -.632), f: 31, k: .035 },"],
    ["tea: [-.258, .79, -.518, .095], paper:", "tea: [-.258, .79, -.518, .095], incense: [PLACE.incense.x, .785, PLACE.incense.z, .070], paper:"],
    ["'phone', 'tea', 'music'];", "'phone', 'tea', 'incense', 'music'];"],
    ["s === 'card' ? PLACE.card : PLACE.tea", "s === 'card' ? PLACE.card : s === 'incense' ? PLACE.incense : PLACE.tea"],
    ['tg.frame(st.t, st.run);', 'tg.frame(st.t, st.run); inc.frame(dt, cam, { t: st.t, run: st.run, speed: st.speed, tun: st.tun, burst: st.burst, mx: st.mx, my: st.my });'],
    ['return { st, sc, gr, bk, le, tg,', 'return { st, sc, inc, gr, bk, le, tg,'],
  ],
  'main.tsx': [
    ["else if (h === 'tea' || h === 'window'", "else if (h === 'tea' || h === 'incense' || h === 'window'"],
    ["if (s === 'tea') { go('home'); return; }", "if (s === 'tea' || s === 'incense') { go('home'); return; }"],
    ["if (live.current.spot === 'tea') { away(true)", "if (live.current.spot === 'tea' || live.current.spot === 'incense') { away(true)"],
    ["solo = spot === 'window' || spot === 'tea' ||", "solo = spot === 'window' || spot === 'tea' || spot === 'incense' ||"],
    ["<button onClick={() => go('tea')}>茶</button>", "<button onClick={() => go('tea')}>茶</button><button onClick={() => go('incense')}>香</button>"],
    ["{spot === 'tea' && <div className=\"say\" aria-live=\"polite\">{today}</div>}", "{spot === 'tea' && <div className=\"say\" aria-live=\"polite\">{today}</div>}{spot === 'incense' && <div className=\"say\" aria-live=\"polite\">一支沉香，正慢慢地烧着。</div>}"],
    ["{spot === 'tea' || spot === 'phone' ? null", "{spot === 'tea' || spot === 'incense' || spot === 'phone' ? null"],
  ],
};
export const apply = (name, text) => { for (const [a, b] of PATCH[name] ?? []) { if (text.includes(b)) continue; const n = text.split(a).length - 1; if (n !== 1) throw new Error(`沉香：${name} 里「${a.slice(0, 60)}」出现了 ${n} 次`); text = text.replace(a, () => b); } return text; };
export const cab = (text, to) => { if (!/const CAB = '[^']+'/.test(text)) throw new Error('沉香：找不到 CAB'); return text.replace(/const CAB = '[^']+'/, `const CAB = '${to}'`); };
