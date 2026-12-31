// 不放歌，窗外是悉尼此刻：季节、时辰、天气都是真的（sydney.ts）。歌一响，车进隧道，出来就到了那首歌的时辰和地方
//（哪首去哪儿见 trips.ts，路上怎么走见 ride.ts）；停了一会儿没再放，再过一个隧道回到悉尼。
// 歌的情绪不另造一套，直接用全站的曲目心境（lib/trackMood）。只写 land.ts 的 uniform 和 window.train.st，不碰车厢代码。
import { Color } from 'three';
import { getEnergy, getPlaybackTime, getPlayerSnapshot, sampleEnergy } from '../../hooks/useSoundscape';
import { moodNow, resolveTrackMood, segmentAt, type Feel, type ResolvedTrackMood } from '../../lib/trackMood';
import { own } from './land';
import { cue } from './fire';
import { look, lookOf } from './looks';
import { fetchWay } from './ways';
import { HOUR, SKIES } from './trips';
import { barAt, nowAt, planOf, readyScore, type Now, type Plan, type Stop } from './ride';
import type { World } from '../train/world';
import { clock, riseSet, seasonHere, toSky, watchSky, type Sky } from './sydney';

// 每种情绪在水里的三段颜色：深处（正对着你）、中段、近天边
const HUE: Record<Feel, [string, string, string]> = {
  tender: ['#7fa8ee', '#f0b4d2', '#ffe2da'], nostalgic: ['#5d76bd', '#ea9d86', '#ffd592'], sad: ['#2c4a80', '#6a90ba', '#bccfe2'], peaceful: ['#3f97c8', '#9adbd8', '#e4f7ee'], joyful: ['#1487ea', '#5fd3f2', '#fff0b0'],
  tense: ['#262e5c', '#605f98', '#cfa2b8'], wonder: ['#3343b8', '#9484ea', '#ffc9ea'], power: ['#1f52b4', '#f07a52', '#ffcb66'], transcendence: ['#0f1c58', '#3f52a8', '#aab0ea'], defiant: ['#28336a', '#b0607c', '#f79a6a'],
};
const layers = new Map<string, ResolvedTrackMood>();
export const ready = import('../../lib/trackMoodData').then((m) => { for (const [id, l] of Object.entries(m.trackMoodLayers())) layers.set(id, resolveTrackMood(l)); });
/** 歌的底色：只在水里淡淡染一层，不抢天光 */
const hueOf = (m: ResolvedTrackMood, ms: number, night: number) => { const f = moodNow(m, segmentAt(m.segments, ms)).feels, sum = Object.values(f).reduce((a, x) => a + x * x, 0) || 1; return [0, 1, 2].map((k) => { const c = new Color(0, 0, 0); for (const [n, x] of Object.entries(f)) c.add(new Color(HUE[n as Feel][k]).multiplyScalar(x * x / sum)); return c.multiplyScalar([.80, .84, .94][k] * (1 - night * .62)); }); };
/** 天上的云：a 定从哪种开始、往哪种变，f 是走到了几成 */
const cast = (names: string[], a: number, f: number) => { const n = names.length, i = Math.floor(a * 97) % n, A = SKIES[names[i]], B = SKIES[names[(i + 1) % n]], e = Math.min(1, Math.max(0, (f - .15) / .7)); own.uSky.value.set(...([0, 1, 2, 3].map((k) => A[k] + (B[k] - A[k]) * e) as [number, number, number, number])); own.uKind.value = A[4]; };
export const planFor = (id: string): Plan | null => { const m = layers.get(id); return m ? planOf(id, m) : null; };
/** 歌里的雾只到薄雾为止：连天气的雾一起不过这个数，远山和水岸一直看得见（着色器过了 .55 才起浓雾）。真的大雾天、安静的歌在最后一次副歌前那几秒不受它管 */
const THIN = .50; let air = 0;
/** 眼前的地势（山多高、是田是海）：歌换到下一处时不在眼前变，等山坡或隧道把窗挡住的那一下才换 */
let ground: Stop | null = null; const same = (a: Stop, b: Stop) => Math.abs(a.mt - b.mt) + Math.abs(a.sea - b.sea) + Math.abs(a.bar - b.bar) < .02;
/** 把这一刻写进着色器。j：颜色跟过去的快慢，1 是直接摆好 */
export const put = (id: string, t: number, night: number, j = 1): Now | null => {
  const m = layers.get(id), p = planFor(id); if (!m || !p) return null; const n = nowAt(p, t), h = hueOf(m, t * 1000, night), w = n.word, e = n.edge, mix = (k: Exclude<keyof Stop, 'name'>) => n.from[k] + (n.to[k] - n.from[k]) * e, v = (k: keyof typeof w) => w[k] ?? 0;
  own.uZ2.value.lerp(h[0], j); own.uM2.value.lerp(h[1], j); own.uH2.value.lerp(h[2], j); { const g = ground ?? n.to; own.uPn.value.set(g.mt, g.sea, 0, g.bar); own.uPa.value.copy(own.uPn.value); own.uEdge.value = 1; } own.uVeil.value = Math.max(Math.min(mix('fog') * (p.trip.hour === 'rain' ? .30 : .8), Math.max(0, THIN - air)), n.veil);
  const nt = own.uSelf.value, trip = p.trip; own.uTone.value.set(...trip.tone); look.now = lookOf(id); cast(trip.skies, hash(id), t / Math.max(p.end, 60)); own.uWay.value = trip.way; own.uPn.value.x = own.uPn.value.x * (trip.stops ? 1 : 0) + (trip.stops ? 0 : trip.mt); own.uPk.value += (n.chorus - own.uPk.value) * (j === 1 ? 1 : 1 - Math.exp(-(j / 1.1) * .9));
  own.uFx.value.set(nt * Math.max(v('star'), trip.moon ? .35 : 0), nt * Math.max(v('moon'), trip.moon ?? 0), Math.max(v('flower'), v('snow')), v('rain')); const y = own.uFy.value; y.x = Math.min(1.2, mix('wind') * .8 + v('wind') * .9 + v('sea') * .4); y.y = Math.min(1, mix('glit') * .8 + v('light') * .7 + v('sea') * .3); y.w = mix('calm') * (1 - Math.max(v('wind'), v('sea') * .6));
  const cho = p.stops.findLast((x) => x.chorus > 0 && x.t <= t + 3); cue(nt > .5 && (trip.hanabi || (w.hanabi ?? 0) > 0) ? id : null, p, t); own.uFest.value = trip.hanabi ? 1 : 0; own.uEv.value.set(trip.way && cho ? t - cho.t + 3 : n.since.hanabi ?? 0, Math.max(trip.hanabi ? 1 : 0, nt * v('hanabi')), v('snow') > v('flower') ? 1 : 0, v('lamp')); { const s = n.since.bird ?? 0; own.uBird.value.set(-46 + s * 13 - 112 * Math.exp(-Math.max(s + .4, 0) * .62), /* 从窗的左边外头飞进来 */ v('bird')); } own.uBar.value.x = barAt(p, t) % 1; own.uBar.value.y = 17 * p.gap; return n; };
/** 直接摆好（比对用） */
export const set = (id: string | null, night: number, sec = 60) => { ground = null; if (id) air = airOf(planFor(id)!)[3]; const n = id ? put(id, sec, night) : null; own.uRide.value = own.uBar.value.z = n ? 1 : 0; own.uSong.value = n ? .10 + n.chorus * .14 : 0; if (!n) { cue(null, null, 0); own.uFest.value = 0; look.now = 'clear'; own.uWay.value = 0; own.uPk.value = 0; own.uSelf.value = 0; own.uVeil.value = 0; own.uFx.value.set(0, 0, 0, 0); own.uFy.value.set(0, 0, 0, 0); own.uEv.value.set(0, 0, 0, 0); own.uBird.value.y = 0; } return n; };
/** 歌里的天气：[云, 雨, 雪, 雾, 玻璃上的水] */
export const airOf = ({ trip }: Plan): number[] => trip.hour === 'rain' ? [.80, .70, 0, .16, .9] : trip.snow ? [.42, 0, .85, .10, 0] : trip.name === 'machi' ? [.40, 0, 0, .04, 0] : trip.name === 'mizuta' && trip.hour === 'dawn' ? [.28, 0, 0, .30, 0] : [trip.hour === 'night' ? .12 : .22, 0, 0, .05, 0];
/** 歌里的钟点：跟着歌走，最后一次副歌前后走到头 */
export const hourAt = ({ trip, stops, end }: Plan, t: number) => { const [a, b] = trip.name === 'mizuta' && trip.hour === 'rain' ? [.26, .40] : trip.snow && trip.hour === 'day' ? [.838, .905] : HOUR[trip.hour], top = stops.findLast((x) => x.chorus > 0)?.t ?? end * .7, f = t < top ? .82 * t / Math.max(top, 1) : .82 + .18 * Math.min(1, (t - top) / Math.max(20, end - top)); return a + (b - a) * f; };
const YEAR: Partial<Record<Plan['trip']['name'], string>> = { hana: 'spring', susuki: 'autumn', yuki: 'winter' };
const hash = (id: string) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 9973; };
const SE = ['spring', 'summer', 'autumn', 'winter'];
/** 季节：悉尼的。name 只给比对用 */
export const season = (name?: string | null) => { let k = SE.indexOf(name ?? ''); if (k < 0) k = SE.indexOf(seasonHere()); own.uSe.value.set(+(k === 0), +(k === 1), +(k === 2), +(k === 3)); own.uTone.value.set(1, 1, 1, 1); /* 悉尼的天：每天、每个时段换一种 */ { const h = Date.now() / 36e5; cast(['fair', 'wisp', 'scale', 'tower', 'sheet'], (Math.floor(h / 5) * .618) % 1, (h / 5) % 1); } return SE[k]; };
// 钟点 → 走到哪儿
const DAY: [number, number][] = [[0, 1], [4.6, 1], [5.2, 0], [8, .2], [11, .42], [14, .56], [16.5, .68], [18.8, .78], [20, .87], [21.5, 1], [24, 1]];
export const todOf = (h: number) => { for (let i = 1; i < DAY.length; i += 1) if (h <= DAY[i][0]) { const [a, x] = DAY[i - 1], [b, y] = DAY[i]; return a === 4.6 ? (h < 4.9 ? 1 : 0) : x + (y - x) * (h - a) / (b - a); } return 1; };

/** 按当天的日出日落校过的钟点：冬天五点天黑，窗外也五点天黑（上面那张表是照日出 5.7、日落 20.1 写的） */
export const warp = (h: number, [a, b] = riseSet()) => (h < a ? h * 5.7 / a : h < b ? 5.7 + (h - a) * 14.4 / (b - a) : 20.1 + (h - b) * 3.9 / (24 - b));

let rowNow: () => number[] | null = () => null;
/** world.ts 取天气那一行问它：[云, 雨, 雪, 雾, 玻璃上的水]；给 null 就用原来那张表 */
export const skyRow = () => rowNow();
/** 接上车厢：调一次就好，返回的函数用来拆掉。季节、时辰、天气、歌都从这里喂进去 */
export const attach = (w: World) => { let off = false, unsky = () => {}; void (async () => {
  await ready; await readyScore; if (off) return; const q = new URLSearchParams(location.search); season(q.get('season')); const hour = () => warp(q.has('hour') ? +q.get('hour')! : clock().hour), st = w.st, wx = q.get('wx'); st.auto = false; st.todTo = todOf(hour()); st.tod = st.todTo; if (wx) st.weather = wx as typeof st.weather;
  // 悉尼的天：人点过窗换了天气就由着他，一分半后回到此刻。问不到天气就用原来的「雨后」
  let real: Sky | null = null, asIs = st.weather, picked = -1e9; const code = q.get('code');
  // 刚打开就读到了，直接摆好（本机存着读数时 watchSky 会当场回调，所以要先于它定义），不从别的天气慢慢变过来
  const settle = (r: Sky) => { if (performance.now() > 9000) return; st.cloud = r.cloud; st.wet = r.wet; st.snow = r.snow; st.fog = r.fog; st.glass = r.glass; st.pud = r.glass > 0 ? 1 : 0; own.uWi.value = r.wind; };
  if (code) real = toSky({ code: +code, cover: +(q.get('cover') ?? 60), rain: +(q.get('rain') ?? 0), before: +(q.get('before') ?? 0), wind: +(q.get('wind') ?? 12), temp: null }); else if (!wx) unsky = watchSky((x) => { const jump = !real && x; real = x; if (jump) settle(x); });
  const live = () => (real && performance.now() - picked > 90000 ? real : null), row = (): number[] | null => { if (scene && performance.now() - picked > 90000) return airOf(scene); const r = live(); return r && [r.cloud, r.wet, r.snow, r.fog, r.glass]; };
  if (real) settle(real);
  let scene: Plan | null = null, stage = '', going = -1, loaded = '', quiet = 0, lift = 0; // 台上是哪首歌的风景；正在过隧道的第几秒
  let mine = st.todTo, touched = 0, ok = false, last = performance.now(), id = '', front = 0, head = 0;
  const step = (t: number) => { if (off) return; requestAnimationFrame(step); air = st.fog; if ((window as unknown as { HOLD?: boolean }).HOLD) return; const dt = Math.min(.05, (t - last) / 1000); last = t; tick(dt, t); };
  const tick = (dt: number, t: number) => {
    // 现实的钟：人拖过窗就由着他，松手一分半后慢慢坐回此刻
    if (Math.abs(st.todTo - mine) > 1e-4) { touched = t; mine = st.todTo; } if (!touched || t - touched > 90000) { const to = scene ? hourAt(scene, head) : todOf(hour()); mine += (to - mine) * (touched ? 1 - Math.exp(-dt * .25) : 1); st.todTo = mine; }
    if (st.weather !== asIs) { asIs = st.weather; picked = performance.now(); } own.uWi.value += ((live()?.wind ?? .1) - own.uWi.value) * (1 - Math.exp(-dt * .5));
    const s = getPlayerSnapshot(), T = getPlaybackTime(), on = s.isPlaying && !!planFor(s.track.id), to = (a: number, b: number, r: number) => a + (b - a) * (1 - Math.exp(-dt * r)); sampleEnergy(dt); const e = getEnergy();
    // audio.currentTime 一格一格跳，自己走钟、慢慢对过去；差得多（拖了进度、换了歌）就直接跳
    if (on) { quiet = 0; if (id !== s.track.id) { id = s.track.id; head = T; } head += dt; if (Math.abs(T - head) > .35) head = T; else head += (T - head) * Math.min(1, dt * 3); } else quiet += dt;
    // 换场：隧道里全黑了、画片也到了，才换；出来就是另一片天地
    const want = on ? id : quiet > 14 ? '' : stage; if (want !== stage && going < 0) going = 0;
    if (going >= 0) { going += dt; st.stay = st.hop = true; st.tunT = 1e4; st.tn.enter(); const p = want ? planFor(want) : null, w = p?.trip.way ?? 0; if (loaded !== want) { loaded = want; ok = false; void fetchWay(w, want ? lookOf(want) : 'clear').then(() => { if (loaded === want) ok = true; }); }
      if (st.tn.sealed && (ok || going > 9)) { stage = want; scene = p; going = -1; front = 12; season(p ? YEAR[p.trip.name] ?? 'summer' : q.get('season')); own.uSelf.value = p && (p.trip.hour === 'night' || (p.trip.hour === 'rain' && p.trip.name !== 'mizuta')) ? 1 : 0; own.uSeed.value = p ? hash(stage) : 0; lift = p?.trip.tilt ?? 0; own.uTilt.value = lift * (st.spot === 'window' ? .5 : 1); ground = p?.trip.stops ? nowAt(p, head + 3.1).to : null; if (p) put(stage, head, own.uSelf.value); else { own.uWay.value = 0; own.uPk.value = 0; look.now = 'clear'; }
        touched = 0; mine = st.todTo = p ? hourAt(p, head) : todOf(hour()); st.tod = st.todTo; const y = row(); if (y) { [st.cloud, st.wet, st.snow, st.fog, st.glass] = y; st.pud = y[4] > 0 ? 1 : 0; } st.stay = false; st.keep = 1.1; } }
    if (stage && stage === id && scene) { { const g = scene.pass, w = scene.trip.way; if (g?.soft && w !== 6 && w !== 7 && on && going < 0 && head > g.b - 6.2 && head < g.b - 5.4) st.tn.cut(); } if (scene.trip.stops) { const f = nowAt(scene, head + 3.1), g = scene.pass; ground ??= f.to; /* 前面这一处不一样了：来一段路堑，坡把窗挡住时换，开过去正好是新的一段。最后一次副歌前本来就有隧道（或雾），不另来 */ if (!same(ground, f.to)) { if (st.tn.sealed || st.tn.covered || own.uVeil.value > .9) ground = f.to; else if (on && going < 0 && !(g && head > g.a - 7 && head < g.b + .3)) st.tn.cut(); } } const n = put(stage, head, own.uSelf.value, on ? 1 - Math.exp(-dt * 1.1) : 0)!; own.uSong.value = to(own.uSong.value, .10 + n.chorus * .14, 1.6); if (going < 0) { const rest = scene.pass && !scene.pass.soft ? scene.pass.b - head : -1; /* 最后一次副歌前的隧道：洞口正好在副歌开口那一下 */ /* 这一趟她要在玻璃里看你一眼的话，早 2.7 秒进去，出洞的时刻不动 */ const due = !st.gazed && st.spot === 'home' && rest < 7.75; if (going < 0 && (n.tunnel || due) && on && rest > 3) { st.stay = true; st.hop = false; st.tn.enter(); } else if (going < 0 && st.stay) { st.stay = rest > 1.12 && on; st.keep = 0; if (!st.stay && on) st.tn.leave(); /* 副歌不等人：她还看着也出去 */ } } }
    else if (!stage) { cue(null, null, 0); own.uFest.value = 0; own.uSong.value = to(own.uSong.value, 0, .7); own.uVeil.value = to(own.uVeil.value, 0, .7); own.uFx.value.multiplyScalar(Math.exp(-dt * .9)); own.uEv.value.y *= Math.exp(-dt * .9); own.uEv.value.w *= Math.exp(-dt * .9); own.uBird.value.y = 0; const y = own.uFy.value; y.x = to(y.x, 0, .9); y.y = to(y.y, 0, .9); y.w = to(y.w, 0, .9); if (going < 0) { st.stay = false; if (st.tunT > 999) st.tunT = 95; if (st.tn.idle) st.hop = false; } own.uBar.value.x = (own.uBar.value.x + dt * 17 / own.uBar.value.y) % 1; }
    const here = !!stage; own.uTilt.value = to(own.uTilt.value, lift * (st.spot === 'window' ? .5 : 1), 1.6); // 靠到窗前，天本来就看得多，少让一点
    front = Math.min(6000, front * Math.exp(dt * 1.15) + dt * 3); own.uFront.value = front; own.uRide.value = here ? 1 : 0; own.uBar.value.z = to(own.uBar.value.z, here ? 1 : 0, 1.4); own.uBar.value.w = to(own.uBar.value.w, on ? e.low : 0, 9); own.uFy.value.z = to(own.uFy.value.z, on ? e.beat * .5 : 0, 9);
  };
  rowNow = row; (window as unknown as Record<string, unknown>).outside = { stage: () => [stage, scene?.trip.cn, +st.tod.toFixed(2), +own.uPk.value.toFixed(2)], own, set, season, put, planFor, nowAt, tick, row, sky: () => real }; requestAnimationFrame(step);
  })(); return () => { off = true; unsky(); rowNow = () => null; }; };
