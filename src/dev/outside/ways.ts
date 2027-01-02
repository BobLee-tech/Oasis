// 歌里的几程路：不放歌时窗外是悉尼此刻（land.ts），歌一响，车从隧道里出来就到了这里。
// 画片是 Blender 拍的（blender/，拍法见 kit.py）：一张固有色、一张三种光（高处的太阳、逆光的低太阳、天光），这里按时辰配光，一层层近大远小地叠。
// 每一程三件事：
//   主角：平时安静，副歌（uPk）才来最好看的那一下；
//   路：一程不是一幅画。每三四十秒，树林、山坡、水、开阔地轮着来（stretch），越远换得越慢；
//   路过：隔很久才有一样东西经过（mark）——湖里的鸟居、灯船、云上的山尖。
// 0 水（land.ts：海、水田、月、花火） 1 夏野 2 芒野 3 花道 4 林间 5 夜城 6 云上 7 海底 8 雪国（也走 land.ts 的水）
import * as T from 'three';
import { seated, strips } from '../swift/load';
import { glow, paint, warm } from './fire';
import { look, paintOver, ready, type LookName } from './looks';
import { has, kindOf, prepare, terra } from './terra';
import { POCKET } from '../swift/pocket';

export const KIT = /* glsl */ `
uniform int uWay; uniform float uPk, uKind; uniform sampler2D uP0, uL0, uP1, uL1, uP2, uL2, uE0, uYa, uYaL, uSheet; uniform vec4 uSky, uTone; uniform sampler2D uTer, uMir, uHill; // uSky：积云、卷云、鱼鳞云、层云各几成；uTone：这一程的色调与浓淡
void under(inout vec4 a, vec3 c, float m){ a.rgb += (1. - a.a) * c; a.a += (1. - a.a) * m; }
void under(inout vec4 a, vec4 c){ a += (1. - a.a) * c; }
// 这一段路上有没有它：L 米一换，g 是占几成；边上慢慢起、慢慢收
float stretch(float X, float L, float s, float g){ return smoothstep(1. - g - .10, 1. - g + .10, n1(X / L + s * 17.3 + uSeed * 91.)); }
// 路过的一样东西：每 L 米里有一处，返回离它几米（没有就很远）
float mark(float X, float L, float s, float p){ float i = floor(X / L), r = h1(i * 3.7 + s * 11. + uSeed * 53.); return r < p ? X - (i + .25 + .5 * h1(i + s)) * L : 1e4; }
// 立在 D 米外的一张画片，按此刻的光打好（颜色已乘透明度）。key、amb 是照到它的日光与天光；v 出来是高低
vec3 gLi; // 上一张画片受的光
vec4 veil(vec4 c, vec3 hz, float D, float k){ return vec4(mix(c.rgb, hz * c.a, 1. - exp(-D * k)), c.a); }
vec4 card(sampler2D p, sampler2D q, float X, float Y, float px, float D, vec4 r, float off, float sway, vec3 key, vec3 amb, out float v){
  v = (Y - r.x) / r.y; if (v < .002 || v > .998) return vec4(0.); vec2 uv = vec2(X / r.z + off + sway * v * v * r.y / r.z, v), gx = vec2(px * D / r.z + r.w / r.z, 0.), gy = vec2(0., px * D / r.y);
  vec4 t = textureGrad(p, uv, gx, gy); if (t.a < .004) return vec4(0.); vec3 l = textureGrad(q, uv, gx, gy).rgb; l *= l * 1.6; gLi = key * mix(l.g, l.r, smoothstep(.12, .60, uEl)) + amb * l.b; return vec4(t.rgb * t.rgb / max(t.a, .05) * gLi, t.a); }
// 夜景是拍好的成品
vec4 neon(sampler2D p, float X, float Y, float px, float D, vec3 r, float off){ float v = (Y - r.x) / r.y; if (v < .002 || v > .998) return vec4(0.); vec4 t = textureGrad(p, vec2(X / r.z + off, v), vec2(px * D / r.z, 0.), vec2(0., px * D / r.y)); return vec4(t.rgb * t.rgb / max(t.a, .05) * 2., t.a); }
// 立体的那一层（terra.ts）：颜色已乘透明度；mir 是它在水里的影子，n 是水面把它推开多少
vec4 ter(){ return texelFetch(uTer, ivec2(gl_FragCoord.xy), 0); }
vec4 mir(vec2 n, float lod){ return textureLod(uMir, gl_FragCoord.xy / vec2(textureSize(uTer, 0)) + n, lod); }
// 一阵风从原野上过去：一道道，有前沿
float gust(float X, float D){ vec2 p = vec2(X * .022 - uT * .30, D * .034 + uT * .03); return smoothstep(.36, .74, n2(p) * .7 + n2(p * 2.1 + 5.) * .3); }
// 飘着的小东西：花瓣、穗絮、尘。返回（浓淡, 一粒的明暗）
vec2 motes(vec2 k, float den, float fall, float sz, float drift){ vec2 r = vec2(0.); for (int i = 0; i < 5; i++) { float f = float(i), s = 34. / (1. + f * 1.15); vec2 q = vec2(k.x + k.y * .10, k.y) * s + vec2(-uS * (.035 + .05 * f) * drift + sin(uT * .5 + f * 2.) * .4, uT * fall * (.7 + .2 * f)) + f * 13.7 + uSeed; vec2 id = floor(q), e = fract(q) - .5; float h = h2(id + f * 5.); if (h > den) continue; e -= (vec2(h2(id + 5.), h2(id + 9.)) - .5) * .56; float a = h * 90. + uT * (.8 + h * 3.); e = mat2(cos(a), -sin(a), sin(a), cos(a)) * e; float z = sz * (.6 + .8 * h2(id + 3.)), m = smoothstep(z, z * (f > 3. ? .2 : .55), length(e * vec2(1., 1.5 + .9 * sin(a * 1.7) + e.x * 3.))); if (m > r.x) r = vec2(m, h2(id + 11.)); } return r; }
`;
export const WAYS = /* glsl */ `
// 地上的水：河、塘。映着天，也映着岸上的东西（uMir）
vec3 pond(vec3 o, vec3 d, vec2 k, float px){ float D = (4.4 + o.y) / max(-k.y, .0004); vec2 q = vec2((o.x + k.x * D - uS) * .7, D * 1.6), n = (vec2(n2(q + uT * vec2(.5, .8)), n2(q + 17. - uT * vec2(.4, .7))) - .5) + (vec2(n2(q * 3.2 + uT * 1.3), n2(q * 3.2 + 9. - uT * 1.1)) - .5) * .5; n *= smoothstep(1.6, .2, fwidth(q.y)) * .8; vec3 r = normalize(vec3(d.x + n.x * .055, -d.y + n.y * .085, d.z)); r.y = abs(r.y); vec4 m = mir(n * vec2(.020, .035), 1.); vec3 c = m.rgb + (1. - m.a) * far(r, o, px, 1.); float s = clamp(-d.y, 0., 1.); c = mix(vec3(.05, .10, .085) * (uAmb + uKey * .6), c, mix(.42, .96, pow(1. - s, 4.))); c += uSunC * pow(max(dot(normalize(vec3(d.x + n.x * .3, -d.y + n.y * .4, d.z)), uSunD), 0.), 300.) * 1.5 * (1. - uCloud); return mix(c, uHor * .97, 1. - exp(-D / 5200.)); }
// 空气：越远越像天边，朝太阳那边更暖更亮
vec3 airs(vec3 d){ float mu = max(dot(d, uSunD), 0.); return mix(mix(gH, gM, .22), gZ * .9 + gM * .34, .42 * smoothstep(.45, .05, uEl) * (1. - uNight)) * .95 + gK * .04 + uSunC * pow(mu, 5.) * .16 * (1. - uCloud); }
// 鸟居：两柱微微内倾，笠木两头翘。p 以柱脚正中为原点，单位米
float torii(vec2 p, float fw){ float y = p.y, x = abs(p.x), m = smoothstep(.24 + fw, .24 - fw, abs(x - 2.35 + y * .045)) * step(y, 5.6); float up = .085 * x * x * .55; m = max(m, smoothstep(.20 + fw, .20 - fw, abs(y - 4.35)) * smoothstep(3.0 + fw, 3.0 - fw, x)); m = max(m, smoothstep(.17 + fw, .17 - fw, abs(y - 5.55 - up)) * smoothstep(3.6 + fw, 3.6 - fw, x)); m = max(m, smoothstep(.20 + fw, .20 - fw, abs(y - 5.95 - up)) * smoothstep(4.0 + fw, 4.0 - fw, x)); return max(m, smoothstep(.16 + fw, .16 - fw, x) * step(4.4, y) * step(y, 5.5)); }
// 原野：花或芒从眼前排到天边，中间隔着树林，尽头是林坡和山
#if SCENE < 0 || SCENE == 1
vec3 plain(vec3 o, vec3 d, vec2 k, float px, bool sf){ vec4 a = ter(); vec3 c = a.rgb; if (a.a < .995) c += (1. - a.a) * (k.y < 0. ? pond(o, d, k, px) : far(d, o, px, 0.)); if (!sf) { vec2 m = motes(k, .03 + .14 * uPk, .12, .035, .8); c = mix(c, uKey * 1.1 + uAmb * .8, m.x * .7); } return c; }
#endif
// 花道：车沿着一条河走，对岸一排老樱，花落在水上聚成筏
#if SCENE < 0 || SCENE == 3
vec3 blossom(vec3 o, vec3 d, vec2 k, float px){ vec4 a = ter(); vec3 c = vec3(0.);
  if (a.a < .995) { if (k.y >= 0.) c = far(d, o, px, 0.); else { float D0 = (4.4 + o.y) / max(-k.y, .0004); c = pond(o, d, k, px); // 花筏：顺着水聚成一缕一缕
    vec2 p = vec2(o.x + k.x * D0 - uS + uT * .35, D0); float wv = fb(vec2(p.x * .06, p.y * .30) + fb(p * vec2(.09, .3)) * 1.3), raft = smoothstep(.50, .62, wv + .05 * uPk) * smoothstep(260., 60., D0), fine = smoothstep(.75, .2, fwidth(p.y * 6.)); float pe = mix(.72, smoothstep(.35, .60, n2(p * vec2(6., 9.)) * .6 + n2(p * vec2(14., 19.)) * .4 + raft * .22), fine); vec3 pc = mix(vec3(.80, .44, .53), vec3(1., .80, .82), n2(p * vec2(9., 13.))) * (uKey * .75 + uAmb * 1.05); c = mix(c, pc, raft * pe * .92); } }
  c = a.rgb + (1. - a.a) * c; vec2 m = motes(k, .03 + .27 * uPk, .7 + .5 * uPk, .085, .9); return mix(c, mix(vec3(.93, .50, .60), vec3(1., .86, .87), m.y) * (uKey * .75 + uAmb * .95 + .04), m.x * .94); }
#endif
// 林间：老杉一株株，雾是亮的，光一道一道斜下来；夜里换成萤火
#if SCENE < 0 || SCENE == 4
vec3 forest(vec3 o, vec3 d, vec2 k, float px){
  vec4 a = vec4(0.); float H = 4.4 + o.y, dy = 1. - uNight, v, op = n1((o.x + k.x * 30. - uS) / 120. + uSeed * 7.); // op：林子疏一阵密一阵
  vec3 sunw = uSunC * pow(max(dot(normalize(vec3(d.x, d.y * .6, d.z)), normalize(vec3(-.18, .42, -1.))), 0.), 7.), mist = mix(vec3(.012, .030, .046), (gH * .20 + gK * .16) * vec3(.74, .96, .70), dy) * (.56 + .62 * op) * (1. + .34 * uPk * dy), bg = mist * mix(.75, 2.3, smoothstep(-.12, .45, d.y)) + sunw * .16 * dy;
  float ry = 0.; { float sl = k.x + k.y * .52; for (int i = 0; i < 3; i++) { float f = float(i), D = 17. * (1. + f * 1.2); ry += smoothstep(.54, .84, n1((sl * D + o.x - uS) / (2.2 + f * 1.3) + f * 7. + uSeed)) * .40; } ry *= smoothstep(-.34, .25, k.y) * (.35 + .55 * op + .75 * uPk); }
  a = ter(); { float D = 24., x = mark(o.x + k.x * D - uS, 520., 2., .55); }
  vec3 c = a.rgb + (1. - a.a) * (k.y < -.03 ? mix(bg * .7, a.rgb, a.a) : bg); c += (uKey * vec3(1., .95, .72) * .125) * ry * dy;
  c = mix(c, c * c * (3. - 2. * min(c, 1.)) * 1.25, .55 * dy);
  if (dy < .6) { for (int i = 0; i < 3; i++) { float f = float(i), D = 9. + f * 8.; vec2 q = vec2(o.x + k.x * D - uS, H + k.y * D) / 2.6 + vec2(sin(uT * .22 + f), cos(uT * .17 + f * 2.)) * .6, id = floor(q), e = fract(q) - .5; float h = h2(id + f * 9.); if (h > .16 + .42 * uPk || q.y > 2.6) continue; e -= (vec2(h2(id + 3.), h2(id + 7.)) - .5) * .5 + .12 * vec2(sin(uT * (.6 + h) + h * 40.), cos(uT * .8 + h * 30.)); float l = length(e), b = pow(.5 + .5 * sin(uT * (.9 + h) + h * 60.), 2.); c += vec3(.72, 1., .28) * (exp(-l * 60.) * 2.2 + exp(-l * 12.) * .12) * b; } } else { vec2 m = motes(k, .10, .16, .034, .35); c += uKey * m.x * .42 * ry; }
  return c; }
#endif
// 夜城：隔着一条河，灯都倒在水里。楼有时退开，露出远处的塔
#if SCENE < 0 || SCENE == 5
vec3 city(vec3 o, vec3 d, vec2 k, float px){
  float H = 4.4 + o.y, D0 = H / max(-k.y, .0004), X0 = o.x + k.x * D0 - uS; bool wat = k.y < 0.; vec2 n = vec2(0.);
  if (wat) { vec2 q = vec2(X0 * .42, D0 * 1.25); float f1 = smoothstep(1.6, .3, fwidth(q.y)); n = (vec2(n2(q + uT * vec2(.4, .7)), n2(q + 17. - uT * vec2(.3, .6))) - .5) * f1 + (vec2(n2(q * 3.1 + uT * .8), n2(q * 3.1 + 9. - uT * .8)) - .5) * .45 * f1; if (uWet > .02) for (int i = 0; i < 3; i++) { vec2 g = vec2(X0, D0) * (.55 + float(i) * .27) + float(i) * 5., id = floor(g), f = fract(g) - .5; float t = fract(uT * .9 + h2(id)); vec2 e = f - (vec2(h2(id + 3.), h2(id + 7.)) - .5) * .5; float l = length(e); n += e / max(l, .01) * sin((l - t * .42) * 60.) * smoothstep(.05, 0., abs(l - t * .42)) * (1. - t) * 1.1 * uWet * smoothstep(75., 25., D0); } }
  vec3 glow = mix(vec3(.150, .105, .175), vec3(.17, .125, .165), uWet), hz = mix(gH * .55, glow, .62), rd = wat ? normalize(vec3(d.x + n.x * .05, -d.y + abs(n.y) * .10, d.z)) : d, c = sky(rd, 0.) * .85; c = mix(c, hz, exp(-max(rd.y, 0.) * (6.5 - 2.5 * uWet)) * .82); vec4 a = vec4(0.); float beat = 1. + uFy.z * .4 * uPk + .22 * uPk;
  // 河上的灯船：篷下一排暖窗，慢慢地走
  { float D = 52., Y = H + k.y * D, x = mark(o.x + k.x * D - uS - uT * 1.2, 330., 4., .8), fw = px * D; if (abs(x) < 16.) { bool r = Y < 0.; float y = abs(Y + (r ? n.y * 1.2 : 0.)), xx = x + (r ? n.x * 3. : 0.), hull = smoothstep(fw, -fw, abs(xx) - 8.4 - y * .8) * smoothstep(fw, -fw, y - 1.0), roof = smoothstep(fw, -fw, abs(xx) - 6.9) * smoothstep(fw, -fw, abs(y - 2.75) - .16), win = smoothstep(fw, -fw, abs(xx) - 6.4) * smoothstep(fw, -fw, abs(y - 1.78) - .72), bar = smoothstep(.05 + fw, .05, abs(fract(xx / 1.28) - .5) * 1.28); vec4 s = vec4(vec3(.016, .014, .018), 1.) * max(hull, roof); s.rgb += vec3(1.25, .70, .30) * win * (1. - .85 * bar) * (.75 + .25 * n2(vec2(floor(xx / 1.28), 3.))); s.a = max(s.a, win); float ln = (fract(xx / 1.6) - .5) * 1.6; s.rgb += vec3(1.5, .34, .14) * smoothstep(.17 + fw, .10, length(vec2(ln, y - 2.42) * vec2(1.2, .9))) * step(abs(xx), 7.); s.rgb += vec3(1., .5, .2) * exp(-length(vec2(max(abs(xx) - 6., 0.), y - 1.8)) * .8) * .05; under(a, s * (r ? .62 : 1.)); } }
  // 对岸的城（terra.ts）。水里的灯被波拉成一道一道
  { vec4 t = ter(); if (t.a < .99 && wat) { vec4 m = vec4(0.); for (int i = 0; i < 6; i++) { float f = (float(i) - 1.2) / 5.; m += mir(vec2(n.x * .035, n.y * .06 - f * (.030 + .055 * uWet)), 1.2) * (i == 0 ? .9 : 1.) / 6.; } m.rgb *= .92; t += (1. - t.a) * m; } t.rgb *= beat; under(a, t); }
  c = a.rgb + (1. - a.a) * c * (wat ? .7 : 1.); if (wat) c = mix(c, vec3(.008, .012, .026), .10 + .42 * smoothstep(.02, .5, clamp(-d.y, 0., 1.)));
  // 对面开过一列亮着灯的车
  { float D = 66., Y = H + k.y * D, yy = abs(Y), x = (o.x + k.x * D) - 62. + (uEv.x - 1.5) * 30., L = 118.; if (x > 0. && x < L && uPk > .02) { float cx = mod(x, 19.8), fw = px * D, bd = smoothstep(-fw, fw, yy - 7.4) * smoothstep(fw, -fw, yy - 10.2) * step(.35, cx), wi = smoothstep(-fw, fw, yy - 8.4) * smoothstep(fw, -fw, yy - 9.55) * smoothstep(.0, .1 + fw, abs(fract(cx / 1.65) - .5) * 1.65 - .10); vec3 tc = mix(vec3(.055, .07, .10), vec3(1.5, 1.12, .66) * (.8 + .4 * h1(floor(cx / 1.65) + floor(x / 19.8) * 13.)), wi); tc = mix(tc, vec3(.06, .40, .38), smoothstep(fw, 0., abs(yy - 7.95) - .10) * .8); c = mix(c, tc, bd * (Y < 0. ? .13 + .12 * n2(vec2(x * .5, Y * 3. + uT)) : 1.) * smoothstep(0., .1, uPk)); }
    float X = o.x + k.x * D - uS, br = smoothstep(px * D, -px * D, abs(yy - 7.0) - .36), pr = smoothstep(.7, .6, abs(mod(X, 32.) - 16.)) * step(yy, 7.); c = mix(c, hz * .10 + vec3(.010, .011, .018), max(br, pr) * (Y < 0. ? .45 : .96)); }
  return c; }
#endif
// 云上：一垄垄云头铺到天边，上头是星河；隔很久，云里露出一座山尖
#if SCENE < 0 || SCENE == 6
vec3 above(vec3 o, vec3 d, vec2 k, float px){
  vec3 c = sky(vec3(d.x, max(d.y, 0.), d.z), 0.); float el = asin(clamp(d.y, -1., 1.)), az = atan(d.x, -d.z), nt = smoothstep(.4, 1., uNight), v;
  if (nt > .01 && el > -.02) { // 星河：一条斜的亮带，中间有暗缝
    vec2 p = vec2(az * .86 + el * .52, el * .86 - az * .52) - vec2(0., .20); float w = p.y + (fb1(p.x * 3. + 5.) - .5) * .10, b = exp(-w * w * 46.), cl = fb(p * vec2(7., 11.) + 3.), f2 = fb(p * vec2(19., 26.) + 8.), dk = smoothstep(.42, .66, fb(p * vec2(5., 13.) + 9.) * .75 + f2 * .25) * exp(-w * w * 210.), g = b * (.20 + 1.15 * cl * (.55 + .9 * f2)) * (1. - dk * .92); c += (vec3(.13, .18, .40) * g + vec3(.50, .33, .42) * pow(b, 5.) * cl * f2 * 1.9 * (1. - dk) + vec3(.90, .66, .48) * pow(b, 16.) * smoothstep(.45, .8, cl) * .22 * (1. - dk)) * nt * .62;
    for (int i = 0; i < 3; i++) { float s = 90. + float(i) * 95.; vec2 q = vec2(az, el) * s + float(i) * 11., id = floor(q), f = fract(q) - .5; float r = h2(id); if (r > (i == 0 ? .07 : .05 + .42 * b)) continue; f -= (vec2(h2(id + 3.), h2(id + 7.)) - .5) * .6; float m = pow(h2(id + 5.), 7.); c += mix(vec3(.70, .84, 1.), vec3(1., .82, .66), step(.7, h2(id + 9.))) * smoothstep(.13 + .12 * m, 0., length(f)) * (.16 + 2.8 * m) * (.75 + .25 * sin(uT * (1. + r * 30.) + r * 90.)) * nt * smoothstep(-.02, .06, el); }
    // 流星：副歌才有
    for (int i = 0; i < 5; i++) { float f = float(i), P = 2.6 + f * .7, cy = floor((uT + f * 1.9) / P), t = fract((uT + f * 1.9) / P) * P; if (h1(cy + f * 17.) > uPk * .95) continue; vec2 st = vec2(h1(cy * 3. + f) * 1.7 - .55, .30 + .30 * h1(cy * 5. + f * 3.)), dr = normalize(vec2(-.86, -.34 - .10 * f)), q = vec2(az, el) - st - dr * t * .62; float al = dot(q, -dr), ac = abs(dot(q, vec2(-dr.y, dr.x))); c += vec3(.86, .94, 1.) * smoothstep(.0011, 0., ac - .0002 * (1. - al * 4.)) * smoothstep(.26, 0., al) * step(0., al) * smoothstep(.9, .35, t) * smoothstep(0., .08, t) * 2.2; } }
  vec4 a = ter(); vec3 hz = mix(gH, gM, mix(.35, .20, nt)) * mix(.97, 1.05, nt) + uSunC * pow(max(dot(normalize(vec3(d.x, abs(d.y), d.z)), uSunD), 0.), 5.) * .10;
  c = a.rgb + (1. - a.a) * mix(c, hz, smoothstep(.02, -.02, d.y)); return c; }
#endif
// 海底：头顶是晃动的水面，光从那里斜下来；一段是沉下去的城，一段什么也没有，只剩蓝
#if SCENE < 0 || SCENE == 7
vec3 deep(vec3 o, vec3 d, vec2 k, float px){
  float H = 4.4 + o.y, dy = 1. - uNight * .62, v, h = d.y; vec3 A = mix(vec3(.002, .014, .044), vec3(.002, .022, .062), dy), B = mix(vec3(.012, .070, .165), vec3(.010, .125, .235), dy), T0 = mix(vec3(.14, .32, .54), vec3(.36, .80, .82), dy), c = mix(A, B, smoothstep(-.42, .24, h)); c = mix(c, T0, pow(smoothstep(.05, .75, h), 1.7) * .8);
  vec2 src = vec2(-.25, 1.35), r = k - src; float an = r.x / max(-r.y, .1), sh = pow(n1(an * 9. + uT * .10 + uSeed) * .55 + n1(an * 23. - uT * .16) * .30 + n1(an * 51. + uT * .22) * .15, 2.8) * smoothstep(1.25, .10, abs(an)) * smoothstep(-.60, .34, k.y); vec3 hz = mix(A, B, .62 + .3 * smoothstep(.6, 0., abs(an)));
  if (h > .20) { vec2 p = d.xz / h * 3. + vec2(uT * .10 - uS * .02, uT * .13); float w = pow(1. - abs(n2(p * 1.3 + n2(p * 2.7) * .8) * 2. - 1.), 5.); c += T0 * w * .42 * smoothstep(.20, .46, h) * (.4 + .6 * dy); }
  vec4 a = vec4(0.);
  // 鲸
  float wp = step(.5, uEv.x) * step(uEv.x, 35.5) * step(.02, uPk + step(4., uEv.x)); if (wp > .01) { float tt = clamp(uEv.x / 36., 0., 1.), D = 40., W0 = 27., x = (o.x + k.x * D) - mix(46., -52., tt), y = H + k.y * D - 7.4 - 1.3 * sin(tt * 9.), u = x / W0 + .5; if (u > .01 && u < .99) { y -= sin(uT * .9 - u * 4.6) * .95 * u * u; v = y / (W0 * .25) + .5; if (v > .01 && v < .99) { vec4 t = textureGrad(uP2, vec2(u, v), vec2(px * D / W0, 0.), vec2(0., px * D / (W0 * .25))); float ca = pow(1. - abs(n2(vec2(x * .9, y * 1.2) + uT * .35) - n2(vec2(x * .9, y * 1.2) - uT * .3 + 5.)), 8.) * smoothstep(.45, .85, v); vec3 wc = t.rgb * mix(vec3(.05, .15, .23), vec3(.34, .64, .74), v) * (.45 + .55 * dy) + ca * t.a * T0 * .30; under(a, mix(wc, hz * t.a, .24) * wp, t.a * wp); } } }
  // 一群小鱼：跟着转弯，侧身时闪一下
  { float D = 23.; vec2 p = vec2(o.x + k.x * D, H + k.y * D) - vec2(7. * sin(uT * .083 + uSeed * 9.) - 6., 9.6 + 1.8 * sin(uT * .17)); p.y += sin(p.x * .32 + uT * .5) * .8; float sp = smoothstep(1., .35, length(p / vec2(8., 2.2)) + (n2(p * .5 + uT * .1) - .5) * .6) * smoothstep(.25, .55, n1(uT / 26. + uSeed * 5.)); if (sp > .01) for (int i = 0; i < 2; i++) { vec2 g = p * vec2(1.15, 2.3) + float(i) * 5.3 + vec2(uT * .35, n1(p.x * .30 + float(i) * 9.) * 1.6), id = floor(g), f = fract(g) - .5; float q = h2(id); f -= (vec2(h2(id + 3.), h2(id + 7.)) - .5) * .7; f *= 1.1 + .7 * h2(id + 13.); float bd = length(f * vec2(1.9, 5.0)) - .40 + .25 * max(0., f.x), tl = max(abs(f.x - .27) - .07, abs(f.y) - (f.x - .20) * .9), m = max(smoothstep(.10, -.05, bd), smoothstep(.02, -.01, tl)) * step(q, sp * .9); under(a, mix(hz * .5, vec3(.62, .92, .92), pow(.5 + .5 * sin(uT * 1.6 + id.x * .6 + q * 2.), 4.) * (.30 + .6 * dy)) * m * .85, m * .85); } }
  under(a, ter());
  c = a.rgb + (1. - a.a) * c; c += T0 * sh * (.20 + .26 * uPk) * (.30 + .70 * dy); vec2 m = motes(k, .16, -.08, .022, .16); c += T0 * m.x * .22 * (.4 + .6 * m.y); return c; }
#endif
vec3 way(vec3 o, vec3 d, vec2 k, float px){
#if SCENE < 0 || SCENE == 1
  if (uWay == 1 || uWay == 2) return plain(o, d, k, px, uWay == 1);
#endif
#if SCENE < 0 || SCENE == 3
  if (uWay == 3) return blossom(o, d, k, px);
#endif
#if SCENE < 0 || SCENE == 4
  if (uWay == 4) return forest(o, d, k, px);
#endif
#if SCENE < 0 || SCENE == 5
  if (uWay == 5) return city(o, d, k, px);
#endif
#if SCENE < 0 || SCENE == 6
  if (uWay == 6) return above(o, d, k, px);
#endif
#if SCENE < 0 || SCENE == 7
  if (uWay == 7) return deep(o, d, k, px);
#endif
  return vec3(0.); }
`;

type Slot = 'uP0' | 'uL0' | 'uP1' | 'uL1' | 'uP2' | 'uL2' | 'uP3' | 'uL3' | 'uE0';
const BASE = ['sheet', 'cloudsA', 'cloudsB', 'grove', 'grove_l'];
const pair = (i: 0 | 1 | 2 | 3, n: string): [Slot, string][] => [[`uP${i}`, n], [`uL${i}`, `${n}_l`]];
/** 每一程用哪几张；只有六七个贴图口子，换场时（人在隧道里）才换上 */
const NEED: [Slot, string][][] = [
  [...pair(1, 'grove'), ...pair(2, 'canopy')], [...pair(0, 'suns'), ...pair(1, 'grove'), ...pair(2, 'canopy'), ...pair(3, 'ferns')], [...pair(0, 'reeds'), ...pair(1, 'koyo8'), ...pair(2, 'canopy'), ...pair(3, 'ferns')], [...pair(1, 'sakura8'), ...pair(2, 'canopy'), ...pair(3, 'ferns')],
  [...pair(1, 'trunks'), ...pair(3, 'ferns')], [...pair(1, 'grove')], [], [...pair(3, 'ferns'), ['uP2', 'whale']], [...pair(1, 'firs'), ...pair(2, 'canopy')],
];
export const DIR = '/docs/outside/v7/';
/** 重做过的树（12-30）放在 v8，v7 里的旧版留着好换回 */ const NEW = /^(grove|koyo8|trunks|firs)(_l)?$/;
const none = new T.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
const had = new Map<string, { p: Promise<void>; t: T.Texture | null }>();
/** 先在后台解好码再交给显卡，换场时不卡 */
export const load = (name: string, straight = false): Promise<void> => { let h = had.get(name); if (!h) { const o: { p: Promise<void>; t: T.Texture | null } = { t: null, p: Promise.resolve() }; o.p = (async () => { try { const b = await createImageBitmap(await (await fetch(`${POCKET ? '/docs/outside/pocket/' : NEW.test(name) ? '/docs/outside/v8/' : DIR}${name}.webp`)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: straight ? 'none' : 'premultiply', colorSpaceConversion: 'none' }), x: T.Texture = own ? await strips(own.r, b) : new T.Texture(b); x.flipY = false; x.wrapS = name === 'whale' ? T.ClampToEdgeWrapping : T.RepeatWrapping; if (name === 'sheet' || name.startsWith('canopy')) x.wrapT = T.RepeatWrapping; x.anisotropy = 4; x.generateMipmaps = true; x.minFilter = T.LinearMipmapLinearFilter; x.needsUpdate = true; await (x as { fill?: () => Promise<void> }).fill?.(); o.t = x; } catch { /* 没下来就空着 */ } })(); h = o; had.set(name, o); } return h.p; };
export const got = (name: string) => had.get(name)?.t ?? none;
const slot = (): { value: T.Texture } => ({ value: none });
const slots: Record<Slot, { value: T.Texture }> = { uP0: slot(), uL0: slot(), uP1: slot(), uL1: slot(), uP2: slot(), uL2: slot(), uP3: slot(), uL3: slot(), uE0: slot() };
/** 山和天是每一程都用的：云有两幅，uKind 说这一程看哪一幅 */
const base = { uYa: slot(), uYaL: slot(), uSheet: slot(), uCl: slot(), uGr: slot(), uGrL: slot() }; let kind = 0;
const airy = () => { base.uYa.value = got('yama'); base.uYaL.value = got('yama_l'); base.uSheet.value = got('sheet'); base.uGr.value = got('grove'); base.uGrL.value = got('grove_l'); base.uCl.value = got(kind ? 'cloudsB' : 'cloudsA'); kindOf(kind); };
/** 开门就要的：山、天，和悉尼那一程 */
export const fetchBase = () => Promise.all([...BASE.filter((n) => !n.startsWith('clouds')), kind ? 'cloudsB' : 'cloudsA'].map((n) => load(n, n === 'sheet' || n.startsWith('clouds')))).then(airy);
/** 另一幅云：坐定了再取，天转过去时才用得着 */ const otherSky = () => { const n = kind ? 'cloudsB' : 'cloudsA'; if (!had.has(n)) void load(n, true).then(airy); }; void seated.then(() => setTimeout(() => void Promise.all(['cloudsA', 'cloudsB'].map((n) => load(n, true))).then(airy), 2500));
// 每一程各编一份着色器：合在一份里，显卡要按最重的那一程留地方，看海也跟着慢三倍。换场时换的是 SCENE 这个宏，早在后台编好了
const sceneOf = (w: number) => (w === 8 ? 0 : w === 2 ? 1 : w), made = new Map<number, Promise<unknown>>(); let own: { m: T.ShaderMaterial; r: T.WebGLRenderer; rt: T.WebGLRenderTarget } | null = null;
/** 画风景的那块材质交给这里管（world.ts 建好它就叫一声） */
export const split = (m: T.ShaderMaterial, r: T.WebGLRenderer) => { made.clear(); own = { m, r, rt: new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }) }; m.defines = { ...m.defines, SCENE: sceneOf(now) }; m.needsUpdate = true; };
const CULL = 'if (o.z > .05 && d.z < -.02) { vec2 g = o.xy + d.xy * (-.835 - o.z) / d.z; if (abs(g.x + .03) > 1.07 || abs(g.y - 1.35) > .63) return uHor; }';
let fresh = 0;
/** 风景和隧道分两次画：风景先画到一张贴图，隧道（只编一次）盖在上面。裹在一起，每一程都要连隧道重编，头一回开进去显卡会停住。
 *  全黑时外面看不见，不画；只有刚换了场的几帧要画，让显卡趁黑把新着色器备好。返回的函数代替 setRenderTarget ＋ render */
export const scenery = (m: T.ShaderMaterial, r: T.WebGLRenderer) => { const all = m.fragmentShader, cut = (a: string, b: string, s: string) => { const i = all.indexOf(a), j = all.indexOf(b); if (i < 0 || j < i) throw new Error('land.ts 的记号不见了'); return all.slice(0, i) + s + all.slice(j + b.length); };
  const uScene: { value: T.Texture | null } = { value: null }, tn = new T.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { SCENE: 0 }, uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: cut('/*<view*/', '/*view>*/', 'uniform sampler2D uScene; vec3 view(vec3 o, vec3 d){ gF = min(1., uFog + uVeil); return texelFetch(uScene, ivec2(gl_FragCoord.xy), 0).rgb; }\n') });
  m.uniforms.uScene = uScene; m.fragmentShader = cut('/*<bore*/', '/*bore>*/', `vec3 land(vec3 o, vec3 d){ ${CULL} return view(o, d); }\n`); split(m, r); fresh = 36; /* 开场也在洞里 */ const mid = new Map<T.WebGLRenderTarget, T.WebGLRenderTarget>(); { const e = new T.Mesh(new T.PlaneGeometry(2, 2), tn), was = r.getRenderTarget(); r.setRenderTarget(own!.rt); void r.compileAsync(e, new T.OrthographicCamera()).catch(() => {}); r.setRenderTarget(was); } 
  const sheet = (at: Map<T.WebGLRenderTarget, T.WebGLRenderTarget>, to: T.WebGLRenderTarget, mip = false) => { let s = at.get(to); if (!s) { s = new T.WebGLRenderTarget(to.width, to.height, { type: T.HalfFloatType, depthBuffer: false, ...(mip ? { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter } : {}) }); at.set(to, s); } if (s.width !== to.width || s.height !== to.height) s.setSize(to.width, to.height); return s; }, raw = new Map<T.WebGLRenderTarget, T.WebGLRenderTarget>(), U = m.uniforms as Record<string, { value: T.Color }>, k0 = [new T.Color(), new T.Color(), new T.Color()];
  return (q: { material: T.Material; render(r: T.WebGLRenderer): void }, to: T.WebGLRenderTarget) => { const a = m.uniforms.uTa.value as number, b = m.uniforms.uTb.value as number, clear = a < -9e4 && b > 9e4, dark = a > b && a > 9 && b < -5e4, small = m.uniforms.uMode?.value === 1;
    // 风景：花火先画，天地跟着它亮一下；隧道盖上之后，整扇窗再按这首歌的画法过一道笔（黄铜上映的那张小图不用）
    const n = small ? 'clear' : look.now, brush = (from: T.WebGLRenderTarget) => paintOver(r, n, from, to, m.uniforms.uNight.value as number, m.uniforms.uT.value as number, U.uHor.value, m.uniforms.uWet.value as number, m.uniforms.uFest.value as number), end = n === 'clear' ? to : sheet(raw, to, true), scene = (o: T.WebGLRenderTarget) => { const fire = !small ? paint(r) : glow.r + glow.b > .001, s = o; if (fire) { [U.uAmb, U.uKey, U.uHor].forEach((c, i) => { k0[i].copy(c.value); c.value.r += glow.r * [.052, .10, .018][i]; c.value.g += glow.g * [.052, .10, .018][i]; c.value.b += glow.b * [.052, .10, .018][i]; }); } terra(r, m.uniforms as never, now, s.width, s.height, dark); m.uniforms.uTer.value ??= none; m.uniforms.uMir.value ??= none; m.uniforms.uHill.value ??= none; q.material = m; r.setRenderTarget(s); q.render(r); if (fire) [U.uAmb, U.uKey, U.uHor].forEach((c, i) => c.value.copy(k0[i])); };
    if (clear) { scene(end); if (end !== to) brush(end); return; } const s = sheet(mid, to);
    if (!dark || fresh > 0) { if (dark) fresh -= 1; if (dark && fresh === 32) warm(r); uScene.value = null; scene(s); } uScene.value = s.texture; q.material = tn; r.setRenderTarget(end); q.render(r); uScene.value = null; if (end !== to) brush(end); }; };
const build = (w: number): Promise<unknown> => { const n = sceneOf(w), g = own && has(w) ? prepare(w, own.r, own.m.uniforms as never) : null; if (!own || n === sceneOf(now)) return g ?? Promise.resolve(); let p = made.get(n); if (!p) { const { m, r, rt } = own, v = m.clone(); v.uniforms = m.uniforms; v.defines = { ...m.defines, SCENE: n }; const q = new T.Mesh(new T.PlaneGeometry(2, 2), v), was = r.getRenderTarget(); q.frustumCulled = false; r.setRenderTarget(rt); p = r.compileAsync(q, new T.OrthographicCamera()).catch(() => {}); r.setRenderTarget(was); made.set(n, p); } return Promise.all([p, g]); };
let now = 0, turn = 0; const all = () => !!(globalThis as { KEEP?: boolean }).KEEP; // 快看页一次要好几程，都留着
/** 换场在隧道里：一帧挂一张，免得一齐送进显卡卡一下；上一程的随后扔掉（浏览器还缓存着文件） */
const hang = (at = false) => { const me = ++turn, list = [...NEED[now]]; for (const s of Object.values(slots)) s.value = none; if (at || all()) { for (const [s, n] of list) slots[s].value = got(n); return; }
  const one = () => { if (me !== turn) return; const x = list.shift(); if (x) { slots[x[0]].value = got(x[1]); requestAnimationFrame(one); return; } const keep = new Set([...BASE, ...NEED[now].map(([, n]) => n)]); for (const [n, h] of had) if (h.t && !keep.has(n)) { h.t.dispose(); (h.t.image as ImageBitmap).close(); had.delete(n); } }; one(); };
export const wayUniforms = { ...slots, uTer: slot(), uMir: slot(), uHill: slot(), ...base, uSky: { value: new T.Vector4(.9, .3, 0, 0) }, uTone: { value: new T.Vector4(1, 1, 1, 1) }, uPk: { value: 0 }, uSeed: { value: 0 },
  /** 看哪一幅积云 */ uKind: { get value() { return kind; }, set value(k: number) { if (k !== kind) { kind = k; if (had.size) otherSky(); airy(); } } },
  /** 写它就等于换场：画片跟着换上 */ uWay: { get value() { return now; }, set value(w: number) { if (w !== now) { now = w; fresh = 84; if (own && own.m.defines.SCENE !== sceneOf(w)) { own.m.defines.SCENE = sceneOf(w); own.m.needsUpdate = true; } hang(); } } } };
/** 走这一程要的画片：头一次用到才下载 */
export const fetchWay = (w: number, pen: LookName = 'clear'): Promise<unknown> => Promise.all([build(w), own ? ready(own.r, pen) : null, ...NEED[w].map(([, n]) => load(n))]).then(() => { if (w === now && NEED[w].some(([s, n]) => slots[s].value !== got(n))) hang(true); });
