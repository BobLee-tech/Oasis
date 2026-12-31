// 悉尼此刻：钟点、日出日落、季节、节气、天气。窗外、桌上的花都从这里取，免得各说各的。
// 引入它没有副作用；只有调用 watchSky() 才会联网，发出去的只有下面这对城市坐标，不带任何个人信息。
// 天气来自 Open-Meteo（https://open-meteo.com，数据 CC BY 4.0，免费档限非商用；上线时要在页面里署名）。
import { SYDNEY, sunAt } from '../../lib/sun';
import { SOLAR_TERMS, type Season } from '../../lib/solarTerms';

const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Australia/Sydney', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
/** 悉尼的年月日与钟点（小数小时），与访客的时区无关 */
export const clock = (at = new Date()) => { const p = Object.fromEntries(fmt.formatToParts(at).map((x) => [x.type, +x.value])); return { y: p.year, m: p.month, d: p.day, hour: p.hour + p.minute / 60 }; };

/** 悉尼的季节：澳洲习惯按月分，十二月起是夏 */
export const seasonHere = (at = new Date()): Season => (['summer', 'autumn', 'winter', 'spring'] as const)[Math.floor((clock(at).m % 12) / 3)];

/** 节气。calendar 是历上的（冬至就是冬至），felt 是悉尼物候对应的那一个（差半年，十二月下旬即夏至） */
export const termsHere = (at = new Date()) => {
  const { m, d } = clock(at), v = m * 100 + d, by = SOLAR_TERMS.map((t, i) => ({ i, v: t.month * 100 + t.day })).sort((a, b) => a.v - b.v);
  const i = (by.filter((x) => x.v <= v).pop() ?? by[by.length - 1]).i; return { calendar: SOLAR_TERMS[i].name, felt: SOLAR_TERMS[(i + 12) % 24].name };
};

let sunDay = '', sun: [number, number] = [5.7, 20.1];
/** 当天日出、日落的钟点，本机算，不联网 */
export const riseSet = (at = new Date()): [number, number] => {
  const c = clock(at), key = `${c.y}-${c.m}-${c.d}`; if (key === sunDay) return sun;
  const el = (h: number) => sunAt(new Date(at.getTime() + (h - c.hour) * 3600e3)).el + .83, find = (a: number, b: number) => { const s = Math.sign(el(a)); for (let i = 0; i < 12; i += 1) { const m = (a + b) / 2; if (Math.sign(el(m)) === s) a = m; else b = m; } return a; };
  sunDay = key; sun = [find(3, 10), find(14, 22)]; return sun;
};

/** 窗外要的那几个量，都是 0 到 1 */
export interface Sky { cloud: number; wet: number; snow: number; fog: number; glass: number; wind: number; temp: number | null; code: number; at: number }
export interface Reading { code: number; cover: number; rain: number; before: number; wind: number; temp: number | null }
const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** 气象读数 → 天空。code 是 WMO 天气码，cover 云量 %，rain 此刻一小时的雨量 mm，before 前三小时的雨量，wind 公里每小时 */
export const toSky = ({ code, cover, rain, before, wind, temp }: Reading): Sky => {
  const drizzle = code >= 51 && code <= 57, showers = code >= 80 && code <= 82, wetCode = drizzle || (code >= 61 && code <= 67) || showers || code >= 95, snow = (code >= 71 && code <= 77) || code === 85 || code === 86, foggy = code === 45 || code === 48;
  const heavy = code === 65 || code === 67 || code === 82 || code >= 95, mid = code === 63 || code === 81;
  const wet = wetCode ? Math.max(drizzle ? .32 : heavy ? 1 : mid ? .75 : .5, clamp(rain / 5)) : 0, damp = !wetCode && !snow && before > .1;
  return { wet, snow: snow ? (code === 75 || code === 86 ? 1 : .7) : 0, cloud: wetCode || snow ? Math.max(.62 + wet * .33, cover / 100 * .9) : .08 + cover / 100 * .78, fog: foggy ? 1 : Math.max(wet * .42, snow ? .46 : 0, damp ? .14 : cover / 100 * .10), glass: wet ? .45 + wet * .55 : damp ? .05 : 0, wind: clamp((wind - 8) / 40), temp, code, at: Date.now() };
};

const KEY = 'oasis_sydney_sky', FRESH = 15 * 60e3, RETRY = 50e3, STALE = 3 * 3600e3;
const saved = (): Sky | null => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Sky | null; return s && Date.now() - s.at < STALE ? s : null; } catch { return null; } };
const load = async (): Promise<Sky | null> => {
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${SYDNEY.lat}&longitude=${SYDNEY.lon}&current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m&hourly=precipitation&past_hours=3&forecast_hours=0&timezone=GMT`, { signal: AbortSignal.timeout(15000), credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json() as { current: Record<string, number>; hourly?: { precipitation?: (number | null)[] } }, c = j.current; if (!Number.isFinite(c?.weather_code) || !Number.isFinite(c.cloud_cover)) throw new Error('读数不全');
  // current 的雨量是前一刻钟的，折成一小时
  return toSky({ code: c.weather_code, cover: c.cloud_cover, rain: (c.precipitation || 0) * 4, before: (j.hourly?.precipitation ?? []).reduce<number>((a, x) => a + (x ?? 0), 0), wind: c.wind_speed_10m || 0, temp: Number.isFinite(c.temperature_2m) ? c.temperature_2m : null });
};
/** 看着悉尼的天：先给本机存的，再去问；一刻钟问一次，页面藏起来时不问。问不到就维持原样、一分钟后再问，超过三小时的旧读数作废（给 null） */
export const watchSky = (on: (s: Sky | null) => void) => {
  let last = saved(), busy = false, tried = -1e15; on(last);
  const ask = async () => { if (busy || document.hidden || Date.now() - (last?.at ?? 0) < FRESH || Date.now() - tried < RETRY) return; busy = true; tried = Date.now(); try { last = await load(); on(last); try { localStorage.setItem(KEY, JSON.stringify(last)); } catch { /* 存不下就算了 */ } } catch { if (last && Date.now() - last.at > STALE) { last = null; on(null); } } busy = false; };
  void ask(); const id = setInterval(() => void ask(), 60e3); document.addEventListener('visibilitychange', ask); return () => { clearInterval(id); document.removeEventListener('visibilitychange', ask); };
};
