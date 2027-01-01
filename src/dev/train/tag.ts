// 茶包的吊牌：棉线搭过杯沿垂下来，牌上是今天这一张日历。远看只认得出那个大字的日子，凑近了才有月份、星期、农历。
// 印法照老的日历：平日墨蓝，星期日和节日印红；最底下一行，过节写节，交节写节气，平日写农历。
import { CJK, need, SONG } from './type';
import * as T from 'three';
import { loose } from './cabin';
import { TOP, canvas, texOf } from './things';
import { dayOf } from './almanac';
import { wall } from './cup';

/** 读屏听的那一句 */ export const saidToday = () => dayOf().said; /** 旧的试看页还在读这个 */ export const today = saidToday();
/** 纸面的光：比杯子稍暖；牌子微微弯着，两边暗一点；灯亮时跟着灯变黄 */
const LIT = 'c *= mix(vec3(1.20, 1.17, 1.10), vec3(1.50, 1.24, .90), smoothstep(.1, .9, uLamp)) * (1. - .16 * pow(abs(vUv.x - .46) * 2., 2.)) * (.95 + .09 * vUv.y);';
const W = .0290, H = .0400, A = .30, C = new T.Vector3(-.258, TOP, -.518);
export const tag = () => {
  const root = new T.Group(); root.position.copy(C); root.rotation.y = A; /* 朝着手边 */
  const c = canvas(812, 1120), g = c.getContext('2d')!, t = texOf(c);
  let day = dayOf(), next = 0, turn = 0, vel = 0;
  const paint = () => { const ink = '#27304d', hot = '#a33526', on = day.red ? hot : ink, put = (s: string, y: number, font: string, ls = 0) => { g.font = font; g.letterSpacing = `${ls}px`; g.fillText(s, 406 + ls / 2, y); };
    let k = 7; const rnd = () => { k = (k * 16807) % 2147483647; return k / 2147483647; }; /* 纸的纤维：定下种子，重画时不跳 */
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#f6ebd4'; g.fillRect(0, 0, 812, 1120); for (let i = 0; i < 1500; i += 1) { g.fillStyle = i % 2 ? 'rgba(120,90,50,.045)' : 'rgba(255,255,245,.12)'; g.fillRect(rnd() * 812, rnd() * 1120, 2 + rnd() * 14, 1.4); }
    g.textAlign = 'center'; g.fillStyle = on; put(day.month, 318, `600 96px ${SONG}`, 14); put(day.day, 772, `500 560px "EB Garamond", serif`, -8); g.fillRect(136, 832, 540, 3); put(day.week, 932, `600 80px ${SONG}`, 10); g.fillStyle = ink; put(day.foot, 1034, `64px ${CJK}`, 8); g.letterSpacing = '0px'; g.textAlign = 'left';
    /* 穿线的孔 */ g.fillStyle = '#a8402f'; g.beginPath(); g.arc(406, 132, 34, 0, 7); g.fill(); g.fillStyle = '#3a2416'; g.beginPath(); g.arc(406, 132, 17, 0, 7); g.fill(); t.needsUpdate = true; };
  paint(); const fonts = () => Promise.all([need('song', day.month + day.week, 600), need('fang', day.foot), document.fonts.load('500 60px "EB Garamond"', '0123456789')]).then(paint).catch(() => undefined); void fonts();
  const card = new T.Group(), geo = new T.PlaneGeometry(W, H, 6, 10); { const p = geo.attributes.position; for (let i = 0; i < p.count; i += 1) p.setZ(i, -.0011 * (p.getX(i) / W * 2) ** 2 + .0007 * Math.sin(p.getY(i) / H * 3)); geo.computeVertexNormals(); }
  const face = new T.Mesh(geo, loose({ air: true, map: t, rough: .9, lift: 2, side: T.FrontSide, frag: LIT })), back = new T.Mesh(geo, loose({ air: true, color: '#c9b48e', rough: .9, side: T.BackSide })); face.position.y = back.position.y = -H / 2 + .0047; face.position.z = .0004; card.add(face, back); card.position.set(0, .0540, .0447); card.rotation.x = .10; root.add(card);
  /* 线：从茶里出来，搭过杯沿，垂到牌上 */ const V = (y: number, z: number, x = 0) => new T.Vector3(x, y, z), curve = new T.CatmullRomCurve3([V(.0555, .030, -.004), V(.0610, .0385, -.002), V(.0676, .0412, -.0006), V(.0690, .0432, 0), V(.0672, .0455, .0002), V(.0610, .0462, .0003), V(.0560, .0461, .0001), V(.0541, .0450, 0)]); root.add(new T.Mesh(new T.TubeGeometry(curve, 40, .00042, 6), loose({ air: true, color: '#a8402f', rough: .8 })));
  /* 牌子落在杯身上的影子：贴着杯壁弯过去，越往下牌子离杯壁越远，影子越散 */ const sg = new T.PlaneGeometry(1, 1, 16, 14); { const p = sg.attributes.position; for (let i = 0; i < p.count; i += 1) { const x = p.getX(i) * W * 1.5 + .0012, y = .0615 - (.5 - p.getY(i)) * .0500, r = wall(y) + .00035; p.setXYZ(i, x, y, Math.sqrt(Math.max(r * r - x * x, 0))); } } sg.computeVertexNormals();
  const sh = new T.Mesh(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vUv; uniform float uT; void main(){ float d = 1. - vUv.y, s = mix(.05, .20, d); vec2 q = vUv - .5; q.x += uT * d * .8; float a = smoothstep(.333 + s, .333 - s, abs(q.x)) * smoothstep(0., .10, d) * smoothstep(1., .72, d); gl_FragColor = vec4(.13, .085, .06, a * mix(.66, .46, d)); }' })); root.add(sh);
  const hit = new T.Vector2(), plane = new T.Plane(), n = new T.Vector3(), o = new T.Vector3(); let was: T.Vector2 | null = null;
  return { root, card,
    /** 指尖从牌子上划过，它就跟着荡一下。返回碰没碰着 */
    brush(ray: T.Ray, tap = false) { card.updateWorldMatrix(true, false); n.set(0, 0, 1).transformDirection(card.matrixWorld); plane.setFromNormalAndCoplanarPoint(n, card.getWorldPosition(o)); const p = ray.intersectPlane(plane, o); if (!p) { was = null; return false; } card.worldToLocal(p); hit.set(p.x, p.y); const on = Math.abs(hit.x) < W * .56 && hit.y < .008 && hit.y > -H; if (on && tap) vel += hit.x < 0 ? 1.3 : -1.3; else if (on && was) vel += T.MathUtils.clamp((hit.x - was.x) * 55 * Math.min(1, -hit.y / H + .3), -.5, .5); was = on ? (was ?? new T.Vector2()).copy(hit) : null; return on; },
    frame(time: number, run: number, dt = .016, wind = 0) { const j = Math.exp(-((run / 25) % 1) * 6), h = Math.min(dt, .04);
      /* 棉线吊着的一片纸：自己荡，自己停 */ vel += (-turn * 62 - vel * 2.1 + wind * .5) * h; vel = T.MathUtils.clamp(vel, -2.4, 2.4); turn = T.MathUtils.clamp(turn + vel * h, -.24, .24); card.rotation.z = Math.sin(time * 1.35) * .012 + Math.sin(time * 9) * .030 * j + turn; sh.material.uniforms.uT.value = card.rotation.z;
      /* 过了半夜，换成新的一天 */ if (time > next) { next = time + 20; const d = dayOf(); if (d.key !== day.key) { day = d; void fonts(); vel += .9; } } } };
};
