// 🌙 农历。朔（新月）与节气按天文算法在本机算，不联网、不用数据表。
//   原先借浏览器 Intl 自带的中国农历，它的朔算得不够准：2027 年的朔在北京时间二月六日 23:56，
//   它差过了午夜，把春节排到了二月七日（2030 年同样错一天），整个正月都跟着错，所以自己算。
//   规矩照《农历的编算和颁行》：日子按北京时间定，朔日为初一，含冬至的月是十一月，两个冬至之间多出一个月时，头一个没有中气的月作闰。

const DAY = 864e5, CST = 8 * 36e5, R = Math.PI / 180;
/** 北京的哪一天：从 1970-01-01 数起 */
const beijing = (ms: number) => Math.floor((ms + CST) / DAY);

/** 太阳的视黄经（度），误差约百分之一度，合一刻钟 */
const sunAtMs = (ms: number) => { const n = ms / DAY - 10957.5, g = (357.528 + .9856003 * n) * R; return (((280.46 + .9856474 * n + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) % 360) + 360) % 360; };
/** 那一天（北京）零点时太阳走到第几个节气，春分是 0，十五度一个 */
const termAt = (day: number) => Math.floor(sunAtMs(day * DAY - CST) / 15);

/** 第 k 个朔的时刻（2000 年初那次是 0）。Meeus《天文算法》第 49 章，误差半分钟内 */
const newMoon = (k: number) => {
  const T = k / 1236.85, T2 = T * T, E = 1 - .002516 * T, s = (d: number) => Math.sin(d * R);
  const M = 2.5534 + 29.1053567 * k - .0000014 * T2, P = 201.5643 + 385.81693528 * k + .0107582 * T2, F = 160.7108 + 390.67050284 * k - .0016118 * T2, O = 124.7746 - 1.56375588 * k + .0020672 * T2;
  const c = -.4072 * s(P) + .17241 * E * s(M) + .01608 * s(2 * P) + .01039 * s(2 * F) + .00739 * E * s(P - M) - .00514 * E * s(P + M) + .00208 * E * E * s(2 * M) - .00111 * s(P - 2 * F) - .00057 * s(P + 2 * F) + .00056 * E * s(2 * P + M) - .00042 * s(3 * P) + .00042 * E * s(M + 2 * F) + .00038 * E * s(M - 2 * F) - .00024 * E * s(2 * P - M) - .00017 * s(O)
    + .000325 * s(299.77 + .107408 * k - .009173 * T2) + .000165 * s(251.88 + .016321 * k) + .000164 * s(251.83 + 26.651886 * k) + .000126 * s(349.42 + 36.412478 * k) + .00011 * s(84.66 + 18.206239 * k);
  const jde = 2451550.09766 + 29.530588861 * k + .00015437 * T2 + c; return (jde - 2440587.5) * DAY - 71e3; // 力学时比世界时快约 71 秒
};
const firstOf = (k: number) => beijing(newMoon(k));
/** 含这一天的月：它的初一是第几个朔 */
const moonOf = (day: number) => { let k = Math.round((day - 10962) / 29.530588861) + 1; while (firstOf(k) > day) k -= 1; return k; };
/** 含 y 年冬至的那个月 */
const winter = (y: number) => { let d = Date.UTC(y, 11, 19) / DAY; while (termAt(d + 1) !== 18) d += 1; return moonOf(d); };

export interface LunarDay { month: number; day: number; leap: boolean }
/** 公历这一天的农历 */
export const lunarOf = (y: number, m: number, d: number): LunarDay => {
  const day = Date.UTC(y, m - 1, d) / DAY, k = moonOf(day); let a = winter(y), b = winter(y + 1); if (k < a) { b = a; a = winter(y - 1); }
  let leapAt = -1; if (b - a === 13) for (let i = a + 1; i < b; i += 1) { /* 中气是逢双的那十二个：这个月头尾都没跨过一个，就是闰月 */ if (Math.floor(termAt(firstOf(i)) / 2) === Math.floor(termAt(firstOf(i + 1)) / 2)) { leapAt = i; break; } }
  const n = k - a - (leapAt >= 0 && k >= leapAt ? 1 : 0); return { month: (10 + n) % 12 + 1, day: day - firstOf(k) + 1, leap: k === leapAt };
};

const TERMS = ['春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰'];
/** 这一天交节就返回节气名，不是就返回空 */
export const termOn = (y: number, m: number, d: number) => { const day = Date.UTC(y, m - 1, d) / DAY, j = termAt(day + 1); return termAt(day) === j ? '' : TERMS[j]; };

/** 今天（访客当地的日子）是不是某个农历日期：站主生日这类跟着农历走的纪念日用。闰月不算 */
export const isLunarDate = (month: number, day: number, date: Date = new Date()): boolean => {
  const l = lunarOf(date.getFullYear(), date.getMonth() + 1, date.getDate()); return !l.leap && l.month === month && l.day === day;
};
