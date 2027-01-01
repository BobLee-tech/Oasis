// 天上飞的、岸上亮的、水里立着的：鸟、路灯、电杆。它们以前是等地、房子、船都画完了才贴上去的，会压在近处的岛和屋顶上；
// 现在和树一样立在各自的远近上（terra.ts 按远近一段一段地画），近的东西挡得住它们，倒影也是照出来的。
import * as T from 'three';
/** 树按远近分成几段画，每一段画完接着画落在这一段里的灯、鸟、杆 */
export const BANDS = [2600, 620, 300, 165, 105, 62, 34];
const inst = (pos: number[], ix: number[], rows: number[][], more?: Record<string, [number[], number]>) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); for (const [k, [a, n]] of Object.entries(more ?? {})) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), n)); g.setIndex(ix); g.setAttribute('aA', new T.InstancedBufferAttribute(new Float32Array(rows.flat()), 4)); g.instanceCount = rows.length; return g; };
const QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], QI = [0, 1, 2, 0, 2, 3];

// —— 鸟：身子一枚梭形，两边翅膀各两折。一群七只，离窗 140 米上下 ——
export const BIRD_BAND = 3; // 165 到 105 米那一段
export const birdGeo = () => { const P: number[] = [], W: number[] = [], I: number[] = []; const quad = (a: number[][], w: number[]) => { const at = P.length / 3; a.forEach((q, i) => { P.push(...q); W.push(w[i]); }); I.push(at, at + 1, at + 2, at, at + 2, at + 3); };
  // x 往翅尖，y 往上，z 往前（飞的方向）；W 是翅上的位置：0 身上，1 肘，2 梢
  for (const s of [-1, 1]) { quad([[0, .02, .16], [s * .50, .02, .24], [s * .46, .02, -.05], [0, .02, -.16]], [0, 1, 1, 0]); quad([[s * .50, .02, .24], [s * 1.12, .02, -.06], [s * 1.08, .02, -.12], [s * .46, .02, -.05]], [1, 2, 2, 1]); }
  for (const [x, y] of [[.085, 0], [0, .085]]) { quad([[-x, -y, .20], [x, y, .20], [0, 0, .46], [0, 0, .46]], [3, 3, 3, 3]); quad([[-x, -y, .20], [x, y, .20], [x * .6, y * .6, -.26], [-x * .6, -y * .6, -.26]], [3, 3, 3, 3]); } quad([[-.03, 0, -.24], [.03, 0, -.24], [.13, 0, -.50], [-.13, 0, -.50]], [3, 3, 3, 3]);
  return inst(P, I, [0, 1, 2, 3, 4, 5, 6].map((i) => [i, 0, 0, 0]), { aW: [W, 1] }); };
export const birdV = (head: string) => `${head}
uniform vec2 uBird; attribute vec4 aA; attribute float aW; varying vec3 vN, vP; varying float vW; flat varying float vF;
void main(){ float f = aA.x; vec4 r = rn(vec2(f, 3.), 4001); gl_Position = vec4(0., 0., -9., 1.); vN = vec3(0., 1., 0.); vP = vec3(0.); vW = aW; vF = (1. - smoothstep(.35, .75, uNight)) * (1. - smoothstep(.1, .5, uWet)) * (1. - smoothstep(.3, .7, min(1., uFog + uVeil))); if (vF < .01) return;
  // 唱到鸟的时候从窗的左边外头飞进来；平时隔一长段路才遇上一群
  float mid = uEye.x + .5 * (uKx.x + uKx.y) * 140., j = floor((mid - (.55 * uSx - uT * 3.)) / 900. + .5), at = uBird.y > .01 ? uBird.x : j * 900. + .55 * uSx - uT * 3., dir = uBird.y > .01 ? 1. : -1.;
  float row = floor((f + 1.) * .5), sd = mod(f, 2.) * 2. - 1.; vec2 c = vec2(at - uSx, 140.), p = c + vec2(-dir * (row * 3.6 + 1.4 * (r.x - .5)), sd * row * 2.7 + 1.6 * (r.y - .5)) + vec2(.7 * sin(uT * .5 + f * 2.1), .5 * sin(uT * .37 + f));
  float g = 0.; for (int i = -2; i <= 2; i++) g += max(hgt(c + vec2(float(i) * 26., 0.)), 0.) * .2; // 顺着地势抬一点，不贴着坡飞
  float Y = g * .40 + 10.6 + 1.5 * sin(uT * .23) + 1.5 * (r.z - .5) + .45 * sin(uT * .8 + f * 1.7);
  // 扇几下，滑一段
  float gl = smoothstep(-.25, .45, sin(uT * (.55 + .12 * r.w) + f * 1.9)), ph = uT * (7.2 + 1.4 * r.x) + f * 2.3, a1 = mix(.16, .52 * sin(ph) + .10, gl), a2 = mix(-.10, .62 * sin(ph - .95) - .12, gl); vec3 q = position, n = vec3(0., 1., 0.); float s = sign(q.x);
  if (aW < 2.5) { float x = abs(q.x), in_ = min(x, .48), ou = max(x - .48, 0.); q.x = s * (in_ * cos(a1) + ou * cos(a1 + a2)); q.y += in_ * sin(a1) + ou * sin(a1 + a2); float t = aW > 1.5 ? a1 + a2 : a1; n = vec3(-s * sin(t), cos(t), .12); } else { n = normalize(vec3(position.x, position.y + .02, 0.) + vec3(0., .02, 0.)); q.y -= .05 * sin(ph) * gl; }
  float ya = .22 * sin(uT * .31 + f) , co = cos(ya), si = sin(ya); /* 飞的方向沿着路，微微偏 */ vec3 w = vec3(dir * (q.z * co + q.x * si), q.y, -dir * (q.x * co - q.z * si)); vN = normalize(vec3(dir * (n.z * co + n.x * si), n.y, dir * (n.x * co - n.z * si))); vP = vec3(p.x, Y, p.y) + w * 1.5; gl_Position = clip(vP); }`;
export const birdF = (head: string) => `${head}
varying vec3 vN, vP; varying float vW; flat varying float vF;
void main(){ vec3 N = normalize(vN), d = dirTo(vP); if (dot(N, d) > 0.) N = -N; float l = dot(N, uSunD), tip = vW < 2.5 ? smoothstep(1.45, 1.8, vW) : 0.; vec3 a = mix(vec3(.88, .89, .90), vec3(.10, .10, .115), tip); if (vW > 2.5) a = vec3(.92, .915, .90);
  vec3 c = a * (uKey * (max(l, 0.) * .95 + .40 * smoothstep(.1, -.7, l) * (1. - tip)) + uAmb * (.62 + .34 * N.y)); c = mix(c, hazy(airs(d), vP.z), hazeOf(vP.z)); gl_FragColor = vec4(c * vF, vF); }`;

// —— 岸上的路灯：立在真的岸边。灯头、一团光、落在水里的一长条 ——
const LAMP: [number, number, number][] = [[64, 105, 22], [108, 165, 24], [168, 300, 27], [310, 620, 34], [640, 1900, 58]]; // 从多近到多远、几米一盏
export const lampGeo = (b: number) => { const L = LAMP[4 - b + 0]; if (!L) return null; const rows: number[][] = [], [d0, d1, pit] = L, m = Math.ceil(.62 * 1.72 * d1 / pit) + 2; for (let j = 0; j < (d1 > 700 ? 3 : 2); j++) for (let i = -m; i <= m; i++) rows.push([d0, d1, pit, i + j * 1000]); return inst(QUAD, QI, rows); };
export const lampV = (head: string) => `${head}
attribute vec4 aA; uniform vec4 uEv; varying vec2 vQ; flat varying vec4 vC; flat varying vec2 vS; varying float vY;
void main(){ gl_Position = vec4(0., 0., -9., 1.); vQ = position.xy; vC = vec4(0.); vS = vec2(1.); vY = 0.; float on = max(uPl.z * (1. - smoothstep(.4, .7, uSnow) * (1. - pl(0.).y)), uEv.w); if (on < .01) return;
  float ro = floor(aA.w / 1000. + .5), i0 = aA.w - ro * 1000., pit = aA.z, Dm = mix(aA.x, aA.y, .5), x0 = uEye.x + .5 * (uKx.x + uKx.y) * Dm - uSx, c = floor(x0 / pit) + i0; vec2 id = vec2(c, aA.x + ro * 7.); vec4 r = rn(id, 5003), q = rn(id, 5021); if (r.x > .20 + .62 * smoothstep(.42, .66, v1(c * pit / 190. + aA.x, 5040))) return;
  // 从近往远找第一道岸：水在前、地在后
  float X = (c + .5 + .7 * (r.y - .5)) * pit, D = -1., pw = 1.; for (int i = 0; i <= 6; i++) { float t = float(i) / 6., dd = aA.x * pow(aA.y / aA.x, t); float h = hgt(vec2(X, dd)); if (i > 0 && h > .5 && pw < .5) { D = dd; break; } pw = h; } if (D < 0.) return;
  float lo = D / pow(aA.y / aA.x, 1. / 6.); for (int i = 0; i < 4; i++) { float md = .5 * (lo + D); if (hgt(vec2(X, md)) > .5) D = md; else lo = md; } D += 1.2 + 3. * ro + (ro > .5 ? 14. * r.z : 0.); float h = hgt(vec2(X, D)); if (h < .5 || h > 26.) return;
  vec3 P = vec3(X, h + 3.6 + .8 * q.x, D); vec3 lc = r.w < .56 ? vec3(1., .60, .27) : r.w < .80 ? vec3(1., .80, .56) : vec3(.62, .84, 1.); float hz = 1. - hazeOf(D) * .85, px = .0011 * D; // 再远也至少占一个点
  float R = .30 + px, G = 2.6 + D * .010; vS = vec2(R / G, 0.); vC = vec4(lc * on * hz * (.75 + .5 * q.y), 1.); vec3 o = P + vec3(position.x * G, position.y * G, 0.); if (uFlip < 0.) { /* 水里的那一条：往窗这边拖长 */ float len = 3.5 + D * .050 * (.6 + .8 * q.z); vS = vec2(.34, 1.); o = P + vec3(position.x * (.42 + D * .0026), 0., 0.); o.y += (position.y * .5 + .5) * len - .8; vC.rgb *= .62; } vY = o.y; gl_Position = clip(o); }`;
export const lampF = (head: string) => `${head}
varying vec2 vQ; flat varying vec4 vC; flat varying vec2 vS; varying float vY;
void main(){ if (vS.y > .5) { float a = exp(-vQ.x * vQ.x * 5.) * smoothstep(1., .75, abs(vQ.x)) * smoothstep(-1., -.86, vQ.y) * pow(max(.5 - .5 * vQ.y, 0.), 1.3); gl_FragColor = vec4(vC.rgb * a * 2.0, 0.); return; } float l = length(vQ); if (l > 1.) discard; float e = 1. - l; gl_FragColor = vec4(vC.rgb * (smoothstep(vS.x, vS.x * .35, l) * 3.6 + e * e * e * .26), 0.); }`;

// —— 不放歌时：一排电杆走进水里，越走越远 ——
const PD = [0, 1, 2, 3, 4, 5, 6, 7].map((f) => [46 + f * f * 5.2 + f * 13, 40 + f * 27]);
export const pileGeo = (b: number) => { const rows = PD.filter(([D]) => D <= BANDS[b] && D > (BANDS[b + 1] ?? 34)).map(([D, x]) => [D, x, 0, 0]); return rows.length ? inst(QUAD, QI, rows) : null; };
export const pileV = (head: string) => `${head}
uniform vec4 uBar; attribute vec4 aA; varying vec2 vQ; flat varying float vD;
void main(){ gl_Position = vec4(0., 0., -9., 1.); vQ = vec2(0.); vD = aA.x; if (uBar.z > .99) return; float D = aA.x, mid = uEye.x + .5 * (uKx.x + uKx.y) * D - uSx, X = aA.y + 620. * floor((mid - aA.y) / 620. + .5); if (hgt(vec2(X, D)) > 6.) return; vQ = vec2(position.x * 1.5, position.y > 0. ? 9.2 : -2.2); gl_Position = clip(vec3(X + vQ.x, vQ.y, D)); }`;
export const pileF = (head: string) => `${head}
uniform vec4 uBar; varying vec2 vQ; flat varying float vD;
void main(){ float fw = fwidth(vQ.x) + 1e-4, u = vQ.x, y = vQ.y, lean = .13 + .02 * smoothstep(8., 0., y), m = smoothstep(lean + fw, lean - fw * .5, abs(u)) * step(y, 8.6) * min(1., .30 / fw); m = max(m, smoothstep(1.05, 1.0, abs(u)) * smoothstep(.08 + fw, .05, abs(y - 7.9)) * min(1., .2 / fw)); m = max(m, smoothstep(.7, .66, abs(u)) * smoothstep(.07 + fw, .04, abs(y - 7.2)) * min(1., .2 / fw)); float a = m * (1. - uBar.z) * step(WATER, y); if (a < .01) discard;
  vec3 L = normalize(uSunD), N = normalize(vec3(clamp(u / .15, -1., 1.), 0., .45)); vec3 c = mix(vec3(.17, .15, .135), vec3(.06, .055, .05), smoothstep(1.1, .3, y)) * (uKey * max(dot(N, L), 0.) * 1.2 + uAmb * 1.05); c = mix(c, hazy(airs(dirTo(vec3(-uSx, y, vD))), vD), hazeOf(vD)); gl_FragColor = vec4(c * a, a); }`;
