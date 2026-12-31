// 车厢里的一阵风。花、烟、报纸角、窗帘、茶上的热气、她的发梢，全都问这里要风，不各吹各的。
// 风从左边的窗帘进来，往右边的唱机去，走得到才动：先是窗帘，再是她的发梢、烟，花最后点一下头。
// 车钻进隧道、冲出来，车厢里气压一变，风就大一下；你放下手里的东西，也会带起一点。
// 读诗的时候风慢慢停住（hush），烟直上去，窗光不晃；合上报纸，风回来，桌上照那首诗轻轻应一声。
import * as T from 'three';
import { shared } from '../train/cabin';
import { PLACE } from '../train/place';
import { gust } from '../../lib/wind';
import { flowers } from './flowers';

const { clamp, damp } = T.MathUtils;
/** 每秒往右走多远（米） */ const PACE = .85, FROM = -.95, N = 180, HZ = 60;
/** 合上报纸时应哪一声。没写到的，就只是风回来 */
const REPLY: Record<string, 'petal' | 'rain' | 'lamp'> = { houhuayuan: 'petal', caoyuan: 'petal', pipa: 'petal', yujing: 'rain', shushi: 'rain', santoka: 'rain', huoche: 'lamp', zhuiliang: 'lamp', chengtian: 'lamp', dongtian: 'lamp' };
/** 真读了才算读过：在眼前停了这么多秒 */ const READ = 5;

type Paper = { held(): number; piece(): string };
type Book = { s: number; root: T.Object3D };
export type Sit = { t: number; run: number; tun: number; burst: number; spot: string; mx: number; my: number; open: boolean; wind: number; /** 拆开着一封信 */ mail: boolean };

export const breeze = (cab: T.Object3D, bloom: [number, number, number], paper: Paper, novel: Book, calm: boolean) => {
  const past = new Float32Array(N); let head = 0, owe = 0, tun0 = 0, press = 0, was = 0, kick = 0, held0 = 0, s0 = 0, spot0 = 'home', read = 0, wait = -1, reply: 'petal' | 'rain' | 'lamp' | undefined, rain = 0, lamp = 0, hush = 0, linger = 150 + Math.random() * 90, seen = 0;
  /** 手边带起的风：从哪儿、往哪儿、过去多久 */ const puffs: { x: number; z: number; vx: number; vz: number; a: number }[] = [];
  const puff = (x: number, z: number, vx: number, vz: number, late = 0) => { if (calm) return; puffs.push({ x, z, vx, vz, a: -late }); if (puffs.length > 6) puffs.shift(); };
  const at = (x: number, z: number, out: T.Vector2) => { const k = clamp((x - FROM) / PACE * HZ, 0, N - 2), i = Math.floor(k), g = past[(head - i + N) % N] * (1 - k + i) + past[(head - i - 1 + N) % N] * (k - i); out.set(g, g * .22);
    for (const p of puffs) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), a = p.a - d / .9; if (a <= 0) continue; const f = Math.exp(-d * d / .10) * Math.min(1, a * 9) * Math.exp(-a * 3.2); out.x += p.vx * f; out.y += p.vz * f; } return out; };
  const fl = flowers(cab, bloom, at), w = new T.Vector2(), uC = { value: new T.Vector4() };
  /* 窗帘：束着的地方不动，下摆跟着风 */ cab.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh || m.userData.n !== 'curtain') return; const s = m.material as T.ShaderMaterial; s.uniforms.uCw = uC; s.vertexShader = s.vertexShader.replace('void main(){', 'uniform vec4 uCw; void main(){').replace('vP = w.xyz;', '{ float k = smoothstep(1.20, .80, w.y); k *= k; float r = step(0., w.x), q = sin(w.x * 61. + w.z * 23. + uCw.w * 1.7) * .5 + .8; w.x += mix(uCw.x, uCw.y, r) * k * q; w.z += mix(uCw.x, uCw.y, r) * k * .45 * sin(w.x * 47. - uCw.w * 2.3); } vP = w.xyz;'); s.needsUpdate = true; });
  return { root: fl.root, flowers: fl, at, puff, get hush() { return hush; }, /** 雨诗合上以后，窗上多几道雨痕 */ get rain() { return rain; }, /** 夜里的诗合上，灯火低一低再亮 */ get lamp() { return lamp; }, /** 报纸角掀起几成 */ corner: 0, /** 她的小书那儿，风有几成（0–1） */ book: 0, /** 茶上的热气偏多少 */ steam: 0, /** 检查用 */ gale(v: number) { press = v; }, answer(k: 'petal' | 'rain' | 'lamp') { reply = k; wait = 0; },
    frame(dt: number, cam: T.PerspectiveCamera, a: Sit) {
      if (dt <= 0) return; dt = Math.min(dt, .05);
      /* 读着诗：拿稳了一会儿才静，放下就散 */ const held = paper.held(), on = a.spot === 'paper' && held > .9; read = on ? read + dt : read; hush = damp(hush, on && read > .5 ? 1 : a.mail ? .5 : 0, on ? 1.1 : 2.2, dt); shared.uHush.value = hush;
      if (a.spot !== spot0) { /* 刚把手里那件放回去 */ if (spot0 === 'paper') { reply = read > READ ? REPLY[paper.piece()] : undefined; wait = 1.5; read = 0; } else if (spot0 === 'letter') puff(PLACE.letter.x, PLACE.letter.z, .014, -.030, .5); else if (spot0 === 'book') puff(PLACE.book.x, PLACE.book.z, -.030, -.022, .45); if (a.spot === 'paper') read = 0; spot0 = a.spot; }
      /* 报纸走得多快，就带起多大的风 */ { const v = (held - held0) / dt; held0 = held; if (Math.abs(v) > .3 && held > .05 && held < .5 && !puffs.some((p) => p.a < .30)) puff(PLACE.paper.x + .045, PLACE.paper.z - .05, .022, v < 0 ? -.050 : .030); }
      /* 她翻小书的一页，也有一点点 */ { const v = (novel.s - s0) / dt; s0 = novel.s; if (Math.abs(v) > .8 && !puffs.some((p) => p.a < .5)) puff(novel.root.position.x, novel.root.position.z, .006, -.010); }
      for (let i = puffs.length - 1; i >= 0; i -= 1) if ((puffs[i].a += dt) > 2.2) puffs.splice(i, 1);
      /* 底下一直有的那点气流，加上十几秒到一分钟来一阵的风：和全站同一个钟，外面风大时大一些 */ const q = calm ? .35 : 1, dT = (a.tun - tun0) / dt; tun0 = a.tun; press = damp(press, clamp(-dT * .03, -.03, .03) + a.burst * .012, 3, dt); const g = gust() ** 1.6, base = -.0030 + (Math.sin(a.t * .23) + .6 * Math.sin(a.t * .41 + 2)) * .0046 + g * (.014 + .016 * clamp(a.wind, 0, 1)) * (.78 + .22 * Math.sin(a.t * 1.9)), now = (base * q + press * q) * (1 - .93 * hush);
      owe += dt * HZ; while (owe >= 1) { owe -= 1; head = (head + 1) % N; past[head] = now; }
      const j = (a.run / 25) % 1, joint = j < was; was = j; if (joint) kick = 1 - .8 * hush; else kick *= Math.exp(-dt * 6);
      /* 应一声 */ if (wait >= 0) { wait -= dt; if (wait < 0) { if (reply === 'petal') fl.drop(); else if (reply === 'rain') rain = 7; else if (reply === 'lamp') lamp = 1; if (reply !== 'petal') press += .018 * q; reply = undefined; } } rain = rain < .05 ? 0 : damp(rain, 0, .55, dt); lamp = damp(lamp, 0, .9, dt);
      /* 坐久了，趁着一阵风自己落一片 */ if (a.spot === 'home' && a.open && a.tun < .1) { seen += dt; if (seen > linger && g > .35) { fl.drop(); seen = 0; linger = 260 + Math.random() * 200; } }
      at(PLACE.paper.x + .07, PLACE.paper.z - .03, w); this.corner = damp(this.corner, held > 0 ? 0 : clamp((Math.abs(w.x) + Math.abs(w.y) * .6 - .008) / .030, 0, 1), 5, dt); at(novel.root.position.x, novel.root.position.z, w); this.book = clamp(w.length() / .026, 0, 1); at(PLACE.tea.x, PLACE.tea.z, w); this.steam = damp(this.steam, clamp(w.x * 9, -.3, .3), 4, dt);
      { const l = at(-.92, -.69, w).x; uC.value.x = damp(uC.value.x, l * .26, 3, dt); const r = at(.87, -.69, w).x; uC.value.y = damp(uC.value.y, r * .26, 3, dt); uC.value.w = a.t; }
      fl.frame(dt, cam, a, kick, hush);
    } };
};
export type Breeze = ReturnType<typeof breeze>;
