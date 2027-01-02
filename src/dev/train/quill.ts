// 桌上那支钢笔：只有 Bob 登录了才摆出来，点它就提笔写文章（OasisWindow 递进来的 onWrite）。
// 躺在信和书之间那片空木头上，笔帽套在笔尾，笔尖朝着窗。指着它时抬起一点、转过来让笔夹对着光。
// 书摊开要占它的地方：先滚到左边去，和书脊并排躺好；这时点它，改的是正翻着的那一篇。
import * as T from 'three';
import { loose } from './cabin';
import { shade } from './kit';
import { PLACE } from './place';
import { TOP } from './things';

const P = (...a: [number, number][]) => a.map(([y, r]) => new T.Vector2(r, y));
/** 沿着笔身转出来的一段；笔尾在 y=0，笔尖在 y=.141 */
const turned = (pts: [number, number][], mat: T.Material) => { const g = new T.LatheGeometry(P(...pts), 40); g.computeVertexNormals(); return new T.Mesh(g, mat); };

export const quill = () => {
  const root = new T.Group(), pen = new T.Group(), R = .0068;
  const lacquer = loose({ color: '#16303a', rough: .22 }), dark = loose({ color: '#10191d', rough: .3 }), brass = loose({ color: '#c79a4e', rough: .26, metal: 1 });
  /* 笔帽：圆头，帽口一道宽环、一道细环 */
  pen.add(turned([[0, .0001], [.0003, .0022], [.0014, .0043], [.0036, .0057], [.0080, .0064], [.030, .0070], [.0520, .0071]], lacquer));
  pen.add(turned([[.0520, .0071], [.0522, .00735], [.0556, .00735], [.0558, .0071]], brass), turned([[.0558, .0071], [.0572, .0071]], lacquer), turned([[.0572, .0071], [.0573, .0073], [.0580, .0073], [.0581, .0066]], brass));
  /* 笔身，收到握的那一截 */
  pen.add(turned([[.0581, .0060], [.075, .0063], [.092, .0061], [.1030, .0054]], lacquer), turned([[.1030, .0054], [.1031, .0057], [.1042, .0057], [.1043, .0051]], brass), turned([[.1043, .0050], [.110, .0044], [.1185, .0041], [.1205, .0045], [.1212, .0040], [.1213, .0001]], dark));
  /* 笔尖：一片弯着的铜，两肩收成一点，底下托着笔舌 */
  { const n = 18, m = 10, v: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i += 1) { const t = i / n, w = .0042 * (t < .22 ? .86 + .14 * Math.sin(t / .22 * Math.PI / 2) : (1 - ((t - .22) / .78) ** 1.35)) + .00012; for (let j = 0; j <= m; j += 1) { const a = (j / m - .5) * 2, x = a * w; v.push(x, .1195 + t * .0215, .0038 - t * .0026 - a * a * w * .55); } } for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); pen.add(new T.Mesh(g, brass));
    const slit = new T.Mesh(new T.BoxGeometry(.00028, .0115, .0002), dark); slit.position.set(0, .1345, .0023); slit.rotation.x = -.121; const eye = new T.Mesh(new T.CircleGeometry(.00062, 16), dark); eye.position.set(0, .1283, .00292); pen.add(slit, eye);
    const feed = turned([[.1195, .0030], [.131, .0019], [.1375, .0004]], dark); feed.position.z = -.0006; pen.add(feed); }
  /* 笔夹 */
  { const s = new T.Shape(); s.moveTo(-.0015, 0); s.lineTo(-.0011, .038); s.quadraticCurveTo(0, .0405, .0011, .038); s.lineTo(.0015, 0); s.quadraticCurveTo(0, -.0012, -.0015, 0); const g = new T.ExtrudeGeometry(s, { depth: .0007, bevelEnabled: true, bevelSize: .0003, bevelThickness: .0003, bevelSegments: 3, curveSegments: 10 }); const clip = new T.Mesh(g, brass); clip.position.set(0, .0085, .0079); const foot = new T.Mesh(new T.SphereGeometry(.0012, 16, 12), brass); foot.position.set(0, .0455, .0077); const root1 = new T.Mesh(new T.BoxGeometry(.0026, .003, .003), brass); root1.position.set(0, .0095, .0072); pen.add(clip, foot, root1); }
  /* 平放：笔身沿着桌面，绕着自己转过一点，笔夹斜着朝上 */
  const roll = new T.Group(); pen.position.y = -.070; roll.add(pen); const lie = new T.Group(); lie.rotation.x = -Math.PI / 2; lie.add(roll); const lift = new T.Group(); lift.add(lie); root.add(lift);
  const sh = shade(.030, .158, .62); sh.position.set(.0015, TOP + .0004, .001); root.add(sh);
  root.position.set(PLACE.pen.x, 0, PLACE.pen.z); root.rotation.y = PLACE.pen.r; root.visible = false;
  let up = 0, to = 0, by = 0, aside = 0;
  const set = () => { const k = by * by * (3 - 2 * by); root.position.x = T.MathUtils.lerp(PLACE.pen.x, PLACE.pen2.x, k); root.position.z = T.MathUtils.lerp(PLACE.pen.z, PLACE.pen2.z, k); root.rotation.y = T.MathUtils.lerp(PLACE.pen.r, PLACE.pen2.r, k); lift.position.y = TOP + R + .0012 + up * .016; lift.rotation.x = up * .10; roll.rotation.y = .62 - up * .5 + Math.sin(k * Math.PI) * .9; sh.scale.set(1 + up * .5, 1 + up * .1, 1); (sh.material as T.ShaderMaterial).uniforms.uA.value = .62 - up * .30; };
  set();
  return { root, /** 摆出来，或者收起 */ out(v: boolean) { root.visible = v; }, hover(v: boolean) { to = v ? 1 : 0; }, /** 书摊开了（1）还是合着（0） */ yield(v: boolean) { aside = v ? 1 : 0; }, frame(dt: number) { if (!root.visible || (Math.abs(to - up) < 1e-4 && by === aside)) return; by = T.MathUtils.clamp(by + Math.sign(aside - by) * Math.min(dt / (aside ? .45 : .8), Math.abs(aside - by)), 0, 1); up += (to - up) * (1 - Math.exp(-dt * 8)); set(); } };
};
