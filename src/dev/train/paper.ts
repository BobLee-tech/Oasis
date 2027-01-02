// 桌上的一份报纸「有风来信」：一整张纸横着对折，压在她手下、信的下面。
// 拿起是上半张；再点一下，下半张从背后翻下来；再点一下放回去，照原来的折痕合上，送回她手下。背面不印字。
// 印哪一篇跟着窗外走（pieces.ts 的 pick）；只在看不见它的时候换：过隧道，或者眼睛在别处。
// 只有两个量在走：o 是从桌上到眼前（0–1，随时可以折返），phi 是折痕的角度（π 是合着，0 是摊开）。
import * as T from 'three';
import { PLACE } from './place';
import { loose, shared } from './cabin';
import { TOP, canvas, seg, texOf } from './things';
import { clock, seasonHere } from '../outside/sydney'; import { own } from '../outside/land';
import { need } from './type';
import { type as cast } from './press';
import { fetchInk } from './brush';
import { FULL, LINE, PX, PY, SRC, TALL, front, sheet, type Stop } from './issue';
import { PICS, PIECES, pick, type Hour, type Piece, type Sky } from './pieces';
import { POCKET } from '../swift/pocket';

const V3 = T.Vector3, Q = T.Quaternion, clamp = T.MathUtils.clamp, damp = T.MathUtils.damp, lerp = T.MathUtils.lerp, PI = Math.PI;
/** 纸宽、半张的高、折痕那一小段弧长 */ const W = .19, H = W * PY / PX, C = .0062, GAP = 2 * C / PI;
const AT = { x: PLACE.paper.x, z: PLACE.paper.z, ry: PLACE.paper.r }, KEY = 'oasis_paper', PENCIL = '"Early Mang", "Zhi Mang Xing", "LXGW WenKai Screen", serif', LEADC = '#4d5157';
/** 拿到亮处的纸不许晒成一片白 */ const CALM = 'c /= max(1., dot(c, vec3(.333)) / max(dot(al, vec3(.333)), .12) * .80 / .84);';
/** 折过的地方留一道浅印；纸边一圈薄薄的暗，看得出厚薄 */ const WORN = 'al *= 1. - .13 * exp(-pow((vUv.y - .494) * 520., 2.)) + .05 * exp(-pow((vUv.y - .4975) * 700., 2.)); { vec2 e0 = min(vUv, 1. - vUv) * vec2(1., 1.4); al *= 1. - .16 * smoothstep(.0022, .0, min(e0.x, e0.y)); }';
/** 折口那一圈（只在拿起来、还合着的时候，uFold）：光照着整张纸算，再顺着弯过去的弧慢慢暗、微微偏暖。
 *  照弧面自己的朝向算不行：纸面被 CALM 压在上限，弧面要转过大半才掉下来，几个像素里就从纸白跌成天光的冷灰，像一道脏边 */
const BEND = { decl: 'uniform float uFold, uShut; uniform vec3 uFace; float fold(vec2 u){ return clamp((.5 - u.y) * FOLDK, 0., 1.); }'.replace('FOLDK', (4 * H / C).toFixed(2)),
  /** 合着的时候下半张不印：不然画的顶边会从折口底下探出一两个像素 */ blank: 'if (uShut > 0. && vUv.y < .5) al = mix(al, uCol * textureLod(uMap, vec2(vUv.x, .4986), 1.).rgb, uShut);',
  alb: 'if (uFold > 0. && vUv.y < .5) n = normalize(mix(n, uFace, uFold));',
  frag: 'if (vUv.y < .5) { float f = fold(vUv); c *= mix(vec3(smoothstep(-.02, .22, dot(normalize(vN), v)) * .45 + .55), mix(vec3(1.), vec3(.70, .665, .60), f * f * (1.6 - .6 * f)), uFold); } else c *= smoothstep(-.02, .22, dot(normalize(vN), v)) * .45 + .55;' };
export type Touch = 'line' | 'page' | number | null;
const WIDE: Stop[] = [{ s: 0, x: 800, y: 550, w: 1600, h: 1100 }, FULL];
/** 竖屏刚拿到眼前时，先看一眼整个头版，再凑近第一栏：右边还有半张，看见过才知道往那边划 */ const WHOLE: Stop = { s: 0, x: 800, y: 550, w: 1640, h: 1100 };
const PEN: Stop = { s: 1, x: (LINE[0] + LINE[1]) / 2, y: LINE[2] - PY, w: LINE[1] - LINE[0] + 80, h: 500 };

const NX = 18, UP = 20, FOLD = 12, LOW = 22, NY = UP + FOLD + LOW;
/** 每一行离折痕多远：上半张为负，下半张为正；挨着折痕的地方密一些 */ const ROW = Array.from({ length: NY + 1 }, (_, i) => (i <= UP ? -H * ((UP - i) / UP) ** 1.7 : i <= UP + FOLD ? C * (i - UP) / FOLD : C + (H - C) * ((i - UP - FOLD) / LOW)));
const cloth = () => { const pos = new T.BufferAttribute(new Float32Array((NX + 1) * (NY + 1) * 3), 3), nor = new T.BufferAttribute(new Float32Array((NX + 1) * (NY + 1) * 3), 3), ix: number[] = []; for (let j = 0; j < NY; j += 1) for (let i = 0; i < NX; i += 1) { const a = j * (NX + 1) + i, b = a + NX + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const one = (flip: boolean) => { const g = new T.BufferGeometry(), uv = new Float32Array((NX + 1) * (NY + 1) * 2); for (let j = 0; j <= NY; j += 1) for (let i = 0; i <= NX; i += 1) { const k = (j * (NX + 1) + i) * 2, u = i / NX; uv[k] = flip ? 1 - u : u; uv[k + 1] = .5 - ROW[j] / H * .5; } g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix); g.boundingSphere = new T.Sphere(new V3(), H * 2.2); return g; };
  return { pos, f: one(false), b: one(true) }; };
const soft = (w: number, h: number) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 0 }, uS: { value: .2 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float uA, uS; void main(){ vec2 q = abs(u - .5) * 2.; gl_FragColor = vec4(.10, .06, .04, smoothstep(1., 1. - uS, q.x) * smoothstep(1., 1. - uS, q.y) * uA); }' })); m.rotation.x = -PI / 2; m.renderOrder = 1; return m; };
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => { /* 先在后台解好，画的时候才不等 */ i.decode().then(() => ok(i), () => ok(i)); }; i.onerror = no; i.src = src; });

/** 窗外此刻：world 每帧递进来 */ export interface Out { open: boolean; tun: number; tod: number; wet: number; snow: number; fog: number; cloud: number; /** 风掀起纸角几成 */ corner?: number }
const skyOf = (o: Out): Sky => (o.snow > .3 ? 'snow' : o.wet > .2 ? 'rain' : o.fog > .5 ? 'fog' : o.cloud > .6 ? 'cloud' : 'clear'), /** 界线要让一整首歌落在同一格里（trips.ts 的 HOUR：清晨 .03–.15、白天 .30–.52、傍晚 .655–.80、夜里 .92 起）。挑篇是在隧道里，那时歌才刚开头，界线压在它的起点上就会挑错 */ hourOf = (t: number): Hour => (t > .84 ? 'night' : t > .65 ? 'dusk' : t < .16 ? 'dawn' : 'day'),
  /** 窗外此刻画的是哪一季：有的歌自带季节，不放歌就是悉尼的（mood.ts 的 season） */ seasonOut = () => (['spring', 'summer', 'autumn', 'winter'] as const)[own.uSe.value.toArray().indexOf(1)] ?? seasonHere();
/** 试看时指定一篇：?poem=jiangxue */ const ASKED = PIECES.find((p) => p.id === new URLSearchParams(location.search).get('poem'));

export const newspaper = async (_old?: string) => { void _old;
  const choose = (o: Out) => ASKED ?? pick({ sky: skyOf(o), hour: hourOf(o.tod), season: o.open ? seasonOut() : seasonHere(), day: Math.floor(Date.now() / 864e5) }), h0 = clock().hour; let piece = choose({ open: false, tun: 0, tod: h0 < 5 || h0 > 20 ? 1 : h0 > 18 ? .75 : .4, wet: 0, snow: 0, fog: 0, cloud: 0 });
  /** 这一篇的画和字：字要先取到，画布上才不会缺 */ const picOf = async (p: Piece) => { const fonts = Promise.race([Promise.all([cast(), fetchInk(['name', p.id])]).catch(() => null), new Promise((k) => setTimeout(k, 4000))]); const [im] = await Promise.all([p.pic ? load(PICS[p.pic]) : null, fonts]); return im; };
  const [im] = await Promise.all([picOf(piece), Promise.race([Promise.all([need('song', piece.title, 600)]).catch(() => null), new Promise((k) => setTimeout(k, 4000))])]);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, S = POCKET ? 1 : 1.5, { c: fc, g: fg } = sheet(S), ft = (front(fg, piece, im), texOf(fc)), geo = cloth(), root = new T.Group(), body = new T.Group();
  const bend = { uFold: { value: 0 }, uShut: { value: 1 }, uFace: { value: new V3(0, 0, 1) } }, mats = [loose({ map: ft, rough: .96, side: T.FrontSide, alb: `${BEND.blank} ${WORN} ${BEND.alb}`, decl: BEND.decl, uniforms: bend, /* 折口转过去的那一线：法线已经背着眼睛，别当成迎光的亮边 */ frag: `${CALM} ${BEND.frag}` }), loose({ color: '#f3efe4', rough: .96, side: T.BackSide, alb: WORN, frag: CALM })], A = new T.Mesh(geo.f, mats[0]), B = new T.Mesh(geo.b, mats[1]); [A, B].forEach((m) => { m.frustumCulled = false; body.add(m); });
  const s1 = soft(W * 1.07, H * 1.12), s2 = soft(W * 1.5, H * 1.6); root.add(body, s1, s2);
  /* 那一行铅笔字：只记在这台机器上 */ const [bx, by, bw, bh] = [LINE[0] - 6, LINE[2] - 88, LINE[1] - LINE[0] + 12, 128].map((v) => Math.round(v * S)), read = () => { try { return localStorage.getItem(`${KEY}:${piece.id}`) ?? ''; } catch { /* 存不下也能写，只是下次没有 */ return ''; } }; /* 底子留一份在画布上，不读回来：读回来要等显卡把整张画完 */ const blank = canvas(bw, bh), bare = () => { blank.getContext('2d')!.drawImage(fc, bx, by, bw, bh, 0, 0, bw, bh); }; bare(); let words = read();
  const pencil = (t: string) => { fg.save(); fg.setTransform(1, 0, 0, 1, 0, 0); fg.globalAlpha = 1; fg.drawImage(blank, bx, by); fg.restore(); if (t) { fg.save(); fg.fillStyle = LEADC; fg.globalAlpha = .88; fg.textAlign = 'left'; const w = LINE[1] - LINE[0] - 24; let z = 54; do { fg.font = `${z}px ${PENCIL}`; z -= 2; } while (z > 26 && fg.measureText(t).width > w); fg.fillText(t, LINE[0] + 12, LINE[2] - 14, w); fg.restore(); } ft.needsUpdate = true; };
  /** 每一篇底下写的各记各的 */ const wrote = () => { const id = piece.id; if (words) void Promise.race([document.fonts.load(`60px ${PENCIL}`, words), new Promise((k) => setTimeout(k, 3000))]).catch(() => null).then(() => { if (piece.id === id && !pen) pencil(words); }); };
  /** 换一篇：画先取来，纸上再动。取晚了（已经出了隧道）就先拿着，下一次看不见时当场换 */ let busy = false, since = 0, again = 0, got: { p: Piece; im: HTMLImageElement | null } | null = null; const fetchFor = async (p1: Piece, t: number) => { busy = true; try { got = { p: p1, im: await picOf(p1) }; } catch { /* 画没取到，就还是原来那篇，过几秒再试 */ again = t + 4; } finally { busy = false; } };
  const swap = (g: { p: Piece; im: HTMLImageElement | null }) => { piece = g.p; front(fg, piece, g.im); bare(); words = read(); ft.needsUpdate = true; wrote(); };

  const on = { sound: (n: 'slide' | 'unfold' | 'tuck' | 'leaf') => { void n; } }, out = new V3(), ray = new T.Raycaster(), dq = new Q().setFromEuler(new T.Euler(-PI / 2, 0, AT.ry)), away = new V3(0, -1, 0).applyQuaternion(dq), rest = new V3(AT.x, TOP + .0007 + GAP, AT.z).addScaledVector(away, H / 2);
  const p = new V3(), a = new V3(), b = new V3(), q = new Q(), q1 = new Q(), eu = new T.Euler(), L = new V3(0, H / 2, 0), Y = new V3(0, 1, 0); let o = 0, wasO = 0, phi = PI, vphi = 0, turn = 0, spin = 0, at = 0, want = false, nod = 0, d = .2, /** 整张摊开要退得很远，会撞到桌面；退到头还放不下，就在原地收小一点，看着是一样的 */ size = 1, tall = false, pen = false, /** 手机上写完了，先停在那一行，别把字切掉 */ stay = false, /** 整张头版看了多久 */ glance = 9, drawn = '', sagW = 0, curl = 0, still = 0, /** 眼下看不见桌上的它 */ unseen = true; wrote();
  const stops = () => (tall ? TALL : WIDE), stop = () => ((pen || stay) && tall ? PEN : stops()[Math.min(at, stops().length - 1)]);
  /** 纸面离平面多远：拿着时两边微微往后垂，合着时上半张从折口落下来贴住下半张 */
  const lift = (x: number, s: number, shut: number) => { const u = x / W * 2; return -sagW * (.0042 * u * u + .0012 * Math.sin(s / H * 2.6 + u * 1.1)) - (s < 0 ? shut * (GAP - .0009) * (1 - Math.exp(-((s / .017) ** 2))) : 0) + (curl > .002 && s < 0 ? curl * .0085 * Math.max(0, (x / W + .5) * .62 + (-s / H) * .62 - .66) ** 2 / .3364 : 0); };
  const shape = () => { const shut = seg(phi, 2.2, PI), k = [phi, sagW, vphi, curl].map((v) => v.toFixed(3)).join(); if (k === drawn) return; drawn = k; const P = geo.pos; let y = 0, z = 0;
    for (let j = 0; j <= NY; j += 1) { const s = ROW[j]; if (s <= 0) { y = -s; z = 0; } else { const m = (s + ROW[j - 1]) / 2, th = m < C ? phi * m / C : Math.min(PI + .012, phi - clamp(vphi, -7, 7) * .055 * ((m - C) / H) ** 1.5), ds = s - ROW[j - 1]; y -= Math.cos(th) * ds; z -= Math.sin(th) * ds; } for (let i = 0; i <= NX; i += 1) { const x = (i / NX - .5) * W; P.setXYZ(j * (NX + 1) + i, x, y, z + lift(x, s, shut)); } }
    P.needsUpdate = true; /* 合着的时候里面看不见；不藏起来，折口的轮廓上会漏出一线白 */ B.visible = phi < PI - .05; geo.f.computeVertexNormals(); };
  shape();
  /** 正面上的一点（整张的坐标），此刻在世界里的哪儿：照着弯好的纸面取 */ const point = (x: number, y: number) => { const s = (y / PY - 1) * H, j = Math.max(1, ROW.findIndex((v) => v >= s)), f = (s - ROW[j - 1]) / (ROW[j] - ROW[j - 1]), i = clamp(Math.floor(x / PX * NX), 0, NX - 1), e = x / PX * NX - i, at = (J: number, v: T.Vector3) => v.fromBufferAttribute(geo.pos, J * (NX + 1) + i).lerp(b.fromBufferAttribute(geo.pos, J * (NX + 1) + i + 1), e); const u = at(j - 1, new V3()); return u.lerp(at(j, new V3()), f).applyMatrix4(body.matrixWorld); };
  return {
    root, on, focus: out, /** 背面不印字了，留着给外面照旧调用 */ ink() {}, words: () => words, piece: () => piece.id,
    /** 手该抬起来让一让：抽出来、送回去的那一段 */ passing: () => (want ? o > .001 && o < .62 : o > .001 && o < .74), held: () => o,
    at: () => at, side: () => stop().s,
    /** 往后、往前看一处；到头了返回 false */ go(k: number) { glance = 9; if (stay) { stay = false; if (k < 0) return true; } const n = at + k; if (n < 0 || n >= stops().length) return false; const s0 = stops()[at].s, s1 = stops()[n].s; at = n; if (s0 !== s1) on.sound(s1 ? 'unfold' : 'tuck'); return true; },
    /** 直接到那一面 */ show(s: 0 | 1) { const k = stops().findIndex((x) => x.s === s); if (k !== at) this.go(k - at); },
    ready: () => o > .97 && Math.abs(vphi) < .4 && still > .12,
    /** 提笔、搁笔 */ write(v: boolean) { if (v === pen) return; pen = v; if (v) { if (stops()[at].s !== 1) { at = stops().findIndex((x) => x.s === 1); on.sound('unfold'); } stay = false; pencil(''); } else { stay = !!words; pencil(words); } },
    keep(t: string) { words = t.replace(/\s+/g, ' ').trim(); try { if (words) localStorage.setItem(`${KEY}:${piece.id}`, words); else localStorage.removeItem(`${KEY}:${piece.id}`); } catch { /* 同上 */ } },
    /** 那一行在屏幕上的位置：左端、右端、字号。写字的框就叠在这上面 */ line(proj: (v: [number, number, number]) => number[]) { const f = (x: number, y: number) => proj(point(x, y).toArray() as [number, number, number]), l = f(LINE[0], LINE[2]), r = f(LINE[1], LINE[2]); return { x: l[0], y: l[1], w: Math.hypot(r[0] - l[0], r[1] - l[1]), r: Math.atan2(r[1] - l[1], r[0] - l[0]), z: Math.hypot(r[0] - l[0], r[1] - l[1]) / (LINE[1] - LINE[0]) * 54 }; },
    touch(r: T.Ray): Touch { ray.ray.copy(r); const h = ray.intersectObjects([A, B], false)[0]; if (!h?.uv) return null; const x = h.uv.x * PX, y = (1 - h.uv.y) * PY * 2; if (h.object === A) return x > SRC[0] && x < SRC[2] && y > SRC[1] && y < SRC[3] ? 0 : stop().s === 1 && x > LINE[0] - 30 && y > LINE[2] - 90 && y < LINE[2] + 60 ? 'line' : 'page'; return 'page'; },
    frame(dt: number, cam: T.PerspectiveCamera, t: number, here: boolean, hov: number, mx: number, my: number, air?: Out) {
      if (air && o === 0 && !want) { p.copy(rest).project(cam); unseen = !air.open || air.tun > .7 || p.z > 1 || Math.abs(p.x) > 1.5 || Math.abs(p.y) > 1.7; const n = unseen ? choose(air) : piece; since = n === piece ? 0 : since + dt; if (n !== piece) { if (got?.p === n) { if (since > .25) { swap(got); got = null; since = 0; } } else if (!busy && t > again) void fetchFor(n, t); } }
      const asp = cam.aspect, tan = Math.tan(cam.fov * PI / 360), dim = clamp(shared.uLamp.value.r, 0, 1), fast = calm ? 7 : 1; if (tall !== asp < 1.05) { const s = stop().s; tall = asp < 1.05; at = Math.max(0, stops().findIndex((x) => x.s === s)); }
      if (here !== want) { want = here; if (!here) { if (phi < 1) on.sound('tuck'); at = 0; stay = false; if (pen) { pen = false; pencil(words); } } else glance = 0; } if (o > .92) glance += dt; const S0 = tall && !calm && want && at === 0 && !pen && !stay && glance < .75 ? WHOLE : stop(); nod = damp(nod, o < .02 ? hov : 0, 7, dt);
      /* 折痕：拿稳了才翻开；要放回去，先合上再走 */ const open = want && S0.s > 0 && o > .86, goalT = 0, goalP = open || Math.abs(turn) > .9 ? .045 : PI; { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n * (calm ? 4 : 1); for (let i = 0; i < n; i += 1) { vphi += ((goalP - phi) * 40 - vphi * 11.4) * h; phi += vphi * h; if (phi > PI) { phi = PI; vphi = Math.min(0, vphi); } spin += ((goalT - turn) * 34 - spin * 10.4) * h; turn += spin * h; } if (Math.abs(phi - goalP) < 1e-4 && Math.abs(vphi) < 1e-3) { phi = goalP; vphi = 0; } }
      const blocked = !want && (phi < 2.5 || Math.abs(turn) > .3); wasO = o; o = clamp(o + (want ? dt / 1.65 : blocked ? 0 : -dt / 1.6) * fast, 0, 1); if (want && wasO < .10 && o >= .10) on.sound('slide'); if (!want && wasO > .30 && o <= .30) on.sound('slide');
      /* 她先抬手让开，纸顺着桌面抽到手外面，这才提起来；早一点提，就从她掌心里穿过去了 */ const sl = seg(o, .10, .50), m = seg(o, .40, .99), rot = seg(o, .46, .96); sagW = m; curl = o < .02 ? air?.corner ?? 0 : curl * .8; shape();
      /* 从手底下顺着桌面抽出来，再提起来；回去是同一条路倒着走 */ a.copy(rest).addScaledVector(away, sl * .150 + nod * .007); a.y += sl * .004;
      /* 眼前：把要看的那一块对到画面中间 */ const fh = tall ? (S0 === PEN ? .5 : .93) : .885, fw = tall ? .95 : .93, need = Math.max(S0.h / PY * H / (fh * 2 * tan), S0.w / PX * W / (fw * 2 * tan * asp)), k = o < .3 ? 1 : 1 - Math.exp(-dt * (calm ? 60 : 5.2)); /* 退得再远也不能退到桌面底下去 */ const far = (cam.position.y - TOP) * .80; d = lerp(d, Math.min(need, far), k); size = lerp(size, Math.min(1, far / need), k); const z1 = lerp(1, size, m); body.scale.setScalar(z1);
      const cx = (S0.x / PX - .5) * W , cy = S0.s ? -S0.y / PY * H : (1 - S0.y / PY) * H; p.set(cx, cy, 0); still = L.distanceTo(p) < .002 && Math.abs(size - Math.min(1, far / need)) < .01 ? still + dt : 0; L.lerp(p, k);
      const vh = d * 2 * tan, hold = pen ? .15 : 1; q.setFromEuler(eu.set(-.045 + (Math.sin(t * .7) * .006 + my * .035) * hold, (Math.sin(t * .5) * .009 + mx * .05) * hold, tall ? 0 : -.007)).multiply(q1.setFromAxisAngle(Y, turn)); b.set(0, S0 === PEN ? vh * .20 : 0, -d).sub(p.copy(L).multiplyScalar(size).applyQuaternion(q)); b.z -= Math.abs(Math.sin(turn)) * .02; b.y += Math.sin(t * .85) * .0004 * hold; b.applyMatrix4(cam.matrixWorld); q.premultiply(cam.quaternion);
      body.position.lerpVectors(a, b, m); body.position.y += Math.sin(PI * m) * .022; body.quaternion.copy(dq).slerp(q, rot); if (m > 0 && m < 1) body.quaternion.multiply(q1.setFromAxisAngle(p.set(1, 0, 0), -Math.sin(PI * m) * .13)); body.updateMatrixWorld(true); out.copy(body.position).add(p.copy(L).multiplyScalar(z1).applyQuaternion(body.quaternion));
      const l = lerp(lerp(.70, .92, dim), 1.9 + dim * 1.1, m); mats.forEach((x) => { x.uniforms.uLift.value = l; }); bend.uShut.value = seg(phi, 2.2, PI); bend.uFold.value = m * bend.uShut.value; bend.uFace.value.set(0, 0, 1).applyQuaternion(body.quaternion);
      /* 影子：贴着桌面的一圈，和提起来以后散开的一片 */ const up = body.position.y - rest.y; [s1, s2].forEach((s, i) => { p.set(0, H / 2 * z1, 0).applyQuaternion(body.quaternion).add(body.position); s.position.set(p.x + .002, TOP + .0005 + i * .0001, p.z + .002); s.rotation.z = AT.ry; const u = (s.material as T.ShaderMaterial).uniforms; u.uA.value = i ? .34 * clamp(up * 60, 0, 1) * Math.exp(-up * 14) : .55 * Math.exp(-up * 150); u.uS.value = i ? .9 : .16; s.visible = u.uA.value > .004; });
    },
    dispose() { ft.dispose(); geo.f.dispose(); geo.b.dispose(); mats.forEach((x) => x.dispose()); },
  };
};
export type Newspaper = Awaited<ReturnType<typeof newspaper>>;
