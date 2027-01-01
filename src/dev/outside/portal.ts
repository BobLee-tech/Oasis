// 洞口的那座山：铁道从山里切过去，两边是真的坡，一直连到后面的林子。和窗外的地画在同一张网上，有同一个远近，所以山脚自己没进田里、水里。
// 洞口的石墙和洞里头仍在 tunnel.ts；这里只管墙后面的山。q.x 离洞口多远（往外为正），q.y 离石墙多深（米）
import * as T from 'three';

const HILL = /* glsl */ `
uniform vec4 uPo[2]; // 洞口在窗外哪里、朝哪边开、随机数、画不画
uniform float uDw;
// 越往里收得越早：山脚的边在地上斜着走，正好顺着从车窗望出去的视线，所以它是从窗的一边慢慢过来，不会一下子整座立在眼前
float rim(float e, int s){ return clamp(1. - (max(e, 0.) + (v1(e / 13. + 9., s) - .5) * 20. * smoothstep(2., 16., e)) / 38., 0., 1.); }
// 415 号是路堑：两头都有山脚，中间三十米宽的一段把窗整个挡住
float end(vec2 q, int s){ return s == 415 ? max(q.x, -30. - q.x) : q.x; }
float hill(vec2 q, int s){ float u = max(q.y, 0.), e = end(q, s) + .85 * u, r = rim(e, s); r = r * r * (3. - 2. * r);
  float top = r * (15. + 9. * v2(vec2(e, u) / vec2(24., 30.), s + 3)) * (1. - smoothstep(24., 58., u + 12. * (v1(e / 17., s + 5) - .5))) + .01, st = u * (.95 + .55 * v1(e / 9., s + 7)) + 1.7 * r * smoothstep(0., 1.4, u);
  float b = mix(-4., 3.75, smoothstep(34., 15., e + 5. * (v1(u / 9., s + 9) - .5))) - 9. * smoothstep(50., 88., u); // 山脚沉到地底下去，交给外头的地
  return b + top * (1. - exp(-st / top)) + r * ((vf(vec2(e, u) / vec2(7., 6.), s + 11) - .47) * 3.4 * smoothstep(1., 9., u) + (v2(vec2(e, u) * .9, s + 15) - .5) * .5 * smoothstep(.3, 2., u)); }
vec3 at(vec4 P, vec2 q, float y){ return vec3(P.x + P.y * q.x - uSx, y, max(uDw, 3.05) + q.y); }
`;
export const portalGround = () => { const g = new T.InstancedBufferGeometry(), nx = 120, nz = 56, p: number[] = [], ix: number[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) p.push(-46 + 96 * i / (nx - 1), j < 1 ? -1 : 88 * ((j - 1) / (nz - 2)) ** 1.9, 0);
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; ix.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx); }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.instanceCount = 2; g.setAttribute('aI', new T.InstancedBufferAttribute(new Float32Array([0, 1]), 1)); return g; };
/** 一株株：深处的先画。z 是哪个洞口，w 是灌木还是树 */
export const portalPlants = () => { const l: number[][] = []; for (const m of [0, 1]) { for (let u = 58; u > 6; u -= 3.7) for (let e = -46; e < 48; e += 3.5) l.push([e, u, m, 1]); for (let u = 15; u > .8; u -= .3 + u * .085) for (let e = -16; e < 42; e += .95 + u * .06) l.push([e, u, m, 0]); } l.sort((a, b) => b[1] - a[1]);
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aA', new T.InstancedBufferAttribute(new Float32Array(l.flat()), 4)); g.instanceCount = l.length; return g; };
export const portalGV = (head: string) => `${head}${HILL}
attribute float aI; varying vec3 vP, vN; varying vec3 vE;
void main(){ gl_Position = vec4(0., 0., -9., 1.); vP = vN = vE = vec3(0.); vec4 P = uPo[int(aI + .5)]; if (P.w < .5) return; int s = int(P.z); vec2 q = position.xy; bool sk = q.y < 0.; q.y = max(q.y, 0.); if (P.w > 3.5) q.x = -30. - q.x; float h = hill(q, s), d = .35 + q.y * .02; vN = normalize(vec3((h - hill(q + vec2(d, 0.), s)) * P.y, d, -(h - hill(q + vec2(0., d), s)))); vP = at(P, q, sk ? h - 6. : h); vE = vec3(end(q, s) + (s == 415 ? 12. : 0.), q.y, P.z); if (s == 415) vE.x = q.x; gl_Position = clip(vP); }`;
export const portalGF = (head: string) => `${head}${HILL}
varying vec3 vP, vN; varying vec3 vE;
vec3 sun(vec3 N, float o){ float l = dot(N, uSunD); return uKey * 1.45 * (max(l, 0.) * .85 + .15 * smoothstep(-.4, .5, l)) * o + mix(uAmb, vec3(dot(uAmb, vec3(.3, .6, .1))) * vec3(1.04, 1.02, .90), .5 * (1. - uSnow)) * 1.12 * (.72 + .38 * N.y) * mix(.6, 1., o); }
void main(){
#if WAY == 0 || WAY == 1 || WAY == 2 || WAY == 3 || WAY == 5 || WAY == 8
  if (vP.y < 0. && (uFlip < 0. || vE.y > .02 || (vE.z > 414. && vE.z < 416. ? max(vE.x, -30. - vE.x) : vE.x) > 26.)) discard;
#endif
  vec2 q = vE.xy; int s = int(vE.z); vec3 N = normalize(vN); float D = vP.z, fw = mix(fwidth(q.x) + fwidth(q.y), fwidth(q.y) + fwidth(vP.y), smoothstep(.45, .8, abs(N.x) / (abs(N.x) + abs(N.z) + .001))), f1 = smoothstep(.5, .1, fw), f2 = smoothstep(.16, .03, fw); float side = smoothstep(.45, .8, abs(N.x) / (abs(N.x) + abs(N.z) + .001)); vec2 q0 = q; q = mix(q, vec2(q.y * 1.1 + q.x * .3, vP.y * .25), side); /* 朝着铁道那一面的坡陡，顺着它自己的面铺草，不然全拉成竖条 */ vec2 g = vec2(q.x, q.y + vP.y * .8);
  float big = vf(g / vec2(9., 6.), s + 21), md = mix(.5, v2(g * vec2(1.3, 2.1), s + 23), f1), fi = mix(.5, vf(g * vec2(4.6, 5.4), s + 25) * 1.07, f1), bl = mix(.5, v2(vec2(q.x * 30. + 3. * fi, (q.y + vP.y) * 5.5), s + 24) * .6 + v2(vec2(q.x * 61., (q.y + vP.y) * 11.), s + 26) * .4, f2), steep = smoothstep(.80, .52, N.y + (big - .5) * .35);
  N = normalize(N + vec3(md - .5, 0., fi - .5) * .7);
  vec3 gr = mix(vec3(.060, .108, .034), vec3(.215, .295, .088), clamp(big * .75 + md * .35 + fi * .55 + bl * .42 - .55, 0., 1.)); // 草是一丛压着一丛的：丛根暗，丛尖亮，一丛一丛错开
  float tu = 1.; { float up = q.y + vP.y; for (int i = 0; i < 3; i++) { float f = float(i), sc = 1.5 + 1.5 * f, cx = q.x * sc * 1.15 + 1.3 * v2(vec2(q.x * .8 + f * 9., up * 1.1), s + 31 + i) + f * .37, ic = floor(cx), xx = fract(cx) - .5, v = up * sc * 1.25 + hq(ivec2(int(ic), i), s + 32) * 7. + .5 * v2(vec2(q.x * 3.1 * sc, up * 1.7), s + 33 + i), ro_ = floor(v), t = fract(v), h = hq(ivec2(int(ic), int(ro_)), s + 34 + i), b2 = v2(vec2(q.x * (15. + 9. * f) + xx * t * 6. + ro_ * 3.7, v * 1.3), s + 35 + i), vis = smoothstep(.9, .25, fw * sc * 1.6); tu *= mix(1., mix(.66, 1.22, smoothstep(0., .8, t + .9 * (b2 - .5)) * (1. - 1.5 * xx * xx)) * (.84 + .32 * h), vis * .8); } }
  gr *= tu * (.84 + .32 * bl) * (s == 415 ? mix(1.45, .8, uNight) : 1.); gr = mix(gr, mix(vec3(.25, .155, .050), vec3(.60, .41, .150), big * .45 + fi * .4 + bl * .3) * (.8 + .4 * bl), uSe.z * .85); gr = mix(gr, vec3(dot(gr, vec3(.4, .5, .1))) * vec3(1.25, 1.05, .85), uSe.w * .75);
  float ly = vP.y * 1.5 + 1.6 * v2(q / vec2(8., 9.), s + 27) + .3 * md, st = mix(.5, v1(ly, s + 29), smoothstep(1., .3, fwidth(ly))); vec3 ro = mix(vec3(.085, .076, .066), vec3(.265, .235, .195), st * .6 + fi * .45) * (.72 + .5 * md); // 切开的山体露着一层层的石头，草从缝里长出来
  vec3 a = mix(gr, ro, steep * smoothstep(.62, .84, big * .8 + .55 * fi + .12 * st) * (s == 415 ? .40 : .85)); a = mix(a, a * .62, smoothstep(9., 26., q0.y) * .8);
  a = mix(a, vec3(.80, .86, .94) * (.88 + .14 * md), uSnow * smoothstep(.22, .55, N.y + (md - .5) * .3) * .95);
  float occ = s == 415 ? 1. : mix(.5, 1., smoothstep(-3., 8., q0.x)); vec3 c = a * sun(N, occ);
#if WAY == 7
  c = mix(vec3(.004, .034, .066), vec3(.016, .125, .200), clamp(dot(a, vec3(2.4)) * (.5 + .8 * N.y), 0., 1.));
#else
  c += a * vec3(1., .62, .30) * uNight * mix(.38, .16, uSnow) * exp(-pow((vP.x + uSx - .1) / 2.8, 2.) - pow(q0.y / 3.5, 2.));
#endif
  c = mix(c, hazy(airs(dirTo(vP)), D), hazeOf(D)); gl_FragColor = vec4(min(c, 9.), 1.); }`;
export const portalPV = (head: string) => `${head}${HILL}
attribute vec4 aA; uniform vec3 uHa; varying vec2 vUv; flat varying vec4 vC; flat varying vec3 vT; varying vec4 vHz; varying float vO, vG;
void main(){ vG = 1.; gl_Position = vec4(0., 0., -9., 1.); vUv = position.xy; vC = vHz = vec4(0.); vT = vec3(1.); vO = 1.; vec4 P = uPo[int(aA.z + .5)]; if (P.w < .5) return; int s = int(P.z); ivec2 id = ivec2(floor(aA.xy * 10. + .5)); vec4 r = vec4(hq(id, s), hq(id, s + 101), hq(id, s + 211), hq(id, s + 307)), k = vec4(hq(id, s + 53), hq(id, s + 154), hq(id, s + 264), hq(id, s + 360));
  bool big = aA.w > .5; vec2 q = aA.xy + (r.xy - .5) * (big ? 3.4 : 1.); q.y = max(q.y, .7); if (s == 415 ? q.x < -15. : !big && q.x < -6.) return; if (P.w > 3.5) q.x = -30. - q.x; float w = v2(q / vec2(11., 13.), s + 41), ri = rim(end(q, s) + .85 * q.y, s); if (big ? k.x > mix(mix(.30, .95, smoothstep(.30, .55, w)) * smoothstep(.02, .3, ri), .97 * smoothstep(.0, .06, ri), smoothstep(16., 30., q.y)) /* 后坡种满，不然出洞回头看是一座光土包 */ : k.x > (.30 + .65 * smoothstep(.34, .56, v2(q / vec2(5., 3.), s + 43))) * smoothstep(.05, .3, ri)) return;
  bool con = uHa.z < .5 && (v2(q / 16., s + 45) > .58 || k.y < .14); float cell = uHa.z > 2.5 ? floor(k.z * 7.99) : con && big ? 6. + step(.5, k.z) : floor(k.z * 5.99), S = big ? (.60 + .38 * r.w) * smoothstep(5., 14., q.y + 6.) : .09 + .17 * r.w * r.w + .05 * smoothstep(.4, .7, v2(q / 6., s + 47)); vec2 sz = uHa.z > 3.5 ? vec2(3.4, 3.) * (big ? 1.3 : .6) * (.6 + r.w) : uHa.z > 2.5 ? vec2(7., 14.4) * S : vec2(12.8 * (.9 + .25 * k.w), 11.2) * S;
  vec3 b = at(P, q, hill(q, s) - (uHa.z > 3.5 ? .1 : big ? 1.0 : sz.y * .46)); float D = b.z; b.x += (position.x - .5) * sz.x + (r.z - .5) * .12 * sz.y * position.y; b.y += position.y * sz.y; gl_Position = clip(b); vG = b.y - hill(vec2((b.x + uSx - P.x) * P.y, q.y), s);
  vC = vec4(mod(cell, uHa.x) / uHa.x, 1. - (floor(cell / uHa.x + .001) + 1.) / uHa.y, 1. / uHa.x, 1. / uHa.y); vT = mix(vec3(.80, .90, .90), vec3(1.14, 1.08, .84), r.z) * (.84 + .30 * k.w); vO = (s == 415 ? 1. : mix(.55, 1., smoothstep(-3., 9., q.x))) * mix(.55, 1.05, smoothstep(0., .7, position.y));
  if (uHa.z < .5) { if (uSe.z > .5) vT *= mix(vec3(1.), mix(vec3(2.6, 1.1, .5), vec3(2.9, .72, .35), k.y), con ? 0. : .8); if (uSe.x > .5 && !con && r.y > .80) vT = vec3(4.4, 1.9, 3.3); if (uSe.w > .5 && !con) vT *= vec3(1.5, .95, .75); }
  vHz = vec4(hazy(airs(dirTo(b)), D), hazeOf(D)); }`;
export const portalPF = (head: string) => `${head}
uniform sampler2D uHp, uHl; varying vec2 vUv; flat varying vec4 vC; flat varying vec3 vT; varying vec4 vHz; varying float vO, vG;
void main(){ vec2 uv = vC.xy + clamp(vUv, .004, .996) * vC.zw, gx = dFdx(vUv) * vC.zw, gy = dFdy(vUv) * vC.zw; vec4 t = textureGrad(uHp, uv, gx, gy); { float x = min(vUv.x, 1. - vUv.x); t *= smoothstep(0., .05, x - .10 * v2(vec2(vUv.y * 38., vC.x * 40. + vUv.x * 9.), 7)); } /* 画在格子边上的枝叶别切成一条直线 */ t *= smoothstep(.0, .14, vG - .08 * v2(vec2(vUv.x * 95., vUv.y * 60.) + vC.xy * 9., 3)); /* 根上让草盖住一点，不是一刀切平 */ if (t.a < .01) discard; vec3 l = textureGrad(uHl, uv, gx, gy).rgb; l *= l * 1.6; vec3 a = t.rgb * t.rgb / max(t.a, .05) * vT, c = a * (uKey * 1.8 * mix(l.g * 1.1, l.r, smoothstep(.12, .60, uEl)) + uAmb * 1.22 * l.b) * vO;
#if WAY == 8
  { float m = dot(a, vec3(.33)); c = mix(a * (uKey * 1.8 * l.g + uAmb * 1.22 * l.b), vec3(.80, .86, .95) * (.35 + .9 * m) * (uKey * .75 + uAmb * 1.75 + uHor * .06), smoothstep(.06, .30, m)) * t.a * mix(.7, 1., vO); }
#endif
#if WAY == 7
  c = mix(vec3(.004, .036, .068), vec3(.014, .150, .190), clamp(dot(l, vec3(.5)) * vO, 0., 1.)) * t.a;
#endif
#if WAY != 8
  c = mix(c, c * .5 + uSnow * vec3(.72, .78, .87) * (uAmb + uKey * .4) * l.b * t.a * .7, uSnow * smoothstep(.25, .75, l.b));
#endif
  gl_FragColor = vec4(mix(c, vHz.rgb * t.a, vHz.a), t.a); }`;
