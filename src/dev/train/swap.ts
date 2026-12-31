// 换一张唱片。两只手的活：一只手送走旧的，另一只手已经拿着新的在旁边等。
// 唱臂抬起收回；旧碟离开转盘，封套侧过来，开口朝着唱机，碟滑进去，竖直插回箱里；新封套接上同一个位置，侧过来一倾，碟自己滑出来，放平，慢慢落稳；转盘带起它，针落，出声。
// 只管时刻与位置，不碰材质。每个动作都在上一个还没停的时候就起步，整段没有一处是全停的。同一张专辑里换歌不用换碟，只是把针抬起来挪到另一道槽。
import * as T from 'three';

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp;
/** 起步与收尾都缓。a 到 b 是秒 */
const s5 = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
/** 快起慢收：往下放的时候，越近越轻 */
const soft = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a), 0, 1); return (1 - (1 - t) ** 3.2) * T.MathUtils.smoothstep(t, 0, .45); };
/** 封套侧过来交接的地方；新的那张在旁边等的地方；ROLL 是侧多少，开口（封套的上沿）朝着唱机 */
const HAND = V(.384, .962, -.440), WAIT = V(.596, .950, -.455), EYE = V(.23, 1.30, .20), ROLL = 1.24, FAR = .44;
const facing = (p: T.Vector3, roll: number) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(EYE, p, V(0, 1, 0))).multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), roll));
const FACE = facing(HAND, 0), STAND = FACE.clone().multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2)), MOUTH = V(-Math.sin(ROLL), Math.cos(ROLL), 0).applyQuaternion(FACE);
/** 碟落稳的时刻；唱臂什么时候开始往下走 */
export const LAND = 3.24, ARM = 2.98;
export interface Pose { p: T.Vector3; q: T.Quaternion }
/** 封套：离开原处多远（0 在箱里或墙上，1 在手上），手上的位置；back：已经在往回放 */
export interface Held extends Pose { k: number; out: number; back: boolean }
/** 手上那张封套此刻的位置。交接时顺着碟的方向让一让：碟往里进，封套往前迎；碟往外出，封套往后撤 */
const oldHand = (t: number): Pose => { const g = s5(t, .96, 1.56); return { p: HAND.clone().addScaledVector(MOUTH, .030 * (g - .5)), q: facing(HAND, ROLL * (1 - .55 * s5(t, 1.46, 2.0))) }; };
const newHand = (t: number): Pose => { const g = s5(t, 1.12, 1.88), y = s5(t, 1.88, 2.50); return { p: WAIT.clone().lerp(HAND, g).add(V(0, -Math.sin(Math.PI * g) * .018, Math.sin(Math.PI * g) * .030)).addScaledVector(MOUTH, .018 * g - .062 * y), q: facing(HAND, -.07 + (ROLL + .07) * s5(t, 1.20, 1.90) - ROLL * .8 * s5(t, 2.34, 3.0)) }; };
export const sleeves = (t: number, from: number, to: number): Held[] => { const o: Held[] = []; if (from >= 0) o.push({ k: from, out: s5(t, .06, .86) * (1 - s5(t, 1.50, 2.44)), back: t > 1.2, ...oldHand(t) }); if (to >= 0) o.push({ k: to, out: s5(t, 0, 1.06) * (1 - s5(t, 2.40, 3.42)), back: t > 2, ...newHand(t) }); return o; };
/** 碟：up 离转盘多高，w 从转盘那边（0）到封套口（1），d 离封套正中多远。位置永远从封套此刻的位置推出来，所以进出都对得准 */
const at = (up: number, w: number, d: number, h: Pose, flat: Pose, spin: number): Pose => { const b = h.p.clone().addScaledVector(MOUTH, d), p = flat.p.clone().add(V(0, .076 * up, .062 * up)).lerp(b, w).add(V(0, Math.sin(Math.PI * w) * -.004, Math.sin(Math.PI * w) * .078)); const q = flat.q.clone().slerp(STAND, w); /* 离手、落下时近手的一边先高一点 */ q.premultiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.sin(Math.PI * up) * .085 * (1 - w))); return { p, q: q.multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), spin)) }; };
/** flat 是它平放在转盘上的样子（世界坐标，不含转角） */
export const oldDisc = (t: number, flat: Pose, spin: number) => (t > 1.60 ? null : at(s5(t, .30, .86), s5(t, .50, 1.14), FAR * (1 - s5(t, .74, 1.58)), oldHand(t), flat, spin));
export const newDisc = (t: number, flat: Pose, spin: number) => (t < 1.90 ? null : at(1 - soft(t, 2.56, LAND), 1 - s5(t, 2.29, 2.96), FAR * s5(t, 1.90, 2.68), newHand(t), flat, spin + (LAND - Math.min(t, LAND)) * .5));
