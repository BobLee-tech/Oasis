// 茶杯：原来和茶托一起烘在桌面那一整块里，这里把它拆出来，她才端得起来。
// 杯子自己有一个坐标：原点在杯心、桌面高度，X 朝杯把，Y 朝上。她的手是照这个坐标扣上去的（见 acting.ts 的 cupR / cupL），
// 所以杯子到哪儿、歪多少，手就到哪儿，不会打滑。
import * as T from 'three';

const TOP = .74, X = -.258, Z = -.518, /** 杯把朝哪边 */ TURN = -.64;
/** 杯沿、茶面离桌面多高，杯沿多宽 */ export const CUP = { rim: .0672, r: .0425, tea: .056 };
/** 茶托在这个半径上多高：分得清哪些三角面属于杯子 */
const tray = (r: number) => (r < .0222 ? .0066 : r < .0445 ? .0074 + Math.max(0, r - .030) * .19 + .0007 : .0220);

export const teacup = (cab: T.Object3D) => {
  const root = new T.Group(), home = new T.Vector3(X, TOP, Z), base = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), TURN); root.position.copy(home); root.quaternion.copy(base);
  const uAt = { value: new T.Vector3(X, 0, Z) }, uOff = { value: 0 }, v = new T.Vector3(), inv = new T.Matrix4().compose(home, base, new T.Vector3(1, 1, 1)).invert(), parts: T.Mesh[] = []; let tea: T.Object3D | null = null;
  cab.updateMatrixWorld(true); cab.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && /^(porcelain|gilt|cobalt|tea)$/.test(m.userData.n ?? '')) parts.push(m); });
  parts.forEach((m) => {
    const g = m.geometry, p = g.attributes.position, ix = g.index!, mine: number[] = [], rest: number[] = [], ok = new Uint8Array(p.count);
    for (let i = 0; i < p.count; i += 1) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); const r = Math.hypot(v.x - X, v.z - Z), y = v.y - TOP; ok[i] = r < .072 && y < .075 && y > tray(r) ? 1 : 0; }
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); (ok[a] + ok[b] + ok[c] > 1 ? mine : rest).push(a, b, c); }
    if (!mine.length) return;
    const cut = (list: number[]) => { const n = new T.BufferGeometry(); Object.entries(g.attributes).forEach(([k, a]) => n.setAttribute(k, a)); n.setIndex(list); return n; };
    const c = new T.Mesh(cut(mine), m.material), hold = new T.Group(); c.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld)); c.userData.n = m.userData.n; c.frustumCulled = false; hold.add(c); root.add(hold);
    if (m.userData.n === 'tea') { /* 茶面永远是平的：杯子歪，它不歪 */ const s = (m.material as T.ShaderMaterial).clone(); s.uniforms = { ...(m.material as T.ShaderMaterial).uniforms, uAt }; s.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform vec3 uAt; void main(){').replace('vP.xz - vec2(-.258, -.518)', 'vP.xz - uAt.xz'); c.material = s; tea = hold; hold.position.y = CUP.tea; c.position.y -= CUP.tea; }
    if (m.userData.n === 'porcelain') { /* 杯子端走了，茶托中间那圈烘进去的黑影也得让开 */ const s = m.material as T.ShaderMaterial, k = s.clone(); k.uniforms = { ...s.uniforms, uOff }; k.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform float uOff; void main(){').replace('l *= l * 4.;', `{ vec2 q = vP.xz - vec2(${X}, ${Z}); float r = length(q); l = mix(l, max(l, vec4(.40, .16, .16, .34)), uOff * smoothstep(.052, .034, r) * step(abs(vP.y - ${(TOP + .008).toFixed(3)}), .012)); } l *= l * 4.;`); m.material = k; }
    if (rest.length) m.geometry = cut(rest); else m.visible = false;
  });
  const q = new T.Quaternion(), up = new T.Vector3();
  return {
    root, home, base,
    /** 杯底离茶托多高 */ get high() { return root.position.distanceTo(home); },
    /** 茶面的世界坐标 */ surface: (out: T.Vector3) => root.localToWorld(out.set(0, CUP.tea, 0)),
    /** 每帧：茶面摆平，光与影跟上 */ settle() { root.updateMatrixWorld(true); if (tea) { up.set(0, 1, 0).applyQuaternion(q.copy(root.quaternion).invert()); tea.quaternion.setFromUnitVectors(v.set(0, 1, 0), up); /* 歪得太多，茶面会穿出杯壁：收住 */ const a = 2 * Math.acos(Math.min(1, tea.quaternion.w)); if (a > .28) tea.quaternion.slerp(q.identity(), 1 - .28 / a); tea.updateMatrixWorld(true); } uAt.value.copy(root.position); uOff.value = T.MathUtils.smoothstep(root.position.distanceTo(home), .002, .03); },
  };
};
export type Teacup = ReturnType<typeof teacup>;
