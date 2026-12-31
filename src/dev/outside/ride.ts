// 一首歌就是一程路，时辰、天气、地方都是歌的；不放歌才是悉尼此刻。歌管三件事：
//   拍：窗边的电线杆按小节经过，正好在重拍上走过窗心；
//   程：每首歌一程（trips.ts），歌一响穿过隧道就到；副歌时主角才来，最后一次副歌之前再过一个隧道（安静的歌是一场雾）；
//   词：唱到月亮、雨、花、风……窗外才有，唱完就过去。没唱到的不来。
// 全由「第几秒」算出来，没有存着的状态，拖进度条到哪儿都对。谱在 score.generated.json（score.mjs 写的，不含歌词）。
import type { ResolvedTrackMood } from '../../lib/trackMood';
import { tripOf } from './trips';

export type Word = 'moon' | 'star' | 'flower' | 'rain' | 'snow' | 'wind' | 'bird' | 'sea' | 'light' | 'lamp' | 'hanabi';
interface Score { beat: number; bars: number[]; ev: [Word, number, number][] }
/** 一处地方：山高、海、浅滩；雾、风、碎光、静 */
export interface Stop { name: string; mt: number; sea: number; bar: number; fog: number; wind: number; glit: number; calm: number }
const S = (name: string, mt: number, sea: number, bar: number, fog: number, wind: number, glit: number, calm: number): Stop => ({ name, mt, sea, bar, fog, wind, glit, calm });
export const PLACE = {
  field: S('水田', .95, 0, 0, .02, 0, 0, .3), lake: S('雾里的湖', 1.25, .93, 0, .62, 0, 0, .7), open: S('海', .10, 1, 0, 0, .55, .75, 0), gale: S('起风的海', .22, 1, 0, .05, 1, .45, 0),
  mirror: S('天空之镜', 0, 1, .12, .30, 0, .12, 1), shoal: S('浅滩', .34, 1, 1, .06, .12, .30, .4), cove: S('山海之间', 1.0, 1, .25, .08, .2, .35, .2),
  moonsea: S('月下的海', .16, 1, 0, .04, .25, .30, .5), bay: S('河口', .55, 1, 0, .06, 0, .10, .8),
};
type Spot = keyof typeof PLACE;
export interface Plan { bars: number[]; per: number; gap: number; stops: { t: number; at: Stop; chorus: number }[]; pass: { a: number; b: number; soft: boolean } | null; ev: [Word, number, number][]; trip: ReturnType<typeof tripOf>; end: number }
let score: Record<string, Score> = {}; export const readyScore = import('./score.generated.json').then((m) => { score = m.default as unknown as typeof score; });
const plans = new Map<string, Plan>();
const LEAD = 2.3, SEAM = 4;
export const planOf = (id: string, m: ResolvedTrackMood): Plan => {
  const had = plans.get(id); if (had) return had; const sc = score[id] ?? { beat: .6, bars: [], ev: [] }, bars = sc.bars, bar = sc.beat * 4, per = bar < 1.7 ? 2 : 1, end = bars.at(-1) ?? 240;
  const snap = (t: number) => { let b = t; for (const x of bars) if (Math.abs(x - t) < Math.min(1.3, Math.abs(b === t ? 9 : b - t))) b = x; return b; };
  let seg = m.segments.map(([k, a, z]) => ({ k, a: a / 1000, z: z / 1000 })).reduce<{ k: string; a: number; z: number }[]>((o, x) => { const l = o.at(-1); if (l && (l.k === x.k || (x.z - x.a < 6 && x.k !== 'chorus'))) l.z = x.z; else o.push({ ...x }); return o; }, []);
  if (!seg.some((x) => x.k === 'chorus')) seg = [{ k: 'verse', a: 0, z: end * .34 }, { k: 'chorus', a: end * .34, z: end * .62 }, { k: 'bridge', a: end * .62, z: end * .84 }, { k: 'outro', a: end * .84, z: end }];
  const trip = tripOf(id, m), [v, c, b] = (trip.stops ?? ['field', 'field', 'field']) as [Spot, Spot, Spot], last = seg.findLastIndex((x) => x.k === 'chorus');
  const stops = seg.map((x, i) => { const cho = x.k === 'chorus'; const p = PLACE[cho ? c : x.k === 'bridge' ? b : v]; return { t: i ? snap(x.a) : 0, chorus: cho ? (i === last ? 1 : .7) : 0, at: x.k === 'intro' ? { ...p, fog: Math.min(1, p.fog + .08), wind: 0, glit: 0, calm: Math.max(p.calm, .6) } : x.k === 'pre' ? { ...p, wind: Math.max(p.wind, .5), calm: 0 } : x.k === 'outro' ? { ...PLACE[c], wind: 0, calm: 1, glit: .1, fog: Math.max(.24, PLACE[c].fog) } : cho && i === last ? { ...p, glit: Math.min(1, p.glit + .3) } : p }; });
  const f = stops[last], before = seg[last - 1]; const pass = f && before && f.t > 45 && f.t - before.a > 9 ? { a: f.t - (m.arousal > .3 ? 4.9 : 7), b: f.t, soft: m.arousal <= .3 } : null;
  let ev = sc.ev; if (!ev.length && f) { const w: Word | undefined = m.imagery.find((x) => x !== 'letter') as Word | undefined ?? ((m.feels.transcendence ?? 0) >= 3 || (m.feels.wonder ?? 0) >= 3 ? 'star' : undefined); if (w) ev = [[w, f.t + .5, 14]]; } // 没有歌词可依的，歌名或心境里最要紧的那样东西，在最后一次副歌里来一回
  const p = { bars, per, gap: bar * per, stops, pass, ev, trip, end }; plans.set(id, p); return p;
};
const cl = (x: number) => Math.max(0, Math.min(1, x)), ss = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 小节数到第几（小数），电线杆照它走 */
export const barAt = (p: Plan, t: number) => { const b = p.bars; if (b.length < 2) return t / Math.max(1, p.gap); let lo = 0, hi = b.length - 1; if (t <= b[0]) return (t - b[0]) / (b[1] - b[0]) / p.per; if (t >= b[hi]) return (hi + (t - b[hi]) / (b[hi] - b[hi - 1])) / p.per; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m] <= t) lo = m; else hi = m; } return (lo + (t - b[lo]) / (b[hi] - b[lo])) / p.per; };
export interface Now { /** 这一处从第几秒起 */ t: number; from: Stop; to: Stop; edge: number; tunnel: boolean; veil: number; chorus: number; word: Partial<Record<Word, number>>; since: Partial<Record<Word, number>> }
/** 第 t 秒，窗外该是什么样 */
export const nowAt = (p: Plan, t: number): Now => {
  let i = 0; while (i + 1 < p.stops.length && p.stops[i + 1].t - LEAD <= t) i += 1; const s = p.stops[i], from = p.stops[Math.max(0, i - 1)].at; let edge = i ? cl((t - (s.t - LEAD)) / SEAM) : 1; const g = p.pass, inn = !!g && t > g.a && t < g.b - .12; if (g && Math.abs(s.t - g.b) < .01) edge = t > g.b - 1.6 ? 1 : 0;
  const word: Now['word'] = {}, since: Now['since'] = {}; for (const [k, a, d] of p.ev) { if (t < a - .4) break; const x = ss(a - .4, a + 1.1, t) * (1 - ss(a + d + 1.5, a + d + 6, t)); if (x > (word[k] ?? 0)) { word[k] = x; since[k] = t - a; } }
  return { t: s.t, from, to: s.at, edge, tunnel: inn && !g!.soft, veil: g?.soft && (p.trip.way === 6 || p.trip.way === 7) ? /* 只有云上和海底是穿过一片白；地上的安静的歌改成从山坡中间穿过去（mood.ts） */ ss(g.a, g.b - 2.4, t) * (1 - ss(g.b - .4, g.b + 2.6, t)) : 0, chorus: (p.stops[i - 1]?.chorus ?? 0) * (1 - edge) + s.chorus * edge, word, since };
};
