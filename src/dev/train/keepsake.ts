// 自我介绍留在桌上的两件东西：Bob 的一张画，和一部手机（手机自己在 phone.ts）。
// 画：第一次拆开那封信时跟着信滑出来，夹在信纸后面；读完就靠在灯和花之间，从此留在那里。点一下拿到眼前，再点一下翻面。
import { PLACE } from './place';
import * as T from 'three';
import { loose, shared } from './cabin';
import { TOP, canvas, seg, texOf } from './things';
import { need } from './type';
import { PROJECTS } from '../../data/projects';
import { CALM, PEN, path, seed, shade } from './kit';
import { phone } from './phone';
import { aboard, inTurn } from '../swift/load';

type G = CanvasRenderingContext2D; type Pose = 'in' | 'peek' | 'desk' | 'held';
const V3 = T.Vector3, Q = T.Quaternion, clamp = T.MathUtils.clamp, damp = T.MathUtils.damp, lerp = T.MathUtils.lerp;

/* ---------- 画 ---------- */
const CW = .0656, CH = .0875, PW = 1260, PH = 1680;
const DESK = { p: new V3(PLACE.card.x, TOP + .0465, PLACE.card.z), q: new Q().setFromEuler(new T.Euler(-.12, .16, -.02)) };
const painting = (im: HTMLImageElement) => {
  let R = seed(7); const paper = (g: G) => { g.fillStyle = '#f3ecdd'; g.fillRect(0, 0, PW, PH); for (let i = 0; i < 5200; i += 1) { g.fillStyle = i % 2 ? 'rgba(110,92,64,.035)' : 'rgba(255,255,250,.10)'; g.fillRect(R() * PW, R() * PH, 1 + R() * 9, 1.3); } };
  /* 纸是手撕的边：四边各有一点不齐，透明处由材质剪掉 */ const deckle = (g: G) => { g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.beginPath(); const N = 210, j = (k: number) => 6 + 3.2 * Math.sin(k * .11) + 2.2 * Math.sin(k * .29 + 1) + R() * 2.4; for (let i = 0; i <= N; i += 1) g.lineTo(i / N * PW, j(i)); for (let i = 0; i <= N; i += 1) g.lineTo(PW - j(i + 200), i / N * PH); for (let i = N; i >= 0; i -= 1) g.lineTo(i / N * PW, PH - j(i + 400)); for (let i = N; i >= 0; i -= 1) g.lineTo(j(i + 600), i / N * PH); g.fill(); g.globalCompositeOperation = 'source-over'; };
  const f = canvas(PW, PH), b = canvas(PW / 2, PH / 2), ink = () => { R = seed(7); const g = f.getContext('2d')!; paper(g); g.drawImage(im, 34, 44, PW - 68, PH - 88); deckle(g);
  /* 背面空着，等他自己写：只有铅笔从正面隐隐透过来，和右下角的名字 */ const h = b.getContext('2d')!; h.scale(.5, .5); paper(h); h.save(); h.globalAlpha = .07; h.translate(PW, 0); h.scale(-1, 1); h.drawImage(im, 34, 44, PW - 68, PH - 88); h.restore(); h.fillStyle = 'rgba(43,71,102,.88)'; h.font = `74px ${PEN}`; h.textAlign = 'right'; h.fillText('Bob Lee', PW - 130, PH - 170); h.globalCompositeOperation = 'destination-in'; h.save(); h.translate(PW, 0); h.scale(-1, 1); h.drawImage(f, 0, 0); h.restore(); }, maps = [texOf(f), texOf(b)]; /* 画还没到就先空着，也不往显卡里送白纸 */ if (im.naturalWidth) ink(); else maps.forEach((t) => { t.version = 0; });
  const root = new T.Group(), geo = (back: boolean) => { const q = new T.PlaneGeometry(CW, CH, 14, 20), u = q.attributes.uv; if (back) for (let i = 0; i < u.count; i += 1) u.setX(i, 1 - u.getX(i)); return q; };
  /* 粗纹素描纸：近看有细细的牙 */ const TOOTH = 'float hp = v2(vUv * vec2(520., 690.)) + .5 * v2(vUv * vec2(1100., 1460.)); vec2 gp = vec2(dFdx(hp), dFdy(hp)); float fd = smoothstep(.9, .15, fwidth(vUv.x) * 520.); al *= 1. + (hp - .75) * .10 * fd; n = normalize(n + (gp.x * vec3(1., 0., 0.) + gp.y * vec3(0., 1., 0.)) * .30 * fd);';
  const mats = [loose({ air: true, map: maps[0], rough: .95, side: T.FrontSide, alb: TOOTH, frag: CALM }), loose({ air: true, map: maps[1], rough: .95, side: T.BackSide, alb: TOOTH, frag: CALM })], F = new T.Mesh(geo(false), mats[0]), B = new T.Mesh(geo(true), mats[1]); root.add(F, B); root.visible = false; [F, B].forEach((m) => { m.frustumCulled = false; });
  /** 纸会弯：平时两边微微翘，动得快时上下往后兜 */ const rest = (F.geometry.attributes.position.array as Float32Array).slice(); let was = 9; const bend = (v: number) => { if (Math.abs(v - was) < 2e-4) return; was = v; [F, B].forEach((m, k) => { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 1) { const x = rest[i * 3] / CW * 2, y = rest[i * 3 + 1] / CH * 2; p.setZ(i, .0019 * x * x + .0007 * Math.sin(x * 2.1 + y * 1.6) - v * (y * y * .9 + y * .35) - (k ? .00025 : 0)); } p.needsUpdate = true; m.geometry.computeVertexNormals(); }); }; bend(0);
  return { root, mats, hit: [F, B], bend, ink() { ink(); maps.forEach((t) => { t.needsUpdate = true; }); } };
};

const load = (i: HTMLImageElement, src: string) => new Promise<HTMLImageElement>((ok, no) => { i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** env：信封此刻在哪，画从那里滑出来 */
export const keepsake = async (src: string, wall: string, le: { env(i: number): T.Object3D; opened(i: number): number; selected(): number }) => {
  const words = PROJECTS.map((p) => p.line + p.honor).join('') + '翻到书里那一页', im = new Image(), wp = new Image(), stills = PROJECTS.map(() => new Image()), /** 画已经在桌上的人，一坐下就看得见它，先来；没见过的晚些不要紧 */ seen = (() => { try { return !!(JSON.parse(localStorage.getItem('oasis_train') ?? '{}') as { card?: boolean }).card; } catch { return true; } })(); await Promise.all([seen ? load(im, src) : null, Promise.race([Promise.all([need('song', words), document.fonts.load(`40px ${PEN}`, 'Bob Lee'), document.fonts.load('40px "EB Garamond"', 'AdaptiqAthenaAkeso0123456789.–:')]).catch(() => null), new Promise((k) => setTimeout(k, 4000))])]);
  const root = new T.Group(), pic = painting(im), on = { keep: () => {}, sound: (n: 'slide' | 'flip' | 'set') => { void n; } }, out = new V3(), ph = phone(stills, wp), sh = shade(.085, .035, 0); sh.position.set(-.258, TOP + .0034, -.698); root.add(pic.root, ph.root, sh);
  /* 手机里的图、信里夹着的画：坐下来时都看不见，等沉的下完了再来 */ void aboard.then(async () => { await Promise.all([load(wp, wall), ...stills.map((im1, i) => load(im1, PROJECTS[i].still))]).then(() => ph.arrive()).catch(() => undefined); if (!seen) await load(im, src).then(() => inTurn(() => pic.ink())).catch(() => undefined); });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ray = new T.Raycaster(), a = new V3(), b = new V3(), va = new V3(), vb = new V3(), q0 = new Q(), q1 = new Q(), eu = new T.Euler(), from = new V3(), fq = new Q(), fu = new V3(), Y = new V3(0, 1, 0), X = new V3(1, 0, 0);
  let pose: Pose = 'in', /** 刚从信里出来：从信纸背后开始 */ born = false, u = 1, kept = false, fresh = false, face = 0, turn = 0, spin = 0, nod = 0;
  const go = (p: Pose) => { if (p === pose) return; if (pose === 'in') born = true; else { from.copy(pic.root.position); fq.copy(pic.root.quaternion); fu.set(0, pose === 'desk' ? .030 : .012, pose === 'desk' ? .035 : 0); } if (p !== 'held') face = 0; pose = p; u = calm ? 1 : 0; on.sound('slide'); };
  return {
    root, on, focus: out, phone: ph,
    /** 本机记得的：画已经在桌上了 */ restore(k: boolean) { if (k) { kept = true; pose = 'desk'; u = 1; pic.root.position.copy(DESK.p); pic.root.quaternion.copy(DESK.q); } },
    kept: () => kept, flip() { face += 1; on.sound('flip'); },
    onCard(r: T.Ray) { if (!kept) return false; ray.ray.copy(r); return ray.intersectObjects(pic.hit, false).length > 0; },
    /** 画露在茶杯上面的那部分：点它就是点画，不算点茶 */ over(r: T.Ray) { if (!kept || pose !== 'desk') return false; ray.ray.copy(r); const h = ray.intersectObjects(pic.hit, false)[0]; return !!h && h.point.y > TOP + .026; },
    frame(dt: number, cam: T.PerspectiveCamera, t: number, at: string, hov: { card: boolean; phone: boolean }, mx: number, my: number) {
      const asp = cam.aspect, wide = asp > 1.05, tan = Math.tan(cam.fov * Math.PI / 360), dim = clamp(shared.uLamp.value.r, 0, 1);
      /* ---- 画 ---- */ if (!kept && le.selected() === 0 && le.opened(0) >= .985) { kept = fresh = true; go('peek'); on.keep(); } if (fresh && (le.selected() !== 0 || at !== 'letter')) fresh = false; if (kept) go(at === 'card' ? 'held' : fresh ? 'peek' : 'desk'); nod = damp(nod, hov.card ? 1 : 0, 8, dt);
      const pr = pic.root; pr.visible = kept; if (kept) { u = Math.min(1, u + dt / (pose === 'held' ? 1.15 : pose === 'peek' ? 1.5 : 1.45)); const rot = seg(u, .12, .92), hold = pose === 'held';
        if (pose === 'desk') { a.copy(DESK.p); q0.copy(DESK.q); vb.copy(a); vb.x += .055; vb.y += .105; vb.z += .100; } else { const H = hold ? CH : .198, W = hold ? CW : .136, d = hold ? (wide ? CH / (.80 * 2 * tan) : Math.max(CH / (.70 * 2 * tan), CW / (.84 * 2 * tan * asp))) : wide ? H / (.80 * 2 * tan) : Math.max(H / (.575 * 2 * tan), W / (.88 * 2 * tan * asp)), vh = d * 2 * tan, vw = vh * asp; if (hold) { a.set(wide ? vw * .06 : 0, vh * (wide ? .01 : .04) + Math.sin(t * .8) * .0003, -d); q0.setFromEuler(eu.set(-.03 + Math.sin(t * .7) * .008 + my * .05, Math.sin(t * .5) * .012 + mx * .07, wide ? -.010 : 0)); vb.copy(a); vb.y -= vh * .05; vb.z -= d * .10; } else { if (born) { /* 夹在信纸和信封之间，平着抽出来：不穿信纸，也不穿信封 */ born = false; from.set(wide ? vw * .165 - .012 : -.012, wide ? -vh * .5 + .076 : vh * .163 - .040, -d - .010).applyMatrix4(cam.matrixWorld); fq.copy(cam.quaternion).multiply(q1.setFromEuler(eu.set(-.05, .02, .02))); fu.set(wide ? -.030 : 0, wide ? 0 : -.030, 0).applyQuaternion(fq); } a.set(wide ? vw * .165 - W / 2 - .020 - nod * .014 : -.026, wide ? -vh * .5 + .070 + nod * .006 : vh * .163 - H / 2 - .012, -d - .010); q0.setFromEuler(eu.set(-.05, .05, (wide ? .13 : .07) + nod * .05)); vb.copy(a); vb.x -= .012; vb.y -= .006; } a.applyMatrix4(cam.matrixWorld); vb.applyMatrix4(cam.matrixWorld); q0.premultiply(cam.quaternion); }
        /* 翻面：手腕一转，略过一点再回来 */ const goal = hold ? face * Math.PI : Math.round(turn / Math.PI / 2) * Math.PI * 2; if (calm) { turn = goal; spin = 0; } else { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i += 1) { spin += ((goal - turn) * 62 - spin * 11.6) * h; turn += spin * h; } } if (hold) out.copy(a);
        va.copy(from).add(fu); path(pr.position, from, va, vb, a, u); pr.quaternion.copy(fq).slerp(q0, rot); const mid = Math.sin(Math.PI * clamp(u * 1.05, 0, 1)); if (u < 1) pr.quaternion.multiply(q1.setFromAxisAngle(X, -mid * (pose === 'peek' ? .02 : .16))); if (Math.abs(turn) > 1e-4 && hold) { pr.quaternion.multiply(q1.setFromAxisAngle(Y, turn)); pr.position.addScaledVector(b.set(0, 0, 1).applyQuaternion(cam.quaternion), -Math.abs(Math.sin(turn)) * .006); } if (u >= 1 && pose === 'desk') pr.quaternion.multiply(q1.setFromAxisAngle(X, nod * .10));
        pic.bend(mid * (pose === 'peek' ? .0008 : .0034) + clamp(Math.abs(spin) * .00042, 0, .0040)); const k = hold ? rot : pose === 'peek' ? .8 * rot : 1 - rot, l = lerp(lerp(1.45, 1.2, dim), 2.05 + dim * .9, k); pic.mats.forEach((m) => { m.uniforms.uLift.value = l; }); (sh.material as T.ShaderMaterial).uniforms.uA.value = .45 * clamp(1 - pr.position.distanceTo(DESK.p) * 22, 0, 1); }
      /* ---- 手机 ---- */ ph.frame(dt, t, at, hov.phone);
    },
    dispose() { ph.dispose(); },
  };
};
