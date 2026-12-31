// 风要动现成代码的哪几处。试看页在内存里改（vite.config.ts），并入时写回文件（merge.mjs），两边用同一份。
// 每条是 [原文, 改成]；原文必须正好出现一次，对不上就报错。键是 src/dev 底下的路径。
export const PATCH = {
  'train/cabin.ts': [
    ['uClose: { value: new T.Vector4(0, -9, 0, 0) } };', "uClose: { value: new T.Vector4(0, -9, 0, 0) }, /** 读诗时周围静下来几成 */ uHush: { value: 0 } };"],
    ['uniform float uTime, uRun, uDap, uCueR;', 'uniform float uTime, uRun, uDap, uCueR, uHush;'],
    ['1. - uClose.w * (1. - k) * .34)', '1. - uClose.w * (1. - k) * (.34 + .24 * uHush))'],
  ],
  'train/paper.ts': [
    ['fog: number; cloud: number }', 'fog: number; cloud: number; /** 风掀起纸角几成 */ corner?: number }'],
    ["drawn = '', sagW = 0,", "drawn = '', sagW = 0, curl = 0,"],
    [': 0); };\n  const shape', ": 0) + (curl > .002 && s < 0 ? curl * .0085 * Math.max(0, (x / W + .5) * .62 + (-s / H) * .62 - .66) ** 2 / .3364 : 0); };\n  const shape"],
    ['k = [phi, sagW, vphi]', 'k = [phi, sagW, vphi, curl]'],
    ['sagW = m; shape();', 'sagW = m; curl = o < .02 ? air?.corner ?? 0 : curl * .8; shape();'],
  ],
  'train/world.ts': [
    ["import { incense } from '../incense/incense';", "import { incense } from '../incense/incense';\nimport { breeze } from '../breeze/breeze';"],
    ["export type Hit = 'incense' | ", "export type Hit = 'flower' | 'incense' | "],
    ['uniforms: { ...shared, uHot: hot }', 'uniforms: { ...shared, uHot: hot, uLean: { value: 0 } }'],
    ['uniform float uHot; ${COMMON}', 'uniform float uHot, uLean; ${COMMON}'],
    ['u.x += (vn(u.y * 3. - uTime * .55)', 'u.x -= uLean * u.y * u.y; u.x += (vn(u.y * 3. - uTime * .55)'],
    ['sc.add(nv.root, nv.shade);', 'sc.add(nv.root, nv.shade); /* 一阵风 */ const bz = breeze(cab.scene, bloom, pp, nv, matchMedia(\'(prefers-reduced-motion: reduce)\').matches); sc.add(bz.root); const bw = new T.Vector2(); /* 她的小书也吹这一阵 */ Object.assign(nv, { wind: () => bz.book });'],
    ['shared.uDap.value = .55;', 'shared.uDap.value = .55 * (1 - .75 * bz.hush);'],
    ['st.lampV * lampG * (1 +', 'st.lampV * lampG * (1 - .42 * Math.sin(Math.PI * Math.min(1, bz.lamp * 1.02)) ** 2) * (1 +'],
    ['rain: st.wet, speed', 'rain: st.wet + (st.wet > WET ? bz.rain : 0), speed'],
    ["st.spot === 'phone' ? .06 : .22; glide", "st.spot === 'phone' ? .06 : .22 * (1 - .75 * bz.hush); glide"],
    ['pp.frame(dt, cam, st.t,', "bz.frame(dt, cam, { t: st.t, run: st.run, tun: st.tun, burst: st.burst, spot: st.spot, mx: st.mx, my: st.my, open: st.open, wind: own.uWi.value, mail: st.spot === 'letter' && le.selected() >= 0 }); (steam.material as T.ShaderMaterial).uniforms.uLean.value = bz.steam; { const n = bz.flowers.news(); if (n) nai.cue(n); } pp.frame(dt, cam, st.t,"],
    ['st.sx, st.sy, st); kp.frame', 'st.sx, st.sy, { open: st.open, tun: st.tun, tod: st.tod, wet: st.wet, snow: st.snow, fog: st.fog, cloud: st.cloud, corner: bz.corner }); kp.frame'],
    ['mx: st.mx, my: st.my }); steam.rotation', "mx: st.mx, my: st.my, wind: bz.at(PLACE.incense.x, PLACE.incense.z, bw), hush: bz.hush, near: st.spot === 'incense' }); steam.rotation"],
    ['life(dt);\n    /* 画 */', 'life(dt); /* 同一阵风走到她的发梢 */ bz.at(head.matrixWorld.elements[12], head.matrixWorld.elements[14], bw); sway.uSwL.value.x += bw.x * .20; sway.uSwL.value.z += bw.y * .20;\n    /* 画 */'],
    ["if (h?.object.userData.hit === 'tea' && kp.over", "if (st.spot === 'home' && (!h || /window|music|incense|lamp/.test(h.object.userData.hit)) && bz.flowers.under(ray.ray) >= 0) return 'flower'; if (h?.object.userData.hit === 'tea' && kp.over"],
    ['return { st, sc, inc,', 'return { st, sc, bz, /** 碰了碰花 */ flick(x: number, y: number) { const p = bz.flowers.flick(aim(x, y)); if (p) nai.cue(p); }, inc,'],
  ],
  'train/main.tsx': [
    ["else if (h === 'novel') w.nudgeBook();", "else if (h === 'novel') w.nudgeBook(); else if (h === 'flower') w.flick(e.clientX, e.clientY);"],
    ["h && h !== 'novel' && live.current.spot === 'home'", "h && h !== 'novel' && h !== 'flower' && live.current.spot === 'home'"],
  ],
  'incense/incense.ts': [
    ['mx: number; my: number; };', 'mx: number; my: number; /** 车厢里此刻的风（breeze.ts），香炉这儿的 */ wind: T.Vector2; /** 读诗时静下来几成 */ hush: number; /** 你正凑近看它 */ near: boolean; };'],
    ['lit ? 1 : 0, lit ? 1.6 : .7, dt)', 'lit ? (a.near ? 1.45 : 1) : 0, lit ? 1.6 : .7, dt)'],
    [' const slow = calm ? .35 : 1, dT = dt > 0 ? (a.tun - tun0) / dt : 0; tun0 = a.tun; gust.x = T.MathUtils.damp(gust.x, clamp(-dT * .05, -.06, .06) + a.burst * .02, 3, dt); const wx = -.0035 + (Math.sin(a.t * .23) + .6 * Math.sin(a.t * .41 + 2)) * .0050 * slow + gust.x + kick * .006 * Math.sin(a.t * 26), wz = Math.sin(a.t * .19 + 1) * .0035 * slow + gust.x * .3;', ' const slow = (calm ? .35 : 1) * (1 - a.hush), wx = a.wind.x + kick * .006 * slow * Math.sin(a.t * 26), wz = a.wind.y + Math.sin(a.t * .19 + 1) * .0035 * slow;'],
    ['was = 0, tun0 = 0, mx0', 'was = 0, mx0'],
    ['const gust = new T.Vector2(), hand', 'const hand'],
    ['.85 + .3 * Math.sin(a.t * .13), hand.v.lengthSq() > 1e-5 ? hand : null)', '(.85 + .3 * Math.sin(a.t * .13)) * (1 - .88 * a.hush), hand)'],
    ['vz += hand.v.z * f; }', 'vz += hand.v.z * f; /* 手指挡在中间，烟从两边绕过去，过了再合上 */ const r2 = dx * dx + dy * dy, g = Math.exp(-r2 / .00016) * a * .11, r = Math.sqrt(r2) + 1e-5; vx += dx / r * g; vy += Math.abs(dy) / r * g * .3; }'],
  ],
};
export const apply = (name, text, list = PATCH[name] ?? []) => { for (const [a, b] of list) { if (text.includes(b)) continue; const n = text.split(a).length - 1; if (n !== 1) throw new Error(`风：${name} 里「${a.slice(0, 60)}」出现了 ${n} 次`); text = text.replace(a, () => b); } return text; };
