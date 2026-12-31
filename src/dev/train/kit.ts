// 画和手机共用的小件：随机、贴地的影子、拿起放下走的那条路。
import * as T from 'three';
import { seg } from './things';

const lerp = T.MathUtils.lerp;
export const seed = (s: number) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const PEN = '"Homemade Apple", cursive', XING = '"Early Mang", "Zhi Mang Xing", cursive';
/** 纸影：四边都软的一小片 */
export const shade = (w: number, d: number, a: number) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: a } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float uA; void main(){ vec2 q = abs(u - .5) * 2.; gl_FragColor = vec4(.10, .06, .04, smoothstep(1., .45, q.x) * smoothstep(1., .45, q.y) * uA); }' })); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m; };
/** 拿到亮处的纸不许晒成一片白 */
export const CALM = 'c /= max(1., dot(c, vec3(.333)) / max(dot(al, vec3(.333)), .12) * .80 / .84);';

/** 拿起、放下都走同一条路：先顺着自己的方向抽出来，再过去，末了从上方落到位。o 从 0 到 1 */
export const path = (out: T.Vector3, A: T.Vector3, Va: T.Vector3, Vb: T.Vector3, B: T.Vector3, o: number) => { const s1 = seg(o, 0, .42), s2 = seg(o, .20, .84), s3 = seg(o, .62, 1); return out.set(lerp(lerp(A.x, Va.x, s1), lerp(Vb.x, B.x, s3), s2), lerp(lerp(A.y, Va.y, s1), lerp(Vb.y, B.y, s3), s2), lerp(lerp(A.z, Va.z, s1), lerp(Vb.z, B.z, s3), s2)); };

