// 每一程的地是什么样、种什么、盖什么。全是算出来的：格子的随机数定一切，所以同一处两回看是一样的，往前走永远是新的。
// hgt 高低 · zone 这里是林子还是地 · sow 种一株 · build 盖一座 · ground 地面的颜色 · dress 一株的打扮 · face 房子的墙和瓦
// p.x 沿路走，p.y 离窗多远（米）。WAY 的号与 ways.ts 一致
export const PLACES = /* glsl */ `
struct Plant { float on; vec2 size; float cell; vec3 tint; float sink; float sway; float tex; };
struct Block { float on; vec3 size; float yaw; vec2 at; float base; };
struct Plot { float e; vec2 id; float lane; float r; };
// 田里的路：斜斜地伸向远处。返回离最近一条几米，id 是哪两条之间
float bend(vec2 p){ return p.x - p.y * .30 - 17. * sin(p.y / 61.) - 90. * (v1(p.y / 260., 31) - .5) * smoothstep(40., 400., p.y); }
float lane(vec2 p, float L, out float id){ float u = bend(p) / L, i = floor(u), a = i + .62 * (hq(ivec2(int(i), 3), 41) - .5), b = i + 1. + .62 * (hq(ivec2(int(i) + 1, 3), 41) - .5); id = u > b ? i + 1. : u > a ? i : i - 1.; return min(abs(u - a), abs(u - b)) * L * .93; }
// 一块一块的地：两条路之间、前后几道埂
Plot plot(vec2 p, float L){ Plot q; float i; q.lane = lane(p, L, i); float s = log2(p.y / 7.) * 1.15 + (v1(p.x / 230., 5) - .5) * .9 + hq(ivec2(int(i), 9), 42) * .8, r = floor(s), f = s - r; q.e = min(q.lane - 1.9, min(f, 1. - f) * p.y * .58); q.id = vec2(i, r); q.r = hq(ivec2(int(i), int(r)), 43); return q; }
// 河：从山那边弯过来，从车下面过去。返回离水边几米（负的在水里）
float river(vec2 p, float L, float g){ float D = p.y, u = p.x + 60. * sin(D / 140. + 1.) * smoothstep(20., 200., D) + D * .22, i = floor(u / L); vec4 r = rn(vec2(i, 1.), 51); if (r.x > g) return 1e4; return abs(u - (i + .3 + .4 * r.y) * L) - 6. - 8. * r.z - D * .012; }
float ridges(vec2 p){ float D = p.y; return smoothstep(1500., 4300., D) * (40. + 1250. * rg(p / vec2(2500., 1900.) + vec2(0., .3), 71) * (.22 + 1.05 * smoothstep(.12, .85, v1(p.x / 3100., 72)))); }
float hollow(vec2 p){ return mix(vf(p / vec2(150., 210.), 73), rg(p / vec2(2500., 1900.) * 2.3 + vec2(0., .7), 71) * 1.5, smoothstep(1400., 2600., p.y)); }
#if WAY == 3
// 花道：一条河陪着铁路走，岸线忽远忽近，有时贴到窗下、有时收走。岸上两行老樱，有的岔路两边也是樱，一直排到山脚
#define WATER 0.
#define LANE 190.
float shore(float X){ return mix(4., 24. + 34. * v1(X / 210., 3), ch(X, 560., 4, .74)) + 2.6 * (v1(X / 13., 5) - .5) + 1.1 * (v1(X / 3.1, 6) - .5); }
float hgt(vec2 p){ float D = p.y, b = shore(p.x), h = 1.75 + 1.1 * smoothstep(b + 3., b + 13., D) + (vf(p / vec2(210., 150.), 11) - .42) * min(max(D - b, 0.) * .12, 20.); h += pow(smoothstep(.56, .92, v2(p / vec2(290., 210.), 14)), 1.4) * 38. * smoothstep(100., 300., D);
  float Df = mix(300., 1050., v1(p.x / 1200., 15)), f = smoothstep(Df, Df + 900., D); h += f * (10. + 290. * pow(vf(p / vec2(760., 620.), 16), 1.3)) + ridges(p) * uMt + f * (v2(p / vec2(27., 150.), 18) - .5) * 9.; float w = river(p, 1500., .5), k = smoothstep(16. + D * .04, 0., w) * (1. - f); h = mix(h, -1.6, k); h += (v2(p * .16, 17) - .5) * .4; return mix(-1.9, h, smoothstep(b - 1.6, b + 1.9 + (v2(p / 5., 7) - .5) * 1.5, D)); }
float woodAt(vec2 p, float h){ float D = p.y, Df = mix(300., 1050., v1(p.x / 1200., 15)); return max(smoothstep(Df - 60., Df + 160., D + 120. * (vf(p / 130., 19) - .5)), smoothstep(.62, .78, v2(p / vec2(290., 210.), 14)) * smoothstep(120., 200., D)); }
vec4 zone(vec2 p, float h){ return vec4(woodAt(p, h), hollow(p), 0., 0.); }
vec4 atlas(int t){ return vec4(4., 2., 0., 0.); }
float crop(Plot q){ return q.r < .34 ? 0. : q.r < .62 ? 1. : q.r < .84 ? 2. : 4.; } // 0 油菜花 1 青麦 2 野花 4 菜畦
void sow(int kind, vec2 p, vec4 r, vec4 q, inout Plant g){ float D = p.y, b = shore(p.x); if (D < b + 1.) return; float gu = smoothstep(.36, .74, v2(vec2(p.x * .022 - uT * .30, D * .034 + uT * .03), 25)); Plot f = plot(p, LANE); if (river(p, 1500., .5) < 2.) return;
  if (kind == 1) { float w = woodAt(p, 0.), e = D - b, one = step(3.2, e) * step(e, 8.5) * ch(p.x, 150., 26, .80), two = step(14., e) * step(e, 21.) * ch(p.x, 230., 27, .5), av = step(2.6, f.lane) * step(f.lane, 7.5) * step(.42, hq(ivec2(int(f.id.x), 5), 28)) * step(b + 6., D), cl = smoothstep(.70, .76, v2(p / vec2(64., 52.), 29)) * .75; float pr = max(max(one * .92, two * .75), max(av * .9, max(cl, w * .85))); if (D < 24.) pr *= b < 9. ? .60 * ch(p.x, 170., 30, .45) : 1.; if (f.lane < 2.4 || q.x > pr) return; g.on = 1.; g.tex = 1.; float big = max(one, av); bool gr = w > .5 ? q.y < .62 : q.y < .10 && big < .5; g.cell = gr ? 7. : floor(q.z * 6.99); float s = (.92 + .5 * r.w) * (1. + .12 * big); if (w > .5) s *= 1.1 + smoothstep(500., 2200., D) * .9; g.size = vec2(12.8 * (.95 + .25 * q.w), 11.2) * s; g.sink = w > .5 ? mix(1.7 * s, .40 * g.size.y, smoothstep(220., 800., D)) : .1; g.tint = (gr ? mix(vec3(.62, .74, .66), vec3(1.02, 1.02, .8), r.z) : mix(vec3(1.02, .93, .84), vec3(1.10, 1.10, .98), r.z)) * (.9 + .16 * q.w); g.sway = -.12 * gu; return; }
  float c = crop(f), e = D - b, ed = smoothstep(2.6, .2, abs(f.e + .3)), ri = smoothstep(7., 1.5, e), rp = c < .5 && f.e > .4 ? 1. : 0., md = c > 1.5 && c < 2.5 && f.e > 0. ? .8 : 0.; if (f.lane < 1.7 || q.x > max(max(ed * .8, ri * .92), max(rp, md)) || woodAt(p, 0.) > .4) return; g.on = 1.; g.tex = 2.; float fl = v2(p / 15., 32), tp = floor(v1(p.x / 90., 33) * 4.); g.cell = rp > .5 ? 3. : fl > .55 ? (tp < 2. ? 5. : tp < 3. ? 3. : 1.) : q.y < .82 ? 2. : 6.; g.size = vec2(2.1, 1.35) * (.72 + .55 * r.w); g.tint = mix(vec3(.88, .94, .85), vec3(1.08, 1.05, .92), q.z); g.sway = -.12 * gu; }
void build(int kind, vec2 id, vec2 p, vec4 r, vec4 q, vec4 A, inout Block b){ if (kind == 1) { float X = p.x + (r.x - .5) * 2., s = shore(X) + 1.7; if (abs(A.x + 1.6 - s) > 1.6 || shore(X) < 9. || v1(X / 90., 34) < .45) return; b.on = 1.; b.size = vec3(.44, 4.9, .44); b.at = vec2(X, s); b.base = hgt(b.at) - .1; return; }
  float L = 620., i = floor(p.x / L); vec4 h = rn(vec2(i, 2.), 61); if (h.x > .62) return; vec2 c = vec2((i + .28 + .44 * h.y) * L, 95. + 170. * h.z * h.z), e = (p - c) / vec2(78., 46.); if (dot(e, e) > 1. - .5 * r.x || r.w < .22) return; b.at = p + (r.xy - .5) * vec2(8., 9.); float li; if (lane(b.at, LANE, li) < 8. || b.at.y < shore(b.at.x) + 22. || river(b.at, 1500., .5) < 12.) return; b.on = 1.; b.size = vec3(8.6 + 5. * q.x, 5.4 + 2.2 * q.y, 6.4 + 2. * q.z); b.yaw = (h.w - .5) * .9 + (q.w - .5) * .3 + step(.72, r.z) * 1.57; b.base = hgt(b.at) - .3; }
#endif
#if WAY == 0 || WAY == 8
// 水边：水田的尽头是村子和林坡，海上是岛和岬。海陆跟着歌走（pl），岸线从窗的一边扫过来
#define WATER 0.
float isle(vec2 p){ return smoothstep(.57, .88, v2(p / vec2(760., 560.), 14)) * smoothstep(260., 460., p.y + 0.) * (1. - .72 * uFest) * (1. - .8 * smoothstep(1800., 3800., p.y)); }
float cape(vec2 p, float g){ return (1. - .7 * uFest) * ch(p.x + p.y * .5, 780., 12, g) * smoothstep(34., 58., p.y + 14. * (v2(p / 24., 13) - .5)) * smoothstep(190., 90., p.y); }
float hgt(vec2 p){ float D = p.y; vec4 P = pl(kxOf(p)); float bump = (v2(p / vec2(27., 150.), 18) - .5) * 9.;
  float Ds = 110. + 420. * pow(v1(p.x / 520., 11), 2.) + 26. * (v1(p.x / 37., 19) - .5), k = cape(p, WAY == 8 ? .52 : .30), Df = Ds + mix(160., 700., v1(p.x / 1300., 15)), f = smoothstep(Df, Df + 900., D), a = mix(-2., 1.3 + (vf(p / vec2(230., 165.), 16) - .4) * min(max(D - Ds, 0.) * .10, 16.) + f * (10. + 300. * pow(vf(p / vec2(760., 620.), 17), 1.3)) + f * bump, smoothstep(Ds, Ds + 9., D)); a = max(a, -2. + k * (5. + 15. * vf(p / vec2(60., 46.), 20)));
  float i = isle(p), co = ch(p.x, 2600., 21, .42) * smoothstep(700., 1900., D + 500. * (vf(p / vec2(620., 500.), 22) - .5)), k2 = cape(p + 3000., .26), sk = ch(p.x + 900., 640., 33, .46) * smoothstep(.62, .84, v2(p / vec2(34., 26.), 34)) * smoothstep(44., 62., D) * smoothstep(400., 250., D) * (1. - uFest), b = -2. + i * (18. + 135. * pow(vf(p / vec2(230., 190.), 23), 1.3)) + co * (20. + 260. * pow(vf(p / vec2(700., 560.), 24), 1.2)) + max(i, co) * bump; b = max(b, -2. + k2 * (4. + 17. * vf(p / vec2(52., 40.), 25))); b = max(b, -2. + sk * (4.5 + 6. * v2(p / vec2(11., 9.), 35)) + sk * (v2(p / vec2(3.4, 2.8), 36) - .5) * 2.2); float sh = max(max(k, k2), max(i, co)) * smoothstep(5., 0., abs(mix(a, b, P.y) - 1.)); 
  return mix(a, b, smoothstep(0., 1., P.y)) + ridges(p) * min(P.x, 1.2) * mix(1., .75, P.y) + sh * (v2(p / 5., 26) - .4) * 2.4; }
float woodAt(vec2 p, float h){ return smoothstep(2.2, 6., h + 3. * (v2(p / 30., 19) - .5)) * max(smoothstep(5., 13., h), smoothstep(.40, .60, v2(p / vec2(90., 60.), 27))); }
vec4 zone(vec2 p, float h){ return vec4(woodAt(p, h), hollow(p), pl(kxOf(p)).y, 0.); }
#if WAY == 8
vec4 atlas(int t){ return vec4(8., 1., 0., 0.); }
#else
vec4 atlas(int t){ return vec4(4., 2., 0., 0.); }
#endif
float hamlet(vec2 p){ return smoothstep(.60, .70, v2(p / vec2(210., 120.), 28)); }
void sow(int kind, vec2 p, vec4 r, vec4 q, inout Plant g){ float D = p.y, h = hgt(p); if (h < 1.1) return; float w = woodAt(p, h), ha = hamlet(p) * step(h, 16.), line = step(.55, v1(p.x / 70., 29)) * smoothstep(2.6, 1.2, h) * .6, bu = smoothstep(.46, .62, v2(p / vec2(19., 14.), 37)) * step(D, 420.) * .85 * (1. - w), pr = max(max(w * .95 * (1. - .75 * ha), bu), max(line, max(.05, ha * .30))); if (q.x > pr) return; g.on = 1.; g.tex = 1.; float s = (.70 + .5 * r.w) * (1. + smoothstep(400., 2200., D) * .9) * smoothstep(1.05, 1.7, h); /* 地势慢慢变的时候，水边的树是长出来的 */
#if WAY == 8
  g.cell = floor(q.z * 7.99); g.size = vec2(7., 14.4) * s * vec2(.95 + .3 * q.w, 1.); g.sink = 1.25 * s; g.tint = vec3(.92 + .16 * r.z);
#else
  bool con = v2(p / 90., 30) > .60 || q.y < .12; g.cell = con ? 6. + step(.5, q.z) : floor(q.z * 5.99); g.size = vec2(12.8 * (.9 + .25 * q.w), 11.2) * s; g.sink = w > .4 ? mix(1.7 * s, .40 * g.size.y, smoothstep(220., 800., D)) : .15; g.tint = mix(vec3(.84, .92, .92), vec3(1.14, 1.08, .86), r.z) * (.86 + .28 * q.w); if (bu > .1 && w < .4 && q.w < .80) { g.cell = 5.; g.size *= .9; g.sink = .5; } if (uSe.z > .5) g.tint *= mix(vec3(1.), mix(vec3(2.6, 1.1, .5), vec3(2.9, .72, .35), q.y), con ? 0. : .8); if (uSe.x > .5 && !con && r.y > .72) g.tint = vec3(4.4, 1.9, 3.3); if (uSe.w > .5 && !con) g.tint *= vec3(1.5, .95, .75);
#endif
}
void build(int kind, vec2 id, vec2 p, vec4 r, vec4 q, vec4 A, inout Block b){
#if WAY == 0
  if (kind == 3) { if (uFest > .1 || uFog > .7 || r.w > .15 || pl(kxOf(p)).y < .5) return; b.at = p + (r.xy - .5) * vec2(30., 6.); if (max(hgt(b.at), max(hgt(b.at + vec2(7., 0.)), hgt(b.at - vec2(7., 0.)))) > -1.2) return; float m = q.z < .62 ? 1. : .72; b.on = 1.; b.size = vec3(8.4, 10.5, 2.9) * m * (.85 + .35 * q.x); b.yaw = (q.y - .5) * 1.5 + step(.5, r.x) * 3.1416; b.base = -.28 + .10 * sin(uT * .9 + r.y * 40.); return; }
#endif
  if (hamlet(p) < .5 || r.w < .24) return; b.at = p + (r.xy - .5) * vec2(9., 8.); float h = hgt(b.at); if (h < 1.0 || h > 17. || min(min(hgt(b.at + vec2(6., -3.)), hgt(b.at - vec2(6., 3.))), hgt(b.at + vec2(0., 4.))) < .7 || max(hgt(b.at - vec2(0., 11.)), hgt(b.at - vec2(4., 18.))) > h + 1.8) return; /* 四角都踩着地、眼前没有土坡挡着才盖 */ b.on = 1.; b.size = vec3(8.2 + 5. * q.x, 5.4 + 2.4 * q.y, 6.2 + 2. * q.z); b.yaw = (v1(p.x / 160., 31) - .5) * 1.3 + (q.w - .5) * .3 + step(.72, r.z) * 1.57; b.base = min(h, hgt(b.at + vec2(0., -4.))) - .5; }
#endif
#if WAY == 4
// 林间：老杉一株株立在各自的远近上，地跟着山势起伏，隔一阵疏开一片，隔很久淌过一条溪
#define WATER -1e4
float glade(vec2 p){ return smoothstep(.56, .70, v2(p / vec2(58., 34.), 12) * .72 + v1(p.x / 330., 13) * .34); }
float brook(vec2 p){ return river(p + vec2(0., 60.), 420., .55) + 4.; }
float hgt(vec2 p){ float D = p.y, h = 1.9 + (vf(p / vec2(46., 30.), 11) - .46) * 4.2 * smoothstep(3., 22., D) + (v1(p.x / 190., 14) - .42) * clamp(D - 9., 0., 70.) * .30 + (v2(p / 3.3, 15) - .5) * .35; return mix(h, .55 - .010 * D, smoothstep(15., .5, brook(p))); }
vec4 zone(vec2 p, float h){ return vec4(0., 0., glade(p), 0.); }
vec4 atlas(int t){ return t == 1 ? vec4(8., 1., 0., 0.) : vec4(4., 2., 0., 0.); }
void sow(int kind, vec2 p, vec4 r, vec4 q, inout Plant g){ float D = p.y; if (brook(p) < .8) return;
  if (kind == 1) { float den = (.07 + .30 * v2(p / vec2(34., 26.), 16)) * (1. - .94 * glade(p)); if (D < 12.) den *= .42; if (q.x > den) return; g.on = 1.; g.tex = 1.; bool y = q.y < .30; g.cell = y ? 5. + floor(q.z * 2.99) : floor(q.z * 4.99); float s = .50 + .62 * r.w * r.w; g.size = vec2(6. * s, max(y ? 20. : 22., D * .62 + 9.)); if (y && D < 13.) return; g.sink = .5; g.tint = mix(vec3(.72, .80, .82), vec3(1.12, 1.02, .90), r.z); return; }
  float f = smoothstep(.30, .62, v2(p / 6., 17) + .25 * glade(p)); if (q.x > f * .92) return; g.on = 1.; g.tex = 2.; float t = v2(p / 9., 18); g.cell = t > .60 ? (q.y < .5 ? 2. : q.y < .8 ? 5. : 1.) : q.y < .4 ? 0. : q.y < .75 ? 6. : 1.; g.size = vec2(2.1, 1.35) * (.85 + .75 * r.w); g.tint = mix(vec3(.70, .82, .74), vec3(1.05, 1.02, .80), q.z); g.sway = -.05 * sin(uT * .8 + p.x); }
void build(int kind, vec2 id, vec2 p, vec4 r, vec4 q, vec4 A, inout Block b){}
#endif
#if WAY == 5
// 夜城：河那边是一条条街，楼按街区立着，街往里开过去；隔一阵是一片矮房子、一条汊河、一座公园
#define WATER 0.
const float SW = 95.;
float st(float X, out float id){ float u = X / SW, i = floor(u), a = i + .55 * hq(ivec2(int(i), 3), 41), b = i + 1. + .55 * hq(ivec2(int(i) + 1, 3), 41); id = u > b ? i + 1. : u > a ? i : i - 1.; float da = abs(u - a), db = abs(u - b); id = da < db ? (u > b ? i + 1. : i) : i + 1.; return min(da, db) * SW; }
float bank5(float X){ return 74. + 34. * v1(X / 170., 4) * ch(X, 420., 5, .6) + 3. * (v1(X / 21., 6) - .5); }
float canal(vec2 p){ return river(p, 780., .62); }
float park(vec2 p){ return smoothstep(.62, .72, v2(p / vec2(210., 110.), 7)) * smoothstep(330., 260., p.y); }
float hgt(vec2 p){ float b = bank5(p.x), h = mix(-3., 2.6, smoothstep(b - .4, b + .4, p.y)); h = mix(h, -3., smoothstep(-2., -4., canal(p)) * smoothstep(900., 600., p.y)); return h + smoothstep(1100., 3000., p.y) * 90. * vf(p / vec2(1500., 1200.), 8) * uMt; }
vec4 zone(vec2 p, float h){ float i; return vec4(st(p.x, i), park(p), i, canal(p)); }
vec4 atlas(int t){ return vec4(4., 2., 0., 0.); }
void sow(int kind, vec2 p, vec4 r, vec4 q, inout Plant g){ float b = bank5(p.x), e = p.y - b, i, s = st(p.x, i), pk = park(p); if (e < 2. || canal(p) < 1.) return; float pr = max(step(e, 7.) * ch(p.x, 160., 9, .5) * .8, max(pk * .8, step(6., s) * step(s, 11.) * .4 * step(.4, hq(ivec2(int(i), 5), 10)))); if (q.x > pr) return; g.on = 1.; g.tex = 1.; g.cell = floor(q.z * 5.99); g.size = vec2(12.8, 11.2) * (.55 + .4 * r.w); g.sink = .1; g.tint = vec3(.8, .9, 1.); }
void build(int kind, vec2 id, vec2 p, vec4 r, vec4 q, vec4 A, inout Block b){ if (kind == 1) { float X = p.x, e = bank5(X) + 1.4; if (abs(A.x + 2. - e) > 2.) return; b.at = vec2(X, e); if (canal(b.at) < 2.) return; b.on = 1.; b.size = vec3(.34, 4.6, .34); b.base = 2.5; return; }
  float i; if (kind == 2) { float hi = v2(p / vec2(900., 700.), 11); if (r.x > .45 + .5 * hi) return; b.on = 1.; b.at = p + (r.yz - .5) * vec2(24., 30.); b.size = vec3(20. + 26. * q.x, 22. + 60. * q.y * hi + 170. * pow(q.z, 6.) * smoothstep(.4, .8, hi), 22.); b.base = hgt(b.at) - 1.; b.yaw = (r.w - .5) * .5; return; }
  float s = st(p.x, i), bk = p.y - bank5(p.x), wd = 6. + 6. * step(.7, hq(ivec2(int(i), 6), 12)); if (bk < 16. || s < wd + 7. || park(p) > .3 || canal(p) < 15. || r.w < .05) return; float zc = v1(p.x / 300., 13), lo = ch(p.x, 430., 14, .24), hh = mix(10. + 26. * r.x + 30. * r.x * r.y + 70. * pow(r.y, 6.) * step(.35, zc), 6. + 9. * r.x, lo) * (.75 + .6 * hq(ivec2(int(i), 8), 15)) * (1. + smoothstep(120., 420., p.y) * .5); b.on = 1.; b.at = p + (q.xy - .5) * 1.6; b.size = vec3(13. + 5.2 * q.z, hh, 13. + 4.6 * q.w); b.base = 2.; }
#endif
#if WAY == 6
// 云上：云海是一片起伏的地，一团团云头从里面拱出来；隔很久露出一道山脊
#define WATER -1e4
float peak(vec2 p){ return ch(p.x, 5200., 21, .42) * smoothstep(700., 1700., p.y) * smoothstep(5200., 2600., p.y) * 560. * pow(rg(p / vec2(1500., 1100.), 22), 1.5); }
float billow(vec2 p, int s){ float a = .5, r = 0.; for (int i = 0; i < 4; i++) { float n = 1. - abs(2. * v2(p, s + i) - 1.); r += a * sqrt(n + .02); p = mat2(1.7, 1.2, -1.2, 1.7) * p + 2.3; a *= .42; } return r; }
float sea6(vec2 p){ float D = p.y; return -12. - 34. * smoothstep(20., 400., D) - 60. * smoothstep(400., 3000., D) + (billow(p / vec2(150., 110.), 11) - .55) * 30. * smoothstep(10., 90., D) + (billow(p / vec2(900., 620.), 12) - .5) * 190. * smoothstep(150., 1300., D) * (.35 + .9 * v1(p.x / 1700., 13)); }
float hgt(vec2 p){ return max(sea6(p), -330. + peak(p)); }
vec4 zone(vec2 p, float h){ return vec4(h - sea6(p), 0., 0., 0.); }
void sow(int kind, vec2 p, vec4 r, vec4 q, inout Plant g){ float D = p.y, m = v2(p / vec2(D * 2.4 + 120., D * .9 + 60.), 14); if (q.x > .06 + .60 * smoothstep(.40, .70, m)) return; g.on = 1.; float big = step(q.y, .16 * smoothstep(60., 300., D)) * smoothstep(.25, .6, v1(p.x / 1500., 15)); int k = 1 + int(q.z * 6.99); g.cell = big > .5 ? 0. : float(k); g.size = vec2((13. + D * .165) * (.65 + .9 * r.w) * (1. + big * .9)); g.tint = vec3(.92 + .14 * r.z); }
void build(int kind, vec2 id, vec2 p, vec4 r, vec4 q, vec4 A, inout Block b){}
#endif
#if WAY == 7
// 海底：沙坡一道道起伏，沉下去的街还立着，海草长在屋脚；再过去一段什么也没有
#define WATER -1e4
float town7(vec2 p){ return smoothstep(.44, .58, v1(p.x / 240., 5) * .7 + v2(p / vec2(150., 90.), 6) * .36); }
float hgt(vec2 p){ float D = p.y; return .6 + (vf(p / vec2(52., 38.), 11) - .5) * min(D * .22, 13.) + (v1(p.x / 160., 12) - .55) * min(D * .12, 15.) - smoothstep(20., 160., D) * 5. + 60. * smoothstep(.55, .85, v2(p / vec2(260., 180.), 13)) * smoothstep(90., 240., D) * (1. - town7(p)); }
vec4 zone(vec2 p, float h){ return vec4(town7(p), 0., 0., 0.); }
vec4 atlas(int t){ return vec4(4., 2., 0., 0.); }
void sow(int kind, vec2 p, vec4 r, vec4 q, inout Plant g){ float f = smoothstep(.42, .66, v2(p / vec2(15., 10.), 14)); if (q.x > f * .8 + .05) return; g.on = 1.; g.tex = 2.; float tall = smoothstep(.45, .75, v2(p / vec2(38., 22.), 15)); g.cell = q.y < .62 ? 2. : q.y < .85 ? 0. : 6.; g.size = vec2(2.3 + tall, mix(1.5, 5.2, tall * r.w)) * (.7 + .7 * r.z); g.tint = mix(vec3(.55, .9, 1.), vec3(1.2, .9, .8), step(.86, q.z)); g.sway = g.size.y * (.10 * sin(uT * .6 + p.x * .18) + .07 * sin(uT * .37 + p.y)); }
void build(int kind, vec2 id, vec2 p, vec4 r, vec4 q, vec4 A, inout Block b){ float t = town7(p); if (kind == 1) { if (t < .55 || r.x > .20) return; b.on = 1.; b.at = p + (q.xy - .5) * 3.; b.size = vec3(.9, 2.5 + 8. * r.y, .9) * (1. + .5 * q.z); b.base = hgt(b.at) - .6; b.yaw = q.w; return; } if (t < .5 || r.w < .30 || abs(fract(p.x / 74.) - .5) < .12) return; b.on = 1.; b.at = p; b.size = vec3(11. + 5. * q.x, 7. + 22. * r.x * r.x + 34. * pow(r.y, 6.), 11. + 5. * q.y); b.base = hgt(p) - 1.5; b.yaw = (q.z - .5) * .24; }
#endif
#if WAY == 1 || WAY == 2
#define WATER 0.
#if WAY == 1
#define LANE 150.
#else
#define LANE 230.
#endif
float hgt(vec2 p){ float D = p.y, h = 1.5 + (vf(p / vec2(230., 165.), 11) - .47) * min(D * .13, 20.) + D * .003;
#if WAY == 2
  h += (v2(p / vec2(120., 85.), 12) - .35) * min(max(D - 12., 0.) * .16, 24.) * ch(p.x, 520., 13, .62);
#endif
  h += pow(smoothstep(.56, .92, v2(p / vec2(270., 210.), 14)), 1.4) * 42. * smoothstep(90., 280., D);
  float Df = mix(330., 1250., v1(p.x / 1300., 15)), f = smoothstep(Df, Df + 900., D); h += f * (10. + 300. * pow(vf(p / vec2(760., 620.), 16), 1.3)) + ridges(p) * uMt;
  float w = river(p, 1150., .72), k = smoothstep(16. + D * .04, 0., w) * (1. - f); h = mix(h, mix(-1.2, -2.6, smoothstep(0., -5., w)), k);
  float d = v2(p * .11, 17) - .5; return h + d * .5 + f * (v2(p / vec2(27., 150.), 18) - .5) * 9.; }
float woodAt(vec2 p, float h){ float D = p.y, Df = mix(330., 1250., v1(p.x / 1300., 15)), f = smoothstep(Df - 60., Df + 160., D + 120. * (vf(p / 130., 19) - .5)); return max(f, smoothstep(.62, .78, v2(p / vec2(270., 210.), 14)) * smoothstep(110., 190., D)); }
vec4 zone(vec2 p, float h){ return vec4(woodAt(p, h), hollow(p), 0., 0.); }
vec4 atlas(int t){ return vec4(4., 2., 0., 0.); }
#if WAY == 1
// 哪块地种什么：0 葵 1 稻 2 野花 3 收过的地 4 菜畦。有一段路全是葵，有一段一朵也没有
float crop(Plot q, vec2 p){ float s = smoothstep(.28, .52, v1(p.x / 620. + .5, 21)), g = q.r; return g < .10 + .52 * s ? 0. : g < .50 + .26 * s ? 1. : g < .72 + .14 * s ? 2. : g < .88 ? 4. : 3.; }
#else
float crop(Plot q, vec2 p){ return v2(p / vec2(70., 46.), 22) + .22 * v2(p / 13., 23) + .45 * (v1(p.x / 430., 24) - .5) > .50 ? 0. : 2.; }
#endif
void sow(int kind, vec2 p, vec4 r, vec4 q, inout Plant g){ float D = p.y; Plot f = plot(p, LANE); float c = crop(f, p), rv = river(p, 1150., .72); if (rv < 1.5) return; float gu = smoothstep(.36, .74, v2(vec2(p.x * .022 - uT * .30, D * .034 + uT * .03), 25));
  if (kind == 0) { if (c > .5 || f.e < .5 + .3 * r.z || woodAt(p, 0.) > .4) return; g.on = 1.; g.cell = floor(r.z * 7.99); float s = .82 + .34 * r.w + .16 * (v2(p / 14., 26) - .5);
#if WAY == 1
    g.size = vec2(3.4, 2.7) * s; g.tint = mix(vec3(1.), vec3(.92, .97, .82), q.x); g.sway = -.10 * gu * (.6 + .8 * uPk) + .03 * sin(uT * 1.9 + p.x);
#else
    g.size = vec2(3.4, 2.9) * s * vec2(1.1, 1.); g.tint = mix(vec3(.90, .92, .95), vec3(1.10, 1.02, .90), q.x); g.sway = -.42 * gu * (.6 + .8 * uPk) + .05 * sin(uT * 1.7 + p.x);
#endif
    return; }
  if (kind == 1) { float w = woodAt(p, 0.), row = step(f.e, 3.4) * ch(p.x + D * .7, 105., 27, .36) * step(f.lane, 60.), cl = smoothstep(.70, .76, v2(p / vec2(64., 52.), 28)), bank = step(rv, 9.) * .55, lone = step(r.z, .010), nearby = D < 34. ? ch(p.x, 260., 29, .17) * .55 : 1.; float pr = max(max(w * .93, row * .72), max(cl * .7, max(bank, lone))) * nearby; if (f.lane < 3.2 && w < .5 || q.x > pr) return; g.on = 1.; g.tex = 1.; bool con = w > .5 ? v2(p / 90., 30) > .60 : q.y < .10; g.cell = con ? 6. + step(.5, q.z) : row > .5 && cl < .5 && w < .5 ? (q.z < .35 ? 5. : q.z < .7 ? 3. : q.z < .85 ? 1. : 0.) : floor(q.z * 4.99); float s = .72 + .55 * r.w; if (w > .5) s *= 1.12 + smoothstep(500., 2200., D) * .9; g.size = vec2(12.8 * (.9 + .25 * q.w), 11.2) * s; g.sink = w > .5 ? mix(1.6 * s, .40 * g.size.y, smoothstep(220., 800., D)) : .12; g.tint = mix(vec3(.86, .92, .90), vec3(1.14, 1.08, .86), r.z) * (.86 + .28 * q.w); g.sway = -.10 * gu; return; }
  // 草与野花：路边、埂上、空地里
  float edge = smoothstep(2.6, .2, abs(f.e + .3)), mea = c > 1.5 && c < 2.5 ? 1. : 0.; if (f.lane < 1.7 || q.x > max(edge * .85, mea * .9)) return; g.on = 1.; g.tex = 2.; float fl = v2(p / 17., 32), tp = floor(v1(p.x / 90., 33) * 4.);
#if WAY == 1
  g.cell = fl > .52 ? (tp < 1. ? 3. : tp < 2. ? 4. : tp < 3. ? 5. : 1.) : q.y < .75 ? 2. : 7.;
#else
  g.cell = fl > .66 ? (tp < 2. ? 5. : 4.) : q.y < .74 ? 7. : 2.;
#endif
  g.size = vec2(2.1, 1.35) * (.72 + .6 * r.w); g.tint = mix(vec3(.85, .92, .85), vec3(1.1, 1.05, .92), q.z); g.sway = -.12 * gu; }
void build(int kind, vec2 id, vec2 p, vec4 r, vec4 q, vec4 A, inout Block b){ float L = 560., i = floor(p.x / L); vec4 h = rn(vec2(i, 2.), 61); if (h.x > .66) return; vec2 c = vec2((i + .28 + .44 * h.y) * L, 78. + 170. * h.z * h.z); vec2 e = (p - c) / vec2(74., 46.); if (dot(e, e) > 1. - .5 * r.x || r.w < .22) return; b.at = p + (r.xy - .5) * vec2(8., 9.); float li; if (lane(b.at, LANE, li) < 8. || river(b.at, 1150., .72) < 12.) return; b.on = 1.; b.size = vec3(8.6 + 5. * q.x, 5.4 + 2.2 * q.y, 6.4 + 2. * q.z); b.yaw = (h.w - .5) * .9 + (q.w - .5) * .3 + step(.72, r.z) * 1.57; b.base = hgt(b.at) - .3; }
#endif
/*<places*/
`;
export const DRESS = /* glsl */ `
// a 固有色，lit 照到的日光，am 天光，l 三路光本身
vec3 dress(vec3 a, float k, float v, float al, vec3 lit, vec3 am, vec3 l){
#if WAY == 1
  if (k < .5) { float gn = clamp((a.g - a.r) / max(a.g, .02) * 2.2, 0., 1.), m = dot(a, vec3(.3, .59, .11)), lo = smoothstep(.10, .55, uEl); a = mix(a * mix(vec3(1.02, .90, 1.), vec3(1.06, 1.14, .9), lo), mix(vec3(m), a, .72) * vec3(.80, .92, 1.05), gn); return a * (lit + am) * mix(.42, 1.12, smoothstep(.05, .75, v)); }
#endif
#if WAY == 2
  if (k < .5) { float lo = 1. - smoothstep(.10, .60, uEl), top = smoothstep(.35, .7, v); a = mix(a, dot(a, vec3(.36, .52, .12)) * mix(vec3(1.12, 1.02, .88), vec3(1.20, .98, .92), lo), (.30 + .28 * lo) * top); return a * (lit * (1. + .6 * top) + am) * mix(.45, 1.1, smoothstep(.0, .6, v)) + al * uSunC * vec3(1., .86, .66) * .05 * top * lo * (1. - uCloud); }
#endif
#if WAY == 4
  { float m = dot(a, vec3(.3, .59, .11)); a = mix(vec3(m), a, .74) * vec3(.86, .95, 1.); float dy = 1. - uNight; return a * (lit * .62 * dy + am * mix(vec3(.30, .42, .50), vec3(.92, 1.05, .78), dy) + vec3(.012, .02, .03) * uNight) * mix(.45, 1.1, smoothstep(0., k > 1.5 ? .6 : .12, v)); }
#endif
#if WAY == 5
  return a * vec3(.10, .085, .075) * mix(1.6, .5, v) * (.4 + l.b) + a * uAmb * .5;
#endif
#if WAY == 7
  { float m = dot(a, vec3(.5, .6, .3)), dy = 1. - uNight * .62; return mix(vec3(.006, .040, .055), vec3(.07, .34, .32), min(1., m * 3.2)) * al * (.30 + .75 * dy) * mix(.35, 1.15, v); }
#endif
#if WAY == 3
  if (k > .5 && k < 1.5) { float lo = 1. - smoothstep(.10, .60, uEl); return a * (lit * mix(vec3(1.), vec3(1., 1.16, 1.02), lo) + am * vec3(1.22, 1.04, .92) + al * uMid * .07); }
#endif
#if WAY == 8
  { float m = dot(a, vec3(.33)), sn = smoothstep(.10, .42, m), li = mix(l.g, l.r, .6); vec3 sh = vec3(.50, .58, .70) * (uKey * .34 + uAmb * 1.10 + uHor * .05), hi = vec3(.97, .94, .93) * (uKey * 1.15 + uAmb * 1.75 + uHor * .24); return mix(vec3(.022, .050, .050) * (uKey + uAmb * 2.) + a * (lit + am) * .5, mix(sh, hi, smoothstep(.05, .40, li)), sn) * al; }
#endif
  if (k > 1.5) return a * (lit + am) * mix(.55, 1.05, smoothstep(0., .6, v));
  return a * (lit + am); }
`;
export const FACE = /* glsl */ `
// 房子：下半截板壁，上半截白墙，一排格子窗；天暗了窗里亮。瓦一道一道
vec3 face(vec3 o, vec3 s, vec3 N, float k, float kind, vec4 r, vec3 P, inout vec3 glow){ float hue = r.z;
#if WAY == 3
  if (kind > .5) { if (k > .3) discard; float hy = o.y / .46, w = min(abs(o.x), abs(o.z)); if (hy < .70) { if (w > .07) discard; return vec3(.05, .035, .03); } if (abs(hy - .72) < .02 || hy > .975 || w > .46) return vec3(.10, .045, .035); float on = max(smoothstep(.62, .76, uJ), uNight); glow = vec3(1.9, .82, .34) * on * (.8 + .2 * sin(uT * 2. + r.x * 40.)); return vec3(.72, .64, .54); }
#endif
#if WAY == 5
  if (kind > .5 && kind < 1.5) { if (k > .9) discard; float up = step(.86, o.y); if (up < .5 && abs(o.x) + abs(o.z) > .62) discard; glow = vec3(2.6, 1.75, .95) * up; return vec3(.02); }
  bool far_ = kind > 1.5; float u = abs(o.x) < .4995 ? o.x * s.x : o.z * s.z, y = o.y * s.y, fl = far_ ? 4.2 : 2.9, cw = far_ ? 4.2 : hue < .35 ? 1.15 : hue < .7 ? 1.5 : 1.95; if (k > 2.9) { if (far_ || r.y > .70 || s.y < 10.) discard; float n = fract(r.x * 7.); vec3 hu = n < .3 ? vec3(1.6, .22, .30) : n < .55 ? vec3(.18, 1.25, 1.15) : n < .8 ? vec3(1.5, .95, .35) : vec3(1.1, .35, 1.3); float ch_ = abs(fract(y / 2.2) - .5), gl = step(.28, hq(ivec2(int(floor(o.z * s.z * 3.)), int(floor(y * 2.7))), 86)); glow = hu * (.35 + .9 * gl * step(ch_, .40)) * (.9 + .1 * sin(uT * 3. + n * 30.)) * (1. + .5 * uPk); return vec3(.03); }
  vec3 wall = mix(vec3(.050, .052, .066), vec3(.085, .070, .066), r.x); if (abs(N.y) > .5) return wall * .7; vec2 g = vec2(u / cw, y / fl), id = floor(g), f = fract(g), fw = fwidth(g); float vis = smoothstep(.9, .35, max(fw.x, fw.y)); vec2 e = smoothstep(vec2(.10), vec2(.10) + fw + .02, f) * smoothstep(vec2(.10), vec2(.10) + fw + .02, 1. - f); float w = hue < .25 ? smoothstep(.22, .30, f.y) * smoothstep(.86, .78, f.y) : e.x * smoothstep(.24, .30, f.y) * smoothstep(.90, .84, f.y), h = hq(ivec2(int(id.x) + int(floor(k * 8.)) * 57, int(id.y)), int(r.w * 9999.)), on = step(h, (.26 + .30 * r.y) * (hue < .25 ? .8 : 1.)), wr = hq(ivec2(int(id.x), int(id.y)), 87); vec3 wc = wr < .62 ? vec3(1.25, .74, .34) : wr < .86 ? vec3(1.05, .98, .80) : vec3(.55, .82, 1.15); wc *= .16 + 1.25 * pow(fract(h * 5700.), 1.6) + .22 * v2(g * vec2(5., 4.), 88);
  vec3 near_ = wc * w * on, mean = vec3(1.05, .74, .42) * .075 * (.6 + .8 * r.y) * mix(1., (.35 + 1.5 * hq(ivec2(int(r.w * 9999.), int(id.y)), 88)) * smoothstep(.20, .32, f.y) * smoothstep(.92, .80, f.y) * 1.5, smoothstep(.8, .3, fw.y)); glow = mix(mean, near_, vis) * (far_ ? .85 : 1.) * smoothstep(s.y, s.y - 1.5, y + .3); if (!far_ && y < 4.2) { float sh = step(.52, hq(ivec2(int(floor(u / 5.)), int(r.x * 999.)), 89)); glow = mix(vec3(1.5, .95, .5), vec3(.7, 1.1, 1.2), step(.7, fract(r.z * 9.))) * sh * smoothstep(3.6, 3.2, y) * smoothstep(.5, .46, abs(fract(u / 5.) - .5)) * (.16 + .62 * hq(ivec2(int(floor(u * 1.9)), int(floor(y * 1.5))), int(r.x * 997.)) * smoothstep(.5, .40, abs(fract(u * 1.9) - .5)) + .20 * smoothstep(2.4, 3.2, y)) * mix(.5, 1., step(2.7, y)); } if (k > 1.9) glow *= 0.; if (r.x > .86 && s.y > 40. && y > s.y - .9) glow += vec3(2.2, .12, .10) * step(.35, sin(uT * 2.2 + r.y * 20.) * .5 + .5); return wall * (1.3 + .6 * v2(vec2(u, y) * .3, 91)) * mix(.75, 1.35, step(.5, abs(N.x))) + vec3(.26, .15, .08) * exp(-y * .16) * .5; }
#elif WAY == 7
  float u = abs(o.x) < .4995 ? o.x * s.x : o.z * s.z, y = o.y * s.y; if (kind < .5 && k < .2 && y > s.y * .93 - (.4 + 4.2 * pow(hq(ivec2(int(floor(u / 1.7 + r.x * 7.)), int(r.x * 99.)), 92), 2.) + 3.2 * v2(vec2(u * .16, r.x * 90.), 92) + .7 * v2(vec2(u * 2.1, y * 1.6), 91))) discard; /* 墙头是一段段塌下来的，不是一道波浪 */ if (k > 1.9 && kind < .5) discard; vec2 g = vec2(u / (2.1 + 1.6 * r.z), y / (2.9 + .8 * r.y)), f = fract(g); float win = kind < .5 ? step(.22, f.x) * step(f.x, .78) * step(.26, f.y) * step(f.y, .82) * step(.12, hq(ivec2(floor(g)), int(r.x * 99.))) : 0.; vec3 c = mix(vec3(.16, .26, .27), vec3(.30, .36, .31), v2(vec2(u, y) * .8, 93)); c = mix(c, vec3(.10, .26, .16), smoothstep(.5, .8, v2(vec2(u * .5, y * .3), 94)) * .7); c *= 1. - .45 * smoothstep(.40, .47, abs(fract(g.y) - .5)) * smoothstep(.5, .1, fwidth(g.y)) * step(kind, .5); c = mix(c, vec3(.07, .12, .11), smoothstep(.62, .80, v2(vec2(u * 1.6, y * .22) + r.x * 13., 96)) * .5); if (k > .2 && k < .3 && kind < .5) discard; float tp = clamp((P.y + 4.) / 34., 0., 1.); return c * mix(.20, .95, tp * tp * .7 + .3 * max(N.y, 0.) + .25 * step(.5, abs(N.x)) * tp) * mix(1., .06, win * smoothstep(1., .3, fwidth(g.x))) * (.6 + .6 * v2(vec2(u * .23, y * .17) + r.x * 9., 95)); }
#elif WAY == 1 || WAY == 2 || WAY == 3 || WAY == 0 || WAY == 8
#if WAY == 0
  if (kind > 2.5) { /* 船：一多半是张着帆的，其余是小渔船 */ bool sail = r.x < .62; float dk = max(uNight, smoothstep(.70, .84, uJ)); if (k > 6.9) { if (!sail) discard; float se = smoothstep(.45, .5, abs(fract(o.y * 9.) - .5)); glow = uKey * .16 * (1. - dk); return vec3(.90, .885, .84) * (1. - .10 * se); } if (k > 5.9) { if (!sail && o.y > .40) discard; return vec3(.30, .24, .19); } if (k > 4.9) { float w = step(.22, fract(o.x * 11.)) * step(.135, o.y) * step(o.y, .165); glow = vec3(1.5, .85, .38) * w * dk; return mix(vec3(.78, .77, .73), vec3(.09, .12, .15), w); } float y = o.y * s.y; vec3 hu = hue < .4 ? vec3(.84, .84, .81) : hue < .7 ? vec3(.10, .20, .33) : vec3(.42, .13, .09); return mix(vec3(.13, .10, .09), mix(hu, vec3(.85), smoothstep(.88, .92, o.y / .10)), smoothstep(.30, .36, y)); }
#endif
  float px = fwidth(o.x * s.x) + fwidth(o.z * s.z);
  if (k > 7.9) { if (k > 10.9) { if (r.x > .45) discard; return mix(vec3(.24, .13, .095), vec3(.30, .20, .15), v2(vec2(o.x * s.x * 6., o.y * s.y * 5.), 86)) * (o.y > 1.08 ? .5 : 1.); } if (k > 9.9) return vec3(.125, .085, .055); if (k > 8.9) return mix(hue < .55 ? vec3(.055, .06, .075) : hue < .8 ? vec3(.115, .052, .034) : vec3(.10, .085, .062), vec3(.80, .85, .93), uSnow * step(.9, o.y) * step(.5, N.y)); vec2 g = vec2(o.x * s.x + o.z * s.z, o.y * s.y * 2.1); g.x += .37 * floor(g.y); return mix(vec3(.17, .16, .15), vec3(.36, .345, .31), v2(floor(g * vec2(1.3, 1.)) * 3.1, 85)) * mix(1., .6, smoothstep(.36, .5, abs(fract(g.y) - .5)) * smoothstep(.4, .05, px)); }
  if (k > .9 && k < 1.4) { float w = o.x * s.x, line = smoothstep(.5, .1, px) * smoothstep(.30, .05, abs(fract(w / .55) - .5)); vec3 c = hue < .55 ? vec3(.075, .085, .105) : hue < .8 ? vec3(.17, .075, .045) : vec3(.16, .135, .095); float ry = o.y * s.y, cs = smoothstep(.45, .1, px) * smoothstep(.55, .95, fract(ry / .34)); c *= (.70 + .34 * v2(vec2(w * .8, o.y * 9.), 81) + .22 * v2(vec2(w * .13 + r.x * 31., o.y * 2.6), 79) + .25 * line) * (1. - .34 * cs) * mix(.72, 1.12, smoothstep(.42, .60, o.y)); c = mix(c, vec3(.105, .115, .055), smoothstep(.62, .82, v2(vec2(w * .5 + r.y * 17., ry * 1.1), 78)) * .55); return mix(c, vec3(.80, .85, .93), uSnow); }
  float u = abs(o.x) > .48 && abs(fract(k) - .25) > .01 && fwidth(o.x) < fwidth(o.z) ? o.z * s.z : o.x * s.x, y = o.y * s.y; vec3 wall = mix(vec3(.60, .565, .49), vec3(.43, .36, .27), step(.6, r.y)) * (.86 + .20 * v2(vec2(o.x * s.x + o.z * s.z, o.y * s.y) * vec2(.7, 1.6) + r.x * 19., 77)) * mix(1., .58, smoothstep(.30, .43, o.y)), wood = vec3(.105, .070, .046) * (.8 + .4 * v2(vec2(u * 6., y * .6), 82)); if (k > 1.4) return mix(wood * 1.6, wall * .8, step(.55, r.y)); vec3 c = mix(wood, wall, smoothstep(1.0, 1.06, y)); float cell = u / 1.8, f = abs(fract(cell) - .5) * 1.8, win = step(.35, hq(ivec2(int(floor(cell)), int(r.x * 99.)), 83)) * step(.7, y) * step(y, 2.1) * step(f, .74), bar = max(smoothstep(.06 + px, .03, abs(fract(u / .37) - .5) * .37), smoothstep(.06 + px, .03, abs(fract(y / .45) - .5) * .45)); { float pane_ = win * (1. - bar * smoothstep(.3, .05, px)); c = mix(c, mix(vec3(.50, .48, .42), wood, bar * .8 * smoothstep(.3, .05, px)), win); bool gls = hq(ivec2(int(floor(cell)), int(r.y * 99.)), 76) < .55; if (gls) { c = mix(c, vec3(.045, .05, .06), pane_); glow += (uHor * .30 + uMid * .22) * pane_ * mix(.6, 1.2, smoothstep(.7, 2.1, y)) * (1. - uNight); } } c = mix(c, wood, smoothstep(.10, .05, abs(f - .9)) * .8 * step(y, 2.6));
  float dim = max(uNight, max(smoothstep(.66, .82, uJ) * .8, smoothstep(.4, .8, uCloud) * .45)); glow += vec3(1., .55, .22) * win * (1. - .7 * bar) * dim * 1.5 * step(hq(ivec2(int(floor(cell)), int(r.w * 99.)), 84), .7); return c * (.55 + .45 * smoothstep(0., .8, y)); }
#else
  return vec3(.5); }
#endif
`;
export const GROUND = /* glsl */ `
vec3 leafy(vec2 p, float y);
vec3 lightOf(vec3 N, vec3 key, vec3 amb);
vec3 crown(vec2 p, float y, vec3 N, vec3 key, vec3 amb, float hol);
vec3 leafy(vec2 p, float y){
#if WAY == 2
  float a = v2(p / vec2(17., 26.), 91), b = vf(p / 210., 92); return mix(vec3(1.), mix(vec3(4.2, 1.55, .55), vec3(5.0, .95, .40), smoothstep(.4, .7, a)), smoothstep(.36, .60, b + (a - .5) * .5) * .82);
#elif WAY == 3
  float a = v2(p / vec2(15., 22.), 91), b = vf(p / 170., 92); return mix(vec3(1.35, 1.25, .95), vec3(8.5, 3.6, 7.2), smoothstep(.55, .72, a * .5 + b * .55));
#else
  float b = vf(p / 300., 92); return mix(vec3(.88, .95, .95), vec3(1.25, 1.12, .85), b);
#endif
}
float rib(float x, float w){ float f = fwidth(x) / w; return mix(.5, smoothstep(.15, .45, abs(fract(x / w) - .5)), smoothstep(.55, .12, f)); }
#if WAY == 1 || WAY == 2
vec3 ground(vec3 P, vec3 N, vec3 key, vec3 amb, vec4 Z){ vec2 p = P.xz; float D = p.y, fine = smoothstep(90., 12., D), n = v2(p / 7., 101) * .5 + mix(.5, v2(p * 1.3, 102), smoothstep(200., 40., D)) * .3 + mix(.5, v2(p * 5.1, 103), fine) * .2, B = bend(p); Plot q = plot(p, LANE); float c = crop(q, p), rv = river(p, 1150., .72);
  vec3 g = mix(vec3(.060, .110, .028), vec3(.225, .285, .080), n);
#if WAY == 2
  g = mix(vec3(.15, .125, .050), vec3(.40, .305, .130), n);
#endif
  vec3 a = g;
  if (q.e > 0.) {
#if WAY == 1
    if (c < .5) { float s = v2(p * vec2(.9, .45), 104) * .55 + v2(p * vec2(.33, .2), 105) * .45; a = mix(vec3(.040, .085, .022), mix(vec3(.10, .16, .035), vec3(.60, .38, .035), smoothstep(.34, .62, s + .10 * (rib(B, 1.6) - .5))), smoothstep(45., 110., D)); }
    else if (c < 1.5) { float s = rib(B + .5 * (v2(p * 1.7, 110) - .5), 1.05) * smoothstep(.15, .6, v2(p * vec2(2.3, 1.1), 111) + .25); a = mix(vec3(.055, .105, .034), mix(vec3(.125, .225, .055), vec3(.235, .300, .085), q.r * 1.3 - .2), .68 * n + .32 * s) * (.9 + .4 * smoothstep(.45, .72, v2(vec2(p.x * .035 - uT * .3, D * .05), 106))); }
    else if (c > 3.5) { float s = rib(B, 2.1); a = mix(vec3(.17, .115, .070), mix(vec3(.07, .17, .045), vec3(.16, .20, .10), step(.5, fract(q.r * 13.))), s * smoothstep(.2, .5, n)); }
    else if (c > 2.5) { a = mix(vec3(.36, .27, .115), vec3(.52, .41, .19), n * .7 + .3 * rib(B, 1.7)); }
    else { float f = smoothstep(.45, .75, v2(p / vec2(9., 6.), 107)); a = mix(g, mix(vec3(.50, .42, .10), vec3(.55, .42, .46), step(.5, fract(q.r * 7.))), f * .38); }
#else
    if (c < .5) { float s = vf(p * vec2(.55, .30), 104); a = mix(vec3(.23, .165, .065), vec3(.50, .365, .20), smoothstep(.34, .62, s) * smoothstep(20., 90., D)); }
#endif
  }
  // 路：两道车辙，中间一溜草
  float rut = smoothstep(.75, .35, abs(q.lane - .85)), wl = smoothstep(2.0, 1.5, q.lane) * smoothstep(1400., 500., D); a = mix(a, mix(g * 1.05, mix(vec3(.36, .29, .19), vec3(.50, .43, .31), n), max(rut, smoothstep(40., 160., D))), wl);
  // 河边：石滩
  a = mix(a, mix(vec3(.26, .245, .215), vec3(.52, .50, .45), v2(p * 1.1, 108) * .6 + v2(p * 3.7, 109) * .4 * fine), smoothstep(5., 1., rv) * smoothstep(1.6, .6, P.y)); a *= mix(.55, 1., smoothstep(.0, .35, P.y));
  vec3 o = a * lightOf(N, key, amb); float w = smoothstep(.42, .60, Z.x + .3 * (n - .5)); if (w > .01) o = mix(o, crown(p, P.y, N, key, amb, Z.y), w); return o; }
#endif
#if WAY == 3
vec3 ground(vec3 P, vec3 N, vec3 key, vec3 amb, vec4 Z){ vec2 p = P.xz; float D = p.y, fine = smoothstep(90., 12., D), n = v2(p / 7., 101) * .5 + mix(.5, v2(p * 1.3, 102), smoothstep(200., 40., D)) * .3 + mix(.5, v2(p * 5.1, 103), fine) * .2, B = bend(p), b = shore(p.x), e = D - b; Plot q = plot(p, LANE); float c = crop(q); vec3 g = mix(vec3(.070, .115, .032), vec3(.235, .290, .090), n), a = g;
  if (q.e > 0. && e > 14.) { if (c < .5) a = mix(vec3(.10, .15, .035), vec3(.62, .50, .05), smoothstep(.3, .6, v2(p * vec2(.8, .5), 104)) * smoothstep(40., 100., D) * .8 + .1); else if (c < 1.5) a = mix(vec3(.055, .125, .040), vec3(.17, .29, .085), .5 * n + .5 * rib(B + .5 * (v2(p * 1.7, 110) - .5), 1.05)); else if (c > 3.5) a = mix(vec3(.17, .115, .070), vec3(.10, .19, .055), rib(B, 2.1) * smoothstep(.2, .5, n)); }
  a = mix(a, mix(vec3(.36, .29, .20), vec3(.52, .45, .34), n), smoothstep(2.0, 1.4, q.lane) * step(3., e) * smoothstep(1400., 500., D)); // 落花：树下最厚
  float pet = smoothstep(.40, .66, vf(p * vec2(.16, .30), 112) + .18 * smoothstep(16., 5., abs(e - 6.)) - .10 + .12 * smoothstep(9., 3., q.lane)), sp = mix(.75, smoothstep(.35, .55, v2(p * vec2(5.5, 8.), 113) * .6 + v2(p * vec2(13., 17.), 114) * .4), fine); a = mix(a, mix(vec3(.62, .36, .42), vec3(.92, .66, .70), n), pet * sp * .85 * smoothstep(500., 60., D)); a *= mix(.42, 1., smoothstep(.0, .5, P.y)); a = mix(a, vec3(.25, .235, .21) * (.6 + .8 * v2(p * vec2(1.7, .8) + P.y, 108)), smoothstep(1.3, .5, P.y) * .8);
  vec3 o = a * lightOf(N, key, amb); float w = smoothstep(.42, .60, Z.x + .3 * (n - .5)); if (w > .01) o = mix(o, crown(p, P.y, N, key, amb, Z.y), w); return o; }
#endif
#if WAY == 0 || WAY == 8
vec3 ground(vec3 P, vec3 N, vec3 key, vec3 amb, vec4 Z){ vec2 p = P.xz; float D = p.y, n = v2(p / 7., 101) * .5 + mix(.5, v2(p * 1.3, 102), smoothstep(200., 40., D)) * .5; vec3 g = mix(vec3(.060, .110, .030), vec3(.225, .285, .085), n); g = mix(g, mix(vec3(.26, .19, .07), vec3(.46, .36, .15), n), uSe.z * .75); g = mix(g, mix(vec3(.17, .15, .09), vec3(.36, .31, .20), n), uSe.w * .7); { float f = v2(p / vec2(34., 13.), 104); g = mix(g, vec3(.17, .29, .075), step(.55, f) * .6 * (1. - uSe.z)); }
  { float nr = smoothstep(260., 50., D), ps = 0.; vec2 pg = vec2(p.x, D * .55 + P.y * 1.5); float n2_ = smoothstep(130., 40., D), t0 = v2(pg * vec2(1.1, 1.2), 115), t = t0 * .42; vec2 pr = mat2(.82, .57, -.57, .82) * pg + t0 * .14; /* 转一个角度再细分，不然放大了是一格格的方块 */ t += v2(pr * vec2(3.1, 2.7), 116) * .33 + mix(.5, v2(mat2(.53, -.85, .85, .53) * pr * vec2(6.4, 6.1) + t * .22, 114), n2_) * .25; t = smoothstep(.24, .76, t); g *= mix(1., .46 + 1.05 * t, nr); g = mix(g, vec3(.30, .28, .11), smoothstep(.60, .80, v2(p / vec2(9., 5.), 117)) * .45); } float ro = smoothstep(3.0, 1.2, P.y + 2.6 * (v2(p / 3., 105) - .5) + 1.5 * (v2(p * 1.4, 118) - .5)); vec3 rk = mix(vec3(.15, .135, .12), vec3(.44, .41, .36), v2(vec2(p.x * .7, P.y * 2.3 + D * .2), 106) * .6 + v2(vec2(p.x * 2.1, P.y * 6.), 107) * .4); { float nr = smoothstep(420., 90., D), wv = v2(p / 7., 111) * 3.4 + v2(p / 2.1, 110) * .7, y = P.y * 1.15 + wv + p.x * .07, la = abs(fract(y) - .5) * 2., bl = v2(vec2(p.x * .16 + floor(y) * 3.7, floor(y) * 5.1), 112), ck = abs(v2(vec2(p.x * .42 + P.y * .25, P.y * .55 - D * .3) + floor(y) * 1.7, 109) - .5) + abs(v2(vec2(p.x * 1.3, P.y * 1.1 + D * .6), 108) - .5) * .35, cr = smoothstep(.86, 1., la) * smoothstep(.30, .62, v2(vec2(p.x * .5, floor(y) * 7.), 106)) * .8 + smoothstep(.055, .0, ck) * .75, fi = v2(vec2(p.x * 5.3, P.y * 13. + D), 113); rk *= mix(1., (.66 + .60 * bl) * (1. - .62 * min(cr, 1.)) * (.70 + .58 * fi) * (.82 + .36 * v2(vec2(p.x * .9, P.y * 1.7 + D * .5), 104)), nr); rk = mix(rk, vec3(.33, .34, .16), smoothstep(.60, .78, v2(p * vec2(.9, 1.3) + P.y, 114)) * .5 * nr); } rk = mix(rk * vec3(.34, .36, .36), rk, smoothstep(.12, .62, P.y + .16 * n)); vec3 a = mix(g, mix(mix(vec3(.17, .125, .075), vec3(.30, .235, .145), n), rk, Z.z), ro * mix(.62, 1., Z.z)); float w = smoothstep(.42, .60, Z.x + .3 * (n - .5));
#if WAY == 8
  a = mix(vec3(.80, .855, .94), a * .8, smoothstep(.75, .35, P.y + .3 * n) * .45); vec3 o = a * (key * .55 * (.35 + .65 * smoothstep(-.1, .8, dot(N, uSunD))) + amb * (1.35 + .45 * N.y) + uMid * .22 + uHor * .16); vec3 t = crown(p, P.y, N, key, amb, Z.y); float sn = smoothstep(.05, .20, dot(t, vec3(.33)) / max(dot(key + amb, vec3(.33)), .02) * 1.6); vec3 cs = mix(t * vec3(.5, .62, .8), vec3(.72, .79, .90) * (key * .5 * mix(.5, 1.2, Z.y) + amb * 1.1), .30 + .60 * sn); return mix(o, cs, w); }
#else
  vec3 o = a * lightOf(N, key, amb); if (w > .01) o = mix(o, crown(p, P.y, N, key, amb, Z.y), w); return o; }
#endif
#endif
#if WAY == 4
vec3 ground(vec3 P, vec3 N, vec3 key, vec3 amb, vec4 Z){ vec2 p = P.xz; float n = v2(p / 2.3, 101) * .5 + v2(p * 1.9, 102) * .3 + v2(p * 6., 103) * .2 * smoothstep(50., 10., p.y), dy = 1. - uNight; vec3 a = mix(vec3(.045, .040, .022), vec3(.13, .165, .045), smoothstep(.35, .65, n + .2 * Z.z)); a = mix(a, vec3(.20, .13, .070), smoothstep(.60, .72, v2(p / 4., 104)) * .5); float bw = brook(p); a = mix(a, vec3(.15, .15, .13) * (.4 + 1.1 * v2(p * 1.3, 107)), smoothstep(3., .4, bw + 2. * (v2(p * .7, 108) - .5))); if (bw < .2) { vec2 rn_ = vec2(v2(vec2(p.x * 1.2, p.y * 2.6) + uT * vec2(.3, 1.6), 109), v2(vec2(p.x * 1.4, p.y * 2.) + uT * vec2(-.3, 1.4) + 9., 110)) - .5; vec3 rf = airs(normalize(vec3(rn_.x * .4, .30 + rn_.y * .5, -1.))) * .85; float gl = smoothstep(.40, .5, rn_.x + rn_.y * .5); return mix(vec3(.02, .045, .035), rf, .34 + .35 * smoothstep(14., 60., p.y)) + key * dy * gl * .35; } float sp = smoothstep(.52, .74, v2(vec2(p.x * .33 + uT * .015, p.y * .24), 105) + .22 * Z.z); return a * (key * dy * (.05 + 1.0 * sp * smoothstep(.6, .95, N.y)) + amb * mix(vec3(.30, .42, .50), vec3(.92, 1.05, .78), dy)); }
#endif
#if WAY == 5
vec3 ground(vec3 P, vec3 N, vec3 key, vec3 amb, vec4 Z){ vec2 p = P.xz; float b = bank5(p.x), e = p.y - b, i = floor(Z.z + .5), wd = 6. + 6. * step(.7, hq(ivec2(int(i), 6), 12)), sid = 0., s = st(p.x, sid); vec3 a = vec3(.055, .055, .068) * (.7 + .6 * v2(p * .7, 101)); a = mix(a, vec3(.030, .050, .030), Z.y); vec3 o = a * (amb * .9 + vec3(.55, .36, .22) * .5); if (P.y < 2.4) { float c = abs(fract(p.x / 3.2) - .5); o = vec3(.050, .046, .052) * (.6 + .6 * v2(vec2(p.x * .8, P.y * 3.), 102)) * smoothstep(.49, .46, c) + vec3(.30, .18, .09) * .12 * smoothstep(0., 2.4, P.y); return o; }
  if (s < wd && e > 3.) { float cx = s, si = sign(fract(sid * .5) - .25); o = vec3(.030, .030, .038) + vec3(.35, .22, .12) * .10; float right = step(0., p.x / SW - (sid + .55 * hq(ivec2(int(sid), 3), 41))) * 2. - 1., v = p.y * .5 + right * uT * 5.5 + sid * 7.3, id = floor(v / 9.), f = (fract(v / 9.) - .5) * 9., on = step(hq(ivec2(int(id), int(sid)), 103 + int(right)), .62), pr = smoothstep(1.5, .2, abs(cx - wd * .5)); o += (right > 0. ? vec3(2.6, 2.1, 1.5) : vec3(2.0, .16, .10)) * on * pr * (smoothstep(1.2, .1, abs(f)) + .12 * smoothstep(4.5, 0., abs(f))) * 1.3; o += vec3(.30, .20, .12) * smoothstep(2., 0., abs(cx - wd)) * .5; }
  return o; }
#endif
#if WAY == 6
vec3 ground(vec3 P, vec3 N, vec3 key, vec3 amb, vec4 Z){ vec2 p = P.xz; float nt = smoothstep(.4, 1., uNight), s = dot(N, uSunD), w = smoothstep(-.35, .85, s + .16 * (vf(p / vec2(34., 24.) , 101) - .5) * smoothstep(2400., 300., p.y)), pit = smoothstep(-.5, .5, (sea6(p) + 12. + 34. * smoothstep(20., 400., p.y) + 60. * smoothstep(400., 3000., p.y)) / (14. + 60. * smoothstep(150., 1300., p.y))); vec3 k0 = uKey * mix(.92, 3.2, nt), am = mix(uAmb * .74 + uMid * .10, uAmb * 1.7 + uMid * .5, nt), c = k0 * mix(.05, .66 - .20 * smoothstep(.12, .6, uEl), w * w) * mix(.25, 1.05, pit) * (.72 + .5 * vf(p / vec2(19., 9.), 103)) + mix(am, uZen * .55 + uMid * .25, .35 * (1. - pit)) * mix(.55, 1.0, pit); if (Z.x > 0.) { float r = v2(vec2(p.x * .05, P.y * .09), 102), sn = smoothstep(.45, .75, N.y + .35 * (r - .5)); vec3 rk = mix(mix(vec3(.10, .10, .13), vec3(.24, .22, .23), r), vec3(.86, .90, .98), sn); c = mix(c, rk * (k0 * max(s, 0.) + am * .9), smoothstep(0., 26., Z.x)); } return c; }
#endif
#if WAY == 7
vec3 ground(vec3 P, vec3 N, vec3 key, vec3 amb, vec4 Z){ vec2 p = P.xz; float dy = 1. - uNight * .62; vec3 T0 = mix(vec3(.14, .32, .54), vec3(.36, .80, .82), dy); float n = v2(p / 3.1, 101) * .6 + v2(p * 1.4, 102) * .4, rp = .5 + .5 * sin(p.y * 5. + 2.5 * v2(p * .6, 103) + p.x * .8), ca = pow(1. - abs(v2(p * .55 + uT * .22, 104) - v2(p * .55 - uT * .18 + 7., 105)), 9.); vec3 a = mix(vec3(.030, .100, .115), vec3(.085, .215, .205), n) * (.80 + .30 * rp * smoothstep(50., 8., p.y)); return a * (.35 + .85 * dy) * (.45 + .75 * N.y) + T0 * ca * .16 * dy * smoothstep(90., 10., p.y); }
#endif
/*<ground*/
`;
