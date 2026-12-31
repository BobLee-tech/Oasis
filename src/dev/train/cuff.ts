// 袖口。原来的袖子是一截宽筒，平平切断，手腕从里头伸出来，一边贴着一边空着，像插在管子里。
// 现在袖身在腕上收拢、微微鼓出来一点，搭在一圈罗纹口上；罗纹口按她手腕的形状做，松松地贴着，跟着手腕一起弯。
// 只改读进来的几何，不动模型文件：换了身体或毛衣，这里会按新的手腕自己量。
import * as T from 'three';

/** 都是毫米，沿小臂量：0 是腕关节，负的往肘 */
const EDGE = -8, TOP = -47, FROM = -118, RIBS = 30, AROUND = RIBS * 8;
const ss = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 手腕弯的时候，袖口跟着弯几成：和底下的皮肤一样，才不会互相穿过去 */
const bend = (t: number) => .02 + .30 * ss(t, -26, 2);
/** 收口处的几道褶：不匀，一只手一个样 */
const gather = (a: number, k: number) => .5 * Math.sin(a * 5 + k) + .32 * Math.sin(a * 8 + 1.7 * k + 1) + .22 * Math.sin(a * 3 - k);
/** 罗纹口的剖面：从里面翻出来，绕过边沿，再往上进到袖身底下。[沿小臂, 离皮肤, 明暗, 罗纹深浅] */
const EDGE_IN: [number, number, number, number][] = [[-24, 1.7, .02, 0], [-16, 1.6, .06, 0], [EDGE - 2.6, 1.7, .22, .2], [EDGE - .8, 2.2, .50, .5], [EDGE, 3.2, .80, .8], [EDGE - .5, 4.3, .95, 1], [EDGE - 2, 5.0, 1, 1], [EDGE - 5, 5.3, 1, 1], [EDGE - 10, 5.3, 1, 1], [EDGE - 16, 5.4, 1, 1], [EDGE - 22, 5.6, .98, 1], [EDGE - 27, 5.9, .90, 1], [EDGE - 31, 6.2, .70, 1], [EDGE - 35, 6.3, .45, 1], [EDGE - 41, 6.0, .25, 1], [TOP - 9, 5.0, .15, .6]];

/** 袖身的网格太疏，收拢以后边沿是一截一截的：靠手腕这一段的每个三角分成四个 */
const finer = (g: T.BufferGeometry, near: (i: number) => boolean) => {
  const ix = g.index!, src = g.attributes, n0 = src.position.count, out: number[] = [], ab: [number, number][] = [], seen = new Map<number, number>(), p = new T.Vector3(), q = new T.Vector3();
  const pos = (i: number, o: T.Vector3) => o.fromBufferAttribute(src.position, i), half = (a: number, b: number) => { const k = a < b ? a * 2e6 + b : b * 2e6 + a; let m = seen.get(k); if (m === undefined) { m = n0 + ab.length; pos(a, p); pos(b, q); /* 接缝两边取同一头的骨头 */ ab.push(p.x - q.x || p.y - q.y || p.z - q.z ? (p.x < q.x || (p.x === q.x && p.y < q.y) ? [a, b] : [b, a]) : [a, b]); seen.set(k, m); } return m; };
  const ok = new Uint8Array(n0); for (let i = 0; i < n0; i += 1) ok[i] = near(i) ? 1 : 0;
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!(ok[a] || ok[b] || ok[c])) { out.push(a, b, c); continue; } const d = half(a, b), e = half(b, c), f = half(c, a); out.push(a, d, f, d, b, e, f, e, c, d, e, f); }
  Object.entries(src).forEach(([name, a]) => { const z = a.itemSize, bone = name === 'skinIndex', o = bone ? new Uint16Array((n0 + ab.length) * z) : new Float32Array((n0 + ab.length) * z); for (let i = 0; i < n0; i += 1) for (let j = 0; j < z; j += 1) o[i * z + j] = a.getComponent(i, j); ab.forEach(([x, y], i) => { for (let j = 0; j < z; j += 1) o[(n0 + i) * z + j] = /^skin/.test(name) ? a.getComponent(x, j) : (a.getComponent(x, j) + a.getComponent(y, j)) / 2; }); g.setAttribute(name, new T.BufferAttribute(o, z)); }); g.setIndex(out);
};

type Limb = { E: T.Object3D; H: T.Object3D; k: number };
export const cuffs = (cloth: T.SkinnedMesh, flesh: T.SkinnedMesh, limbs: Limb[], knit: T.Material, line: T.Material) => {
  const g = cloth.geometry, own = (q: T.BufferGeometry, n: string) => { const a = q.attributes[n], o = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i += 1) for (let j = 0; j < a.itemSize; j += 1) o[i * a.itemSize + j] = a.getComponent(i, j); const b = new T.BufferAttribute(o, a.itemSize); q.setAttribute(n, b); return b; };
  for (let pass = 0; pass < 2; pass += 1) { const L = limbs.map(({ E, H }) => { const sk = cloth.skeleton, e = sk.bones.indexOf(E as T.Bone), h = sk.bones.indexOf(H as T.Bone), wr = new T.Vector3().setFromMatrixPosition(sk.boneInverses[h].clone().invert()).applyMatrix4(sk.boneInverses[e]); return { m: sk.boneInverses[e].clone().multiply(cloth.bindMatrix), wr, ax: wr.clone().normalize(), e, h }; }), q = new T.Vector3(), at = g.attributes; finer(g, (i) => L.some(({ m, wr, ax, e, h }) => { let s = 0; for (let j = 0; j < 4; j += 1) { const b = at.skinIndex.getComponent(i, j); if (b === e || b === h) s += at.skinWeight.getComponent(i, j); } return s > .5 && q.fromBufferAttribute(at.position, i).applyMatrix4(m).sub(wr).dot(ax) * 1000 > FROM + 4; })); }
  const P = own(g, 'position'), N = own(g, 'normal'), C = own(flesh.geometry, 'color'), w = new Float32Array(P.count), key = new Array<string>(P.count).fill(''), v = new T.Vector3(), d = new T.Vector3();
  limbs.forEach(({ E, H, k }) => {
    const sk = cloth.skeleton, e = sk.bones.indexOf(E as T.Bone), h = sk.bones.indexOf(H as T.Bone); if (e < 0 || h < 0) return;
    /* 小臂的坐标：ax 指向手，手腕在原点 */ const into = sk.boneInverses[e].clone().multiply(cloth.bindMatrix), back = into.clone().invert(), wr = new T.Vector3().setFromMatrixPosition(sk.boneInverses[h].clone().invert()).applyMatrix4(sk.boneInverses[e]), ax = wr.clone().normalize();
    const own2 = (m: T.SkinnedMesh, i: number) => { const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; let s = 0; for (let j = 0; j < 4; j += 1) { const b = m.skeleton.bones[si.getComponent(i, j)]; if (b === E || b === H) s += sw.getComponent(i, j); } return s; };
    /* 量手腕：剖面是扁的，找出宽的那个方向，和两头的中心 */ const fp = flesh.geometry.attributes.position, fin = flesh.skeleton.boneInverses[flesh.skeleton.bones.indexOf(E as T.Bone)].clone().multiply(flesh.bindMatrix), pts: { t: number; q: T.Vector3 }[] = [];
    for (let i = 0; i < fp.count; i += 1) { if (own2(flesh, i) < .5) continue; v.fromBufferAttribute(fp, i).applyMatrix4(fin).sub(wr); const t = v.dot(ax) * 1000; if (t < -60 || t > 45) continue; if (t < -6) pts.push({ t, q: v.clone().addScaledVector(ax, -t / 1000) }); /* 袖口在手腕上落一圈影子，越往里越暗 */ C.setX(i, C.getX(i) * mix(1, .16, ss(t, 5, -13))); }
    const a0 = Math.abs(ax.y) < .9 ? new T.Vector3(0, 1, 0) : new T.Vector3(0, 0, 1), e1 = new T.Vector3().crossVectors(ax, a0).normalize(), e2 = new T.Vector3().crossVectors(ax, e1).normalize(); let mx = 0, my = 0, xx = 0, yy = 0, xy = 0; pts.forEach(({ q }) => { mx += q.dot(e1); my += q.dot(e2); }); mx /= pts.length; my /= pts.length; pts.forEach(({ q }) => { const x = q.dot(e1) - mx, y = q.dot(e2) - my; xx += x * x; yy += y * y; xy += x * y; });
    const tilt = .5 * Math.atan2(2 * xy, xx - yy), X = e1.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(e2, Math.sin(tilt)), Y = new T.Vector3().crossVectors(ax, X);
    const fit = (lo: number, hi: number) => { let x0 = 1, x1 = -1, y0 = 1, y1 = -1; pts.forEach(({ t, q }) => { if (t < lo || t > hi) return; const x = q.dot(X), y = q.dot(Y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, a: (x1 - x0) / 2, b: (y1 - y0) / 2, t: (lo + hi) / 2 }; }, f0 = fit(-56, -38), f1 = fit(-26, -8);
    const at = (t: number) => { const s = Math.min(1.25, Math.max(-.6, (t - f0.t) / (f1.t - f0.t))); return { x: mix(f0.x, f1.x, s), y: mix(f0.y, f1.y, s), a: mix(f0.a, f1.a, s), b: mix(f0.b, f1.b, s) }; };
    /** 腕子周围的一点：沿小臂 t、绕一圈 th、离皮肤 off（毫米） */ const spot = (t: number, th: number, off: number, o: T.Vector3) => { const c = at(t), m = off / 1000; return o.copy(wr).addScaledVector(ax, t / 1000).addScaledVector(X, c.x + Math.cos(th) * (c.a + m)).addScaledVector(Y, c.y + Math.sin(th) * (c.b + m)); };

    /* 袖身：往腕上收，鼓一点，末了折进罗纹口里 */
    for (let i = 0; i < P.count; i += 1) {
      v.fromBufferAttribute(P, i); const id = `${Math.round(v.x * 2e4)},${Math.round(v.y * 2e4)},${Math.round(v.z * 2e4)}`; v.applyMatrix4(into).sub(wr); const t = v.dot(ax) * 1000; if (t < FROM - 14 || t > 20 || own2(cloth, i) < .5) continue; key[i] = id; if (t < FROM) { w[i] = 1e-4; continue; }
      d.copy(v).addScaledVector(ax, -t / 1000); const c = at(t), x = d.dot(X) - c.x, y = d.dot(Y) - c.y, lining = Math.hypot(x, y) < .012 && t > -62, th = Math.atan2(y / (c.b + .02), x / (c.a + .02)), s = ss(t, FROM, -74); w[i] = Math.max(1e-4, ss(t, FROM, -106));
      let off = mix(mix(21, 18.5, ss(t, -96, -70)), 8.6, ss(t, -68, -49)), to = t + 7 * ss(t, -92, -58); off += gather(th, k) * 1.9 * ss(t, -100, -62) * (1 - .5 * ss(t, -56, -47)); if (t > TOP || lining) { const u = lining ? 1 : ss(t, TOP, TOP + 12); off = mix(8.2, 3.6, u); to = mix(TOP + 7, TOP - 3, u); }
      spot(to, th, off, d); v.add(wr).lerp(d, lining || t > TOP ? 1 : s).applyMatrix4(back); P.setXYZ(i, v.x, v.y, v.z);
    }

    /* 罗纹口 */
    const rows: [number, number, number, number][] = []; EDGE_IN.forEach((r, i) => { rows.push(r); const n = EDGE_IN[i + 1]; if (n) rows.push(r.map((x, j) => (x + n[j]) / 2) as typeof r); });
    const n = rows.length, W = AROUND + 1, pos = new Float32Array(n * W * 3), uv = new Float32Array(n * W * 2), col = new Float32Array(n * W * 4), si = new Uint16Array(n * W * 4), sw = new Float32Array(n * W * 4), ix: number[] = [];
    rows.forEach(([t, off, ao, rib], r) => { for (let j = 0; j < W; j += 1) { const q = r * W + j, a = (j % AROUND) / AROUND * Math.PI * 2, c = Math.cos(a * RIBS), ridge = Math.sign(c) * Math.abs(c) ** .6, wave = .7 * Math.sin(a * 2 + k) + .35 * Math.sin(a * 5 + 2 * k), up = ss(t, TOP, EDGE - 4), z = t + wave * up; spot(z, a, off + ridge * .62 * rib + .35 * Math.sin(a * 3 + k), v).applyMatrix4(back).toArray(pos, q * 3); uv.set([j / AROUND, r / n], q * 2); const s = ao * mix(1, mix(.60, 1, ss(ridge, -1, .35)), rib); col.set([s, s, s, 1], q * 4); const b = bend(t); si.set([e, h, 0, 0], q * 4); sw.set([1 - b, b, 0, 0], q * 4); if (r < n - 1 && j < AROUND) ix.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); } });
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.BufferAttribute(pos, 3)); cg.setAttribute('uv', new T.BufferAttribute(uv, 2)); cg.setAttribute('color', new T.BufferAttribute(col, 4)); cg.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); cg.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); cg.setIndex(ix); cg.computeVertexNormals();
    const nn = cg.attributes.normal; for (let r = 0; r < n; r += 1) { const a = r * W, b = a + AROUND; v.fromBufferAttribute(nn, a).add(d.fromBufferAttribute(nn, b)).normalize(); nn.setXYZ(a, v.x, v.y, v.z); nn.setXYZ(b, v.x, v.y, v.z); }
    /* 面朝外：取外壁上一点，看法线是不是背着手腕 */ { const q = 14 * W; v.fromBufferAttribute(cg.attributes.position, q); spot(rows[14][0], 0, 0, d).applyMatrix4(back); if (v.sub(d).dot(d.fromBufferAttribute(nn, q)) < 0) { for (let i = 0; i < ix.length; i += 3) { const x = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = x; } cg.setIndex(ix); for (let i = 0; i < nn.count; i += 1) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); } }
    [knit, line].forEach((m, i) => { const o = new T.SkinnedMesh(cg, m); o.name = i ? 'cuff_line' : 'cuff'; o.frustumCulled = false; o.renderOrder = i ? 0 : 1; o.position.copy(cloth.position); o.quaternion.copy(cloth.quaternion); o.scale.copy(cloth.scale); cloth.parent!.add(o); o.bind(sk, cloth.bindMatrix); });
  });
  /* 动过的地方重算法线；贴图接缝两边的点算一处，不留棱 */
  const sum = new Map<string, T.Vector3>(), ix = g.index!, a = new T.Vector3(), b = new T.Vector3(); for (let i = 0; i < ix.count; i += 3) { const q = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!q.some((x) => key[x])) continue; v.fromBufferAttribute(P, q[0]); a.fromBufferAttribute(P, q[1]).sub(v); b.fromBufferAttribute(P, q[2]).sub(v); d.crossVectors(a, b); q.forEach((x) => { if (key[x]) { const s = sum.get(key[x]); if (s) s.add(d); else sum.set(key[x], d.clone()); } }); }
  for (let i = 0; i < P.count; i += 1) { if (w[i] < .001) continue; const s = sum.get(key[i]); if (!s) continue; v.fromBufferAttribute(N, i).lerp(a.copy(s).normalize(), w[i]).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
};
