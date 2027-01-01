// 隧道是真有其物的一段：山脚伸过来，石砌的洞口从左边扫过窗子，里头是墙、灯和电缆，前方先透进光，再从另一头的洞口出来。
// 两侧先是越来越高的山坡，再是石墙、洞口；山坡是真的地形，在 portal.ts。洞口在铁道上有位置（a 进口、b 出口，都是相对车厢的横坐标），车开过去它就扫过去；不是把画面淡黑再淡回来。
// 进出时的那片风景由 land.ts 的 view() 画，这里只管它前面挡着什么。
import { MathUtils as M } from 'three';

const FAR = 1e5, V = 17, ss = M.smoothstep;
export const bore = { uTa: { value: -FAR }, uTb: { value: FAR } };
/** 不进洞、只从两边山坡中间穿过去的一段（路堑）：前沿在哪儿；left 是从车窗往左看得到多斜，terra.ts 每帧写 */
export const cutting = { x: -FAR, left: -.8, dw: 3.3 };
/** 山从多远开始画：最靠前的山脚还在窗的左边外头 */
export const lead = () => 41 - cutting.left * cutting.dw + Math.max(0, -cutting.left - .85) * 88;
/** 车厢里的人看见的那几件事：开进去、开出来、现在在哪儿 */
export const tunnel = (inside = false) => {
  let a = inside ? 40 : -FAR, b = inside ? -FAR : FAR, was = inside, left = 9;
  const put = () => { bore.uTa.value = a; bore.uTb.value = b; }; put();
  const deep = () => (a > b ? Math.min(a, -b) : Math.max(a, -b));
  return {
    /** 前面来一段路堑，盖住窗的那一下好换外面的地势 */ cut() { if (cutting.x > -FAR / 2 || a > -FAR / 2 || b < FAR / 2) return false; cutting.x = -lead(); return true; },
    get cutting() { return cutting.x > -FAR / 2; }, /** 两边的坡把整扇窗都挡住了 */ get covered() { return cutting.x > 12 - Math.min(0, cutting.left + .8) * 8 && cutting.x < 40; },
    /** 洞口还有 at 远。已经在里头、或正往里开，就不重来；正往外开的，出去了再进下一个 */ enter(at = lead()) { if (cutting.x > -FAR / 2) return; if (a > b ? b < -FAR / 2 : a > -FAR / 2) return; if (a > b && b < 6) return; a = -Math.max(at, lead()); },
    /** 前面看见出口了 */ leave(at = 19) { if (a > b && a > 5 && b < -FAR / 2) b = -at; },
    /** 整扇窗都在洞里、也还没见着出口：这时候换外面的风景，谁也看不见 */ get sealed() { return a > b && a > 9 && b < -FAR / 2; },
    get idle() { return a < -FAR / 2 && b > FAR / 2 && cutting.x < -FAR / 2; },
    /** 走一步。dark：车厢有多暗；out：刚出来的那一下（1 往下落），眼睛还没适应 */
    step(dt: number, speed: number) { const v = dt * V * Math.max(speed, .5); if (a > -FAR / 2) a += v; if (Math.abs(b) < FAR / 2) b += v; if (cutting.x > -FAR / 2) { cutting.x += v; if (cutting.x > 190) cutting.x = -FAR; } if (a > b ? b > 160 : false) { a = -FAR; b = FAR; } /* 老出口走远了 */ if (a < b && a > 9) b = -FAR; /* 又进了一个：前一个的出口早看不见了 */ if (a < b && b < FAR / 2 && b > 160) b = FAR; if (a > FAR * .4) a = FAR * .4;
      put(); const d = deep(), now = d > 0; if (was && !now) left = 0; was = now; left += dt; return { dark: ss(d, -3.5, 5), out: Math.exp(-left * 2.1) * (now ? 0 : 1), deep: d }; },
  };
};
export type Tunnel = ReturnType<typeof tunnel>;

/** 接在 land.ts 后面：land() = 隧道挡着的 + view() 画的。用到 land.ts 的 n1 n2 fb1 h1 与天光 */
export const BORE = /* glsl */ `
uniform float uTa, uTb;
// 洞壁：混凝土、水渍、三根电缆在托架之间一起一伏，十三步一盏灯。跑得快，横着的才看得清
vec3 bore(float xw, float Y, float px, bool same){
  float X = xw - uS, u = (fract(X / 13.) - .5) * 13., bl = .10 + px;
  vec3 c = vec3(.0085, .0088, .0105) * (.72 + .30 * n2(vec2(X * .22, Y * 5.)) + .30 * n2(vec2(X * .9, Y * .8)));
  c *= 1. - .45 * smoothstep(.035, .0, abs(fract(Y / .46) - .5) * .46) ;                    // 模板缝
  c *= mix(.55, 1., smoothstep(.35, .95, Y)) * mix(1., .55, smoothstep(2.2, 3.4, Y));       // 脚下和拱顶都暗下去
  float nk = smoothstep(.62 + bl, .62 - bl, abs((fract(X / 52. + .37) - .5) * 52.)) * smoothstep(1.95 + px, 1.95 - px, Y); c *= 1. - .85 * nk; // 避人的洞
  vec3 warm = vec3(1., .60, .27); float dy = Y - 1.12, gl = exp(-(u * u / 7.5 + dy * dy / .62)), g2 = exp(-(u * u / 26. + dy * dy / 2.6));
  vec3 l = warm * (gl * .20 + g2 * .020); c += l * (.62 + .5 * n2(vec2(X * .6, Y * 7.)));
  for (int i = 0; i < 3; i++) { float q = fract(X / 6.5), y = 1.62 - float(i) * .075 - .20 * q * (1. - q) * (1. + .35 * float(i)), e = (Y - y) / .026, m = smoothstep(1. + px / .026, 1. - px / .026, abs(e)); c = mix(c, vec3(.0016) + l * (.06 + .62 * smoothstep(-.1, .9, e)), m * (1. - nk)); }
  c = mix(c, vec3(.002) + l * .28, smoothstep(.05 + bl * 1.6, .0, abs((fract(X / 6.5 + .5) - .5) * 6.5)) * step(1.40, Y) * step(Y, 1.68) * (1. - nk)); // 托架
  float lw = smoothstep(.30 + bl * 2.2, .02, abs(u)), lh = smoothstep(.055 + px, .045, abs(dy)); c += vec3(1.9, 1.25, .60) * lw * lh; c = mix(c, vec3(.003), lw * smoothstep(.02 + px, .0, abs(dy - .085)));
  // 洞口的天光照进来一截：出口在前，先看见墙亮起来
  vec3 day = uHor * .85 + uAmb * .35 + uZen * .15; float ea = same ? uTa - xw : (xw < uTa ? uTa - xw : xw - uTb), eb = same ? xw - uTb : 1e4; float lit = exp(-max(ea, 0.) / 3.2) * .40 + exp(-max(eb, 0.) / 5.) * .55; return c + day * lit * (.13 + .17 * n2(vec2(X * .8, Y * 3.))); }
// 洞口的石墙：和洞壁是同一个面，条石一层层砌，墙头斜着低下去，压一道檐
vec4 stone(float e, float xw, float Y, float px, float sd){
  float ph = 5.6 - .62 * max(e, 0.), fw = px * 1.3 + .008; if (e < -.3 || Y > ph + fw) return vec4(0.); /* 石头长短不一、错着缝砌，面上有凿痕，每块颜色都不同；竖缝要和横缝一样深，不然跑起来只剩横线，看着像木板 */
  float Yw = Y + .018 * (n2(vec2(e * 1.7, Y * .6 + sd)) - .5), r = floor(Yw / .33), yy = fract(Yw / .33), x = e / .60 + .5 * mod(r, 2.) + h1(r * 1.9 + sd) * .3, i = floor(x), b0 = i + .56 * (h1(r * 7.3 + i * 3.1 + sd) - .5), b1 = i + 1. + .56 * (h1(r * 7.3 + (i + 1.) * 3.1 + sd) - .5); if (x < b0) { i -= 1.; b1 = b0; b0 = i + .56 * (h1(r * 7.3 + i * 3.1 + sd) - .5); } else if (x > b1) { i += 1.; b0 = b1; b1 = i + 1. + .56 * (h1(r * 7.3 + (i + 1.) * 3.1 + sd) - .5); }
  float hh = h1(r * 5.7 + i * 2.3 + sd + 4.), h2_ = h1(r * 3.3 + i * 8.1 + sd + 9.), dx = min(x - b0, b1 - x) * .60, dy_ = min(yy, 1. - yy) * .33, wob = .010 * n2(vec2(e * 13., Y * 13.)), dj = min(dx, dy_) - wob, jo = smoothstep(.020 + fw, .004, dj), ro_ = smoothstep(.075, .015, dj), gr_ = n2(vec2(e * 9. + hh * 40., Y * 9. + h2_ * 40.)), ch = n2(vec2((e + Y * (h2_ > .5 ? .8 : -.8)) * 34., (e - Y) * 5. + hh * 30.)), fv = smoothstep(.10, .02, px);
  vec3 sc = mix(mix(vec3(.150, .146, .140), vec3(.325, .305, .270), hh), vec3(.290, .245, .185), .55 * step(.72, h2_)) * (.72 + .46 * gr_ + .13 * ch * fv); sc *= 1. + .26 * ro_ * clamp((yy - .5) * 3.2, -1., 1.) * (1. - jo); /* 石头中间鼓出来：上沿接着光，下沿在影里 */ sc *= 1. - .66 * jo;
  sc *= 1. - .34 * smoothstep(.50, .80, n2(vec2(e * 1.6 + sd, Y * .35))) * smoothstep(3.6, .6, ph - Y); sc = mix(sc, vec3(.085, .125, .050), .7 * smoothstep(.52, .78, n2(vec2(e * .7, Y * .8 + sd))) * smoothstep(1.7, .0, Y)); // 雨水挂下来的痕，脚下的青苔
  float co = smoothstep(.24 + fw, .24 - fw, ph - Y); sc = mix(sc, vec3(.325, .302, .262) * (.88 + .16 * h1(floor(e / 1.5) + sd) + .12 * n2(vec2(e * 1.3, (ph - Y) * 26.))) * (1. - .35 * smoothstep(.05 + fw, .01, min(fract(e / 1.5), 1. - fract(e / 1.5)) * 1.5)) * mix(1.10, .80, smoothstep(.05, .22, ph - Y)), co); sc *= 1. - .58 * smoothstep(.40, .0, ph - .24 - Y) * (1. - co); sc = mix(sc, vec3(.80, .86, .94), uSnow * smoothstep(.10 + fw, .0, ph - Y));
  float ring = smoothstep(.62 + fw, .62 - fw, e); sc = mix(sc, vec3(.300, .280, .245) * (.86 + .22 * h1(floor(Y / .62) + sd)) * (1. - .4 * smoothstep(.03 + fw, .005, abs(fract(Y / .62) - .5) * .62)), ring); sc *= 1. - .35 * ring * smoothstep(.10, .0, abs(e - .62));
  sc *= mix(.50, 1., smoothstep(-.1, 3.4, e)) * mix(.6, 1., smoothstep(-.2, 1.3, Y)); vec3 c = sc * (uAmb * .80 + uKey * .46); if (uWay == 7) c = mix(vec3(.006, .045, .085), vec3(.016, .125, .190), clamp(dot(sc, vec3(1.9)), 0., 1.)); else c += sc * vec3(1., .62, .30) * uNight * .42 * exp(-pow((xw - .1) / 2., 2.) - pow((Y - 1.1) / 1.2, 2.));
  return vec4(c, smoothstep(-fw, fw, ph - Y)); }
vec4 over(vec4 a, vec4 b){ float m = a.a + b.a * (1. - a.a); return m <= 0. ? vec4(0.) : vec4((a.rgb * a.a + b.rgb * b.a * (1. - a.a)) / m, m); }
vec3 land(vec3 o, vec3 d){
  // 窗框外头的不画：窗只占画面三分之一，省下大半
  if (o.z > .05 && d.z < -.02) { vec2 g = o.xy + d.xy * (-.835 - o.z) / d.z; if (abs(g.x + .03) > 1.07 || abs(g.y - 1.35) > .63) return uHor; }
  if (uTa < -9e4 && uTb > 9e4) return view(o, d);
  gF = min(1., uFog + uVeil); vec2 k = d.xy / max(-d.z, .02); float Dw = max(o.z + 2.45, .5), xw = o.x + k.x * Dw, Y = o.y + k.y * Dw, px = fwidth(k.y) + 1e-5, w = .10 + px * Dw; bool same = uTa > uTb;
  float ina = smoothstep(-w, w, uTa - xw), inb = smoothstep(-w, w, xw - uTb), in1 = same ? ina * inb : max(ina, inb); if (in1 >= 1.) return bore(xw, Y, px * Dw, same);
  vec4 s = stone(xw - uTa, xw, Y, px * Dw, 3.); if (s.a < 1.) s = over(s, stone(uTb - xw, xw, Y, px * Dw, 8.));
  vec3 c = s.a < .998 ? mix(view(o, d), s.rgb, s.a) : s.rgb; // 从暗处看出去，外头亮得晃眼
  c *= 1. + .5 * uTunnel * (1. - uNight * .8); return in1 > 0. ? mix(c, bore(xw, Y, px * Dw, same), in1) : c; }
`;
