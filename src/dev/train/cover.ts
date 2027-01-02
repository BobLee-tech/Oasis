// 书的封皮：一整张布面从封底绕过书脊到封面，合着、掀开、摊平都是这一张在动。
import * as T from 'three';
import { loose } from './cabin';
import { lean } from '../swift/pocket';

/** 纸板厚、合着时书页的厚、封皮比书页多出来的边 */
export const BOARD = .003, BLOCK = .0225, OVER = .0048;
/** 掀封面绕的轴有多高；书脊往外鼓多少 */
export const AXIS = BOARD + BLOCK / 2, BULGE = .42;
const SPINE = .034;

const draw = (W: number, H: number) => {
  const L = 2 * W + SPINE, px = 2048 / L, w = 2048, h = Math.round(H * px), mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; }, [a, g] = mk(), [b, f] = mk(), x0 = (W + SPINE) * px, fw = W * px;
  g.fillStyle = '#3b5667'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i += 1) { const x = Math.random() * w, y = Math.random() * h, r = 60 + Math.random() * 220, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, Math.random() < .5 ? 'rgba(18,34,50,.10)' : 'rgba(120,160,178,.07)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  /* 书槽：封面与书脊之间压下去的一道 */ for (const [x, d] of [[x0 + .0065 * px, 1], [W * px - .0065 * px, -1]] as const) { const q = g.createLinearGradient(x - 20, 0, x + 20, 0); q.addColorStop(0, 'rgba(8,18,30,0)'); q.addColorStop(.5 - d * .12, 'rgba(8,18,30,.50)'); q.addColorStop(.5 + d * .22, 'rgba(170,205,220,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - 20, 0, 40, h); }
  /* 四边磨得发白 */ for (const x of [x0, 0]) { g.strokeStyle = 'rgba(190,212,220,.13)'; g.lineWidth = 7; g.strokeRect(x + 2, 2, fw - 4, h - 4); }
  /* 烫金：一扇车窗，窗里半轮日头和水 */ f.fillStyle = '#000'; f.fillRect(0, 0, w, h); f.strokeStyle = f.fillStyle = '#fff'; f.lineCap = 'round'; const cx = x0 + fw * .52, ww = fw * .50, wh = ww * 1.16, wx = cx - ww / 2, wy = h * .20, hz = wy + wh * .60; f.lineWidth = 5; f.beginPath(); f.roundRect(wx, wy, ww, wh, 62); f.stroke(); f.lineWidth = 2.2; f.beginPath(); f.roundRect(wx + 15, wy + 15, ww - 30, wh - 30, 49); f.stroke();
  f.save(); f.beginPath(); f.roundRect(wx + 15, wy + 15, ww - 30, wh - 30, 49); f.clip(); f.lineWidth = 3; f.beginPath(); f.arc(cx + ww * .10, hz, ww * .165, Math.PI, 0); f.stroke(); f.beginPath(); f.moveTo(wx, hz); f.lineTo(wx + ww, hz); f.stroke(); f.lineWidth = 2.4; f.beginPath(); f.moveTo(wx, hz - 34); f.bezierCurveTo(wx + ww * .14, hz - 74, wx + ww * .26, hz - 46, wx + ww * .42, hz); f.stroke();
  for (let i = 0; i < 7; i += 1) { const y = hz + 22 + i * i * 3.0 + i * 13, l = ww * (.17 + .028 * i) * (i % 2 ? .72 : 1), o = cx + ww * .10 + (i % 2 ? -1 : 1) * ww * .035; f.lineWidth = 2.6; f.beginPath(); for (let k = 0; k <= 24; k += 1) f.lineTo(o - l + l * 2 * k / 24, y + Math.sin(k * .8 + i * 2) * 2.4); f.stroke(); } f.restore();
  f.textAlign = 'center'; f.font = '58px "EB Garamond", serif'; (f as unknown as { letterSpacing: string }).letterSpacing = '9px'; f.fillText('Oasis', cx + 4, h * .795);
  const sx = (W + SPINE / 2) * px; f.save(); f.translate(sx, h * .5); f.rotate(Math.PI / 2); f.textBaseline = 'middle'; f.font = '46px "EB Garamond", serif'; f.fillText('Oasis', 0, 2); f.restore(); for (const y of [.09, .105, .895, .91]) f.fillRect(W * px + 26, h * y, SPINE * px - 52, 3);
  return [a, b].map((c, i) => { const t = new T.CanvasTexture(lean(c)); t.colorSpace = i ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = 16; return t; });
};

export const jacket = (BW: number, BH: number, TOP: number) => {
  const W = BW + OVER, H = BH + OVER * 2, NA = 14, N = NA + 5, L = 2 * W + SPINE, root = new T.Group(), [map, foil] = draw(W, H);
  const cloth = loose({ map, rough: .78, uniforms: { uGold: { value: foil } }, decl: 'uniform sampler2D uGold;', alb: /* glsl */ `float gd = texture2D(uGold, vUv).r; { vec3 d = weave(vUv * vec2(${L.toFixed(4)}, ${H.toFixed(4)}), 1500.); al *= mix(d.z, 1., gd * .8); vec3 tx = normalize(dFdx(vP) * dFdy(vUv.y) - dFdy(vP) * dFdx(vUv.y) + 1e-9), ty = cross(n, tx); n = normalize(n + (tx * d.x + ty * d.y) * .8 * (1. - gd)); }`, frag: /* glsl */ `if (gd > .02) { vec3 r = reflect(-v, n), e = brassy(inside(vP, r, .30), r); c = mix(c, vec3(.98, .72, .40) * (e * 1.25 + li * .42), gd * .92); } { /* 夜里只剩一盏灯：布别沉成一块黑，烫金迎着灯亮起来 */ float lp = lampy(); c += uLamp * lp * (al * vec3(.10, .12, .15) * (1. - gd) + vec3(.34, .23, .11) * gd * (.45 + .55 * max(dot(n, ll / ld), 0.))); }` });
  /* 环衬：淡青的纸，印着一圈圈水纹；四边露出布面折进来的一条 */ const end = loose({ color: '#a9c0c0', rough: .92, alb: `{ vec2 q = vec2(min(vUv.x, 1. - vUv.x) * ${L.toFixed(4)}, vUv.y * ${H.toFixed(4)}); vec2 g = q / vec2(.026, .013); float rw = floor(g.y); g.x += mod(rw, 2.) * .5; vec2 c0 = vec2(fract(g.x) - .5, fract(g.y)); float d = length(c0 * vec2(1., .5)) * 2., aa = fwidth(d) * 4. + .02, l = abs(fract(d * 4.) - .5); al = mix(al, vec3(.80, .86, .83), smoothstep(.10 + aa, .10 - aa, l) * step(d, 1.) * .55); al *= .95 + .09 * v2(vP.xz * 900.); float eg = min(min(q.x, q.y), ${H.toFixed(4)} - q.y); al = mix(vec3(.040, .085, .125), al, smoothstep(.0056, .0062, eg)); }` });
  const strip = (n: number) => { const g = new T.BufferGeometry(), p = new T.BufferAttribute(new Float32Array(n * 6), 3), m = new T.BufferAttribute(new Float32Array(n * 6), 3), u = new T.BufferAttribute(new Float32Array(n * 4), 2), ix: number[] = []; p.setUsage(T.DynamicDrawUsage); m.setUsage(T.DynamicDrawUsage); for (let i = 0; i < n - 1; i += 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', p); g.setAttribute('normal', m); g.setAttribute('uv', u); g.setIndex(ix); return { g, p, m, u }; };
  const out = strip(N), inn = strip(N), top = strip(N), bot = strip(N), e0 = strip(2), e1 = strip(2), add = (s: ReturnType<typeof strip>, m: T.Material) => { const o = new T.Mesh(s.g, m); o.frustumCulled = false; root.add(o); }; [out, top, bot, e0, e1].forEach((s) => add(s, cloth)); add(inn, end);
  let was = -9; const pt: { x: number; y: number; nx: number; ny: number; u: number }[] = [];
  const pose = (fold: number) => { if (Math.abs(fold - was) < 1e-4) return; was = fold; pt.length = 0; const s = Math.sin(fold), c = Math.cos(fold), ax = (t: number) => -AXIS * Math.sin(t) * BULGE, ay = (t: number) => AXIS - AXIS * Math.cos(t);
    pt.push({ x: W, y: 0, nx: 0, ny: -1, u: 0 }, { x: .001, y: 0, nx: 0, ny: -1, u: W / L }); for (let i = 0; i <= NA; i += 1) { const t = fold * i / NA, l = Math.hypot(Math.sin(t), Math.cos(t) * BULGE) || 1; pt.push({ x: ax(t), y: ay(t), nx: -Math.sin(t) / l, ny: -Math.cos(t) * BULGE / l, u: (W + SPINE * i / NA) / L }); } const ex = ax(fold), ey = ay(fold); pt.push({ x: ex - c * .001, y: ey + s * .001, nx: -s, ny: -c, u: (W + SPINE) / L }, { x: ex - c * W, y: ey + s * W, nx: -s, ny: -c, u: 1 });
    pt.forEach((q, i) => { const a = i * 2, Y = TOP + .0004, ix = q.x - q.nx * BOARD, iy = q.y - q.ny * BOARD, set = (S: typeof out, k: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, v: number) => { S.p.setXYZ(k, x, Y + y, z); S.m.setXYZ(k, nx, ny, nz); S.u.setXY(k, q.u, v); };
      set(out, a, q.x, q.y, -H / 2, q.nx, q.ny, 0, 1); set(out, a + 1, q.x, q.y, H / 2, q.nx, q.ny, 0, 0); set(inn, a, ix, iy, -H / 2, -q.nx, -q.ny, 0, 1); set(inn, a + 1, ix, iy, H / 2, -q.nx, -q.ny, 0, 0); set(top, a, q.x, q.y, -H / 2, 0, 0, -1, .998); set(top, a + 1, ix, iy, -H / 2, 0, 0, -1, .990); set(bot, a, q.x, q.y, H / 2, 0, 0, 1, .002); set(bot, a + 1, ix, iy, H / 2, 0, 0, 1, .010);
      if (i === 0 || i === N - 1) { const S = i ? e1 : e0, nx = i ? -c : 1, ny = i ? s : 0; [[q.x, q.y, -H / 2, .99], [q.x, q.y, H / 2, .01], [ix, iy, -H / 2, .99], [ix, iy, H / 2, .01]].forEach(([x, y, z, v], k) => { set(S, k, x, y, z, nx, ny, 0, v); S.u.setX(k, i ? .998 : .002); }); } });
    [out, inn, top, bot, e0, e1].forEach((S) => { S.p.needsUpdate = S.m.needsUpdate = S.u.needsUpdate = true; }); };
  return { root, pose };
};
