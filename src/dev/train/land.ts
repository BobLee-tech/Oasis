// 窗外：一条光线进去、一个颜色出来。远山、田野、海、小镇、林子沿铁路排开，按各自的远近往后退。
// 同一段着色器画两遍：一遍给窗，一遍给桌面和铜喇叭里的倒影。
import * as T from 'three';

export const LAND = /* glsl */ `
uniform float uS, uT, uNight, uCloud, uWet, uPud, uSnow, uFog, uTunnel; uniform vec3 uZen, uHor, uSunC, uSunD, uAmb, uKey;
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n1(float x){ float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float n2(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return s; }
float fb1(float x){ return n1(x) * .5 + n1(x * 2.03 + 7.) * .27 + n1(x * 4.1 + 3.) * .14 + n1(x * 8.3 + 1.) * .09; }
// 一程里依次是：田野、海边、小镇、林子（各约六百米），首尾相接
float zone(float X, float c){ float u = abs(fract(X / 2600. - c + .5) - .5); return smoothstep(.170, .095, u); }
vec3 sky(vec3 d){
  float y = max(d.y, 0.), mu = max(dot(d, uSunD), 0.); vec3 c = mix(uHor, uZen, 1. - exp(-y * 3.6)); float day = 1. - uNight;
  c += uSunC * (pow(mu, 6.) * .16 + pow(mu, 48.) * .30 + smoothstep(.99935, .99965, mu) * 14.) * (1. - uCloud * .92);
  // 夜里的星
  if (uNight > .05) { vec2 q = d.xy / (.35 - d.z) * 78.; vec2 i = floor(q), f = fract(q) - .5; float r = h2(i); vec2 o = vec2(h2(i + 3.1), h2(i + 7.7)) - .5; float tw = .7 + .3 * sin(uT * (1. + r * 3.) + r * 40.); c += vec3(.80, .90, 1.) * smoothstep(.10, .0, length(f - o * .7)) * step(.80, r) * tw * uNight * (1. - uCloud) * 1.5 * smoothstep(.02, .3, d.y); }
  // 云：积云一层，高处卷云一层
  if (d.y > .004) { float t = 1. / (d.y + .085); vec2 p = vec2(d.x * t - uS * .00016, t) * vec2(.95, 1.25); float e = fb(p + vec2(uT * .004, 0.)), k = fb(p * 2.3 + 4.); float th = mix(.60, .26, uCloud), m = smoothstep(th, th + .20, e + (k - .5) * .26) * smoothstep(.004, .06, d.y);
    float l = fb(p + uSunD.xy * vec2(.20, -.24) + vec2(uT * .004, 0.)); float lit = clamp(.62 + (e - l) * 3.6, 0., 1.); vec3 cs = mix(uAmb * .92 + uHor * .18, uKey * .98 + uAmb * .45, lit); cs = mix(cs, uHor * .70 + uAmb * .25, uCloud * .55); c = mix(c, cs, m * .93);
    float ci = fb(vec2(d.x * t * .45 - uS * .00005, t * 2.4) + 9.); c = mix(c, uKey * .8 + uAmb * .5, smoothstep(.52, .86, ci) * .30 * (1. - m) * (1. - uCloud)); }
  return c; }
vec3 air(vec3 c, float D, vec3 d){ float mu = max(dot(normalize(vec3(d.x, .02, d.z)), uSunD), 0.); vec3 hz = uHor * .94 + uSunC * pow(mu, 5.) * .13 * (1. - uCloud); return mix(hz, c, exp(-D * mix(.00042, .0030, uFog))); }
vec3 shade(vec3 al, float lit){ al = mix(al, vec3(.86, .90, .96), uSnow * .84); return al * (uAmb + uKey * lit); }
float ridge(float X, float seed, float w, float hh){ return hh * (.30 + .95 * fb1(X / w + seed) + .30 * abs(fb1(X / w * 2.7 + seed * 2.) - .5)); }
// 一棵树：贴片里存的是朝向，光在这里打。q 横向 -.5…+.5、纵向 0…1（树高）
uniform sampler2D uTree;
vec4 tree(vec2 q, float id, vec3 lf, float lod){ if (abs(q.x) > .49 || q.y < .005 || q.y > .985) return vec4(0.); float k = floor(h1(id * 1.37) * 7.99), fl = h1(id + .3) < .5 ? -1. : 1.; vec2 uv = (vec2(mod(k, 4.) + .5 + q.x * fl, (k < 4. ? 1. : 0.) + q.y)) / vec2(4., 2.); vec4 t = textureLod(uTree, uv, lod); if (t.a < .02) return vec4(0.); t.rgb /= max(t.a, .05); vec2 n = vec2((t.r * 2. - 1.) * fl, t.g * 2. - 1.); float wood = smoothstep(.10, .04, t.b); float li = clamp(.42 + dot(n, normalize(vec2(uSunD.x * 1.3, .72))) * .60, 0., 1.); li = smoothstep(.12, .92, li * (.55 + .75 * t.b)); vec3 al = mix(lf * mix(vec3(.42, .60, .72), vec3(1.06, 1.08, .90), li) * (.72 + .5 * t.b), vec3(.15, .10, .07), wood); vec3 c = shade(al, .10 + .90 * li); c += lf * uKey * pow(1. - abs(n.x), 2.) * smoothstep(.55, 1., t.b) * .12; return vec4(c, t.a); }
vec3 land(vec3 o, vec3 d){
  d.z = min(d.z, -.02); vec3 c = sky(d); float iz = -1. / d.z, H = 4.4 + o.y; vec2 k = vec2(d.x, d.y) * iz; float px = fwidth(k.x) + 1e-5;
  // 远山四重
  for (int i = 0; i < 4; i++) { float f = float(i), D = i == 0 ? 5200. : i == 1 ? 3000. : i == 2 ? 1500. : 720.; float X = o.x + k.x * D - uS, Y = H + k.y * D; float sea = zone(X, .30), hh = (i == 0 ? 640. : i == 1 ? 330. : i == 2 ? 135. : 48.) * (1. - sea * (i == 0 ? .45 : i == 1 ? .72 : 1.05)); float w = i == 0 ? 1500. : i == 1 ? 900. : i == 2 ? 420. : 210.; float h = ridge(X, f * 13.7 + 2., w, hh) + (i > 1 ? (n1(X / (i == 2 ? 13. : 5.)) - .5) * (i == 2 ? 7. : 6.) * (1. - sea) : 0.);
    if (hh < 3.) continue; float m = smoothstep(-px * D, px * D, h - Y); if (m > 0.) { float e = w * .035, s = (ridge(X + e, f * 13.7 + 2., w, hh) - ridge(X - e, f * 13.7 + 2., w, hh)) / (2. * e); float fold = fb(vec2(X / w * 7., (h - Y) / hh * 2.6 + s * 2.) + f * 5.); float lit = clamp(.46 + s * sign(uSunD.x) * -.85 + (fold - .5) * 1.25, .04, 1.); vec3 al = i == 0 ? vec3(.24, .32, .42) : i == 1 ? vec3(.17, .29, .30) : i == 2 ? vec3(.13, .27, .18) : mix(vec3(.12, .22, .12), vec3(.25, .33, .16), n1(X / 60.)); if (i == 0) al = mix(al, vec3(.9, .93, .98), smoothstep(.62, .84, Y / hh + (fold - .5) * .5)); c = mix(c, air(shade(al, lit), D, d), m); } }
  // 地面与海
  if (k.y < 0.) { float D = H / -k.y; if (D < 5200.) { float X = o.x + k.x * D - uS; float sea = zone(X, .30) * smoothstep(26., 40., D + n1(X / 17.) * 12.), town = zone(X, .55), wood = zone(X, .80); vec2 g = vec2(X, D); float fw = fwidth(D) + .001;
      // 田块：一格一色，田埂与垄沟
      vec2 cell = vec2(X / 58. + floor(D / 34.) * .37, D / 34.); vec2 ci = floor(cell), cf = fract(cell); float r = h2(ci); vec3 al = r < .28 ? vec3(.30, .41, .10) : r < .50 ? vec3(.62, .52, .16) : r < .66 ? vec3(.20, .35, .11) : r < .80 ? vec3(.52, .62, .20) : vec3(.40, .30, .52); float row = r > .5 ? sin(X * 3.6 + D * .3) : sin(D * 4.); al *= 1. + .20 * row * smoothstep(.9, .15, fw) * smoothstep(70., 20., D); al *= .80 + .42 * fb(g * vec2(.16, .33)); float eg = min(min(cf.x, 1. - cf.x) * 58., min(cf.y, 1. - cf.y) * 34.); al = mix(vec3(.24, .31, .10), al, smoothstep(.5, 1.6, eg)); al = mix(al, vec3(.21, .32, .15) * (.7 + .6 * fb(g * .4)), max(wood, smoothstep(20., 11., D)));
      float lit = .74 + .26 * fb(g * .035 + 4.) - .35 * smoothstep(.52, .70, fb(g * .0045 + uT * .004)) * (1. - uCloud); vec3 gc = shade(al, lit);
      // 水田映天：雨里、傍晚最亮
      if (r > .80 || uPud > .1) { vec3 rf = sky(normalize(vec3(d.x, -d.y + .01, d.z))); gc = mix(gc, rf * .82, (r > .80 ? .72 : uPud * .55 * smoothstep(.50, .60, fb(g * .22))) * (1. - uSnow) * (1. - wood)); }
      if (sea > 0.) { float a = fb(vec2(X * .10, D * .34) + uT * .16) - .5, b = fb(vec2(X * .42, D * 1.1) - uT * .3) - .5; float fade = 1. / (1. + D * .0035); vec3 rd = normalize(vec3(d.x + (a * .16 + b * .10) * fade, -d.y + .025 + abs(a * .34 + b * .30) * fade, d.z)); vec3 rf = sky(rd); float fr = .10 + .90 * pow(1. - clamp(-d.y * 1.25, 0., 1.), 5.); vec3 wt = mix(vec3(.010, .115, .135), vec3(.05, .34, .33), smoothstep(110., 34., D)) * (uAmb * 1.25 + uKey * .55); vec3 w = mix(wt, min(rf, 6.), fr * .85); float gl = pow(max(dot(normalize(vec3(d.x + a * .30, -d.y + b * .24, d.z)), uSunD), 0.), 220.); w += uSunC * gl * 5. * (1. - uCloud); float sh = n1(X / 17.) * 12.; float foam = smoothstep(.62, .80, fb(vec2(X * .30, D * .8 - uT * .55)) + smoothstep(8., 0., abs(D - 47. + sh + sin(uT * .5) * 2.)) * .34); w = mix(w, uAmb * 1.1 + uKey * .75, foam * smoothstep(120., 40., D) * .8); vec3 sand = shade(vec3(.72, .60, .42) * (.88 + .24 * n2(g * 1.4)), .85); gc = mix(gc, mix(sand, w, smoothstep(41., 45., D + sh * .9 + sin(uT * .5) * 1.4)), smoothstep(.35, .6, zone(X, .30)) * smoothstep(20., 27., D)); }
      c = air(gc, D, d); } }
  // 小镇与林带：两排，屋顶、窗灯、树
  for (int i = 0; i < 2; i++) { float D = i == 0 ? 170. : 92.; float X = o.x + k.x * D - uS, Y = H + k.y * D; float tw = zone(X, .55), sc = i == 0 ? 17. : 14.; float id = floor(X / sc) + float(i) * 90., u = (fract(X / sc) - .5) * sc; if (h1(id * 1.3 + .7) < tw * .86 * (1. - min(1., zone(X, .30) * 4.))) { float w = 4.3 + 1.7 * h1(id + 2.), hh = 3.4 + 3.2 * step(.55, h1(id + 5.)), rf = 2.5; float body = step(abs(u), w) * step(0., Y) * step(Y, hh), ro = step(hh, Y) * step(Y, hh + rf * clamp((w + .7 - abs(u)) / 2.2, 0., 1.)); vec3 wl = mix(vec3(.80, .74, .62), vec3(.55, .42, .30), h1(id + 9.)), rc = h1(id + 4.) < .62 ? vec3(.15, .19, .24) : vec3(.34, .15, .10); vec2 wq = vec2(fract(u / 2.1) - .5, fract(Y / 3.2) - .52); vec2 wi = vec2(floor(u / 2.1), floor(Y / 3.2)); float win = step(abs(wq.x), .24) * step(abs(wq.y), .20) * body; vec3 hc = shade(wl, .62 + .3 * step(0., u * uSunD.x)); hc *= (.80 + .30 * n2(vec2(u, Y) * 1.7 + id)) * mix(.62, 1., smoothstep(hh, hh - .9, Y)) * mix(.80, 1., smoothstep(0., 1.2, Y)); hc = mix(hc, uHor * .30 + uAmb * .25, win * .85); hc = mix(hc, shade(vec3(.30, .22, .16), .5), body * step(abs(fract(Y / 3.2) - .06), .035)); hc += win * step(.38, h2(wi + id)) * vec3(1., .58, .22) * (uNight * 1.9 + uCloud * .35); hc = mix(hc, shade(rc * (.85 + .3 * step(.5, fract(Y * 2.2))), .75), ro); c = mix(c, air(hc, D, d), max(body, ro)); }
    float sea = zone(X, .30), ts = i == 0 ? 7. : 9.; for (int j = 0; j < 3; j++) { float XX = X / ts + float(j) * .333; float ti = floor(XX) + float(i * 3 + j) * 57.; float dn = mix(i == 0 ? .40 : .20, .95, zone(X, .80)) * (1. - min(1., sea * 4.)) * (1. - tw * .5); if (h1(ti * 2.1 + .7) >= dn) continue; float s = (i == 0 ? 10. : 9.2) * (.72 + .5 * h1(ti + .5)); vec3 lf = mix(vec3(.115, .235, .075), vec3(.27, .35, .12), h1(ti + 6.)); if (h1(ti + 8.) > .90) lf = vec3(.80, .46, .52); lf = mix(lf, vec3(dot(lf, vec3(.33))) * vec3(.80, 1.05, .98), .34); vec4 r = tree(vec2((fract(XX) - .5) * ts, Y + .3) / s, ti, lf, i == 0 ? 2.6 : 2.); c = mix(c, air(r.rgb, D, d), r.a); } }
  // 近处：快，带一点糊
  { float D = 34., X = o.x + k.x * D - uS, Y = H + k.y * D; float wd = zone(X, .80), sea = zone(X, .30); for (int j = 0; j < 3; j++) { float XX = X / 11. + float(j) * .333, ti = floor(XX) + float(j) * 31. + 400.; if (h1(ti * 3.3 + .7) >= (.025 + wd * .50) * (1. - min(1., sea * 4.))) continue; float s = 9.6 * (.78 + .42 * h1(ti)); vec4 r = tree(vec2((fract(XX) - .5) * 11., Y + .2) / s, ti, mix(vec3(.10, .20, .09), vec3(.22, .31, .15), h1(ti + 6.)), 1.3); c = mix(c, r.rgb, r.a); } }
  { float D = 11., X = o.x + k.x * D - uS, Y = H + k.y * D, sp = 52.; float u = (fract(X / sp) - .5) * sp, f = fract(X / sp + .5); float bl = .16; vec3 pc = shade(vec3(.17, .14, .12), .6); float p = smoothstep(.14 + bl, .10, abs(u)) * step(Y, 8.8); p = max(p, smoothstep(1.2 + bl, 1.1, abs(u)) * smoothstep(.10, .05, abs(Y - 8.1))); float w = 0.; for (int j = 0; j < 3; j++) { float yy = 8.2 - float(j) * .42 - 4. * (.85 + float(j) * .1) * f * (1. - f); w = max(w, smoothstep(.012 + px * D * .7, .002, abs(Y - yy)) * .50); } c = mix(c, pc, max(p * .92, w * .8)); }
  { float D = 7.5, X = o.x + k.x * D - uS, Y = H + k.y * D; float g = .55 + .9 * n1(X * .32) + .35 * n1(X * 1.3) + .22 * n1(X * 4.) ; float m = smoothstep(.16, -.16, Y - g); vec3 al = mix(vec3(.12, .20, .055), vec3(.36, .40, .12), n2(vec2(X * .7, Y * 2.2))); c = mix(c, shade(al * (.55 + .5 * clamp(Y / max(g, .1), 0., 1.)), .55), m * .95); }
  // 落雨、落雪（窗外空气里的）
  if (uWet > .01) { float r = 0.; for (int i = 0; i < 3; i++) { float s = 13. + float(i) * 9.; vec2 q = vec2(k.x + k.y * .42, k.y) * vec2(s * 2.2, s * .34) + vec2(-uS * .10, uT * (7. + float(i))); r += smoothstep(.985, 1., n2(q * vec2(3., 1.))) * .5 + smoothstep(.80, 1., n2(q * vec2(4., .8))) * .10; } c = mix(c, uHor * 1.15 + uAmb * .3, clamp(r, 0., 1.) * uWet * .32); }
  if (uSnow > .01) { float r = 0.; for (int i = 0; i < 5; i++) { float s = 5. + float(i) * 4.6; vec2 q = k * s + vec2(-uS * .16 / (1. + float(i) * .4) + sin(uT * .5 + float(i)) * .3, uT * (.8 + float(i) * .16)); vec2 id = floor(q), f = fract(q) - .5; vec2 o2 = vec2(h2(id + float(i)), h2(id + 9.)) - .5; r += smoothstep(.13, .03, length((f - o2 * .7) * vec2(.72, 1.))) * step(.5, h2(id + 4.)); } c = mix(c, uAmb * 1.2 + uKey * .5 + .08, clamp(r, 0., 1.) * uSnow * .85); }
  // 隧道：砖壁擦着窗过去，隔一段一盏灯
  if (uTunnel > .001) { float D = 2.2, X = o.x + k.x * D - uS, Y = 1.2 + k.y * D; float lp = exp(-pow((fract(X / 13.) - .5) * 13. / 1.1, 2.)) ; vec3 tn = vec3(.030, .024, .020) * (.7 + .5 * n2(vec2(X * .5, Y * 5.))) + vec3(1., .55, .22) * lp * exp(-pow((Y - 2.0) / .55, 2.)) * .62; c = mix(c, tn, uTunnel); }
  return max(c, 0.); }
`;

const C = (h: string, k = 1) => new T.Color(h).multiplyScalar(k);
interface Key { t: number; zen: T.Color; hor: T.Color; sun: T.Color; amb: T.Color; key: T.Color; night: number }
// 时辰：0 拂晓 · .25 上午 · .5 午后 · .72 黄昏 · .84 蓝调 · 1 夜
const KEYS: Key[] = [
  { t: 0, zen: C('#5b84b8', .75), hor: C('#f7c6a8', 1.0), sun: C('#ffb27a', 1.7), amb: C('#8ea2c4', .52), key: C('#ffc394', .92), night: .10 },
  { t: .22, zen: C('#1f6fc8', .80), hor: C('#a9d6ee', .84), sun: C('#fff0d0', 2.2), amb: C('#9cc4ea', .60), key: C('#fff0d6', 1.42), night: 0 },
  { t: .48, zen: C('#1d69bd', .80), hor: C('#b4dcec', .84), sun: C('#fff2d8', 2.2), amb: C('#a6c6e2', .60), key: C('#ffefcf', 1.45), night: 0 },
  { t: .68, zen: C('#3f74b4', .76), hor: C('#ffc987', .92), sun: C('#ffb45c', 2.6), amb: C('#a795b0', .52), key: C('#ffc68c', 1.30), night: 0 },
  { t: .78, zen: C('#3c4c8a', .62), hor: C('#ff9460', .86), sun: C('#ff7a3c', 2.4), amb: C('#7d6c9c', .42), key: C('#ff8a55', .72), night: .06 },
  { t: .87, zen: C('#152452', .36), hor: C('#6d75ae', .42), sun: C('#5a5c9a', .2), amb: C('#4a5a94', .26), key: C('#6b78b8', .10), night: .60 },
  { t: 1, zen: C('#06102c', .42), hor: C('#1d3a70', .46), sun: C('#aebfe8', .10), amb: C('#2b3f70', .20), key: C('#8ea6dc', .12), night: 1 },
];
export interface Sky { zen: T.Color; hor: T.Color; sun: T.Color; amb: T.Color; key: T.Color; night: number; dir: T.Vector3; el: number }
const G = new T.Color();
/** 按时辰与天气调出这一刻的光 */
export const skyAt = (t: number, cloud: number, snow: number): Sky => {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t < t) i += 1; const a = KEYS[i], b = KEYS[i + 1], f = T.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1), m = (k: 'zen' | 'hor' | 'sun' | 'amb' | 'key') => a[k].clone().lerp(b[k], f);
  const s = { zen: m('zen'), hor: m('hor'), sun: m('sun'), amb: m('amb'), key: m('key'), night: a.night + (b.night - a.night) * f }, L = (c: T.Color) => c.r * .3 + c.g * .59 + c.b * .11;
  const lz = L(s.zen) * .55 + L(s.hor) * .45, gz = G.setRGB(.80, .92, 1.05).multiplyScalar(lz * .74).clone(), gh = G.setRGB(.93, .98, 1.02).multiplyScalar(lz * (.92 + snow * .12)).clone(); s.zen.lerp(gz, cloud * .9); s.hor.lerp(gh, cloud * .85); s.key.multiplyScalar(1 - cloud * .80); s.amb.lerp(G.setRGB(.92, .98, 1.04).multiplyScalar(L(s.amb) * 1.18), cloud * .8);
  const el = t < .5 ? .16 + Math.sin(t * Math.PI) * .72 : Math.max(-.12, .88 - (t - .5) * 2.75), az = .62 - (t - .5) * .5; return { ...s, el, dir: new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize() };
};
export const landUniforms = () => ({ uTree: { value: null as T.Texture | null }, uS: { value: 0 }, uT: { value: 0 }, uNight: { value: 0 }, uCloud: { value: 0 }, uWet: { value: 0 }, uPud: { value: 0 }, uSnow: { value: 0 }, uFog: { value: 0 }, uTunnel: { value: 0 }, uZen: { value: new T.Color() }, uHor: { value: new T.Color() }, uSunC: { value: new T.Color() }, uSunD: { value: new T.Vector3(0, .3, -1) }, uAmb: { value: new T.Color() }, uKey: { value: new T.Color() } });
