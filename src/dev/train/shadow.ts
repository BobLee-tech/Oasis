// 手离开了，影子也得跟着走。桌上原来那只手的影子是烘死在光照图里的：
// 她的右手一挪开，就换成另一份没有手的烘图；手到了哪儿，再按同样的四种光现投一片软影。
import * as T from 'three';
import { shared } from './cabin';

/** 六节：左小臂、左手、右小臂、右手，端起来的茶杯，和她拿起来的小书。a.w 粗细，b.w 分量（手在原处时是 0，用烘好的那份） */
const seg = Array.from({ length: 6 }, () => [new T.Vector4(), new T.Vector4()] as const);
const arm = { uArmA: { value: seg.map((s) => s[0]) }, uArmB: { value: seg.map((s) => s[1]) }, uGone: shared.uGone, uBareT: { value: null as T.Texture | null } };
export const bareTable = (t: T.Texture) => { arm.uBareT.value = t; };

const CAST = /* glsl */ `uniform vec4 uArmA[6], uArmB[6];
/* 从 p 往光的方向走，离这一节最近时有多远 */ float past(vec3 p, vec3 d, vec3 a, vec3 b){ vec3 u = b - a, w = p - a; float B = dot(d, u), C = dot(u, u), D = dot(d, w), E = dot(u, w), k = C - B * B, s = clamp(k < 1e-6 ? 0. : (E - B * D) / k, 0., 1.), t = max(dot(a + u * s - p, d), 0.); return length(p + d * t - a - u * s); }
float hides(float d, float r, float soft){ return smoothstep(r + soft, r - soft * .6, d); }
vec4 under(vec3 p){ vec4 k = vec4(1.); vec3 l = uLampP - p; for (int i = 0; i < 6; i++) { float w = uArmB[i].w, r = uArmA[i].w; if (w < .01) continue; vec3 a = uArmA[i].xyz, b = uArmB[i].xyz, u = b - a; float n = length(p - a - u * clamp(dot(p - a, u) / dot(u, u), 0., 1.));
  k *= 1. - w * vec4(.62 * smoothstep(r * 3.4, r * .9, n), .86 * hides(past(p, normalize(vec3(.42, .74, -1.)), a, b), r, .006), .86 * hides(past(p, normalize(vec3(.62, .37, -1.)), a, b), r, .008), .74 * hides(past(p, normalize(l), a, b), r, .014)); } return k; }
`;
/* 没有右手的桌面另烘了一份（blender/bare.py），手离开几成就换几成 */
const HEAL = 'uniform sampler2D uBareT; ';
const done = new WeakSet<T.Material>(); const patch = (m: T.ShaderMaterial, from: string, to: string, add: string) => { if (done.has(m) || !m.fragmentShader?.includes(from)) return; done.add(m); /* 几样东西共用一份材质，只改一次 */ m.fragmentShader = m.fragmentShader.replace('void main(){', `${add}void main(){`).replace(from, to); Object.assign(m.uniforms, arm); m.needsUpdate = true; };
/** 桌面与桌布：有烘图的 */ export const onTable = (m: T.Material, baked: boolean) => patch(m as T.ShaderMaterial, 'l *= l * 4.;', `${baked ? 'l = mix(l, texture2D(uBareT, vUv), uGone); ' : ''}l *= l * 4.; l *= under(vP);`, CAST + (baked ? HEAL : ''));
/** 信这类现算光的 */ export const onLoose = (o: T.Object3D) => o.traverse((x) => { const m = (x as T.Mesh).material; (Array.isArray(m) ? m : m ? [m] : []).forEach((q) => patch(q as T.ShaderMaterial, 'li = lead(vP, li);', '{ vec4 k = under(vP); li *= mix(k.r, k.a, clamp(uLamp.r * .7, 0., 1.)) * mix(1., min(k.g, k.b), .35 * clamp(1. - uLamp.r, 0., 1.)); } li = lead(vP, li);', CAST)); });
const p = new T.Vector3();
/** 每帧：骨头在哪，影子就在哪 */
export const cast = (bones: Record<string, T.Object3D>, away: [number, number], cup?: T.Object3D, book?: { root: T.Object3D; high: number }) => { if (book) { const h = T.MathUtils.smoothstep(book.high, .02, .07); book.root.localToWorld(p.set(.034, .040, .006)); seg[5][0].set(p.x, p.y, p.z, .046); book.root.localToWorld(p.set(.034, .108, .006)); seg[5][1].set(p.x, p.y, p.z, h); } if (cup) { cup.localToWorld(p.set(0, .040, 0)); seg[4][0].set(p.x, p.y, p.z, .036); const h = T.MathUtils.smoothstep(p.y, .785, .83); cup.localToWorld(p.set(0, .046, 0)); seg[4][1].set(p.x, p.y, p.z, h); } (['L', 'R'] as const).forEach((s, i) => { const put = (k: number, a: string, b: string, r: number) => { bones[`J_Bip_${s}_${a}`].getWorldPosition(p); seg[k][0].set(p.x, p.y, p.z, r); bones[`J_Bip_${s}_${b}`].getWorldPosition(p); seg[k][1].set(p.x, p.y, p.z, away[i]); }; put(i * 2, 'LowerArm', 'Hand', .034); put(i * 2 + 1, 'Hand', 'Middle3', .021); }); arm.uGone.value = away[1]; };
