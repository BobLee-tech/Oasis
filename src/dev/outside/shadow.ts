// 太阳投下的影子：从太阳那边看一眼树、房子、坡，把「这条光线上最高的东西有多高」记在一张图里。
// 图铺在沿路 340 米、离窗 4 到 270 米的地上，跟着地走、不跟着车走，所以不必每帧画：车走出十来米、或者过了一秒才重画一次。
// 一点 P 沿着光线落到水平面上的位置是 P.xz − P.y × 太阳方向的斜率；图里记的高度比 P 高，P 就在影子里。
import * as T from 'three';
import type { Row } from './terra';
export const RX = 170, D0 = 4, D1 = 270;
/** 着色器里取影子：uSd 图心 X、斜率 x、斜率 D、浓淡 */
export const SHADOW = /* glsl */ `
uniform sampler2D uSh; uniform vec4 uSd;
vec2 shUv(vec3 P){ vec2 q = P.xz - P.y * uSd.yz; return vec2((q.x - uSd.x) / ${(RX * 2).toFixed(1)} + .5, (q.y - ${D0.toFixed(1)}) / ${(D1 - D0).toFixed(1)}); }
float shOut(vec2 u){ vec2 e = min(u, 1. - u); return smoothstep(0., .03, e.x) * smoothstep(-.001, .001, u.y) * smoothstep(0., .10, 1. - u.y); }
float shAt(vec2 u, float y, float bias, float soft){ return smoothstep(bias, bias + soft, textureLod(uSh, u, 0.).r - y); }
/** 0 照着，1 在影里。离挡光的东西越远，边越软 */
float castOn(vec3 P, float bias){ if (uSd.w < .01) return 0.; vec2 u = shUv(P); float o = shOut(u); if (o <= 0.) return 0.; // 图上一格三十来厘米，高度在格子之间是斜着过去的：拿「高出多少的一大半」当软边，边就摊在一格里，不会一圈圈地硬切
  float d0 = textureLod(uSh, u, 0.).r - P.y, hi = clamp(d0, 0., 14.); vec2 r = (.26 + .055 * hi) * vec2(${(1 / (RX * 2)).toFixed(6)}, ${(1 / (D1 - D0)).toFixed(6)}); vec4 d = vec4(textureLod(uSh, u + r * vec2(.9, .35), 0.).r, textureLod(uSh, u + r * vec2(-.35, .9), 0.).r, textureLod(uSh, u + r * vec2(-.9, -.35), 0.).r, textureLod(uSh, u + r * vec2(.35, -.9), 0.).r) - P.y; float soft = .4 + .75 * clamp(max(d0, max(max(d.x, d.y), max(d.z, d.w))), 0., 9.); vec4 k = smoothstep(vec4(bias), vec4(bias + soft), d); float s = smoothstep(bias, bias + soft, d0) * 2. + dot(k, vec4(1.)); s = 6. * smoothstep(0., .8, s / 6.); return s / 6. * o * uSd.w; }
float castSoft(vec3 P, float bias, float soft){ if (uSd.w < .01) return 0.; vec2 u = shUv(P); return shAt(u, P.y, bias, soft) * shOut(u) * uSd.w; }
`;
const POS = 'vec4 put(vec3 P){ vec2 u = shUv(P); vY = P.y; return vec4(u * 2. - 1., 0., 1.); }';
const treeV = (head: string) => `${head}
attribute vec4 aA; attribute vec2 aB; varying float vY; varying vec2 vUv; ${POS}
void main(){ gl_Position = vec4(0., 0., -9., 1.); vUv = vec2(0.); vY = 0.; float pit = aA.z, c = floor(uSd.x / pit) + aA.w; vec2 id = vec2(c, aB.y); vec4 r = rn(id, 17), q = rn(id, 53); vec2 p = vec2((c + .08 + .84 * r.x) * pit, aA.x + aA.y * (r.y - .5)); Plant g; g.on = 0.; g.size = vec2(1.); g.cell = 0.; g.tint = vec3(1.); g.sink = 0.; g.sway = 0.; g.tex = 1.; sow(int(aB.x + .5), p, r, q, g); if (g.on < .5) return;
  vec4 A = atlas(1); float cx = mod(g.cell, A.x), cy = floor(g.cell / A.x + .001); vUv = vec2((cx + mix(.01, .99, position.x)) / A.x, 1. - (cy + 1. - mix(.01, .99, position.y)) / A.y);
  // 朝着太阳立一张；太阳高了，这一张往后仰，不至于只剩一条线
  float sl = length(uSd.yz), hi = 1. / sqrt(1. + sl * sl); vec2 s = uSd.yz / max(sl, 1e-3), sd = vec2(s.y, -s.x); float h = hgt(p) - g.sink, v = position.y; vec2 o = p + sd * (position.x - .5) * g.size.x - s * (v - .55) * g.size.x * .85 * hi * hi * step(.01, v); gl_Position = put(vec3(o.x, h + v * g.size.y, o.y)); }`;
const treeF = `precision highp float; uniform sampler2D uP1; varying float vY; varying vec2 vUv; void main(){ if (texture2D(uP1, vUv).a < .42) discard; gl_FragColor = vec4(vY); }`;
const boxV = (head: string) => `${head}
attribute vec4 aA; attribute vec2 aB; attribute float aK; varying float vY; ${POS}
void main(){ gl_Position = vec4(0., 0., -9., 1.); vY = 0.; float pit = aA.z, c = floor(uSd.x / pit) + aA.w; vec2 id = vec2(c, aB.y); vec4 r = rn(id, 1017), q = rn(id, 1053); vec2 p = vec2((c + .5) * pit, aA.x + aA.y * .5); Block b; b.on = 0.; b.size = vec3(1.); b.yaw = 0.; b.at = p; b.base = 0.; build(int(aB.x + .5), id, p, r, q, aA, b); if (b.on < .5) return; float s = sin(b.yaw), co = cos(b.yaw); vec3 o = position * b.size; o.xz = vec2(co * o.x + s * o.z, -s * o.x + co * o.z); gl_Position = put(vec3(b.at.x + o.x, b.base + o.y, b.at.y - o.z)); }`;
const landV = (head: string) => `${head}
varying float vY; ${POS}
void main(){ vec2 p = vec2(floor(uSd.x / 4.) * 4. + position.x * ${(RX * 2 + 60).toFixed(1)}, position.y); gl_Position = put(vec3(p.x, hgt(p), p.y)); }`;
const flatF = 'precision highp float; varying float vY; void main(){ gl_FragColor = vec4(vY); }';
const wide = (r: Row, tree: boolean) => { const l: number[][] = []; let D = r.d0, j = 0; while (D < r.d1 && D < 330) { const gap = tree ? D * (r.step - 1) : r.step > 3 ? r.step : D * (r.step - 1), pit = Math.max(r.pit, r.per * D), m = Math.ceil((RX + 70) / pit) + 1; for (let i = -m; i <= m; i++) l.push([D, gap, pit, i, r.kind, j + r.kind * 1000]); D += gap; j++; } return l; };
const fill = (g: T.InstancedBufferGeometry, l: number[][]) => { g.setAttribute('aA', new T.InstancedBufferAttribute(new Float32Array(l.flatMap((x) => x.slice(0, 4))), 4)); g.setAttribute('aB', new T.InstancedBufferAttribute(new Float32Array(l.flatMap((x) => x.slice(4))), 2)); g.instanceCount = l.length; return g; };
type U = Record<string, { value: unknown }>;
export interface Caster { scene: T.Scene; mats: T.ShaderMaterial[]; x: number; at: number; k: number[]; ready: boolean; asked?: boolean }
export const uniforms: U = { uSh: { value: null }, uSd: { value: new T.Vector4(0, 1, -1, 0) } };
/** trees：哪几行是树（kind 1、贴图 uP1）；boxes：房子 */
export const caster = (head: string, uni: U, trees: Row[], boxes: [Row[], T.BufferGeometry][]): Caster => { const scene = new T.Scene(), mats: T.ShaderMaterial[] = [], put = (g: T.BufferGeometry, vs: string, fs: string) => { const m = new T.ShaderMaterial({ uniforms: uni as never, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false, transparent: true, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor }); m.uniforms = uni as never; const q = new T.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; scene.add(q); mats.push(m); };
  { const NX = 100, NY = 76, a = new Float32Array(NX * NY * 3), ix: number[] = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) a.set([i / (NX - 1) - .5, D0 + (D1 + 60 - D0) * Math.pow(j / (NY - 1), 1.35), 0], (j * NX + i) * 3); for (let j = 0; j + 1 < NY; j++) for (let i = 0; i + 1 < NX; i++) { const p = j * NX + i; ix.push(p, p + 1, p + NX, p + 1, p + NX + 1, p + NX); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setIndex(ix); put(g, landV(head), flatF); }
  for (const [rows, src] of boxes) { const g = new T.InstancedBufferGeometry(); g.setIndex(src.getIndex()); g.setAttribute('position', src.getAttribute('position')); g.setAttribute('aK', src.getAttribute('aK')); put(fill(g, rows.flatMap((r) => wide(r, false))), boxV(head), flatF); }
  if (trees.length) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); put(fill(g, trees.flatMap((r) => wide(r, true))), treeV(head), treeF); }
  return { scene, mats, x: 1e9, at: -9, k: [], ready: false }; };
let map: T.WebGLRenderTarget | null = null, whose: Caster | null = null; const cam = new T.Camera(), clear = new T.Color();
const target = () => map ??= new T.WebGLRenderTarget(1024, 1024, { type: T.HalfFloatType, format: T.RedFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
export const compile = (r: T.WebGLRenderer, c: Caster) => { c.asked = true; const was = r.getRenderTarget(); r.setRenderTarget(target()); const p = r.compileAsync(c.scene, cam).then(() => { c.ready = true; }).catch(() => undefined); r.setRenderTarget(was); return p; };
/** key：地势随歌变的那几个数；变了就重画 */
export const cast = (r: T.WebGLRenderer, c: Caster | undefined, u: U, mid: number, t: number, key: number[]) => { if (c && !c.asked) void compile(r, c); const sd = uniforms.uSd.value as T.Vector4, L = u.uSunD.value as T.Vector3, on = !c || !c.ready ? 0 : Math.max(0, 1 - (u.uNight.value as number) * 1.35) * (1 - T.MathUtils.smoothstep(u.uCloud.value as number, .35, .8)) * (1 - T.MathUtils.smoothstep(u.uFog.value as number, .2, .6)) * T.MathUtils.smoothstep(L.y, -.02, .04); if (!c || on < .02) { sd.w = 0; return; }
  const moved = Math.abs(mid - c.x) > 9, old = Math.abs(t - c.at) > 1.2, diff = key.some((x, i) => Math.abs(x - (c.k[i] ?? 1e9)) > .004) && Math.abs(t - c.at) > .12; if (whose === c && !moved && !old && !diff) { sd.w = on; return; }
  c.x = mid; c.at = t; c.k = key; whose = c; const y = Math.max(L.y, .17); sd.set(mid, L.x / y, -L.z / y, on); const m = target(); uniforms.uSh.value = null; const was = r.getRenderTarget(), auto = r.autoClear, al = r.getClearAlpha(); r.getClearColor(clear); r.autoClear = false; r.setClearColor(0, 0); r.setRenderTarget(m); r.clear(); r.render(c.scene, cam); r.setRenderTarget(was); r.autoClear = auto; r.setClearColor(clear, al); uniforms.uSh.value = m.texture; };
