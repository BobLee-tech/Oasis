// 花火：每一发是几百颗真的在飞的火星（有阻力、会坠、拖着尾），画进一张高亮度贴图；天空照着贴上去，水面、山和烟跟着被照亮。
// 哪一发、什么花、什么颜色、几时开，由歌的小节排（show），全由「第几秒」算出，拖进度条到哪儿都对。
// 花型是日本花火的老说法：牡丹（无尾）、菊（拖尾、到头变色）、锦冠（金色垂柳）、千轮（一朵里再开许多小朵）、椰子、型物（心、土星）、点灭、虎尾（从水面斜着窜上去的一排）。
import * as T from 'three';
import type { Plan } from './ride';

export type Kind = 'botan' | 'kiku' | 'kamuro' | 'senrin' | 'yashi' | 'kokoro' | 'dosei' | 'tenmetsu' | 'tora';
const KIND: Kind[] = ['botan', 'kiku', 'kamuro', 'senrin', 'yashi', 'kokoro', 'dosei', 'tenmetsu', 'tora'];
/** 各自烧多久 */
const DUR: Record<Kind, number> = { botan: 2.3, kiku: 3.0, kamuro: 5.6, senrin: 2.7, yashi: 3.6, kokoro: 2.6, dosei: 2.7, tenmetsu: 3.6, tora: 2.5 };
interface Shot { /** 开花那一刻（歌里的秒） */ at: number; kind: Kind; x: number; y: number; r: number; a: T.Color; b: T.Color; seed: number; gain: number }
/** 一首歌的花火是什么脾气：几对颜色、常用的花型、烟有多重、多密 */
interface Look { pal: [string, string][]; kinds: Kind[]; smoke: number; dense: number; last: Kind }
const GOLD: [string, string] = ['#ffb45a', '#ff7a2c'];
const LOOK: Record<string, Look> = {
  // 靴の花火：夜风里的蓝与白，远远的，不闹
  y_17_06: { pal: [['#5aa0ff', '#dfeaff'], ['#8f7bff', '#ffd9a0'], ['#9fd8ff', '#3f74ff'], ['#ffe3b0', '#6fa8ff']], kinds: ['kiku', 'botan', 'tenmetsu', 'kiku'], smoke: .8, dense: .8, last: 'kamuro' },
  // 夕凪、某、花惑い：一朵朵花，朱、藤、白
  y_19e_03: { pal: [['#ff4d3d', '#ffd0b0'], ['#c07bff', '#ffd4f0'], ['#ff7fa8', '#fff0d8'], ['#ff9a3c', '#ff4a6a']], kinds: ['kiku', 'senrin', 'botan', 'kiku'], smoke: 1, dense: 1.1, last: 'senrin' },
  // 逃亡：夏祭后的夜路。只用江户的和火，一色的炭橙
  y_20_11: { pal: [['#ff9a45', '#ff6a22'], ['#ffb868', '#ff7a2a'], ['#ffa050', '#e85a1c']], kinds: ['kamuro', 'yashi', 'kiku', 'kamuro'], smoke: 1.5, dense: .7, last: 'kamuro' },
  // 夏霞：隔着一层薄霭，淡淡的
  a_02: { pal: [['#ffc2d6', '#fff2e6'], ['#bfe6ff', '#f4f0ff'], ['#ffe0b0', '#ffb8a8'], ['#d0c4ff', '#ffe6f2']], kinds: ['botan', 'kiku', 'senrin', 'kamuro'], smoke: 1.7, dense: .85, last: 'kamuro' },
  // 愛言葉II：初音绿与樱粉，会开出心来
  m_31: { pal: [['#2ff0d8', '#ff8fc0'], ['#ff6fae', '#fff0f6'], ['#39e6c8', '#e8fff8'], ['#ffd45e', '#2fe6d0']], kinds: ['botan', 'kokoro', 'kiku', 'dosei', 'senrin'], smoke: .7, dense: 1.25, last: 'kokoro' },
};
const PLAIN: Look = { pal: [['#ff5a4a', '#ffd890'], ['#5a9cff', '#f0f4ff'], ['#ff74b0', '#ffe8c8'], ['#54e0a0', '#fff0b8'], GOLD], kinds: ['kiku', 'botan', 'senrin', 'kiku', 'yashi'], smoke: 1, dense: 1, last: 'kamuro' };

/** 坐着时窗在左、靠过去时窗在正中，花火开在两边都看得见的那一段 */
const MID = -.19;
const h1 = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const shows = new Map<string, Shot[]>();
/** 排一场：主歌远远一两朵；副歌每小节开口一大朵，半拍上补一朵小的；最后一次副歌从水面一排虎尾起，越开越大，末了一片锦冠垂下来 */
export const show = (id: string, p: Plan): Shot[] => {
  const had = shows.get(id); if (had) return had; const L = LOOK[id] ?? PLAIN, out: Shot[] = [], S = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7); let n = 0, side = 1;
  const add = (at: number, kind: Kind, x: number, y: number, r: number, gain = 1, pi = Math.floor(h1(S + n * 3.3) * L.pal.length)) => { n += 1; const [a, b] = kind === 'kamuro' || kind === 'yashi' ? (id === 'y_17_06' || id === 'a_02' ? ['#ffd9a8', '#ff9c5a'] : id === 'm_31' ? ['#ffe2a0', '#ff9ec0'] : GOLD) : L.pal[pi]; out.push({ at, kind, x, y, r, a: new T.Color(a), b: new T.Color(b), seed: S % 97 + n * 7.31, gain }); };
  const pick = (i: number) => L.kinds[Math.floor(h1(S + i * 5.7 + 2) * L.kinds.length)];
  if (p.trip.hanabi) { const cho = p.stops.map((s, i) => ({ ...s, end: p.stops[i + 1]?.t ?? p.end })), last = cho.findLastIndex((x) => x.chorus > 0);
    cho.forEach((s, si) => { const bars = p.bars.filter((b) => b >= s.t - .3 && b < s.end - .3), big = si === last;
      bars.forEach((b, i) => { const nx = bars[i + 1] ?? b + 2.4, k = S + si * 50 + i;
        if (!s.chorus) { if (i % (si === 0 ? 3 : 4) === 1) add(b, h1(k) < .5 ? 'kiku' : 'botan', MID + (h1(k + 1) - .5) * .62, .075 + .045 * h1(k + 2), .030 + .022 * h1(k + 3), .6); return; }
        side = -side; const f = i / Math.max(1, bars.length - 1); // 一侧一侧地换着开，眼睛才有得追
        if (i === 0) { for (let j = 0; j < (big ? 2 : 1); j += 1) add(b - .35 + j * .5, 'tora', MID - .06 + (j ? .24 : 0), 0, big ? .26 : .21, 1); add(b + .15, big ? 'kiku' : pick(k), MID + .02, .185, big ? .180 : .160); return; }
        const kd = i % 4 === 3 ? (big ? 'senrin' : pick(k + 9)) : pick(k); add(b, kd, MID + side * (.07 + .15 * h1(k + .3)), .145 + .050 * h1(k + 5) + (kd === 'kamuro' ? .035 : 0), (big ? .150 : .130) * (.86 + .34 * h1(k + 6)) * (kd === 'kamuro' ? 1.12 : 1));
        if (L.dense * (big ? 1.2 : .9) > h1(k + 7)) add(b + (nx - b) * .5, h1(k + 8) < .4 ? 'tenmetsu' : 'botan', MID - side * (.16 + .20 * h1(k + .8)), .085 + .055 * h1(k + 9), .040 + .024 * h1(k + 10), .85);
        if (big && f > .45 && i % 2 === 0) add(b + (nx - b) * .25, pick(k + 20), MID + (h1(k + 21) - .5) * .8, .11 + .07 * h1(k + 22), .062 + .03 * h1(k + 23)); });
      if (big && bars.length > 3) { const e = bars.at(-1)! + .2; [-.30, -.12, .10, .28, 0].forEach((x, j) => add(e + j * .42, j === 4 ? L.last : 'kamuro', MID + x, .185 + .035 * h1(S + j), j === 4 ? .145 : .115, 1.1)); } }); }
  else for (const [w, a, d] of p.ev) if (w === 'hanabi') for (let t = a + .3, i = 0; t < a + d + 3; t += .9 + h1(S + i) * .7, i += 1) add(t, pick(i), MID + (h1(S + i * 2.1) - .5) * .7, .12 + .07 * h1(S + i * 3.1), .055 + .035 * h1(S + i * 4.7));
  out.sort((a, b) => a.at - b.at); shows.set(id, out); return out; };

const NS = 16, PER = 560, SEG = 12, RISE = 1.25, W = 2048, H = 736;
/** 贴图盖住窗外多大一块（视线的横竖斜率）：天空着色器里 uFire 按这个取 */
export const FIRE_GLSL = /* glsl */ `uniform sampler2D uFire; vec4 fire(vec2 k, float lod){ vec2 uv = vec2(k.x / 2.8 + .5, (k.y + .04) / 1.0062); if (uv.x < .002 || uv.x > .998 || uv.y < .002 || uv.y > .998) return vec4(0.); vec4 f = textureLod(uFire, uv, lod); vec2 s = vec2(.0030, .0083), t = vec2(.0085, -.0236); vec3 g = (textureLod(uFire, uv + s, lod + 2.6).rgb + textureLod(uFire, uv - s, lod + 2.6).rgb + textureLod(uFire, uv + s * vec2(1., -1.), lod + 2.6).rgb + textureLod(uFire, uv + s * vec2(-1., 1.), lod + 2.6).rgb) * .045 + (textureLod(uFire, uv + t, lod + 4.2).rgb + textureLod(uFire, uv - t, lod + 4.2).rgb + textureLod(uFire, uv + t * vec2(1., -1.), lod + 4.2).rgb + textureLod(uFire, uv + t * vec2(-1., 1.), lod + 4.2).rgb) * .026; f.rgb += g / (1. + 1.1 * max(g.r, max(g.g, g.b))); return f; }`;
const none = new T.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
export const fireUniforms = { uFire: { value: none as T.Texture } };
const HEAD = /* glsl */ `precision highp float; const int NS = ${NS}; uniform vec4 uA[NS], uB[NS]; uniform vec3 uC[NS], uD[NS]; uniform float uClock;
float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); } vec4 clip(vec2 p){ return vec4(p.x / 1.4, (p.y + .04) / .5031 - 1., 0., 1.); }`;
// uA：开在哪（x, y）、开了几秒（负的是正在升）、花型（-1 空着）；uB：半径、随机数、烧多久、多亮
const SPARK = /* glsl */ `${HEAD} out vec3 vC; out vec2 vS; out float vG, vR;
const float N = ${PER}.;
vec3 way(float kind, float j, float s, out float sp, out vec2 off, out float late){ // 朝哪飞、飞多快；千轮是先散开再各自开
  off = vec2(0.); late = 0.; float g = h(j * 1.31 + s), z = 1. - 2. * (j + .5) / N, a = j * 2.39996 + s; vec3 d = vec3(sqrt(1. - z * z) * vec2(cos(a), sin(a)), z); sp = .95 + .10 * g;
  if (kind < 1.5) { if (mod(j, 4.) < 1.) sp *= .46; } // 芯
  else if (kind < 2.5) { sp = .55 + .50 * sqrt(g); }
  else if (kind < 3.5) { float m = 17., q = mod(j, m), n = floor(j / m), M = N / m, zz = 1. - 2. * (q + .5) / m, b = q * 2.39996 + s * 3.; off = sqrt(1. - zz * zz) * vec2(cos(b), sin(b)) * (.72 + .3 * h(q + s)); late = .10 + .42 * h(q * 3.1 + s); float z2 = 1. - 2. * (n + .5) / M; d = vec3(sqrt(1. - z2 * z2) * vec2(cos(n * 2.4 + q), sin(n * 2.4 + q)), z2); sp = .30; }
  else if (kind < 4.5) { float m = 13., q = mod(j, m), b = (q + .5 * h(q + s)) / m * 6.2832; vec2 u = vec2(cos(b), sin(b)) * (.62 + .38 * h(q * 2. + s)); d = vec3(u + (vec2(h(j), h(j + 9.)) - .5) * .11, 0.); sp = .5 + .6 * g; }
  else if (kind < 5.5) { float b = j / N * 6.2832, hx = pow(sin(b), 3.), hy = (13. * cos(b) - 5. * cos(2. * b) - 2. * cos(3. * b) - cos(4. * b)) / 16.; float tl = (h(s) - .5) * .5; d = vec3(mat2(cos(tl), sin(tl), -sin(tl), cos(tl)) * vec2(hx, hy + .12), 0.); sp = mod(j, 5.) < 1. ? .5 : .98 + .04 * g; }
  else if (kind < 6.5) { if (mod(j, 5.) < 2.) { float b = j * 2.39996, tl = .35 + .5 * (h(s) - .5); d = vec3(mat2(cos(tl), sin(tl), -sin(tl), cos(tl)) * vec2(cos(b), .26 * sin(b)), 0.); sp = 1.25 + .03 * g; } else sp = .62; }
  else if (kind > 7.5) { float m = 9., q = mod(j, m), b = (q / (m - 1.) - .5) * 1.25; d = vec3(sin(b), cos(b), 0.) + vec3(h(j) - .5, h(j + 3.) - .5, 0.) * .035; sp = .86 + .14 * cos(b) - .30 * h(j * 3.) * h(j); }
  return d; }
void main(){ int s = gl_InstanceID / ${PER}; float j = float(gl_InstanceID - s * ${PER}); vec4 A = uA[s], B = uB[s]; vC = vec3(0.); vS = position.xy; vG = 0.; vR = 9.; gl_Position = vec4(9., 9., 0., 1.); if (A.w < -.5) return; float t = A.z, R = B.x, seed = B.y, a = position.x;
  if (t < 0.) { if (A.w > 7.5 || j > 5.5) return; // 升上去：一条细尾，有的边升边撒几点
    float T1 = t - a * (j < .5 ? .34 : .12) - j * .05, f0 = clamp(1. + T1 / ${RISE}, 0., 1.), f1 = clamp(f0 - .01, 0., 1.); vec2 p = vec2(A.x + sin(f0 * 9. + seed) * .0016 - (1. - f0) * .02 * (h(seed) - .5) * 4., A.y * (1. - pow(1. - f0, 2.2))); if (f0 <= 0.) return; p += vec2(h(j + seed) - .5, -h(j)) * .004 * step(.5, j); gl_Position = clip(p + vec2(position.y * .0011 * (1. - a), 0.)); vC = vec3(1., .66, .34) * (1. - a) * (1. - a) * (j < .5 ? 1.5 : .5) * smoothstep(0., .25, -t / ${RISE}) * B.w; return; }
  float sp, late; vec2 off; vec3 d = way(A.w, j, seed, sp, off, late); float g = h(j * 7.7 + seed), kd = 2.1, gv = .030, tail = .16, wd = .00092, life = B.z;
  vec3 c1 = uC[s], c2 = uD[s]; bool gold = false; float k = A.w;
  if (k > .5 && k < 1.5) { tail = 1.5; kd = 1.7; } else if (k > 1.5 && k < 2.5) { kd = 1.45; gv = .042; tail = 2.6; gold = true; } else if (k > 2.5 && k < 3.5) { kd = 3.2; tail = .15; } else if (k > 3.5 && k < 4.5) { kd = 1.7; gv = .05; tail = 1.8; wd = .0017; gold = true; } else if (k > 4.5 && k < 5.5) { gv = .018; wd = .0013; } else if (k > 6.5 && k < 7.5) { kd = 1.9; gv = .034; tail = .05; wd = .0014; } else if (k > 7.5) { kd = 1.25; gv = .11; tail = .55; }
  float u = t - late; if (u < 0.) { if (mod(j, 17.) > 16.) return; } float x = max(u - a * min(tail, max(u, 0.)), 0.), E = 1. - exp(-kd * x), E0 = 1. - exp(-6. * t);
  vec2 dr = d.xy * sp * R, p = A.xy + off * R * E0 + dr * E - vec2(-.006 * x, gv * (x - E / kd) / kd * (.8 + .4 * g)) - vec2(0., .012 * a * a * tail); if (u < 0.) p = A.xy + off * R * (1. - exp(-6. * max(t - a * .1, 0.)));
  vec2 vel = dr * kd * (1. - E) - vec2(-.006, gv * E / kd); if (length(vel) < 1e-5) vel = vec2(0., -1e-4); vec2 nrm = normalize(vec2(-vel.y, vel.x)); float w = wd * (.75 + .5 * g) * mix(1., .45, a); bool dot1 = tail < .5; if (dot1) { w = wd * 1.25 * (.7 + .6 * g); vR = a * 2. - 1.; } vec2 hd = dot1 ? normalize(vel) * w * (1. - 2. * a) : a <= 0. ? normalize(vel) * w : vec2(0.); gl_Position = clip(p + nrm * position.y * w + hd);
  float end = life * (.66 + .34 * g), on = smoothstep(0., .03, u) * (1. - smoothstep(end * .62, end, u)); if (u < 0.) on = .35; // 每颗烧完的时候不一样
  float tw = k > 6.5 && k < 7.5 ? step(.60, h(floor(uClock * 13. + g * 40.) + j)) * 2.6 * smoothstep(.15, .6, u) + .10 : mix(1., .25 + 1.6 * step(.5, h(floor(uClock * 22. + g * 50.) + j * 1.7)), smoothstep(end * .45, end * .75, u));
  float ch = smoothstep(.75, 1.25, u + .25 * g); vec3 col = gold ? mix(c1, c2, smoothstep(.2, 1., a + u / life * .8)) : k < 3. || k > 6.5 ? mix(c1, c2, ch) : (k > 5.5 && mod(j, 5.) < 2.) || (k > 2.5 && k < 3.5 && h(mod(j, 17.) + seed) > .5) ? c2 : c1; if (k < 1.5 && mod(j, 4.) < 1.) col = c2; if (k > .5 && k < 1.5) col = mix(col, vec3(1., .62, .28), smoothstep(.06, .30, a)); if (k > 7.5) col = mix(vec3(1., .86, .66), col, .5);
  float lm = dot(col, vec3(.3, .59, .11)); col *= mix(1., .55 / max(lm, .10), .5); col = mix(vec3(1.5, 1.35, 1.1), col, smoothstep(0., .22, u)); // 刚炸开是白的
  float fd = dot1 ? mix(1., .6, u / life) : pow(1. - a, gold || k == 1. ? 1.25 : 1.8) * mix(1., .55, smoothstep(.0, 1., u / life)); vG = gold || (k > .5 && k < 1.5) || k > 7.5 ? 1. : 0.; vS = vec2(a * (tail > .5 ? 46. : 5.) + g * 31. - uClock * (tail > .5 ? 3. : 0.), position.y); vC = col * on * tw * fd * B.w * (gold ? .85 : k > .5 && k < 1.5 ? 2.0 : k > 7.5 ? .9 : 4.2) * (1. + 1.4 * exp(-u * 3.)); }`;
const SPARKF = /* glsl */ `precision highp float; in vec3 vC; in vec2 vS; in float vG, vR; out vec4 o; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } void main(){ float m = 1. - vS.y * vS.y; if (vR < 1.5) m *= max(0., 1. - vR * vR); m *= m; float g = mix(1., .30 + 1.5 * h(vec2(floor(vS.x), 3.)), vG * .8); o = vec4(vC * m * g, 0.); }`;
// 光团与烟：一发一团光、七团烟。烟留在原处慢慢散、随风走，被后来开的照亮
const PUFF = 8; const SMOKE = /* glsl */ `${HEAD} uniform vec3 uLit; uniform float uHeavy; out vec2 vP; out vec4 vC; out float vK; void main(){ int s = gl_InstanceID / ${PUFF}, i = gl_InstanceID - s * ${PUFF}; vec4 A = uA[s], B = uB[s]; vP = position.xy; vC = vec4(0.); vK = 0.; gl_Position = vec4(9., 9., 0., 1.); if (A.w < -.5 || A.z < 0.) return; float t = A.z, j = float(i), sd = B.y + j * 3.7; bool fan = A.w > 7.5;
  if (i == 0) { if (fan) return; vec3 c = mix(uC[s], uD[s], smoothstep(.7, 1.3, t)); float f = exp(-t * (A.w > 1.5 && A.w < 2.5 ? .55 : 1.2)); gl_Position = clip(A.xy + position.xy * B.x * 2.1); vC = vec4((c * .085 * f + vec3(1.5, 1.3, 1.05) * exp(-t * 15.) * .42) * B.w, 0.); return; }
  float a = h(sd) * 6.283, q = 1. - exp(-t * 1.6), sz = B.x * (.30 + .42 * q + .045 * t) * (.8 + .5 * h(sd + 2.)); vec2 p = A.xy + vec2(cos(a), sin(a)) * B.x * .62 * q * sqrt(h(sd + 1.)) + vec2(.011 * t, -.004 * t); if (fan) p = A.xy + vec2((j / 7. - .5) * .34, .02 + .06 * h(sd)); gl_Position = clip(p + position.xy * sz); float al = smoothstep(.1, 1.2, t) * exp(-t * .30) * smoothstep(9.5, 6., t) * .17 * uHeavy; vC = vec4((uLit * .30 + uC[s] * .16 * exp(-t * 1.1) + vec3(.012, .016, .030)) * al, al); vK = sd; }`;
const SMOKEF = /* glsl */ `precision highp float; in vec2 vP; in vec4 vC; in float vK; out vec4 o; uniform float uClock; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ float l = length(vP), m = smoothstep(1., 0., l); if (vK == 0.) { o = vC * m * m * m; return; } vec2 q = vP * 1.7 + vK; float f = n(q + uClock * .03) * .55 + n(q * 2.3 - uClock * .04) * .3 + n(q * 5.1) * .15; o = vC * m * smoothstep(.22, .72, f + .25 * m); }`;

const arr = <X,>(f: () => X) => Array.from({ length: NS }, f);
let kit: { rt: T.WebGLRenderTarget; scene: T.Scene; cam: T.Camera } | null = null, list: Shot[] = [], head = 0, over = 0, wall = 0, heavy = 1, live = false, floor = -1e9;
const u = { uA: { value: arr(() => new T.Vector4(0, 0, 0, -1)) }, uB: { value: arr(() => new T.Vector4()) }, uC: { value: arr(() => new T.Color()) }, uD: { value: arr(() => new T.Color()) }, uClock: { value: 0 }, uLit: { value: new T.Color(0, 0, 0) }, uHeavy: { value: 1 } };
/** 此刻花火照出来的光：颜色 × 多亮。山、水、对岸都跟着亮一下 */
export const glow = new T.Color(0, 0, 0);
/** 每帧告诉它放到第几秒。歌停了，已经升空的照样开完，不停在半空 */
export const cue = (id: string | null, p: Plan | null, t: number) => { const now = performance.now() / 1000, dt = Math.min(.1, now - wall); wall = now; if (!id || !p) { list = []; return; } const L = show(id, p); if (L !== list) { list = L; over = 0; floor = -1e9; heavy = (LOOK[id] ?? PLAIN).smoke; } if (Math.abs(t - head) < 1e-4) over += dt; else { if (over > .3) floor = head + RISE; over = 0; if (t < head - 1) floor = -1e9; } head = t; };
const POW: Record<Kind, number> = { botan: 1, kiku: 1.1, kamuro: 1.3, senrin: 1, yashi: .9, kokoro: .8, dosei: .9, tenmetsu: .6, tora: .5 };
/** 把此刻在天上的摆进 uniform；一发都没有就不画 */
const place = () => { let n = 0; glow.setRGB(0, 0, 0); for (let i = list.length - 1; i >= 0 && n < NS; i -= 1) { const s = list[i], a = head + over - s.at; if (a < -RISE || a > 9.5 || s.at < floor || (over > 0 && s.at - RISE > head)) continue; const D = DUR[s.kind]; u.uA.value[n].set(s.x + (a + RISE) * .009, s.y, a, KIND.indexOf(s.kind)); u.uB.value[n].set(s.r, s.seed, D, s.gain); u.uC.value[n].copy(s.a); u.uD.value[n].copy(s.b);
    if (a > 0) { const f = Math.min(1, a / .04) * (2.4 * Math.exp(-a * 9) + Math.exp(-a * 1.5 * 2.6 / D)) * (s.r / .14) * s.gain * POW[s.kind]; glow.r += (s.a.r * .7 + .3) * f; glow.g += (s.a.g * .7 + .25) * f; glow.b += (s.a.b * .7 + .22) * f; } n += 1; } for (let i = n; i < NS; i += 1) u.uA.value[i].w = -1; return n; };
/** 画这一帧的花火；返回天上有没有东西 */
export const paint = (r: T.WebGLRenderer): boolean => {
  if (!list.length && !live) return false; const n = place(); u.uClock.value = performance.now() / 1000 % 997; if (!n) { if (live) { live = false; fireUniforms.uFire.value = none; } return false; }
  if (!kit) { const rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }), scene = new T.Scene(), strip = new T.InstancedBufferGeometry(), quad = new T.InstancedBufferGeometry(), pos: number[] = [], ix: number[] = []; for (let i = 0; i <= SEG; i += 1) { const a = (i / SEG) ** 1.4; pos.push(a, -1, 0, a, 1, 0); if (i < SEG) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    strip.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); strip.setIndex(ix); strip.instanceCount = NS * PER; quad.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]); quad.instanceCount = NS * PUFF;
    const mk = (v: string, f: string, g: T.BufferGeometry, src: T.BlendingDstFactor, o: number) => { const m = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: `in vec3 position; ${v}`.replace('in vec3 position; precision highp float;', 'precision highp float; in vec3 position;'), fragmentShader: f, uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: src, blendSrcAlpha: T.OneFactor, blendDstAlpha: src })); m.frustumCulled = false; m.renderOrder = o; scene.add(m); };
    mk(SMOKE, SMOKEF, quad, T.OneMinusSrcAlphaFactor, 0); mk(SPARK, SPARKF, strip, T.OneFactor, 1); kit = { rt, scene, cam: new T.Camera() }; }
  u.uLit.value.copy(glow).multiplyScalar(.55); u.uHeavy.value = heavy; const was = r.getRenderTarget(), c0 = r.getClearColor(new T.Color()), a0 = r.getClearAlpha(), ac = r.autoClear; r.setRenderTarget(kit.rt); r.setClearColor(0, 0); r.autoClear = true; r.render(kit.scene, kit.cam); r.setRenderTarget(was); r.setClearColor(c0, a0); r.autoClear = ac; fireUniforms.uFire.value = kit.rt.texture; live = true; return true; };
/** 趁黑先画一回空的，让显卡把着色器备好 */
export const warm = (r: T.WebGLRenderer) => { if (kit) return; const was = list; list = [{ at: head - 1, kind: 'kiku', x: 0, y: 2, r: .01, a: new T.Color(0, 0, 0), b: new T.Color(0, 0, 0), seed: 1, gain: 0 }]; paint(r); list = was; };
