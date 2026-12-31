// 奈的脸和头发怎么受光。布料仍用 cabin.ts 的 skin；这里只接管皮肤、眼、睫毛与眉、头发，和轮廓线。
// 皮肤：血色在明暗交界处最浓，暗部是暖的、透的，不许发灰；发丝在额上投一层软影（lit 通道）。
// （这一份是 face/look.ts 的下一版：只动皮肤的受光、头皮那层底的颜色，和鬓发收拢、缎带垂下。）
// 眼睛：还是她的琥珀色和星星，边缘画圆、明暗理顺；睫毛、眉照旧。
// 缎带：茜红的缎子，辫梢与辫根是一套。
// 头发：底色按根—中—梢走，暗处偏靛、受光处发白；高光是两道顺着发丝的弧，被每一绺打断；迎着窗的薄处透光。
import * as T from 'three';
import { COMMON, shared, skin as cloth, hull as line } from './cabin';
import { SWAY, sway } from './hair';

/** 头的中心（world.ts 每帧写）。颈上那一圈皮肤离它近，按脸的颜色与法线画，下颌才没有接缝 */ const uFc = { value: new T.Vector4(0, 0, 0, -1) };
type Kind = 'skin' | 'hair' | 'cloth' | 'eye' | 'glint' | 'satin';
const VERT = /* glsl */ `#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
varying vec2 vUv; varying vec3 vP, vN, vT, vH, vO; varying vec4 vC; uniform float uLock, uPull; uniform vec4 uIris; attribute vec4 tangent; ${SWAY}
void main(){ vUv = uv; vC = vec4(1.);
#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
vC.rgb = color.rgb;
#endif
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
vO = position; if (uSway == 1) transformed += aCl * uTurn;
#include <morphtarget_vertex>
#include <skinning_vertex>
vec4 w = modelMatrix * vec4(transformed, 1.); w.xyz += swing(w.xyz, floor(uv.x)); vP = w.xyz; vT = vec3(0.); vH = vec3(0.); vN = normalize(mat3(modelMatrix) * objectNormal);
if (uLock > .5) { vT = mat3(modelMatrix) * cross(objectNormal, tangent.xyz) * tangent.w; /* 整头的大形：明暗跟着头走，不跟着每一绺各亮各的 */ vH = normalize(mat3(modelMatrix) * ((position - uIris.xyz) * vec3(1., .85, 1.))); }
if (uLock < .5 && uIris.w < -.5) vN = normalize(mix(vN, normalize(w.xyz - uIris.xyz), .55 * (1. - .74 * vC.g))); /* vC.g：耳朵留住自己的起伏 */
gl_Position = projectionMatrix * viewMatrix * w; /* 眼白的深度往后让：转眼时虹膜不会被它啃掉一口；虹膜自己也让一丝，不从下眼皮透出来 */ if (uPull != 0.) { vec4 g = projectionMatrix * viewMatrix * vec4(w.xyz + normalize(cameraPosition - w.xyz) * uPull, 1.); gl_Position.z = g.z / g.w * gl_Position.w; } }`;

const HEAD = /* glsl */ `precision highp float; varying vec2 vUv; varying vec3 vP, vN, vT, vH, vO; varying vec4 vC; uniform sampler2D uMap; uniform float uHas, uLock; uniform vec4 uFc; uniform vec3 uCol; uniform vec4 uIris; ${COMMON}
const vec3 WL = vec3(.5796, .4197, -.6995); /* 窗光 */ const vec3 LU = vec3(.3, .59, .11);
vec3 calm(vec3 c, float k){ return mix(vec3(dot(c, LU)), c, k); }`;

const SKIN = HEAD + /* glsl */ `
void main(){ vec4 t = mix(vec4(1.), texture2D(uMap, vUv), uHas); vec3 al = t.rgb * uCol, n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), v = normalize(cameraPosition - vP); bool face = uIris.w < -.5; float ear = face ? vC.g : 0.; float ao = smoothstep(.0, .90, vC.r), lit = face ? smoothstep(.30, .95, t.a) : 1.;
  if (!face) { if (t.a < .5) discard; /* 身上的皮肤和脸拉到同一个肤色；画在贴图上的灰罗纹内搭不动 */ float d = smoothstep(.42, .26, dot(al, LU)) * smoothstep(1.2, 1.5, al.r / max(al.g, .001)); al = mix(al, vec3(.86, .62, .55), d); float wm = al.r / max(al.b, .001); al = mix(al, vec3(.968, .835, .785) * clamp(dot(al, LU) / .74, .84, 1.04), .85 * smoothstep(1.06, 1.16, wm)); /* 颈与下颌相接处 */ float k = (1. - smoothstep(.100, .128, distance(vP, uFc.xyz))) * smoothstep(1.06, 1.16, wm); al = mix(al, vec3(.975, .800, .745), k); n = normalize(mix(n, normalize(vP - uFc.xyz), .55 * k)); }
  /* 耳朵：沟里是暖的粉，不是画上去的红；耳轮与耳垂薄，血色浅浅透出来 */ if (ear > 0.) { al = mix(al, al * vec3(1.0, .86, .845), ear * smoothstep(.95, .55, vC.r)); al = mix(al, al * vec3(1.02, .925, .91), ear * vC.b * .8); }
  /* 布的暗处不泛肉色：下面几处暖的暗部只给皮肤 */ float sn = face ? 1. : smoothstep(1.10, 1.20, al.r / max(al.b, .001)); float da = mix(1., dapple(vP), .45), nl = dot(n, WL), nv = clamp(dot(n, v), 0., 1.), s = smoothstep(-.74, .52, nl); s *= mix(.50, 1., lit); vec3 sd = shade(vP), sun = (uHigh * .17 + uLow * .30) * da * mix(vec3(1.), sd, .5);
  vec3 sky = calm(uSky * sd, .42) * vec3(1.06, 1.01, .965);
  /* 只有月光时提一口气，看得见脸 */ sky *= 1. + .55 * smoothstep(.34, .10, dot(uSky, LU)) * (1. - clamp(uLamp.r * 1.4, 0., 1.));
  /* 靠窗的一侧亮、暖；背窗的一侧慢慢沉下去，是桃色的，不发灰 */ vec3 L = sky * mix(mix(vec3(.415, .415, .435), vec3(.490, .392, .385), sn), vec3(.872, .842, .800), s) + sun * mix(vec3(.13, .075, .065), vec3(.96, .94, .90), s);
  L += (sky * .055 + sun * .08) * vec3(1., .30, .20) * exp(-pow((s - .46) * 3.4, 2.)) * sn; /* 交界处的血色 */
  L += sky * vec3(1.15, .92, .74) * .085 * max(-n.y, 0.); /* 木桌子的反光托着下颌 */
  vec3 ll = uLampP - vP; float ld = length(ll), ln1 = dot(n, ll / ld), la = smoothstep(-.74, .42, ln1), aq = .175 / (ld * ld + .012), at = 1.3 * aq / (1. + .85 * aq); /* 灯在她前下方：近灯的脸颊、下颌亮而暖，往额头、耳后退进柔的暗里；交界处透一点血色 */ L += uLamp * (vec3(.240, .186, .158) + vec3(1., .810, .585) * .52 * la * at * mix(.60, 1., lit) + vec3(.050, .014, .004) * exp(-pow((ln1 + .32) * 3., 2.)) * at);
  /* 朝下的面沉一点：眉骨下、鼻底、唇下、下颌 */ L *= mix(mix(vec3(.775, .785, .805), vec3(.850, .765, .750), sn), vec3(1.03, 1.03, 1.025), smoothstep(-.75, .45, n.y)); L *= mix(mix(vec3(.560, .575, .605), vec3(.640, .555, .570), sn), vec3(1.), pow(vec3(ao), vec3(.84, .90, .91))); vec3 c = al * L; /* 刘海压着的那一层影子：接着头发的蓝，是淡淡的藕色，不是橙红的缝 */ if (face) { float dk = smoothstep(.72, .22, ao) * (1. - ear) * smoothstep(-.02, .02, vP.y - uFc.y); c = mix(c, calm(c, .52) * vec3(1.02, 1.05, 1.12), dk * .85); }
  if (ear > 0.) c += al * vec3(1.25, .46, .34) * (sky * .16 + sun * .55 + uLamp * at * .10) * ear * vC.b * smoothstep(.35, -.55, nl) * (.35 + .65 * pow(max(dot(-v, WL) * .5 + .5, 0.), 1.5)); /* 窗光从耳廓后面透过来 */
  vec3 h = normalize(WL + v); c += (sky * .10 + sun * .22) * pow(max(dot(n, h), 0.), 26.) * .55 * lit * (1. - .8 * ear); /* 一点点润 */
  float rim = pow(1. - nv, 3.2) * smoothstep(-.25, .5, dot(n, normalize(vec3(.25, .45, -1.)))); c += (al * .7 + vec3(.18, .13, .12)) * (sky * .52 + sun * 1.4) * rim * ao;
  /* 桌面底下没有光：竖屏能看见桌沿下面，腿该沉在暗里 */ if (!face) c *= mix(1., .02, smoothstep(.61, .57, vP.y) * smoothstep(-.66, -.58, vP.z)); gl_FragColor = vec4(c, 1.); }`;

/* 口腔、舌、牙与眼白在同一张小图上 */
const MOUTH = HEAD + /* glsl */ `
void main(){ vec3 al = texture2D(uMap, vUv).rgb; bool white = vUv.y > .72 ? false : vUv.y < .5; vec3 sd = shade(vP), sky = calm(uSky * sd, .5) * vec3(1.03, 1., .98); vec3 L = sky * .66 + (uHigh * .10 + uLow * .18) + uLamp * vec3(1., .72, .48) * .30; if (white) al *= vec3(.965, .925, .940); else L *= mix(.5, 1., vC.r); /* 牙：不是一道白，是唇缝里浅浅一点暖白，往嘴角隐进暗里 */ if (vUv.x < .592 && vUv.y > .74 && vUv.y < .875) al = mix(vec3(.90, .80, .775), vec3(.66, .38, .37), smoothstep(.10, .62, abs(vUv.x - .5465) / .0415)); gl_FragColor = vec4(al * L, 1.); }`;

/** 睫毛与高光：图是原来的。只管一处：睫毛上缘那圈浅边在灯下会发白，压成柔的棕 */
const GLINT = HEAD + /* glsl */ `
void main(){ vec4 t = texture2D(uMap, vUv); vec3 al = t.rgb; bool brow = vUv.x > .52 && vUv.y > .150 && vUv.y < .226, lash = vUv.x > .5 && vUv.y > .60;
  if (brow) { gl_FragColor = vec4(vec3(.30, .39, .50) * (uSky * .62 + uHigh * .06 + uLow * .12 + uLamp * vec3(1., .66, .38) * .30), smoothstep(.25, .95, t.a) * .82); return; }
  if (lash) { float l = dot(al, LU); al = mix(al, vec3(.46, .30, .30), smoothstep(.30, .62, l)); gl_FragColor = vec4(al * (uSky * .92 + uLamp * vec3(1., .74, .56) * .30 + .02), t.a); return; }
  gl_FragColor = vec4(al * (uSky + uLamp * .5 + .05), t.a); }`;

/* 头发分四级想：整头的大形定明暗 → 前中后三层定深浅 → 每一束自己是圆的 → 束面上只有淡淡几道丝。细节越小越轻 */
const HAIR = HEAD + /* glsl */ `
float ln(float x, float w){ return mix(.5, vn(x), smoothstep(1.1, .35, w)); }
void main(){ float id = floor(vUv.x), cr = fract(vUv.x), e = hh(id * 7.31), e2 = hh(id * 3.7 + 2.), lk = step(.5, uIris.w), ty = lk > .5 ? 1. - vUv.y : vUv.y * .8 + .1, lay = vC.b; vec3 v = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  float fw = fwidth(cr), s1 = ln(cr * 9. + id * 17., fw * 9.), s2 = ln(cr * 31. + id * 5., fw * 31.), s3 = ln(cr * (lk > .5 ? 78. : 120.) + id * 11. + s1 * 2., fw * (lk > .5 ? 78. : 120.)), str = .5 + (s1 - .5) * .62 + (s2 - .5) * .22 + (s3 - .5) * .10;
  vec3 tg = normalize(vT + vec3(0., 1e-5, 0.)), sideN = normalize(cross(tg, n)); n = normalize(n + sideN * (str - .5) * mix(.30, .20, lk)); vec3 big = normalize(mix(n, vH, .62 * lk));
  float ao = smoothstep(.02, .80, vC.r), lit = smoothstep(.05, .90, vC.g), da = dapple(vP) * .5 + .5;
  /* 固有色：根深、梢浅；底下一层沉一档、偏靛，面上一层浅一档 */ vec3 root = vec3(.300, .455, .640), mid = vec3(.415, .605, .775), tip = vec3(.590, .775, .870); vec3 al = mix(mix(root, mid, smoothstep(-.05, .42, ty)), tip, smoothstep(.45, 1., ty) * .58);
  al *= mix(vec3(1.), mix(vec3(.79, .845, .925), vec3(1.04, 1.03, 1.015), smoothstep(.05, .85, lay)), lk); al *= .955 + .09 * e; al = mix(al, al * vec3(.94, .975, 1.06), e2); al *= .925 + .15 * str; if (lk < .5) al *= mix(vec3(.70, .79, .90), vec3(1.), smoothstep(.10, .80, vC.r));
  /* 一束是圆的：两边转过去就暗一点，边上收一道细的深线，束和束才分得开 */ float ed = abs(cr - .5) * 2., turnv = smoothstep(.45, 1., ed); al *= mix(vec3(1.), vec3(.80, .865, .945), turnv * mix(.55, .80, lk) * smoothstep(.10, .02, fw));
  /* 发片之间露出来的那层底：顺着往发绳拢的方向也画上丝，颜色接住两边的头发，看着就是底下的一层头发，不是一道缝 */ if (lk > .5 && id < .5) { vec3 ax = normalize(vec3(.115, .183, -.061)), q = vO - vec3(-.508, 1.133, -.345), e1 = normalize(cross(ax, vec3(0., 0., 1.))), e2 = cross(ax, e1); float an = atan(dot(q, e1), dot(q, e2)), fa = fwidth(an); if (fa > 1.) fa = .01; float k = ln(an * 26., fa * 26.) * .6 + ln(an * 70. + 9., fa * 70.) * .4; al = vec3(.335, .575, .790) * (.86 + .24 * k); ao = max(ao, .30); lit = max(lit, .6); lay = .15; }
  /* 贴着头皮的那一层：两片之间只该暗一点，不该是一道深蓝 */ else if (lk > .5 && lay < .3) { ao = max(ao, .22); al = mix(al, mid, .45); }
  float nl = dot(big, WL), nv = clamp(dot(n, v), 0., 1.), s = smoothstep(-.45, .62, nl) * mix(.90, 1., lit); vec3 sd = mix(shade(vP), vec3(1.), .38), sky = calm(uSky, .60) * vec3(.985, 1., 1.02) * sd, sun = (uHigh * .17 + uLow * .30) * da * mix(vec3(1.), sd, .5);
  vec3 L = sky * mix(vec3(.420, .430, .515), vec3(.800, .790, .775), s) + sun * mix(vec3(.12, .13, .18), vec3(1.05), s); L += sky * max(big.y, 0.) * .10; vec3 ll = uLampP - vP; float ld = length(ll), la = smoothstep(-.35, .55, dot(n, ll / ld)); /* 灯是暖的，但她的头发夜里仍是蓝的 */ L += uLamp * vec3(.84, .79, .74) * (.20 + .22 * la * min(1.4, .16 / (ld * ld)));
  L *= mix(vec3(.80, .81, .87), vec3(1.05, 1.045, 1.03), smoothstep(-.6, .7, big.y)); L *= mix(vec3(.330, .365, .455), vec3(1.), pow(vec3(ao), vec3(.92, .88, .80))); vec3 c = al * L;
  /* 高光：绕着头顶的一道弧，每一束接过去时错开一点；底层不亮 */ vec3 l2 = normalize(WL * vec3(.55, 1.15, .35) + v * .25), h = normalize(l2 + v), ns = normalize(mix(n, vH, .45 * lk)); float jt = (s1 - .5) * .13 + (e - .5) * .15; float t1 = dot(normalize(tg + ns * (.06 + jt)), h), t2 = dot(normalize(tg - ns * (.16 - jt)), h), a1 = pow(max(1. - t1 * t1, 0.), 150.), a2 = pow(max(1. - t2 * t2, 0.), 26.); float vis = mix(.45, 1., ao) * mix(.60, 1., lit) * mix(1., smoothstep(.10, .60, lay), lk) * (1. - .75 * turnv) * smoothstep(-.25, .45, dot(big, l2)); c += (sky * .30 + sun * .60 + uLamp * vec3(.15, .10, .06)) * (a1 * vec3(.88, .95, 1.) * .16 + a2 * al * .62) * vis;
  /* 背窗这一侧也有光泽：天光从上头落下来，沿着头顶到耳上铺一道宽而软的亮带，被一绺一绺错开。没有它，背光的头发就像一整块塑料 */ vec3 l3 = normalize(vec3(.10, 1., .16) + v * .55), h3 = normalize(l3 + v); float t3 = dot(normalize(tg + ns * ((s1 - .5) * .16 + (s2 - .5) * .10 + (e - .5) * .20)), h3), b3 = pow(max(1. - t3 * t3, 0.), 34.), b4 = pow(max(1. - t3 * t3, 0.), 7.); c += (sky * .34 + sun * .12 + uLamp * vec3(.10, .07, .045)) * (b3 * vec3(.86, .94, 1.) * .15 * (.6 + .8 * str) + b4 * al * .34) * mix(.35, 1., ao) * mix(1., smoothstep(.05, .55, lay), lk) * (1. - .6 * turnv);
  /* 迎着窗的薄处：光从背后透过来 */ float back = pow(max(dot(-v, WL) * .5 + .5, 0.), 2.) * pow(1. - nv, 1.6); c += (al * .8 + .05) * (sky * .45 + sun * 1.2) * back * mix(.3, 1., ao); c += al * (sky * .24 + sun * .5) * smoothstep(.55, 1., ty) * lit * .35;
  gl_FragColor = vec4(c, 1.); }`;

/* 虹膜：琥珀色照旧。上面压着眼皮的影子，光落到下半圈里亮起来；瞳仁比虹膜深半层，看过去有一点纵深 */
const EYE = HEAD + /* glsl */ `
void main(){ vec4 t = texture2D(uMap, vUv); if (t.a < .01) discard; vec2 q = (vec2(abs(vUv.x - uIris.x), vUv.y) - vec2(uIris.w, uIris.y)) / uIris.z; vec3 al = pow(max(t.rgb, 0.), vec3(.84)) * vec3(1.02, .80, .80); float low = smoothstep(-.05, .75, q.y) * smoothstep(1.02, .45, length(q * vec2(1.25, 1.)));
  vec3 L = uSky * .72 + uHigh * .10 + uLow * .18 + uLamp * vec3(1., .72, .48) * .34; L = calm(L, .8); vec3 c = al * L; c += vec3(.46, .19, .05) * low * .40 * L; c *= mix(.80, 1., smoothstep(-.95, -.25, q.y)); gl_FragColor = vec4(c, t.a); }`;

/* 缎带：茜红。缎面顺着带子有一道柔的反光，背光处沉成深红，不发黑也不荧光 */
const SATIN = HEAD + /* glsl */ `
/* 一条软缎带。红偏朱、不刺眼：亮面往珊瑚走，暗面往酒红走；光泽是顺着带子横过去的一片，不是一个亮点 */
void main(){ vec3 v = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n; float nl = dot(n, WL), s = smoothstep(-.60, .75, nl), nv = clamp(dot(n, v), 0., 1.), ao = mix(.58, 1., smoothstep(.0, .60, vC.r)); vec3 sd = mix(shade(vP), vec3(1.), .4), sky = calm(uSky, .45) * vec3(1.05, 1., .97) * sd, sun = uHigh * .17 + uLow * .30;
  float weave = vn(vUv.y * 150.) * .6 + vn(vUv.x * 70.) * .4; vec3 al = uCol * mix(vec3(.80, .66, .80), vec3(1.22, 1.55, 1.42), s) * (.965 + .07 * weave); float hem = smoothstep(.035, .060, .5 - abs(fract(vUv.x) - .5)); al *= mix(.90, 1., hem);
  vec3 L = sky * mix(vec3(.62, .55, .62), vec3(.98), s) + sun * mix(.18, 1., s); vec3 ll = uLampP - vP; float ld = length(ll); L += uLamp * vec3(1., .74, .52) * (.24 + .30 * smoothstep(-.35, .6, dot(n, ll / ld)) * min(1.4, .16 / (ld * ld))); vec3 c = al * L * ao;
  vec3 h = normalize(WL + v * .8), tg = normalize(vT + vec3(0., 1e-5, 0.)); float th = dot(tg, h), sheen = pow(max(1. - th * th, 0.), 9.) * smoothstep(-.2, .7, nl), soft = pow(1. - nv, 2.4); c += (sky * .20 + sun * .45 + uLamp * .05) * (vec3(1., .60, .54) * sheen * .20 + vec3(1., .58, .56) * soft * .22) * ao;
  /* 薄：迎着窗的地方透一点光 */ c += al * vec3(1.25, .9, .8) * (sky * .22 + sun * .5) * pow(max(dot(-v, WL) * .5 + .5, 0.), 2.) * (1. - s) * ao * .6; gl_FragColor = vec4(c, 1.); }`;

const FRAG = { skin: SKIN, glint: GLINT, hair: HAIR, eye: EYE, satin: SATIN };
/** 与 cabin.ts 的 skin 同一个签名，world.ts 换一行 import 就行 */
export const skin = (kind: Kind, map: T.Texture | null, color: T.ColorRepresentation = '#fff', ao = false, lock = 0, iris = new T.Vector4(0, 0, 1, 1), hang = 0, mouth = false) => {
  if (kind === 'cloth' || (kind === 'hair' && !lock)) return cloth(kind, map, color, ao, lock, iris, hang); const m = new T.ShaderMaterial({ vertexColors: ao, side: kind === 'glint' || kind === 'eye' ? T.FrontSide : T.DoubleSide, transparent: kind === 'glint' || kind === 'eye', depthWrite: kind !== 'glint' && kind !== 'eye', uniforms: { ...shared, ...sway, uSway: { value: hang }, uMap: { value: map }, uHas: { value: map ? 1 : 0 }, uCol: { value: new T.Color(color) }, uLock: { value: lock }, uPull: { value: mouth ? -.004 : kind === 'eye' ? -.0004 : 0 }, uFc, uIris: { value: iris } }, vertexShader: VERT, fragmentShader: mouth ? MOUTH : FRAG[kind] });
  /* 每帧由正在画的这张脸来报头在哪儿。原来谁最后建谁算数：开发时页面会搭两遍，偶尔记成了没在画的那一个，颈侧就露出一道锯齿的接缝 */ if (iris.w === -1) m.onBeforeRender = () => { uFc.value.copy(iris); }; return m;
};
/** 轮廓线：暖的、细的，像铅笔淡淡带过，不是墨线 */
export const hull = (w: number, tint?: string) => { const m = line(w * .62, tint === '#a07a70' ? '#e0a08e' : tint); m.vertexColors = true;
  /* 顶点色的 a 是线的粗细：脸的后沿贴在脖子上，那里不该有线（减到零以下，整圈缩进皮肤里）；耳朵的线收细 */ m.vertexShader = m.vertexShader.replace('* uW *', '* uW * wide() *').replace('uniform float uW;', `uniform float uW; float wide(){
#ifdef USE_COLOR_ALPHA
return color.a * 1.35 - .35;
#else
return 1.;
#endif
}`); return m; };
