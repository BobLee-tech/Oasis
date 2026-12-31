// 茶包的吊牌：棉线搭过杯沿垂下来，牌上写着当天那一句，和正式网站的「每日一言」是同一天同一句。
import * as T from 'three';
import { loose } from './cabin';
import { TOP, canvas, texOf } from './things';
import { byHand, line, rows, width } from './type';
import { DAILY_QUOTES } from '../../data/quotes';
import { currentSolarTerm, termNoteOfDay } from '../../lib/solarTerms';

const POOL = [termNoteOfDay(), ...DAILY_QUOTES];
export const today = POOL[Math.floor(Date.now() / 864e5) % POOL.length];
const W = .0290, H = .0400, A = .30, C = new T.Vector3(-.258, TOP, -.518);
export const tag = () => {
  const root = new T.Group(); root.position.copy(C); root.rotation.y = A; /* 朝着手边 */
  const c = canvas(812, 1120), g = c.getContext('2d')!, t = texOf(c);
  const paint = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#f3e7cd'; g.fillRect(0, 0, 812, 1120); for (let i = 0; i < 1500; i += 1) { g.fillStyle = i % 2 ? 'rgba(120,90,50,.05)' : 'rgba(255,255,245,.12)'; g.fillRect(Math.random() * 812, Math.random() * 1120, 2 + Math.random() * 14, 1.4); }
    g.strokeStyle = 'rgba(96,74,48,.45)'; g.lineWidth = 4; g.strokeRect(46, 46, 720, 1028); g.lineWidth = 1.5; g.strokeRect(58, 58, 696, 1004); byHand(() => { g.fillStyle = '#2b3450'; const lat = /^[\x20-\x7e]+$/.test(today); let z = lat ? 98 : 150, ls = rows(g, today, z, () => 610, .03); while (z > 62 && ls.length * z * 1.32 > 640) { z -= 4; ls = rows(g, today, z, () => 610, .03); } const y0 = 560 - (ls.length - 1) * z * .66 + z * .34, w = Math.max(...ls.map((l) => width(g, l.k.map((q) => q.t).join(''), z, .03))); ls.forEach((l, i) => line(g, l.k.map((q) => q.t).join('').trim(), 406 - w / 2, y0 + i * z * 1.32, z, { ls: .03 })); g.fillStyle = 'rgba(62,70,98,.82)'; const d = new Date(); line(g, `${d.getMonth() + 1}月${d.getDate()}日  ${currentSolarTerm().name}`, 406, 985, 56, { align: .5, ls: .02 }); });
    /* 穿线的孔 */ g.fillStyle = '#a8402f'; g.beginPath(); g.arc(406, 132, 34, 0, 7); g.fill(); g.fillStyle = '#3a2416'; g.beginPath(); g.arc(406, 132, 17, 0, 7); g.fill(); t.needsUpdate = true; };
  paint(); void Promise.all([document.fonts.load('80px "Zhi Mang Xing"', `${today}0123456789月日${currentSolarTerm().name}`)]).then(paint).catch(() => undefined);
  const card = new T.Group(), geo = new T.PlaneGeometry(W, H, 6, 10); { const p = geo.attributes.position; for (let i = 0; i < p.count; i += 1) p.setZ(i, -.0011 * (p.getX(i) / W * 2) ** 2 + .0007 * Math.sin(p.getY(i) / H * 3)); geo.computeVertexNormals(); }
  const face = new T.Mesh(geo, loose({ air: true, map: t, rough: .9, lift: 1.75, side: T.FrontSide })), back = new T.Mesh(geo, loose({ air: true, color: '#c9b48e', rough: .9, side: T.BackSide })); face.position.y = back.position.y = -H / 2 + .0047; face.position.z = .0004; card.add(face, back); card.position.set(0, .0540, .0447); card.rotation.x = .10; root.add(card);
  /* 线：从茶里出来，搭过杯沿，垂到牌上 */ const V = (y: number, z: number, x = 0) => new T.Vector3(x, y, z), curve = new T.CatmullRomCurve3([V(.0555, .030, -.004), V(.0610, .0385, -.002), V(.0676, .0412, -.0006), V(.0690, .0432, 0), V(.0672, .0452, .0002), V(.0610, .0453, .0003), V(.0540, .0453, 0)]); root.add(new T.Mesh(new T.TubeGeometry(curve, 40, .00042, 6), loose({ air: true, color: '#a8402f', rough: .8 })));
  /* 牌子落在杯身上的一小片影子 */ const sh = new T.Mesh(new T.PlaneGeometry(W * 1.25, H * 1.2), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vUv; void main(){ vec2 q = abs(vUv - .5) * 2.; float a = smoothstep(1., .6, q.x) * smoothstep(1., .7, q.y); gl_FragColor = vec4(.10, .06, .04, a * .30); }' })); sh.position.set(.0016, .0540 - H / 2 + .0030, .0432); root.add(sh);
  return { root, card, frame(time: number, run: number) { const j = Math.exp(-((run / 25) % 1) * 6); card.rotation.z = Math.sin(time * 1.35) * .012 + Math.sin(time * 9) * .030 * j; } };
};
