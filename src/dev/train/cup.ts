// 茶杯：原来和茶托一起烘在桌面那一整块里，这里把它拆出来，她才端得起来。
// 杯子自己有一个坐标：原点在杯心、桌面高度，X 朝杯把，Y 朝上。她的手是照这个坐标扣上去的（见 acting.ts 的 cupR / cupL），
// 所以杯子到哪儿、歪多少，手就到哪儿，不会打滑。
import * as T from 'three';

const TOP = .74, X = -.258, Z = -.518, /** 杯把朝哪边 */ TURN = -.64;
/** 杯沿、茶面离桌面多高，杯沿多宽 */ export const CUP = { rim: .0672, r: .0425, tea: .056 };
/** 茶托在这个半径上多高：分得清哪些三角面属于杯子 */
const tray = (r: number) => (r < .0222 ? .0066 : r < .0445 ? .0074 + Math.max(0, r - .030) * .19 + .0007 : .0220);

/** 杯身外壁：离桌面多高、半径多少（量自模型）。杯把接在上面，牌子的影子也落在上面 */
const WALL = [.008, .0215, .012, .0231, .016, .0266, .020, .0300, .024, .0334, .028, .0346, .034, .0369, .040, .0383, .050, .0403, .060, .0419, .064, .0431, .068, .0440];
export const wall = (y: number) => { let i = 0; while (i < WALL.length - 4 && WALL[i + 2] < y) i += 2; return T.MathUtils.lerp(WALL[i + 1], WALL[i + 3], T.MathUtils.clamp((y - WALL[i]) / (WALL[i + 2] - WALL[i]), 0, 1)); };
/** 杯把：原来的那条两头是两个球、身上一节一节，近看像疙瘩。照原来的走向重新拉一条，两头慢慢张开，长进杯身里。她的手扣的位置不变 */
const handle = () => { const c = new T.CatmullRomCurve3([[.0395, .0610], [.0455, .0627], [.0530, .0630], [.0604, .0600], [.0648, .0530], [.0647, .0452], [.0608, .0382], [.0546, .0332], [.0472, .0305], [.0400, .0296], [.0345, .0294]].map(([x, y]) => new T.Vector3(x, y, .0006))), N = 56, K = 18, pos: number[] = [], uv: number[] = [], idx: number[] = [], p = new T.Vector3(), t = new T.Vector3();
  for (let i = 0; i <= N; i += 1) { const u = i / N; c.getPointAt(u, p); c.getTangentAt(u, t); const e = Math.exp(-(((u) / .060) ** 1.5)) * .8 + Math.exp(-(((1 - u) / .065) ** 1.5)) * .6, a = .00300 * (1 + e * .55), b = .00265 * (1 + e * .85); for (let k = 0; k < K; k += 1) { const q = k / K * Math.PI * 2, s = Math.sin(q), d = Math.cos(q) * b; pos.push(p.x - t.y * d, p.y + t.x * d, p.z + s * a); uv.push(u, k / K); if (i < N) { const m = i * K + k, n = i * K + (k + 1) % K; idx.push(m, m + K, n, n, m + K, n + K); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };

export const teacup = (cab: T.Object3D) => {
  const root = new T.Group(), home = new T.Vector3(X, TOP, Z), base = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), TURN); root.position.copy(home); root.quaternion.copy(base);
  const uAt = { value: new T.Vector3(X, 0, Z) }, uOff = { value: 0 }, v = new T.Vector3(), inv = new T.Matrix4().compose(home, base, new T.Vector3(1, 1, 1)).invert(), parts: T.Mesh[] = []; let tea: T.Object3D | null = null, near = 9; const side = new T.Vector2(), uCup = inv.clone();
  cab.updateMatrixWorld(true); cab.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && /^(porcelain|gilt|cobalt|tea)$/.test(m.userData.n ?? '')) parts.push(m); });
  parts.forEach((m) => {
    const g = m.geometry, p = g.attributes.position, ix = g.index!, mine: number[] = [], rest: number[] = [], ok = new Uint8Array(p.count), old = new Uint8Array(p.count), l = new T.Vector3();
    for (let i = 0; i < p.count; i += 1) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); const r = Math.hypot(v.x - X, v.z - Z), y = v.y - TOP; ok[i] = r < .072 && y < .075 && y > tray(r) ? 1 : 0; if (ok[i]) { l.copy(v).applyMatrix4(inv); old[i] = l.x > .02 && Math.abs(l.z) < .0135 && y > .018 && y < .070 && Math.hypot(l.x, l.z) > wall(y) + .0009 ? 1 : 0; if (m.userData.n === 'porcelain' && !old[i] && y > .040 && y < .046) { const d = Math.hypot(l.x / r - .55, l.z / r - .83); if (d < near) { near = d; side.set(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); } } } }
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); const on = ok[a] + ok[b] + ok[c] > 1; if (on && m.userData.n === 'porcelain' && (old[a] || old[b] || old[c])) continue; (on ? mine : rest).push(a, b, c); }
    if (!mine.length) return;
    const cut = (list: number[]) => { const n = new T.BufferGeometry(); Object.entries(g.attributes).forEach(([k, a]) => n.setAttribute(k, a)); n.setIndex(list); return n; };
    const c = new T.Mesh(cut(mine), m.material), hold = new T.Group(); c.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld)); c.userData.n = m.userData.n; c.frustumCulled = false; hold.add(c); root.add(hold);
    if (m.userData.n === 'tea') { /* 茶面永远是平的：杯子歪，它不歪 */ const s = (m.material as T.ShaderMaterial).clone(); s.uniforms = { ...(m.material as T.ShaderMaterial).uniforms, uAt }; s.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform vec3 uAt; void main(){').replace('vP.xz - vec2(-.258, -.518)', 'vP.xz - uAt.xz'); c.material = s; tea = hold; hold.position.y = CUP.tea; c.position.y -= CUP.tea; }
    if (m.userData.n === 'porcelain') { /* 杯子端走了，茶托中间那圈烘进去的黑影也得让开 */ const s = m.material as T.ShaderMaterial, k = s.clone(); k.uniforms = { ...s.uniforms, uOff }; k.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform float uOff; void main(){').replace('l *= l * 4.;', `{ vec2 q = vP.xz - vec2(${X}, ${Z}); float r = length(q); l = mix(l, max(l, vec4(.40, .16, .16, .34)), uOff * smoothstep(.052, .034, r) * step(abs(vP.y - ${(TOP + .008).toFixed(3)}), .012)); } l *= l * 4.;`); m.material = k;
      /* 杯身上，原来杯把的两个接口烘成了黑团：换成旁边的光，只在接缝里留一点暗 */ const b = s.clone(); b.uniforms = { ...s.uniforms, uSide: { value: side }, uCup: { value: uCup } }; b.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform vec2 uSide; uniform mat4 uCup; void main(){').replace('l *= l * 4.;', '{ vec3 q = (uCup * vec4(vP, 1.)).xyz; float a = length((q - vec3(.0430, .0615, .0006)) * vec3(.7, 1., 1.)), e = length((q - vec3(.0360, .0295, .0006)) * vec3(.7, 1., 1.)), d = min(a, e); l = mix(texture2D(uLm, uSide) * mix(.80, 1., smoothstep(.0035, .0075, d)), l, smoothstep(.0085, .0150, d)); } l *= l * 4.;'); c.material = b;
      /* 杯把没有自己的烘图：取旁边杯身上一点的光，再按朝向分明暗 */ const h = s.clone(); h.uniforms = { ...s.uniforms, uSide: { value: side } }; h.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform vec2 uSide; void main(){').replace('texture2D(uAl, vUv)', 'texture2D(uAl, uSide)').replace('texture2D(uLm, vUv); l *= l * 4.;', 'texture2D(uLm, uSide); l *= l * 4.; { vec3 m = normalize(vN); float up = m.y * .5 + .5; l *= vec4(.62 + .62 * up, .5 + .9 * up, .5 + .9 * up, .72 + .30 * up +   .26 * max(-m.x * .6 - m.z * .8, 0.)) * (1. - .30 * exp(-vUv.x * 9.) - .26 * exp(-(1. - vUv.x) * 9.)); }'); const hm = new T.Mesh(handle(), h); hm.userData.n = 'porcelain'; hm.frustumCulled = false; root.add(hm); }
    if (m.userData.n === 'gilt') { /* 杯口的金边：烘图在这圈细边上有几处黑斑，遮蔽改成匀的 */ const s = (m.material as T.ShaderMaterial).clone(); s.uniforms = (m.material as T.ShaderMaterial).uniforms; s.fragmentShader = s.fragmentShader.replace('clamp(.30 + (l.r + l.g + l.a) * .9, 0., 1.)', '.92'); c.material = s; }
    if (rest.length) m.geometry = cut(rest); else m.visible = false;
  });
  const q = new T.Quaternion(), up = new T.Vector3();
  return {
    root, home, base,
    /** 杯底离茶托多高 */ get high() { return root.position.distanceTo(home); },
    /** 茶面的世界坐标 */ surface: (out: T.Vector3) => root.localToWorld(out.set(0, CUP.tea, 0)),
    /** 每帧：茶面摆平，光与影跟上 */ settle() { root.updateMatrixWorld(true); if (tea) { up.set(0, 1, 0).applyQuaternion(q.copy(root.quaternion).invert()); tea.quaternion.setFromUnitVectors(v.set(0, 1, 0), up); /* 歪得太多，茶面会穿出杯壁：收住 */ const a = 2 * Math.acos(Math.min(1, tea.quaternion.w)); if (a > .28) tea.quaternion.slerp(q.identity(), 1 - .28 / a); tea.updateMatrixWorld(true); } uCup.copy(root.matrixWorld).invert(); uAt.value.copy(root.position); uOff.value = T.MathUtils.smoothstep(root.position.distanceTo(home), .002, .03); },
  };
};
export type Teacup = ReturnType<typeof teacup>;
