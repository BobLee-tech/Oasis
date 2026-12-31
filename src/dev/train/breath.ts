// 窗上的气：按住呵出一片雾，手指划过就透出外面的光；十几秒里雾从边上往回缩，字跟着一起没了。什么也不存。
// 两张浮点的小图：b 是雾有多厚，w 是手指划开了多少。浮点按时间直接减，不会像反复叠透明那样留下残影。
import * as T from 'three';
const W = 1024, H = 550, clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const breath = () => {
  const b = new Float32Array(W * H), w = new Float32Array(W * H), px = new Uint8Array(W * H * 2), tex = new T.DataTexture(px, W, H, T.RGFormat); tex.minFilter = tex.magFilter = T.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  let live = false, acc = 0, dirty = false; const box = [W, H, 0, 0], grow = (x0: number, y0: number, x1: number, y1: number) => { box[0] = Math.min(box[0], x0); box[1] = Math.min(box[1], y0); box[2] = Math.max(box[2], x1); box[3] = Math.max(box[3], y1); };
  const each = (x: number, y: number, r: number, f: (i: number, d: number) => void) => { const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(W - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(H - 1, Math.ceil(y + r)); if (x1 < x0 || y1 < y0) return; grow(x0, y0, x1, y1); live = dirty = true; for (let j = y0; j <= y1; j += 1) for (let i = x0; i <= x1; i += 1) { const d = Math.hypot(i - x, j - y); if (d < r) { const k = j * W + i; f(k, d / r); px[k * 2] = w[k] * 255; px[k * 2 + 1] = clamp(b[k]) * 255; } } };
  return {
    tex,
    /** 呵气：u v 是玻璃上的位置（0–1，v 向上），r 是半径，k 是这一下有多少。已经写下的字会被新的雾盖住 */
    puff(u: number, v: number, r: number, k: number) { each(u * W, v * H, r, (i, d) => { const a = (1 - d * d) ** 2 * k; b[i] = Math.min(1.25, b[i] + a); w[i] = Math.max(0, w[i] - a * .9); }); },
    /** 手指从上一点划到这一点，中间补满 */
    draw(u0: number, v0: number, u1: number, v1: number, r: number) { const n = Math.max(1, Math.ceil(Math.hypot((u1 - u0) * W, (v1 - v0) * H) / 2)); for (let q = 0; q <= n; q += 1) { const t = q / n; each((u0 + (u1 - u0) * t) * W, (v0 + (v1 - v0) * t) * H, r, (i, d) => { w[i] = Math.max(w[i], 1 - d); }); } },
    /** 这一点有没有雾 */ at: (u: number, v: number) => b[Math.max(0, Math.min(W * H - 1, Math.floor(v * H) * W + Math.floor(u * W)))] ?? 0,
    frame(dt: number) {
      acc += dt; if (live && acc > .05) { const d = acc / 15, e = acc / 26; let any = false; for (let j = box[1]; j <= box[3]; j += 1) for (let i = box[0]; i <= box[2]; i += 1) { const k = j * W + i; if (!b[k] && !w[k]) continue; b[k] = Math.max(0, b[k] - d); w[k] = Math.max(0, w[k] - e); if (b[k] || w[k]) any = true; px[k * 2] = w[k] * 255; px[k * 2 + 1] = clamp(b[k]) * 255; } dirty = true; acc = 0; if (!any) { live = false; box[0] = W; box[1] = H; box[2] = box[3] = 0; } } else if (!live) acc = 0;
      if (dirty) { tex.needsUpdate = true; dirty = false; }
    },
  };
};
