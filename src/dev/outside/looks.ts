// 一首歌一种画法：风景照旧画出来，再过一道笔。只管窗外，车厢里不变。
//   清透 不过笔，原样；水彩 颜色往边上积、纸纹里沉着颗粒；厚涂 笔触顺着形走，颜料有厚度；
//   新版画 川濑巴水那一路：几块平色、一道道晕、墨线、木纹；胶片 灯和太阳边上泛红，有颗粒；波普 颜色分得干脆，暗处偏紫，带网点。
// 笔触是各向异性 Kuwahara（Kyprianidis 2009 那个办法）：先看每一处的走向，再顺着它取最平的一瓣。
import * as T from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

export type LookName = 'clear' | 'mizue' | 'atsunuri' | 'hanga' | 'film' | 'pop';
export const LOOK_CN: Record<LookName, string> = { clear: '清透', mizue: '水彩', atsunuri: '厚涂', hanga: '新版画', film: '胶片', pop: '波普' };
/** 一张专辑一个底子：少年时的水彩、寄信人的胶片、旅人的水彩本、偷来的油画、一册画集、夜里的胶片、清透的初音 */
const ALBUM: [string, LookName][] = [['y_17_', 'mizue'], ['y_18_', 'clear'], ['y_19e_', 'mizue'], ['y_19_', 'film'], ['y_20_', 'atsunuri'], ['y_23_', 'atsunuri'], ['a_', 'film'], ['m_', 'clear']];
/** 单首另定的 */
const SONG: Record<string, LookName> = {
  y_17_03: 'clear', y_17_04: 'clear', y_17_06: 'hanga',
  y_18_01: 'mizue', y_18_02: 'pop', y_18_03: 'atsunuri', y_18_04: 'hanga', y_18_06: 'film', y_18_08: 'hanga',
  y_19_01: 'atsunuri', y_19_02: 'clear', y_19_03: 'hanga', y_19_05: 'clear', y_19_06: 'pop', y_19_08: 'mizue', y_19_11: 'mizue', y_19_12: 'hanga', y_19_14: 'atsunuri',
  y_19e_03: 'clear', y_19e_04: 'film', y_19e_07: 'clear', y_19e_09: 'hanga', y_19e_12: 'clear', y_19e_13: 'clear',
  y_20_05: 'hanga', y_20_06: 'pop', y_20_09: 'clear', y_20_10: 'film', y_20_11: 'hanga', y_20_13: 'hanga', y_20_14: 'mizue',
  y_23_03: 'mizue', y_23_04: 'hanga', y_23_05: 'pop', y_23_07: 'hanga', y_23_09: 'mizue', y_23_10: 'hanga',
  a_02: 'mizue', a_03: 'mizue', a_04: 'hanga', a_07: 'clear', a_08: 'clear', a_11: 'mizue',
  m_04: 'mizue', m_05: 'mizue', m_07: 'pop', m_09: 'hanga', m_11: 'pop', m_13: 'mizue', m_14: 'mizue', m_15: 'mizue', m_18: 'hanga', m_19: 'mizue', m_21: 'pop', m_23: 'pop', m_24: 'pop', m_25: 'film', m_26: 'mizue', m_27: 'film', m_30: 'atsunuri',
};
export const lookOf = (id: string): LookName => SONG[id] ?? ALBUM.find(([a]) => id.startsWith(a))?.[1] ?? 'clear';
/** 此刻用哪一种（mood.ts 换场时写） */
export const look = { now: 'clear' as LookName };

const V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
// 画的时候在「看起来的明暗」里画：先压进 0 到 1，画完再放回去
const ENC = 'vec3 enc(vec3 c){ c = max(c, 0.); return pow(c / (1. + c), vec3(.4545)); } vec3 dec(vec3 c){ c = pow(clamp(c, 0., .985), vec3(2.2)); return c / (1. - c); } float L(vec3 c){ return dot(c, vec3(.3, .59, .11)); }';
const TENSOR = `precision highp float; varying vec2 vUv; uniform sampler2D uIn; uniform vec2 uPx; ${ENC} vec3 g(float x, float y){ return enc(texture2D(uIn, vUv + vec2(x, y) * uPx).rgb); } void main(){ vec3 a = g(-1., -1.), b = g(0., -1.), c = g(1., -1.), d = g(-1., 0.), e = g(1., 0.), f = g(-1., 1.), h = g(0., 1.), i = g(1., 1.); vec3 x = (c + 2. * e + i - a - 2. * d - f) * .25, y = (f + 2. * h + i - a - 2. * b - c) * .25; gl_FragColor = vec4(dot(x, x), dot(x, y), dot(y, y), 1.); }`;
const BLUR = 'precision highp float; varying vec2 vUv; uniform sampler2D uIn; uniform vec2 uPx; void main(){ vec4 s = vec4(0.); float w = 0.; for (int i = -5; i <= 5; i++) { float f = float(i), k = exp(-f * f / 11.); s += texture2D(uIn, vUv + uPx * f) * k; w += k; } gl_FragColor = s / w; }';
const PAINT = /* glsl */ `precision highp float; varying vec2 vUv; uniform sampler2D uIn, uTs; uniform vec2 uPx, uRes; uniform float uSc, uT, uDark; uniform vec3 uOut; uniform float uRain, uFest; ${ENC}
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n2(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
vec3 S(vec2 u){ return enc(textureLod(uIn, u, 0.).rgb); }
vec2 dirAt(vec2 uv, out float A, out float M){ vec3 t = texture2D(uTs, uv).xyz; float q = sqrt(max(0., (t.x - t.z) * (t.x - t.z) + 4. * t.y * t.y)), l1 = .5 * (t.x + t.z + q), l2 = .5 * (t.x + t.z - q); vec2 v = vec2(l1 - t.x, -t.y); M = sqrt(max(l1, 0.)); A = l1 + l2 > 1e-7 ? (l1 - l2) / (l1 + l2) : 0.; return dot(v, v) > 1e-12 ? normalize(v) : vec2(0., 1.); }
// 顺着走向、取最平的一瓣。r 是笔有多粗：越粗越糊、也越慢（12-30 都收细了两成，窗外更清楚）
vec3 brush(vec2 uv, float r, float sharp, vec2 dir, float A){
  float a = r * clamp((1. + A) / 1., .5, 2.), b = r * clamp(1. / (1. + A), .5, 2.); vec2 e = dir; mat2 SR = mat2(.5 / a * e.x, .5 / b * -e.y, .5 / a * e.y, .5 / b * e.x); int mx = int(ceil(sqrt(a * a * e.x * e.x + b * b * e.y * e.y))), my = int(ceil(sqrt(a * a * e.y * e.y + b * b * e.x * e.x)));
  vec4 m[8]; vec3 s[8]; for (int k = 0; k < 8; k++) { m[k] = vec4(0.); s[k] = vec3(0.); } float zeta = 2. / r, eta = (zeta + cos(.58)) / (sin(.58) * sin(.58));
  for (int y = -my; y <= my; y++) for (int x = -mx; x <= mx; x++) { vec2 v = SR * vec2(float(x), float(y)); float d = dot(v, v); if (d > .25) continue; vec3 c = S(uv + vec2(float(x), float(y)) * uPx * uSc); float w[8]; float sum = 0., z; v *= 2.; float vx = zeta - eta * v.x * v.x, vy = zeta - eta * v.y * v.y; z = max(0., v.y + vx); w[0] = z * z; z = max(0., -v.x + vy); w[2] = z * z; z = max(0., -v.y + vx); w[4] = z * z; z = max(0., v.x + vy); w[6] = z * z; vec2 q = .70710678 * vec2(v.x - v.y, v.x + v.y); vx = zeta - eta * q.x * q.x; vy = zeta - eta * q.y * q.y; z = max(0., q.y + vx); w[1] = z * z; z = max(0., -q.x + vy); w[3] = z * z; z = max(0., -q.y + vx); w[5] = z * z; z = max(0., q.x + vy); w[7] = z * z; for (int k = 0; k < 8; k++) sum += w[k]; float g = exp(-3.125 * d) / max(sum, 1e-5); for (int k = 0; k < 8; k++) { float wk = w[k] * g; m[k] += vec4(c * wk, wk); s[k] += c * c * wk; } }
  vec4 o = vec4(0.); for (int k = 0; k < 8; k++) { if (m[k].w < 1e-5) continue; vec3 c = m[k].rgb / m[k].w, v = abs(s[k] / m[k].w - c * c); float sg = v.r + v.g + v.b, z = min(sharp * 100. * sg, 60.), wk = 1. / (1. + z * z * z * z); o += vec4(c * wk, wk); } return o.rgb / max(o.w, 1e-12); }
// 顺着走向拉长的噪声：笔毛
float bristle(vec2 uv, float f){ vec2 p = uv * uRes / uSc; float s = 0., A, M; for (int k = -1; k <= 1; k += 2) { vec2 q = p; for (int i = 0; i < 4; i++) { vec2 e = dirAt(q * uSc / uRes, A, M); q += e * 2.4 * float(k); s += n2(q * f); } } return s / 8.; }
float paper(vec2 p){ return n2(p * .9) * .35 + n2(p * .43 + 9.) * .4 + n2(p * .19 + 3.) * .25; }
void main(){ vec2 P = vUv * uRes / uSc; vec3 raw = textureLod(uIn, vUv, 0.).rgb; if (dot(abs(raw - uOut), vec3(1.)) < .002 * (uOut.r + uOut.g + uOut.b)) { gl_FragColor = vec4(raw, 1.); return; } // 窗框外头的一片，不用过笔
  float A, M; vec2 dir = dirAt(vUv, A, M); vec3 c;
#if LOOK == 1
  { vec2 wob = (vec2(n2(P * .06), n2(P * .06 + 31.)) - .5) * 2.4 * uPx * uSc; c = brush(vUv + wob, 2.5, 6., dir, A); vec3 wide = S(vUv + vec2(5., 0.) * uPx * uSc) + S(vUv - vec2(5., 0.) * uPx * uSc) + S(vUv + vec2(0., 5.) * uPx * uSc) + S(vUv - vec2(0., 5.) * uPx * uSc); float pp = paper(P), ed = clamp((L(wide) * .25 - L(c)) * 5., 0., 1.), po = n2(P * .018 + 5.) * .6 + n2(P * .047) * .4;
    float sat = mix(1.16, 1.05, uDark); c = mix(vec3(L(c)), c, sat); vec3 cc = mix(c, 1. - (1. - c) * .86, (1. - uDark) * .8); float d = 1. + (pp - .5) * .55 + ed * .75 * (1. - .85 * uDark) + (po - .5) * .55; c = cc * (1. - (1. - cc) * (d - 1.)); c = mix(c, vec3(.985, .975, .95), (1. - uDark) * .30 * smoothstep(.70, .97, L(cc)) * (.6 + .8 * pp)); c *= mix(vec3(1.), vec3(1.005, .997, .975), 1. - uDark); }
#elif LOOK == 2
  { vec2 wob = (vec2(n2(P * .045), n2(P * .045 + 31.)) - .5) * 2.4 * uPx * uSc; c = brush(vUv + wob, 3.1, 9., dir, A); float b0 = bristle(vUv, .20), b1 = bristle(vUv + vec2(-1.6, 2.1) * uPx * uSc, .20), th = smoothstep(.15, .75, n2(P * .021 + 3.) * .6 + n2(P * .06) * .4), hl = (b0 - b1) * 3.2 * (.35 + .9 * th); // th：有的地方堆得厚，有的地方薄得见布
    c = mix(vec3(L(c)), c, 1.10); { vec3 m = clamp(c, 0., 1.); c += (m * m * (3. - 2. * m) - m) * .24; } vec3 tint = (n2(P * .030 + 11.) - .5) * vec3(1., .15, -1.) + (n2(P * .021 + 47.) - .5) * .5; c *= 1. + tint * .085 + (b0 - .5) * .13; c += hl * .026 * (.30 + L(c)); vec2 w = P * 1.05; float cv = .5 + .25 * (sin(w.x * 1.9) + sin(w.y * 1.9)) ; c *= 1. - .05 * (1. - th) * cv; }
#elif LOOK == 3
  { c = brush(vUv, 2.6, 10., dir, A); float l = L(c), N = 8., q = l * N, st = (floor(q) + smoothstep(.36, .64, fract(q))) / N; vec3 ch = c / max(l, .02); float gr = n2(vec2(P.x * .012 + n2(P * .01) * 1.2, P.y * .55)) * .6 + n2(vec2(P.x * .03, P.y * 1.3)) * .4, pp = paper(P * 1.1); c = ch * mix(l, st, .82 - .60 * uFest); c = mix(vec3(L(c)), c, 1.05); vec3 ink = mix(vec3(.10, .12, .20), vec3(.02, .03, .08), uDark); vec2 e4 = dir * uPx * uSc * 5., e3 = vec2(-dir.y, dir.x) * uPx * uSc * 2.6; float A2, M1, M2; dirAt(vUv + e4, A2, M1); dirAt(vUv - e4, A2, M2); M = min(M, min(M1, M2)); /* 一小点不勾边，只勾连得起来的 */ float ln = smoothstep(.02, .10, max(L(S(vUv + e3)), L(S(vUv - e3))) - l) * smoothstep(.055, .150, M) * smoothstep(.02, .22, l) * (1. - smoothstep(.80, .95, l)) * (1. - smoothstep(.15, .7, uDark)); c = mix(c, ink, ln * .52); c *= mix(vec3(1.0, .985, .94), vec3(.96, 1., 1.03), uDark); c *= 1. + (gr - .5) * .11 + (pp - .5) * .10; c = mix(c, vec3(.96, .93, .86), .05 * (1. - uDark));
    if (uRain > .02) { float r = 0., tt = floor(uT * 9.); for (int i = 0; i < 2; i++) { float f = float(i); vec2 q = vec2(P.x + P.y * (.13 + .03 * f), P.y) / vec2(9. + 8. * f, 150. + 60. * f); float cx = floor(q.x), h = h2(vec2(cx, f + mod(tt, 23.))); q.y += h * 9. + tt * .37; float on = step(.35, h2(vec2(cx, floor(q.y) + f * 7.))), fy = fract(q.y); r += on * smoothstep(.5, .1, abs(fract(q.x) - .5) * (9. + 8. * f)) * smoothstep(0., .1, fy) * smoothstep(1., .6, fy) * (.6 + .4 * h); } c = mix(c, mix(vec3(.93, .95, .94), vec3(.55, .64, .80), uDark), min(r, 1.) * .34 * uRain); } }
#elif LOOK == 4
  { vec3 a = texture2D(uIn, vUv).rgb * .5 + (texture2D(uIn, vUv + uPx * vec2(1.1, .5)).rgb + texture2D(uIn, vUv - uPx * vec2(1.1, .5)).rgb) * .25; vec3 g3 = textureLod(uIn, vUv, 3.5).rgb, g5 = textureLod(uIn, vUv, 5.5).rgb; vec3 hot = max(g3 - .55, 0.) * .55 + max(g5 - .45, 0.) * .60; a += hot * vec3(1.05, .34, .12) + g5 * .05; c = enc(a); float l = L(c); c = mix(c, c * c * (3. - 2. * c), .30); c = mix(c, vec3(.13, .155, .175), .16 * (1. - smoothstep(0., .5, l))); c = mix(c, vec3(L(c)), .14); c *= mix(vec3(.96, 1.01, 1.03), vec3(1.045, 1.0, .93), smoothstep(.25, .8, l)); float t = mod(floor(uT * 12.), 53.); vec2 gp = floor(P * 1.1) + vec2(t * 37., t * 17.); float gn = (h2(gp * .173 + .37) + h2(gp.yx * .219 + 5.1) + n2(P * .62 + vec2(t * 7.3, t * 3.1)) - 1.5) * .40; c += gn * .10 * (1. - .55 * smoothstep(.4, .95, l)); }
#elif LOOK == 5
  { c = brush(vUv, 2.5, 12., dir, A); float l = L(c), N = 6., q = l * N, st = (floor(q) + smoothstep(.42, .58, fract(q))) / N; c = c / max(l, .02) * mix(l, st, .7); c = mix(vec3(L(c)), c, 1.42); l = L(c); c = mix(c, vec3(.30, .13, .52) * (.35 + l * 1.5), .46 * (1. - smoothstep(.10, .48, l))); c = mix(c, mix(c, vec3(1., .80, .88), .35), smoothstep(.62, .95, l)); vec2 g = mat2(.8, .6, -.6, .8) * P / 4.6; float dt = length(fract(g) - .5), r = .50 * sqrt(clamp(1. - l * 1.7, 0., 1.)); c = mix(c, c * vec3(.62, .55, .86), smoothstep(r + .12, r - .12, dt) * .40 * smoothstep(.04, .14, l)); vec3 g4 = textureLod(uIn, vUv, 4.).rgb; c += max(enc(g4) - .55, 0.) * vec3(.42, .22, .40); }
#endif
#if LOOK != 4
  if (uFest > .5) { float g = max(L(enc(textureLod(uIn, vUv, 5.).rgb)), L(enc(textureLod(uIn, vUv, 6.5).rgb))); c = mix(c, enc(raw), .88 * smoothstep(.30, .46, g)); } // 花火的光晕是一层层化开的，笔会把它切成台阶
  { vec3 e = enc(raw); float hi = max(L(e) - L(c) - .07, 0.) * smoothstep(.34, .62, L(e)) * mix(.35, 1., uDark); c = mix(c, e, clamp(hi * 5., 0., .95)); } // 星、灯、火星这样的小亮点，是最后点上去的
#endif
  gl_FragColor = vec4(dec(c), 1.); }`;

const mats = new Map<LookName, T.ShaderMaterial>(), ID: Record<LookName, number> = { clear: 0, mizue: 1, atsunuri: 2, hanga: 3, film: 4, pop: 5 };
const un = { uIn: { value: null as T.Texture | null }, uTs: { value: null as T.Texture | null }, uPx: { value: new T.Vector2() }, uRes: { value: new T.Vector2() }, uSc: { value: 1 }, uT: { value: 0 }, uDark: { value: 0 }, uOut: { value: new T.Color() }, uRain: { value: 0 }, uFest: { value: 0 } };
const flat = (f: string, d = 0) => new T.ShaderMaterial({ vertexShader: V, fragmentShader: f, uniforms: un, defines: { LOOK: d }, depthTest: false, depthWrite: false });
const of = (n: LookName) => { let m = mats.get(n); if (!m) { m = flat(PAINT, ID[n]); mats.set(n, m); } return m; };
let tens: T.ShaderMaterial | null = null, blur: T.ShaderMaterial | null = null, q: FullScreenQuad | null = null; const small = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }));
/** from 是画好的风景，过一道笔画到 to。height 按整个画面算，笔触在大屏小屏上一样粗 */
export const paintOver = (r: T.WebGLRenderer, n: LookName, from: T.WebGLRenderTarget, to: T.WebGLRenderTarget, dark: number, t: number, out: T.Color, rain: number, fest: number) => { un.uRain.value = rain; un.uFest.value = fest;
  q ??= new FullScreenQuad(); tens ??= flat(TENSOR); blur ??= flat(BLUR); const w = from.width, h = from.height, sw = Math.max(2, w >> 1), sh = Math.max(2, h >> 1), go = (m: T.ShaderMaterial, i: T.Texture, x: number, y: number, o: T.WebGLRenderTarget) => { un.uIn.value = i; un.uPx.value.set(x, y); q!.material = m; r.setRenderTarget(o); q!.render(r); }; un.uSc.value = Math.max(1, h / 620); un.uRes.value.set(w, h); un.uT.value = t % 977; un.uDark.value = dark; un.uOut.value.copy(out);
  if (n !== 'film') { for (const s of small) if (s.width !== sw || s.height !== sh) s.setSize(sw, sh); go(tens, from.texture, 1 / w, 1 / h, small[0]); go(blur, small[0].texture, 1 / sw, 0, small[1]); go(blur, small[1].texture, 0, 1 / sh, small[0]); un.uTs.value = small[0].texture; }
  go(of(n), from.texture, 1 / w, 1 / h, to); un.uIn.value = un.uTs.value = null; };
/** 歌一点下去就把这一种笔备好：等进了隧道再编，头一回要停四百毫秒 */
export const ready = (r: T.WebGLRenderer, n: LookName): Promise<unknown> => { if (n === 'clear') return Promise.resolve(); const g = new T.PlaneGeometry(2, 2), s = new T.Scene(); for (const m of n === 'film' ? [of(n)] : [tens ??= flat(TENSOR), blur ??= flat(BLUR), of(n)]) { const q = new T.Mesh(g, m); q.frustumCulled = false; s.add(q); } const was = r.getRenderTarget(); r.setRenderTarget(small[0]); const p = r.compileAsync(s, new T.OrthographicCamera()).catch(() => {}); r.setRenderTarget(was); return p; };
