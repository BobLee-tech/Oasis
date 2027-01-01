// 桌布的流苏。烘在模型里的那一排是四棱的硬条，凑近了像铁丝；这里换成细棉线：八股从布边出来，打一个结，散开垂在木头上。
// 结的位置照原来的，布边、烘好的桌面光都不动。光走桌面那一套（loose），所以花影和窗框的太阳照样从布上铺过来。
import * as T from 'three';
import { loose } from './cabin';

/** 模型里桌布一共多少个三角面、前多少个是布身。模型换了对不上，就留着原来的流苏 */ const ALL = 37928, CLOTH = 17936, Y = .7411;
/** 五十一个结：x、z，单位是 0.1 毫米 */ const KNOTS = [-4631, -4395, -4567, -4393, -4502, -4392, -4437, -4390, -4373, -4388, -4308, -4387, -4243, -4385, -4178, -4384, -4114, -4382, -4049, -4380, -3984, -4379, -3920, -4377, -3855, -4376, -3790, -4374, -3726, -4372, -3661, -4371, -3596, -4369, -3532, -4367, -3467, -4366, -3402, -4364, -3338, -4363, -3273, -4361, -3208, -4359, -3144, -4358, -3079, -4356, -3014, -4355, -2949, -4353, -2885, -4351, -2820, -4350, -2755, -4348, -2691, -4346, -2626, -4345, -2561, -4343, -2497, -4342, -2432, -4340, -2367, -4338, -2303, -4337, -2238, -4335, -2173, -4334, -2109, -4332, -2044, -4330, -1979, -4329, -1914, -4327, -1850, -4325, -1785, -4324, -1720, -4322, -1656, -4321, -1591, -4319, -1526, -4317, -1462, -4316, -1397, -4314];

export const fringe = (cloth: T.Mesh) => {
  const ix = cloth.geometry.index; if (!ix || ix.count !== ALL * 3) return null; cloth.geometry.setDrawRange(0, CLOTH * 3);
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, j = (a: number) => (rnd() - .5) * 2 * a;
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], A = new T.Vector3(), B = new T.Vector3(), N = new T.Vector3(), S = new T.Vector3(), UP = new T.Vector3(0, 1, 0), SIDES = 5;
  /* 一股线：沿着几个点走的细管，越到头越细 */
  const thread = (pts: T.Vector3[], r: number, steps: number) => { const c = new T.CatmullRomCurve3(pts), at = pos.length / 3; for (let i = 0; i <= steps; i += 1) { const t = i / steps; c.getPoint(t, A); c.getTangent(t, B); S.crossVectors(B, UP).normalize(); N.crossVectors(S, B).normalize(); const w = r * (1 - .55 * t ** 3); for (let k = 0; k < SIDES; k += 1) { const a = k / SIDES * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); for (const q of ['x', 'y', 'z'] as const) { nor.push(S[q] * x + N[q] * y); pos.push(A[q] + (S[q] * x + N[q] * y) * w); } if (i < steps) { const a0 = at + i * SIDES + k, a1 = at + i * SIDES + (k + 1) % SIDES; idx.push(a0, a0 + SIDES, a1, a1, a0 + SIDES, a1 + SIDES); } } } };
  /* 结：绕了两道的小团，不是珠子 */
  const knot = (x: number, z: number) => { const at = pos.length / 3, U = 12, W = 8, tw = rnd() * 6; for (let i = 0; i <= W; i += 1) for (let k = 0; k <= U; k += 1) { const a = k / U * Math.PI * 2, b = i / W * Math.PI, rr = 1 + .13 * Math.sin(b * 5 + a + tw), sx = Math.cos(a) * Math.sin(b), sy = Math.sin(a) * Math.sin(b), sz = -Math.cos(b); pos.push(x + sx * .00078 * rr, Y - .0001 + sy * .00066 * rr, z + sz * .00088 * rr); N.set(sx / .78, sy / .66, sz / .88 + .55 * Math.cos(b * 5 + a + tw) * Math.sin(b)).normalize(); nor.push(N.x, N.y, N.z); if (i < W && k < U) { const q = at + i * (U + 1) + k; idx.push(q, q + 1, q + U + 1, q + 1, q + U + 2, q + U + 1); } } };
  const M = KNOTS.length / 2; for (let n = 0; n < M; n += 1) { const x = KNOTS[n * 2] * 1e-4, z = KNOTS[n * 2 + 1] * 1e-4, a = Math.max(n - 1, 0), b = Math.min(n + 1, M - 1), tx = KNOTS[b * 2] - KNOTS[a * 2], tz = KNOTS[b * 2 + 1] - KNOTS[a * 2 + 1], L = Math.hypot(tx, tz), ux = tx / L, uz = tz / L, /* 朝外 */ ox = -uz, oz = ux, lean = j(.0016); knot(x, z);
    const P = (u: number, o: number, y: number) => new T.Vector3(x + ux * u + ox * o, y, z + uz * u + oz * o);
    for (let k = 0; k < 8; k += 1) { const s = (k - 3.5) / 3.5, len = .0118 + j(.0011), sp = s * .0019 + j(.0005) + lean, low = .74032 + (k % 3) * .00022, bow = j(.0007); thread([P(s * .0017, -.0022, Y + .0001), P(s * .0004, -.0007, Y + .0001 + j(.0002)), P(s * .00036, .0007, Y - .0001 + j(.0002)), P(sp * .42 + s * .0004 + bow * .5, len * .34, low + .0002), P(sp * .82 + bow, len * .70, low), P(sp + j(.0005), len, low)], .00021, 9); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); const m = new T.Mesh(g, loose({ color: '#d5d3cc', rough: .9 })); m.frustumCulled = false; return m;
};
