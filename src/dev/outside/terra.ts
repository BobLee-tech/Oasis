// 窗外的地：一片真的地形，车从里面开过去。山、坡、田、河是一张网，高低由 hgt() 说；树、花、芒一株株种在各自的远近上（sow()），房子是立体的，云也各有高低远近。
// 种什么、种在哪儿全在显卡里按格子现算：走到哪儿算到哪儿，没有尽头，也没有哪一段会再来一遍。
// 坐标：X 沿着路，D 离窗多远，Y 离水面多高；眼睛在 Y 5.6 左右。land.ts 的 view() 先问这里（uTer），空着的地方才画天和水；水里的影子是同一片地倒过来再画一张（uMir）。
import { cutting } from './tunnel';
import * as T from 'three';
import { DRESS, FACE, GROUND, PLACES } from './places';
import { portalGF, portalGround, portalGV, portalPF, portalPlants, portalPV } from './portal';

type U = Record<string, { value: unknown }>;
const NOISE = /* glsl */ `
uniform float uSx; uniform vec3 uEye; uniform vec3 uKx; uniform float uFlip, uMt;
#define HU 4294967295.
float hq(ivec2 p, int s){ uint n = uint(p.x) * 1597334677u ^ uint(p.y) * 3812015801u ^ uint(s) * 2798796415u; n = (n ^ (n >> 15u)) * 2246822519u; n = (n ^ (n >> 13u)) * 3266489917u; return float(n ^ (n >> 16u)) / HU; }
vec4 rn(vec2 p, int s){ ivec2 i = ivec2(floor(p)); return vec4(hq(i, s), hq(i, s + 101), hq(i, s + 211), hq(i, s + 307)); }
float v1(float x, int s){ float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(hq(ivec2(int(i), 7), s), hq(ivec2(int(i) + 1, 7), s), f); }
float v2(vec2 p, int s){ vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); ivec2 q = ivec2(i); return mix(mix(hq(q, s), hq(q + ivec2(1, 0), s), f.x), mix(hq(q + ivec2(0, 1), s), hq(q + ivec2(1, 1), s), f.x), f.y); }
float vf(vec2 p, int s){ float a = .5, r = 0.; for (int i = 0; i < 4; i++) { r += a * v2(p, s + i); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return r; }
/** 山脊：一道道棱往下分叉 */
float rg(vec2 p, int s){ float a = .5, r = 0., w = 1.; for (int i = 0; i < 5; i++) { float n = 1. - abs(2. * v2(p, s + i) - 1.); n *= n; r += a * n * w; w = clamp(n * 1.6, 0., 1.); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 5.7; a *= .5; } return r; }
/** 这一段路上有没有它：L 米一换，g 占几成 */
float ch(float X, float L, int s, float g){ return smoothstep(1. - g - .12, 1. - g + .12, v1(X / L, s)); }
`.replace(/\/\*\*.*?\*\//g, '');
const UNI = 'uniform float uS, uT, uNight, uCloud, uWet, uSnow, uFog, uVeil, uJ, uEl, uPk, uSeed, uTilt, uRide, uEdge, uFest; uniform vec3 uZen, uMid, uHor, uSunC, uSunD, uAmb, uKey; uniform vec4 uPl, uPa, uPn, uSe, uFy, uSky; uniform mat4 uVP;\n';
const PUT = /* glsl */ `
// 岸线扫过来：和 land.ts 的水用同一条线。x 山 y 海
vec4 pl(float kx){ float a = smoothstep(-.06, .06, mix(-1.05, 1.25, uEdge) - kx); return mix(uPl, vec4(mix(uPa.x, uPn.x, smoothstep(.1, .9, uEdge)), mix(uPa.yzw, uPn.yzw, a)), uRide); }
vec4 clip(vec3 p){ vec3 w = vec3(p.x + uSx, p.y * uFlip - 4.4 - uTilt * p.z, uEye.z - p.z); vec4 c = uVP * vec4(w, 1.); c.z = c.w * (1. - 6. / max(p.z, 3.2)); return c; }
vec3 dirTo(vec3 p){ return normalize(vec3(p.x + uSx - uEye.x, p.y - 4.4 - uEye.y, -p.z)); }
float kxOf(vec2 p){ return (p.x + uSx - uEye.x) / p.y; }
float sd2(vec2 p){ return (1. - smoothstep(.40, .60, vf(p / vec2(230., 170.) + vec2(uT * .012, 0.), 901))) * (1. - smoothstep(.35, .75, uCloud)) * (1. - uNight); }
`;
const LIT = /* glsl */ `
#if WAY == 5
float hazeOf(float D){ return 1. - exp(-D * mix(.00065, .0034, uWet)); }
vec3 hazy(vec3 a, float D){ return a; }
vec3 airs(vec3 d){ vec3 h = mix(uHor * .55, mix(vec3(.150, .105, .175), vec3(.17, .125, .165), uWet), .62); return mix(h, h * .55 + uMid * .2, smoothstep(.02, .45, d.y)); }
#elif WAY == 6
float hazeOf(float D){ return (1. - exp(-max(D - 60., 0.) * .00017)) * .90; }
vec3 hazy(vec3 a, float D){ return a; }
vec3 airs(vec3 d){ float nt = smoothstep(.4, 1., uNight); return mix(uHor, uMid, mix(.35, .20, nt)) * mix(.97, 1.05, nt) + uSunC * pow(max(dot(normalize(vec3(d.x, abs(d.y), d.z)), uSunD), 0.), 5.) * .10; }
#elif WAY == 7
float hazeOf(float D){ return 1. - exp(-D * .0125); }
vec3 hazy(vec3 a, float D){ return a; }
vec3 airs(vec3 d){ float dy = 1. - uNight * .62; vec3 A = mix(vec3(.002, .014, .044), vec3(.002, .022, .062), dy), B = mix(vec3(.012, .070, .165), vec3(.010, .125, .235), dy), T0 = mix(vec3(.14, .32, .54), vec3(.36, .80, .82), dy); return mix(mix(A, B, smoothstep(-.42, .24, d.y)), T0, pow(smoothstep(.05, .75, d.y), 1.7) * .8); }
#elif WAY == 4
float hazeOf(float D){ return 1. - exp(-D * mix(.0088, .030, min(1., uFog + uVeil))); }
vec3 hazy(vec3 a, float D){ return a; }
vec3 airs(vec3 d){ float dy = 1. - uNight; vec3 sw = uSunC * pow(max(dot(normalize(vec3(d.x, d.y * .6, d.z)), normalize(vec3(-.18, .42, -1.))), 0.), 7.); return mix(vec3(.012, .030, .046), (uHor * .20 + uKey * .16) * vec3(.74, .96, .70), dy) * (1. + .34 * uPk * dy) * mix(.72, 2.0, smoothstep(-.12, .45, d.y)) + sw * .14 * dy; }
#else
float hazeOf(float D){ float g = min(1., uFog + uVeil); return 1. - exp(-(D / 15000. + g * mix(.085, .17, smoothstep(.45, .80, g)) * log2(1. + D / 240.) + D * .017 * smoothstep(.55, 1., g))); }
vec3 hazy(vec3 a, float D){ return mix(a, uMid * .62 + uZen * .30 + uAmb * .16, .44 * smoothstep(7000., 900., D) * (1. - uNight) * smoothstep(.02, .3, uEl) * (1. - uCloud)); }
vec3 airs(vec3 d){ float mu = max(dot(d, uSunD), 0.); return mix(mix(uHor, uMid, .22), uZen * .9 + uMid * .34, .42 * smoothstep(.45, .05, uEl) * (1. - uNight)) * .95 + uKey * .04 + uSunC * pow(mu, 5.) * .16 * (1. - uCloud); }
#endif
`;
const both = (w: number) => `precision highp float; precision highp int;\n#define WAY ${w}\n${UNI}${NOISE}${PUT}${LIT}${PLACES}`;

// —— 地形 ——
const NX = 300, ND = 250;
/** 疏一点的那张网：倒影里用，平地的城也用 */
const sparse = (full: T.BufferGeometry, st: number, sd = st) => { const g = new T.BufferGeometry(), ix: number[] = []; for (let j = 0; j + sd < ND; j += sd) for (let i = 0; i + st < NX; i += st) { const a = j * NX + i, b = a + st, c = a + NX * sd, d = c + st; ix.push(a, b, c, b, d, c); } g.setAttribute('position', full.getAttribute('position')); g.setIndex(ix); return g; };
const groundGeo = () => { const g = new T.BufferGeometry(), a = new Float32Array(NX * ND * 3), ix = new Uint32Array((NX - 1) * (ND - 1) * 6); for (let j = 0, n = 0; j < ND; j++) for (let i = 0; i < NX; i++) { a[n++] = i; a[n++] = j / (ND - 1); a[n++] = 0; } for (let j = ND - 2, n = 0, k = 0; k < ND - 1; k++) { const jj = k; void j; for (let i = 0; i < NX - 1; i++) { const p = jj * NX + i; ix[n++] = p; ix[n++] = p + 1; ix[n++] = p + NX; ix[n++] = p + 1; ix[n++] = p + NX + 1; ix[n++] = p + NX; } } g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setIndex(new T.BufferAttribute(ix, 1)); return g; };
const groundV = (w: number) => `${both(w)}
varying vec3 vP, vN; varying vec4 vZ; varying float vSh;
void main(){ float D = 4.2 * exp(position.y * ${Math.log(11000 / 4.2).toFixed(4)}), c = uKx.z * D / ${(NX - 14).toFixed(1)}, x0 = uEye.x + .5 * (uKx.x + uKx.y) * D - uSx, X = (floor(x0 / c) + position.x - ${(NX / 2).toFixed(1)}) * c; vec2 p = vec2(X, D); float h = hgt(p), e = max(.35, D * .008); vN = normalize(vec3(h - hgt(p + vec2(e, 0.)), e, -(h - hgt(p + vec2(0., e))))); vP = vec3(X, h, D); vZ = zone(p, h); vSh = sd2(p); gl_Position = clip(vP); }`;
// vN：X 往右，Y 往上，Z 朝着窗（D 变小的方向）
const groundF = (w: number) => `${both(w)}
uniform sampler2D uP2, uL2; varying vec3 vP, vN; varying vec4 vZ; varying float vSh;
vec3 lightOf(vec3 N, vec3 key, vec3 amb){ float l = dot(N, uSunD); return key * (max(l, 0.) * .85 + .15 * smoothstep(-.4, .5, l)) + amb * (.72 + .38 * N.y); }
vec3 leafy(vec2 p, float y);
// 一片林冠：贴着坡铺，朝光背光跟着坡走
vec3 crown(vec2 p, float y, vec3 N, vec3 key, vec3 amb, float hol){ float D = p.y; float z = max(log2(D / 420.), 0.) * .85, zi = floor(z), zf = smoothstep(.25, .75, z - zi), s1 = exp2(-zi); vec2 q = vec2(p.x, D * .07 + y * 1.25) * s1, g = q / vec2(74., 51.) + zi * .37, g2 = mat2(.96, .28, -.28, .96) * q * .5 / vec2(74., 51.) + zi * .37 + .37; float m = zf; vec3 c = mix(texture2D(uP2, g).rgb, texture2D(uP2, g2).rgb, m), l = mix(texture2D(uL2, g).rgb, texture2D(uL2, g2).rgb, m); l *= l * 1.6; float s = dot(N, uSunD), hi = smoothstep(.12, .60, uEl); hol = mix(.45, 1.25, hol); return c * c * leafy(p, y) * hol * (key * mix(l.g * 1.35, l.r, hi) * mix(.16, 1.45, smoothstep(.10, .85, s + (N.y - .8) * .5)) + amb * l.b * (.45 + .65 * N.y)); }
${GROUND}
void main(){ vec3 N = normalize(vN); vec2 p = vP.xz; float D = vP.z; if (vP.y < WATER) discard; float key1 = 1. - .68 * vSh; vec3 key = uKey * 1.45 * key1, amb = uAmb * 1.12, d = dirTo(vP); vec3 c = ground(vP, N, key, amb, vZ);
#if WAY == 0 || WAY == 1 || WAY == 2 || WAY == 3 || WAY == 8
  if (D > 420. && vP.y > 24.) { float st = v2(vec2(p.x * .012 + D * .004, vP.y * .055 + p.x * .006), 121) * .6 + v2(vec2(p.x * .05, vP.y * .14), 122) * .4, gu = v2(vec2(p.x * .034 + vP.y * .012, D * .006), 123), cl = smoothstep(.80, .60, N.y + .30 * (st - .5) + .22 * (gu - .5)) * smoothstep(24., 90., vP.y); vec3 n2_ = normalize(N + vec3((gu - .5) * 1.1, 0., (st - .5) * .5)), rk = mix(vec3(.150, .140, .135), vec3(.44, .405, .355), st * .75 + .25 * gu); c = mix(c, rk * lightOf(n2_, key, amb), cl * .80); }
#endif
  c = mix(c, hazy(airs(d), D), hazeOf(D)); gl_FragColor = vec4(min(c, 9.), 1.); }`;

// —— 一株株 ——
/** 一种东西怎么排：从多近到多远，行距按远近放大，株距至少几米。kind 见 places.ts 的 sow() */
export interface Row { kind: number; d0: number; d1: number; step: number; pit: number; per: number; /** 最宽的一株有多宽（半边，米）；fat 是跟着远近长的那种。两边多排这么多，才不会人已经看得见了才冒出来 */ wide?: number; fat?: number }
const KW = 1.72;
const plantGeo = (rows: Row[]) => { const list: [number, number, number, number, number, number][] = []; rows.forEach((r) => { let D = r.d0, j = 0; while (D < r.d1) { const gap = D * (r.step - 1), pit = Math.max(r.pit, r.per * D), m = Math.ceil((KW / 2 * D + (r.wide ?? (r.kind === 1 ? 12 : 3)) + (r.fat ?? 0) * D) / pit) + 1; for (let i = -m; i <= m; i++) list.push([D, gap, pit, i, r.kind, j + r.kind * 1000]); D += gap; j++; } }); list.sort((a, b) => b[0] - a[0]);
  const make = (l: typeof list) => { const g = new T.InstancedBufferGeometry(), a = new Float32Array(l.length * 4), b = new Float32Array(l.length * 2); l.forEach((x, i) => { a.set(x.slice(0, 4), i * 4); b.set(x.slice(4), i * 2); }); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aA', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new T.InstancedBufferAttribute(b, 2)); g.instanceCount = l.length; return g; };
  return { far: make(list.filter((x) => x[0] >= 34)), near: make(list.filter((x) => x[0] < 34)), shade: make(list.filter((x) => x[4] === 1 && x[0] < 420)), n: list.length }; };
const plantV = (w: number, dark = false) => `${both(w)}
${dark ? 'uniform vec4 uPo[2];' : ''} attribute vec4 aA; attribute vec2 aB; uniform vec4 uCr[8]; varying vec2 vUv, vQ; flat varying vec4 vC; flat varying vec3 vT; varying float vD; flat varying float vK; varying vec4 vHz; flat varying float vSh;
void main(){ gl_Position = vec4(0., 0., -9., 1.); vUv = vQ = position.xy; vC = vec4(0.); vT = vec3(1.); vD = 1.; vK = 0.; vHz = vec4(0.); vSh = 0.;
  float pit = aA.z, x0 = uEye.x + .5 * (uKx.x + uKx.y) * aA.x - uSx, c = floor(x0 / pit) + aA.w; vec2 id = vec2(c, aB.y); vec4 r = rn(id, 17), q = rn(id, 53); vec2 p = vec2((c + .08 + .84 * r.x) * pit, aA.x + aA.y * (r.y - .5)); Plant g; g.on = 0.; g.size = vec2(1.); g.cell = 0.; g.tint = vec3(1.); g.sink = 0.; g.sway = 0.; g.tex = 0.; sow(int(aB.x + .5), p, r, q, g); if (g.on < .5) return;
  float half_ = g.size.x * .5 + 1., kx = kxOf(p); if (kx < uKx.x - half_ / p.y || kx > uKx.y + half_ / p.y) return; float D = p.y; vK = g.tex; vT = g.tint; vD = D;
  ${dark ? `float L = min(g.size.y * .75 / max(uSunD.y, .22), 15.), W = g.size.x * .30; vec2 s = normalize(vec2(-uSunD.x, uSunD.z)); vec2 e = p + s * L * (position.y * 1.12 - .10) + vec2((position.x - .5) * 2. * W, 0.); if (e.y < 4.) return; for (int i = 0; i < 2; i++) if (uPo[i].w > .5 && p.y < 80. && (p.x + uSx - uPo[i].x) * uPo[i].y < 46. && (uPo[i].w < 2.5 || p.x + uSx - uPo[i].x > -76.)) return; /* 洞口的山盖住了这一块 */ gl_Position = clip(vec3(e.x, hgt(e) + .12 + D * .0012, e.y)); vSh = sd2(p); vHz = vec4(0., 0., 0., hazeOf(D));`
  : `${w === 6 ? 'vec4 R = uCr[int(g.cell)]; g.size = vec2(R.y - R.x, R.w - R.z) * g.size.x; g.sink = g.size.y * .36; vC = vec4(R.x / 12., R.z / 3., (R.y - R.x) / 12., (R.w - R.z) / 3.);' : ''} float h = hgt(p) - g.sink; if (h + g.size.y < WATER) return; ${w === 6 ? '' : 'vec4 A = atlas(int(g.tex + .5)); float cx = mod(g.cell, A.x), cy = floor(g.cell / A.x + .001); vC = vec4(cx / A.x, 1. - (cy + 1.) / A.y, 1. / A.x, 1. / A.y); if (fract(r.w * 37.) < .5) { vC.x += vC.z; vC.z = -vC.z; }'} vec3 P = vec3(p.x + (position.x - .5) * g.size.x + g.sway * position.y * position.y + (r.w - .5) * .10 * g.size.y * position.y, h + position.y * g.size.y, D); gl_Position = clip(P); vSh = sd2(p); vHz = vec4(hazy(airs(dirTo(P)), D), hazeOf(D));`} }`;
const plantF = (w: number) => w === 6 ? `${both(w)}
uniform sampler2D uCl; varying vec2 vUv, vQ; flat varying vec4 vC; flat varying vec3 vT; varying float vD; flat varying float vK; varying vec4 vHz; flat varying float vSh;
void main(){ vec4 t = texture2D(uCl, vC.xy + vUv * vC.zw); float a = t.a * smoothstep(0., .07, vUv.x) * smoothstep(1., .93, vUv.x) * smoothstep(1., .93, vUv.y) * smoothstep(.02, .34, vUv.y); if (a < .01) discard; float nt = smoothstep(.4, 1., uNight), hi = smoothstep(.12, .60, uEl); vec3 key = uKey * mix(.92, 3.2, nt), amb = mix(uAmb * .74 + uMid * .10, uAmb * 1.7 + uMid * .5, nt); float li = mix(t.g * 1.3, t.r * 1.15, hi); vec3 c = key * mix(smoothstep(.12, .95, li), smoothstep(-.08, .85, li) * 1.06, hi) * mix(1.12, 1., nt) * mix(mix(.22, .42, hi), 1.02, smoothstep(.05, .75, vUv.y)) * vT + mix(uZen * .5 + uMid * .3, amb, .45 + .5 * t.b * vUv.y) * mix(.62, 1.05, t.b) * mix(.62, 1., nt); gl_FragColor = vec4(mix(c, vHz.rgb, vHz.a) * a, a); }` : `${both(w)}
uniform sampler2D uP0, uL0, uP1, uL1, uP3, uL3; varying vec2 vUv, vQ; flat varying vec4 vC; flat varying vec3 vT; varying float vD; flat varying float vK; varying vec4 vHz; flat varying float vSh;
${DRESS}
void main(){ vec2 u = clamp(vUv, .004, .996), uv = vC.xy + u * vC.zw, gx = dFdx(vUv) * vC.zw, gy = dFdy(vUv) * vC.zw; vec4 t; vec3 l; if (vK < .5) { t = textureGrad(uP0, uv, gx, gy); if (t.a < .01) discard; l = textureGrad(uL0, uv, gx, gy).rgb; } else if (vK < 1.5) { t = textureGrad(uP1, uv, gx, gy); if (t.a < .01) discard; l = textureGrad(uL1, uv, gx, gy).rgb; } else { t = textureGrad(uP3, uv, gx, gy); if (t.a < .01) discard; l = textureGrad(uL3, uv, gx, gy).rgb; }
  l *= l * 1.6; float hi = smoothstep(.12, .60, uEl); vec3 key = uKey * 1.8 * (1. - .62 * vSh), amb = uAmb * 1.22, a = t.rgb * t.rgb / max(t.a, .05); vec3 c = dress(a * vT, vK, vUv.y, t.a, key * mix(l.g * 1.1, l.r, hi), amb * l.b, l); gl_FragColor = vec4(mix(c, vHz.rgb * t.a, vHz.a), t.a); }`;
const shadeF = (w: number) => `${both(w)}
varying vec2 vUv, vQ; flat varying float vSh; varying vec4 vHz;
void main(){ vec2 q = (vUv - .5) * 2.; float l = length(q * vec2(1., .92) + .22 * (v2(vUv * 7. + vQ, 5) - .5)); float a = smoothstep(1., .25, l) * .62 * (1. - .8 * vSh) * (1. - vHz.a) * (1. - .75 * uNight) * (1. - .7 * smoothstep(.3, .8, uCloud)); gl_FragColor = vec4(vec3(.010, .016, .035) * a, a); }`;

// —— 立体的：房子、楼、桥、鸟居 ——
export const boxGeo = (rows: Row[], parts: number[][]) => { const P: number[] = [], N: number[] = [], K: number[] = [], I: number[] = []; const quad = (a: number[], b: number[], c: number[], d: number[], k: number) => { const u = [0, 1, 2].map((i) => b[i] - a[i]), v = [0, 1, 2].map((i) => d[i] - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = Math.hypot(...n) || 1; const at = P.length / 3; I.push(at, at + 1, at + 2, at, at + 2, at + 3); for (const q of [a, b, c, d]) { P.push(...q); N.push(...n.map((x) => x / m)); K.push(k); } };
  // 一件：[x0,x1,y0,y1,z0,z1, 收顶, 种类]；z 朝窗。收顶 > 0 是屋顶：往屋脊收
  for (const [x0, x1, y0, y1, z0, z1, t, k, u0, u1] of parts) { /* u0、u1：顶上那一头另定左右，帆和船头要用 */ const zm = (z0 + z1) / 2, a = (z1 - z0) / 2 * (1 - t), i = t > 0 ? t * (x1 - x0) * .10 : 0, X0 = u0 ?? x0 + i, X1 = u1 ?? x1 - i, Z0 = zm - a, Z1 = zm + a; quad([x0, y0, z1], [x1, y0, z1], [X1, y1, Z1], [X0, y1, Z1], k); quad([x1, y0, z0], [x0, y0, z0], [X0, y1, Z0], [X1, y1, Z0], k); quad([x1, y0, z1], [x1, y0, z0], [X1, y1, Z0], [X1, y1, Z1], k + (t > 0 ? .5 : 0)); quad([x0, y0, z0], [x0, y0, z1], [X0, y1, Z1], [X0, y1, Z0], k + (t > 0 ? .5 : 0)); quad([X0, y1, Z1], [X1, y1, Z1], [X1, y1, Z0], [X0, y1, Z0], k + .25); }
  const list: number[][] = []; rows.forEach((r) => { let D = r.d0, j = 0; while (D < r.d1) { const gap = r.step > 3 ? r.step : D * (r.step - 1), pit = Math.max(r.pit, r.per * D), n = Math.ceil(KW * D / pit) + 4; for (let i = 0; i < n; i++) list.push([D, gap, pit, i - (n >> 1), r.kind, j + r.kind * 1000]); D += gap; j++; } });
  const g = new T.InstancedBufferGeometry(), f = (a: number[], n: number) => new T.BufferAttribute(new Float32Array(a), n), fi = (a: number[], n: number) => new T.InstancedBufferAttribute(new Float32Array(a), n); g.setIndex(I); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('aK', f(K, 1)); g.setAttribute('aA', fi(list.flatMap((x) => x.slice(0, 4)), 4)); g.setAttribute('aB', fi(list.flatMap((x) => x.slice(4)), 2)); g.instanceCount = list.length; return g; };
const boxV = (w: number) => `${both(w)}
attribute vec4 aA; attribute vec2 aB; attribute float aK; varying vec3 vO, vN, vP; flat varying vec4 vR; flat varying vec3 vS; varying float vK; flat varying float vKind;
void main(){ gl_Position = vec4(0., 0., -9., 1.); vO = position; vK = aK; vN = normal; vP = vec3(0.); vR = vec4(0.); vS = vec3(1.); vKind = aB.x; float pit = aA.z, x0 = uEye.x + .5 * (uKx.x + uKx.y) * aA.x - uSx, c = floor(x0 / pit) + aA.w; vec2 id = vec2(c, aB.y); vec4 r = rn(id, 1017), q = rn(id, 1053); vec2 p = vec2((c + .5) * pit, aA.x + aA.y * .5); Block b; b.on = 0.; b.size = vec3(1.); b.yaw = 0.; b.at = p; b.base = 0.; build(int(aB.x + .5), id, p, r, q, aA, b); if (b.on < .5) return;
  float R = length(b.size.xz), kx = kxOf(b.at); if (kx < uKx.x - R / b.at.y || kx > uKx.y + R / b.at.y) return; vR = r; vS = b.size; float s = sin(b.yaw), co = cos(b.yaw); vec3 o = position * b.size; o.xz = vec2(co * o.x + s * o.z, -s * o.x + co * o.z); vN = vec3(co * normal.x + s * normal.z, normal.y, -s * normal.x + co * normal.z); vP = vec3(b.at.x + o.x, b.base + o.y, max(b.at.y - o.z, 3.3)); gl_Position = clip(vP); }`;
const boxF = (w: number) => `${both(w)}
varying vec3 vO, vN, vP; flat varying vec4 vR; flat varying vec3 vS; varying float vK; flat varying float vKind;
${FACE}
void main(){ if (vP.y < WATER) discard; vec3 N = normalize(vN), glow = vec3(0.), a = face(vO, vS, N, vK, vKind, vR, vP, glow); float l = dot(N, uSunD), sh = sd2(vP.xz); vec3 c = a * (uKey * 1.5 * (1. - .6 * sh) * (max(l, 0.) * .9 + .10) + uAmb * (.80 + .35 * N.y)) + glow; c = mix(c, hazy(airs(dirTo(vP)), vP.z), hazeOf(vP.z)); gl_FragColor = vec4(min(c, 9.), 1.); }`;

// —— 铁道边的电杆和三根线：立在 34 米外，比它近的花草挡在前面 ——
const POLE = new T.BufferGeometry(); POLE.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); POLE.setIndex([0, 1, 2, 0, 2, 3]);
const poleV = (w: number) => `${both(w)}
varying vec3 vP; void main(){ float D = 34.; vP = vec3(mix(uKx.x, uKx.y, position.x * .5 + .5) * D + uEye.x, position.y > 0. ? 9.4 : -.5, D); vec4 c = clip(vec3(vP.x - uSx, vP.y, D)); gl_Position = c; }`;
const poleF = (w: number) => `${both(w)}
uniform vec4 uBar; varying vec3 vP; void main(){ if (uBar.z < .01) discard; float fw = fwidth(vP.x) + 1e-4, y = vP.y, x = vP.x - 5.2 - uBar.x * uBar.y, u = mod(x + uBar.y * .5, uBar.y) - uBar.y * .5, q = fract(x / uBar.y), bl = fw + .05; float m = smoothstep(.12 + bl, .12 - bl * .3, abs(u)) * step(y, 8.1); m = max(m, smoothstep(.95, .90, abs(u)) * smoothstep(.06 + fw, .04, abs(y - 7.75))); float sn = smoothstep(.95, .90, abs(u)) * smoothstep(.06 + fw, .04, abs(y - 7.88)); for (int i = 0; i < 3; i++) { float f = float(i), yw = 7.85 - f * .42 - (.95 + .10 * f) * 4. * q * (1. - q) + uBar.w * .05 * sin(q * 18.85 + f) * sin(uT * 34. + f * 2.); m = max(m, smoothstep(.022 + fw, .0, abs(y - yw)) * min(1., .030 / fw + .30)); sn = max(sn, smoothstep(.03 + fw, .0, abs(y - yw - .045)) * .8); } vec3 c = mix(vec3(.10, .095, .10) * (uAmb * 1.3 + uKey * .35), vec3(.90, .93, .98) * (uAmb * 1.1 + uKey * .7), uSnow * sn); float a = max(m, sn * uSnow * .9) * uBar.z * .92; if (a < .01) discard; gl_FragColor = vec4(c * a, a); }`;

// —— 云：一朵一朵，底平，各在各的高处 ——
const CA = [[4.40, 7.10, .12, 2.02], [7.80, 9.95, .12, 1.22], [1.98, 3.22, .12, .80], [.48, 1.98, .12, .55], [9.80, 11.15, .12, .50], [2.78, 3.78, 1.20, 1.56], [7.62, 8.76, 1.56, 2.00], [10.98, 11.80, .55, 1.05]], CB = [[4.74, 7.16, 1.80, 2.62], [9.50, 11.22, 1.80, 2.45], [.86, 3.06, 1.80, 2.46], [3.10, 5.05, .98, 1.54], [6.66, 8.16, 1.00, 1.50], [10.12, 11.98, 1.00, 1.45], [.08, 1.62, 1.00, 1.45], [4.05, 5.08, .50, .94]];
const cloudGeo = () => { const l: number[][] = []; let D = 24000, j = 0; while (D > 1500) { const n = D > 9000 ? 9 : D > 4000 ? 6 : 4; const pit = KW * D / (n - 1.5), m = Math.ceil((KW * .57 * D + (D > 9000 ? 2990 : 1400)) / pit) + 1; for (let i = -m; i <= m; i++) l.push([D, pit, i, j]); D /= 1.27; j++; } const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aA', new T.InstancedBufferAttribute(new Float32Array(l.flat()), 4)); g.instanceCount = l.length; return g; };
const cloudV = (w: number) => `${both(w)}
attribute vec4 aA; uniform vec4 uCr[8]; varying vec2 vUv, vQ; flat varying float vF; varying vec3 vD; varying float vEl;
void main(){ gl_Position = vec4(0., 0., -9., 1.); vUv = vQ = position.xy; vF = 0.; vD = vec3(0., 0., -1.); vEl = 0.; float D = aA.x, pit = aA.y, go = uT * 7., x0 = uEye.x + .5 * (uKx.x + uKx.y) * D - uSx + go, c = floor(x0 / pit) + aA.z; vec4 r = rn(vec2(c, aA.w), 2017), q = rn(vec2(c, aA.w), 2053); D *= .88 + .24 * q.x; float full = clamp(uSky.x, 0., 1.) * (1. - uCloud * uCloud * .7), m = v2(vec2(c * pit, D) / vec2(6400., 5200.), 2100); float th = smoothstep(0., .09, (.20 + .62 * full) * mix(.5, 1.45, m) - r.x); if (th <= 0.) return; // 天上的云多起来、少下去，是一朵朵淡进淡出
  int k = int(q.y * 7.99); if (D < 5200. && k == 0) k = 1 + int(q.z * 6.99); if (D > 9000. && q.w < .24) k = 0; vec4 R = uCr[k]; float S = (D > 9000. ? 1500. : 880.) * (.72 + .75 * r.w), X = (c + .15 + .7 * r.y) * pit - go, alt = 620. + 520. * r.z + (D > 9000. ? 200. : 0.); vec3 P = vec3(X + (position.x - .5) * (R.y - R.x) * S, alt + position.y * (R.w - R.z) * S, D); vUv = vec2(mix(R.x, R.y, position.x) / 12., mix(R.z, R.w, position.y) / 3.); vF = th; vD = dirTo(P); vEl = P.y / D; gl_Position = clip(P); gl_Position.z = gl_Position.w * .99999; }`;
const cloudF = (w: number) => `${both(w)}
uniform sampler2D uCl; varying vec2 vUv, vQ; flat varying float vF; varying vec3 vD; varying float vEl;
void main(){ vec4 t = texture2D(uCl, vUv); float a = t.a * vF; { float w = v2(vUv * vec2(150., 60.), 5) * .6 + v2(vUv * vec2(420., 170.), 6) * .4; vec2 e = vec2(min(vQ.x, 1. - vQ.x), min(vQ.y * 1.1, 1. - vQ.y)); a *= smoothstep(0., .13, e.x - .07 * w) * smoothstep(0., .15, e.y - .10 * w); a = mix(a, a * smoothstep(.12, .75, a + .45 * w), .55); /* 云边是一小团一小团的，不是一片糊 */ float f1 = v2(vUv * vec2(1150., 520.), 7) * .6 + v2(vUv * vec2(2600., 1150.), 8) * .4; a = mix(a, smoothstep(.06 + .32 * f1, .66 + .28 * f1, a), .8); } if (a < .01) discard; vec3 d = normalize(vD); float mu = max(dot(d, uSunD), 0.), hi = smoothstep(.12, .60, uEl), li = mix(t.g * 1.12, t.r, hi); float ft = smoothstep(.0, .62, vQ.y); vec3 c = uKey * (li * .95 + .10) * mix(1., .92, hi) * mix(.70, 1.05, ft) + (uAmb * .66 + uMid * .22) * mix(.66, 1.12, t.b) * mix(.90, 1., ft); c += uSunC * pow(mu, 9.) * (1. - t.a * .8) * .5 * (1. - uCloud); c = mix(c, mix(uHor, uMid, .35), exp(-max(vEl, 0.) * 9.) * .80); c += uSunC * pow(mu, 400.) * (.25 + .9 * (1. - t.a)) * (1. - uCloud); a *= mix(.97, .55, uNight) * smoothstep(0., .02, vEl); gl_FragColor = vec4(c * a, a); }`;

// —— 每一程种什么 ——
const HOUSE = [[-.5, .5, 0, .46, -.5, .5, 0, 0], [-.60, .60, .42, 1, -.68, .68, .93, 1], [.42, .86, 0, .34, -.30, .36, 0, 0], [.36, .94, .32, .52, -.40, .48, .80, 1]];
/** 船：船身往上张开、船头挑出去；舱、桅、主帆、前帆 */ const SHIP = [[-.40, .30, 0, .10, -.30, .30, -.45, 4, -.46, .44], [.30, .301, 0, .10, -.30, .30, .95, 4, .44, .52], [-.24, .10, .09, .19, -.24, .24, .2, 5], [.075, .09, .1, 1, -.02, .02, 0, 6], [-.40, .066, .17, .95, -.012, .012, 0, 7, .055, .066], [.10, .47, .13, .84, -.012, .012, 0, 7, .094, .10]];
const ROWS: Record<number, { plants: Row[]; box?: [Row[], number[][]][]; /** 地平的程，网可以疏；1.5 是只在远近方向疏一半 */ thin?: number; cloud: boolean; mirror: boolean; pole?: boolean }> = {
  1: { cloud: true, mirror: true, pole: true, plants: [{ kind: 0, d0: 5.2, d1: 130, step: 1.075, pit: 1.25, per: .036 }, { kind: 1, d0: 11, d1: 2400, step: 1.09, pit: 6.5, per: .032 }, { kind: 2, d0: 4.8, d1: 70, step: 1.10, pit: .95, per: .040 }], box: [[[{ kind: 0, d0: 52, d1: 340, step: 21, pit: 21, per: 0 }], HOUSE]] },
};
ROWS[2] = ROWS[1];
const FAR: Row = { kind: 0, d0: 340, d1: 1000, step: 1.075, pit: 26, per: .034 };
ROWS[3] = { cloud: true, mirror: true, plants: [{ kind: 1, d0: 9, d1: 2200, step: 1.085, pit: 6.2, per: .032 }, { kind: 2, d0: 4.8, d1: 120, step: 1.085, pit: .95, per: .038 }], box: [[[{ kind: 0, d0: 60, d1: 340, step: 21, pit: 21, per: 0 }], HOUSE], [[{ kind: 1, d0: 10, d1: 62, step: 3.2, pit: 6.4, per: 0 }], [HOUSE[0]]]] };
ROWS[0] = { thin: 1.5, cloud: true, mirror: true, plants: [{ kind: 1, d0: 26, d1: 2400, step: 1.08, pit: 6.2, per: .030 }], box: [[[{ kind: 0, d0: 40, d1: 340, step: 20, pit: 20, per: 0 }], HOUSE], [[FAR], HOUSE.slice(0, 2)], [[{ kind: 3, d0: 64, d1: 900, step: 1.20, pit: 40, per: .16 }], SHIP]] };
ROWS[8] = { ...ROWS[0], box: ROWS[0].box!.slice(0, 2) };
ROWS[5] = { thin: 3, cloud: false, mirror: true, plants: [{ kind: 1, d0: 70, d1: 520, step: 1.05, pit: 7, per: .02 }], box: [[[{ kind: 0, d0: 78, d1: 430, step: 19, pit: 19, per: 0 }], [[-.5, .5, 0, .93, -.5, .5, 0, 0], [-.30, .22, .92, 1, -.30, .26, 0, 2], [.501, .56, .30, .80, .16, .46, 0, 3]]], [[{ kind: 0, d0: 439, d1: 620, step: 19, pit: 19, per: 0 }, { kind: 2, d0: 640, d1: 3400, step: 1.095, pit: 46, per: .034 }, { kind: 1, d0: 66, d1: 114, step: 4, pit: 15, per: 0 }], [[-.5, .5, 0, .93, -.5, .5, 0, 0]]]] };
ROWS[6] = { cloud: false, mirror: false, plants: [{ kind: 0, d0: 15, d1: 9000, step: 1.13, pit: 13, per: .20, wide: 30, fat: .5 }] };
ROWS[7] = { cloud: false, mirror: false, plants: [{ kind: 2, d0: 5, d1: 90, step: 1.09, pit: 1.1, per: .045 }], box: [[[{ kind: 0, d0: 34, d1: 330, step: 17, pit: 17, per: 0 }, { kind: 1, d0: 13, d1: 60, step: 6, pit: 7, per: 0 }], [[-.5, .5, 0, .93, -.5, .5, 0, 0], [-.30, .22, .92, 1, -.30, .26, 0, 2]]]] };
ROWS[4] = { cloud: false, mirror: false, plants: [{ kind: 1, d0: 6.5, d1: 150, step: 1.085, pit: 2.3, per: .050 }, { kind: 2, d0: 4.6, d1: 60, step: 1.09, pit: .85, per: .042 }] };

const cam = new T.Camera(), camM = new T.Camera(); /* 倒影另有一台：地用疏的网，不画地影和窗下的花草 */ camM.layers.set(1); const flat = { depthTest: true, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation, side: T.DoubleSide } as const;
interface Set { scene: T.Scene; mats: T.ShaderMaterial[]; /** 洞口的山，只在洞口经过时画 */ gate: T.Mesh[]; /** 头一回在洞里备料，已经备到第几样 */ warm: [number, number] }
const sets = new Map<number, Set>(), geo: { g?: T.BufferGeometry; c?: T.BufferGeometry; s: Record<number, T.BufferGeometry> } = { s: {} };
const extra: U = { uVP: { value: new T.Matrix4() }, uSx: { value: 0 }, uEye: { value: new T.Vector3() }, uKx: { value: new T.Vector3(-1, 1, 2.2) }, uFlip: { value: 1 }, uMt: { value: 1 }, uPo: { value: [new T.Vector4(), new T.Vector4()] }, uDw: { value: 3.6 }, uHa: { value: new T.Vector3(4, 2, 0) }, uHp: { value: null }, uHl: { value: null }, uCr: { value: CA.map((x) => new T.Vector4(...x)) } };
const gates: { g?: T.BufferGeometry; p?: T.BufferGeometry } = {};
export const has = (w: number) => w in ROWS;
const make = (w: number, u: U): Set => { let s = sets.get(w); if (s) return s; const R = ROWS[w], scene = new T.Scene(), mats: T.ShaderMaterial[] = [], uni = { ...u, ...extra } as never, put = (g: T.BufferGeometry, vs: string, fs: string, o: object, order: number, on = 3, same?: T.ShaderMaterial) => { const m = same ?? new T.ShaderMaterial({ uniforms: uni, vertexShader: vs, fragmentShader: fs, ...o }); m.uniforms = uni; const q = new T.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = order; q.layers.mask = on; scene.add(q); mats.push(m); return m; };
  if (R.cloud) put(geo.c ??= cloudGeo(), cloudV(w), cloudF(w), { ...flat, depthTest: false }, 0); const pg = plantGeo(R.plants);
  const full = geo.g ??= groundGeo(), net = (st: number) => (st === 1 ? full : geo.s[st] ??= st < 2 ? sparse(full, 1, 2) : sparse(full, st)), solid = { transparent: true, blending: T.NoBlending, side: T.DoubleSide, depthWrite: true }, gm = put(net(R.thin ?? 1), groundV(w), groundF(w), solid, 1, 1); if (R.mirror) put(net(3), '', '', solid, 1, 2, gm); let bm: T.ShaderMaterial | undefined; for (const b of R.box ?? []) bm = put(boxGeo(...b), boxV(w), boxF(w), solid, 2, 3, bm);
  put(pg.shade, plantV(w, true), shadeF(w), flat, 3, 1); const pm = put(pg.far, plantV(w), plantF(w), flat, 4); if (R.pole) put(POLE, poleV(w), poleF(w), flat, 5); { const h = `precision highp float; precision highp int;\n#define WAY ${w}\n${UNI}${NOISE}${PUT}${LIT}`; put(gates.g ??= portalGround(), portalGV(h), portalGF(h), solid, 2.5); put(gates.p ??= portalPlants(), portalPV(h), portalPF(h), flat, 5.5); } const gate = scene.children.slice(-2) as T.Mesh[]; put(pg.near, '', '', flat, 6, w === 3 ? 3 : 1, pm); s = { scene, mats, gate, warm: [0, 0] }; sets.set(w, s); return s; };
/** 趁人在隧道里先把这一程编好 */
export const prepare = (w: number, r: T.WebGLRenderer, u: U): Promise<unknown> => { if (!has(w)) return Promise.resolve(); const s = make(w, u), was = r.getRenderTarget(); r.setRenderTarget(probe); const p = r.compileAsync(s.scene, cam).catch(() => undefined); r.setRenderTarget(was); return p; };
const probe = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }), rts = new Map<string, T.WebGLRenderTarget>(), rt = (k: string, w: number, h: number, samples: number, mip = false) => { let t = rts.get(k); if (!t) { t = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples, ...(mip ? { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter } : {}) }); rts.set(k, t); } if (t.width !== w || t.height !== h) t.setSize(w, h); return t; };
const v = new T.Vector4(), was = new T.Color(), small = new T.Matrix4();
// 夏野、芒野隔很久才过一条河：眼前没有河就不画倒影（和 places.ts 的 river() 同一套随机数）
const hq = (x: number, y: number, s: number) => { let n = (Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801) ^ Math.imul(s, 2798796415)) >>> 0; n = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0; n = Math.imul(n ^ (n >>> 13), 3266489917) >>> 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const wet = (ex: number, sx: number, a: number, b: number) => { for (let D = 4; D < 520; D *= 1.28) { const t = Math.min(1, Math.max(0, (D - 20) / 180)), add = 60 * Math.sin(D / 140 + 1) * t * t * (3 - 2 * t) + D * .22, lo = ex + a * D - sx + add - 45, hi = ex + b * D - sx + add + 45; for (let i = Math.floor(lo / 1150); i <= Math.floor(hi / 1150); i++) { if (hq(i, 1, 51) > .72) continue; const u = (i + .3 + .4 * hq(i, 1, 152)) * 1150; if (u > lo && u < hi) return true; } } return false; };
/** 洞口在不在眼前；山上长的，就是这一程自己的树 */
const gate = (e: T.Vector3, u: U, w: number, mode: boolean) => { const P = extra.uPo.value as T.Vector4[], a = u.uTa.value as number, b = u.uTb.value as number, on = (x: number) => (Math.abs(x) < 170 ? 1 : 0), c = cutting.x; if (c > -1e3) { P[0].set(c, 1, 415, 3); P[1].set(c, 1, 415, 4); } else { P[0].set(a, 1, 301, on(a)); P[1].set(b, -1, 733, on(b)); } extra.uDw.value = Math.max(e.z + 2.45, .5); if (!mode) { cutting.left = (extra.uKx.value as T.Vector3).x; cutting.dw = Math.max(extra.uDw.value as number, 3.05); } if (!P[0].w && !P[1].w) return false;
  const own = w < 6 && w !== 4 || w === 8, t = (k: string) => (u[k].value as T.Texture); extra.uHp.value = w === 7 ? t('uP3') : own ? t('uP1') : t('uGr'); extra.uHl.value = w === 7 ? t('uL3') : own ? t('uL1') : t('uGrL'); (extra.uHa.value as T.Vector3).set(w === 8 ? 8 : 4, w === 8 ? 1 : 2, w === 8 ? 3 : w === 7 ? 4 : w === 2 ? 1 : w === 3 ? 2 : 0); return true; };
/** 先于天和水画：u 是 land.ts 那一份 uniform，w 是哪一程，to 是要画到哪么大 */
export const terra = (r: T.WebGLRenderer, u: U, w: number, W: number, H: number, dark = false) => { const T1 = u.uTer as { value: T.Texture | null }, M1 = u.uMir as { value: T.Texture | null }; if (!has(w)) { T1.value = M1.value = null; return; }
  const mode = (u.uMode?.value as number) === 1, e = u.uO.value as T.Vector3, VP = extra.uVP.value as T.Matrix4, kx = extra.uKx.value as T.Vector3; (extra.uEye.value as T.Vector3).copy(e); extra.uSx.value = (u.uS.value as number) - Math.floor((u.uSeed.value as number) * 997) * 37;
  if (mode) { /* 黄铜上映的那张小图：方向是 ((uv − (.5, .36)) × (3.2, 1.6), −1) */ VP.set(2 / 3.2, 0, 0, 0, 0, 2 / 1.6, .28, 0, 0, 0, -1, 0, 0, 0, -1, 0).multiply(small.makeTranslation(-e.x, -e.y, -e.z)); kx.set(-.86, .86, 3.4); }
  else { const m = u.uM.value as T.Matrix4; VP.copy(m).invert(); let a = 9, b = -9; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { v.set(x, y, 1, 1).applyMatrix4(m); const z = v.z / v.w - e.z, k = z < -.02 ? (v.x / v.w - e.x) / -z : 0; a = Math.min(a, k); b = Math.max(b, k); } const g = Math.max(.02, e.z + .835); if (e.z > -.7) { a = Math.max(a, (-1.10 - e.x) / g); b = Math.min(b, (1.05 - e.x) / g); } const q = b - a; kx.set(a, b, q < 1.15 ? 1.2 : q < 1.65 ? 1.7 : 2.6); }
  const s = make(w, u), kids = s.scene.children, z = mode ? 1 : 0, mir = !!ROWS[w].mirror && !mode, per = mir ? 2 : 1, all = kids.length * per, step = dark && s.warm[z] < all ? s.warm[z]++ : -1, one = step < 0 ? -1 : Math.floor(step / per), /** 正要备的是倒影还是正面 */ half = step < 0 || !mir ? -1 : step % 2; /* 全黑里一帧只备一样，显卡就不会一口气停住：同一样东西，倒影和正面的画法不同，也分两帧 */ if (mode && dark && s.warm[0] < kids.length * (ROWS[w].mirror ? 2 : 1) && s.warm[1] < kids.length) { /* 黄铜上的小图等窗外那张备完再备 */ s.warm[1] -= 1; const t0 = rt('s', W, H, 0); T1.value = t0.texture; M1.value = null; return; } const near = gate(e, u, w, mode); kids.forEach((q, i) => { q.visible = one < 0 ? near || !s.gate.includes(q as T.Mesh) : i === one; }); const auto = r.autoClear, al = r.getClearAlpha(); r.getClearColor(was); r.autoClear = false; r.setClearColor(0, 0); const go = (t: T.WebGLRenderTarget, f: number) => { extra.uFlip.value = f; r.setRenderTarget(t); r.clear(); r.render(s.scene, f < 0 ? camM : cam); }, k = mode ? 's' : 'b';
  if (half !== 1 && ROWS[w].mirror && !mode && (half === 0 || (w !== 1 && w !== 2) || wet(e.x, extra.uSx.value as number, kx.x, kx.y))) { const t = rt(k + 'm', Math.round(W * .8), Math.round(H * .8), 0, true); go(t, -1); M1.value = t.texture; } else M1.value = null; const t = rt(k, W, H, mode ? 0 : 4); if (half !== 0) go(t, 1); T1.value = t.texture; if (near && one < 0 && !mode && (w === 0 || w === 8 || w === 5 || w === 3)) { const h = rt('h', W >> 1, H >> 1, 0); kids.forEach((q) => { q.visible = s.gate.includes(q as T.Mesh); }); go(h, 1); (u.uHill as { value: unknown }).value = h.texture; } else (u.uHill as { value: unknown }).value = null; r.autoClear = auto; r.setClearColor(was, al); };
/** 云用哪一幅 */
export const kindOf = (k: number) => { (k ? CB : CA).forEach((x, i) => (extra.uCr.value as T.Vector4[])[i].set(...(x as [number, number, number, number]))); };
