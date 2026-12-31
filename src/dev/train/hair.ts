/** 发丝的动：头一转，发梢慢半拍跟上，再荡回来；歪头时顺着重力垂；辫子上头随发绳，下头搭在胸前晃。
 *  全在顶点里弯，这里只算几个弹簧。摆幅按每一缕离发根的弧长来，根不动，梢动得最多。
 *  这一份是 train/hair.ts 的下一版：发梢追着发中走（一波一波到梢）；歪头时真按重力垂；转过去后鬓发收成两绺；辫根那条缎带自己垂着，不跟着头横过来。 */
import * as T from 'three';

const v3 = () => new T.Vector3();
/** 所有发、缎带的材质共用这一份 */
export const sway = { uSwA: { value: v3() }, uSwB: { value: v3() }, uSwL: { value: v3() }, uSwC: { value: v3() }, uSwH: { value: new T.Matrix4() }, uSwT: { value: v3() }, /** 从跟着头走换回跟着胸口走（缎带的尾巴） */ uSwI: { value: new T.Matrix4() }, uSwG: { value: new T.Vector4() }, uSwK: { value: v3() }, /** 头转开了多少：鬓发收拢 */ uTurn: { value: 0 }, /** 正在画玻璃里的倒影（整个场景沿玻璃翻了过去） */ uFlip: { value: 0 } };

export const SWAY = /* glsl */ `attribute float aSw; attribute vec3 aCl; uniform int uSway; uniform vec3 uSwA, uSwB, uSwL, uSwC, uSwT, uSwK; uniform vec4 uSwG; uniform mat4 uSwH, uSwI; uniform float uTurn; uniform float uTime, uFlip;
vec3 swing0(vec3 p, float id){ if (uSway == 0) return vec3(0.); float h = fract(sin(id * 12.9898 + 4.1) * 43758.5);
  if (uSway == 1) { vec3 r = p - uSwC, o = normalize(r); vec3 d = cross(mix(uSwA, uSwB, clamp(aSw * .85 + (h - .5) * .3, 0., 1.)), r) + uSwL * (.75 + .5 * h); /* 车厢里一点点气流：每一缕的快慢不同 */ d += normalize(cross(o, vec3(0., 1., 0.))) * (sin(uTime * (.9 + h * .7) + h * 40.) * .0042 + sin(uTime * 2.3 + h * 17. + p.y * 30.) * .0014); /* 不许往脸里去 */ float k = dot(d, o); d -= o * min(k, 0.) * .85; return d * aSw; }
  if (uSway == 3) { /* 辫根的蝴蝶结：结跟着头，尾巴垂在辫子前面 */ float t = smoothstep(.010, .046, distance(p, uSwG.xyz)); return ((uSwI * vec4(p, 1.)).xyz - p + uSwK) * t * .86; }
  vec3 hd = (uSwH * vec4(p, 1.)).xyz - p; float s = smoothstep(0., .42, aSw); return mix(hd, uSwT * aSw + vec3(sin(uTime * .8) * .0012, 0., sin(uTime * 1.1 + 2.) * .0008) * aSw, s); }
vec3 swing(vec3 p, float id){ if (uFlip < .5) return swing0(p, id); vec3 d = swing0(vec3(p.xy, -1.67 - p.z), id); return vec3(d.xy, -d.z); }`;

/** 发片的编号（girl.py 排好的次序）：0 头皮那层底，41–48 靠你这边的鬓发，140–146 颈后的碎发，147–159 头顶飘着的细丝 */
const LOCKS = { front: [23, 24, 41, 42, 47], back: [43, 44, 45, 46, 48] }, LEAD = { front: 41, back: 43 };
/** 开场时理一次头：底往里收一点不再戳出来；颈后的碎发短一截；头顶的细丝只留三根、贴着头；鬓发记下「并成一绺」该往哪儿去 */
function dress(g: T.BufferGeometry) {
  const p = g.attributes.position, uv = g.attributes.uv, by = new Map<number, number[]>(), cl = new Float32Array(p.count * 3), c = v3(), a = v3(), b = v3(); for (let i = 0; i < p.count; i += 1) { const k = Math.floor(uv.getX(i)); (by.get(k) ?? by.set(k, []).get(k)!).push(i); }
  const u = (i: number) => 1 - uv.getY(i), all = by.get(0) ?? []; if (all.length < 1000 || by.size < 150) return; for (const i of all) c.add(a.fromBufferAttribute(p, i)); c.multiplyScalar(1 / all.length);
  const spine = (k: number) => { const n = 24, s = Array.from({ length: n + 1 }, () => ({ p: v3(), n: 0 })); for (const i of by.get(k) ?? []) { const q = s[Math.round(u(i) * n)]; q.p.add(a.fromBufferAttribute(p, i)); q.n += 1; } let last = s.find((q) => q.n)!; for (const q of s) { if (q.n) { q.p.multiplyScalar(1 / q.n); q.n = 1; last = q; } else q.p.copy(last.p); } return (t: number, o: T.Vector3) => { const f = T.MathUtils.clamp(t, 0, 1) * n, k0 = Math.min(n - 1, Math.floor(f)); return o.lerpVectors(s[k0].p, s[k0 + 1].p, f - k0); }; };
  for (const i of all) { a.fromBufferAttribute(p, i).sub(c); a.multiplyScalar(1 - .0035 / a.length()).add(c); p.setXYZ(i, a.x, a.y, a.z); }
  for (let k = 140; k <= 146; k += 1) { const s = spine(k); s(0, b); for (const i of by.get(k) ?? []) { a.fromBufferAttribute(p, i).sub(b).multiplyScalar(.62).add(b); p.setXYZ(i, a.x, a.y, a.z); } }
  for (let k = 147; k <= 159; k += 1) for (const i of by.get(k) ?? []) { if (k % 4) { p.setXYZ(i, c.x, c.y, c.z); continue; } a.fromBufferAttribute(p, i).sub(c).multiplyScalar(.972).add(c); p.setXYZ(i, a.x, a.y, a.z); }
  for (const w of ['front', 'back'] as const) { const to = spine(LEAD[w]); for (const k of LOCKS[w]) { if (k === LEAD[w]) continue; const me = spine(k); for (const i of by.get(k) ?? []) { const t = u(i), f = T.MathUtils.smoothstep(t, .34, .95); to(t, a).sub(me(t, b)).multiplyScalar(f * .80); cl.set([a.x, a.y, a.z], i * 3); } } }
  p.needsUpdate = true; g.setAttribute('aCl', new T.BufferAttribute(cl, 3));
}

/** 每个顶点能摆多少。glTF 里 uv.y 是反的：1 在根、0 在梢 */
export function weigh(m: T.Mesh, kind: 1 | 2 | 3, gather: T.Vector3, y0 = 0, y1 = 0) {
  const g = m.geometry, p = g.attributes.position, uv = g.attributes.uv, w = new Float32Array(p.count), v = v3(); m.updateMatrixWorld(true); if (kind === 3) return; if (kind === 1) dress(g);
  if (kind === 2) for (let i = 0; i < p.count; i += 1) w[i] = T.MathUtils.clamp((y1 - v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).y) / (y1 - y0), 0, 1);
  else {
    const tip = new Map<number, { u: number; p: T.Vector3; y: number }>(), id = (i: number) => Math.floor(uv.getX(i));
    for (let i = 0; i < p.count; i += 1) { const k = id(i), u = 1 - uv.getY(i), q = tip.get(k); if (!q || u > q.u) tip.set(k, { u, p: v3().fromBufferAttribute(p, i), y: 0 }); }
    for (let i = 0; i < p.count; i += 1) { const q = tip.get(id(i))!, u = 1 - uv.getY(i); if (q.u < .7 || q.p.distanceTo(gather) < .034) continue; /* 拢到发绳里的不动 */ const s = T.MathUtils.smoothstep(u, .30, 1); w[i] = s * (.55 + .45 * s); }
  }
  g.setAttribute('aSw', new T.BufferAttribute(w, 1));
}

/** head：头骨；chest：辫子挂着的骨。rest 时调用一次，之后每帧 step */
export function strands(head: T.Object3D, chest: T.Object3D, gather: T.Vector3) {
  const M0 = head.matrixWorld.clone().invert(), C0 = chest.matrixWorld.clone().invert(), q = new T.Quaternion(), q1 = new T.Quaternion(), qr = head.getWorldQuaternion(new T.Quaternion()), p = v3(), p1 = v3(), d = v3(), rest = v3(), tie = v3(), t1 = v3(), a = new T.Matrix4(), b = new T.Matrix4();
  const mk = (f: number, z: number) => ({ x: v3(), v: v3(), k: (f * Math.PI * 2) ** 2, c: 2 * z * f * Math.PI * 2 }), A = mk(1.75, .34), B = mk(1.9, .30), L = mk(2.0, .28), R = mk(1.25, .20); let first = true;
  const spring = (s: ReturnType<typeof mk>, to: T.Vector3, dt: number) => { s.v.addScaledVector(d.copy(to).sub(s.x), s.k * dt).multiplyScalar(Math.exp(-s.c * dt)); s.x.addScaledVector(s.v, dt); };
  const rot = (x: T.Quaternion, out: T.Vector3) => { const s = x.w < 0 ? -1 : 1, w = Math.min(1, x.w * s), n = 2 * Math.acos(w), l = Math.sqrt(1 - w * w); return l < 1e-5 ? out.set(0, 0, 0) : out.set(x.x, x.y, x.z).multiplyScalar(s * n / l); };
  const inv = new T.Quaternion(), iq = qr.clone().invert(), up = v3(), DOWN = new T.Vector3(0, -1, 0), dr = v3(), o = v3(); let jolt = 0;
  /** 头换了姿势，辫根与发心跟着换（不推弹簧） */ const follow = () => { tie.copy(gather).applyMatrix4(a.multiplyMatrices(head.matrixWorld, M0)); head.localToWorld(sway.uSwC.value.set(0, .09, 0)); b.multiplyMatrices(chest.matrixWorld, C0).invert(); sway.uSwH.value.multiplyMatrices(a, b); sway.uSwI.value.copy(sway.uSwH.value).invert(); sway.uSwG.value.set(tie.x, tie.y, tie.z, 0); sway.uSwT.value.copy(R.x).add(tie).sub(o.copy(gather).applyMatrix4(b.invert())).multiplyScalar(1); sway.uSwK.value.copy(sway.uSwT.value).addScaledVector(R.x, .6); sway.uSwT.value.multiplyScalar(.45); };
  return {
    follow,
    /** 车过轨缝：轻轻一颠 */ jolt: (v: number) => { jolt = v; },
    step: (dt: number) => {
      head.getWorldQuaternion(q1); head.getWorldPosition(p1); tie.copy(gather).applyMatrix4(a.multiplyMatrices(head.matrixWorld, M0)); if (first) { q.copy(q1); p.copy(p1); t1.copy(tie); first = false; }
      rot(inv.copy(q1).multiply(q.invert()), dr); q.copy(q1); o.copy(p1).sub(p); p.copy(p1); if (dr.length() > .5) dr.setLength(.5);
      /* 头动了，头发先留在原处 */ A.x.addScaledVector(dr, -.62); B.x.addScaledVector(dr, -.95); L.x.addScaledVector(o, -.9); L.v.y -= jolt; jolt = 0; R.x.add(t1).sub(tie); t1.copy(tie);
      /* 歪着、低着头时，梢顺重力垂回去一些（只管俯仰与侧歪，不管转头） */ /* 原来朝下垂的那个方向，现在歪到哪儿去了；只纠这一段歪，转头多少都不算 */ up.set(0, -1, 0).applyQuaternion(inv.copy(q1).multiply(iq)); rest.crossVectors(up, DOWN); { const s = rest.length(), an = Math.atan2(s, up.dot(DOWN)); rest.multiplyScalar(s < 1e-5 ? 0 : an / s * .62).clampLength(0, .34); }
      /* 转开多少 */ { const f = rot(inv.copy(q1).multiply(iq), o).y; sway.uTurn.value += (T.MathUtils.smoothstep(Math.abs(f), .45, 1.05) - sway.uTurn.value) * (1 - Math.exp(-dt * 4)); }
      const n = Math.max(1, Math.ceil(dt / .009)), h = Math.min(dt, .05) / n; for (let i = 0; i < n; i += 1) { spring(A, rest, h); /* 梢追着中段走 */ spring(B, A.x, h); spring(L, o.set(0, 0, 0), h); spring(R, o, h); }
      A.x.clampLength(0, .42); B.x.clampLength(0, .42); L.x.clampLength(0, .018); R.x.clampLength(0, .022);
      sway.uSwA.value.copy(A.x); sway.uSwB.value.copy(B.x); sway.uSwL.value.copy(L.x); follow();
    },
  };
}
