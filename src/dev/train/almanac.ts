// 今天是哪天：杯子上那张小日历要写的几样。按悉尼的日子算，和桌上的报纸、窗外的天是同一天。
// 农历和节气都算到当天（lib/lunar.ts），不用近似表：差一天，日历就印错了。
import { lunarOf, termOn } from '../../lib/lunar';

const CN = '〇一二三四五六七八九', ZONE = 'Australia/Sydney';
const num = (n: number) => (n < 10 ? CN[n] : `${n < 20 ? '' : CN[Math.floor(n / 10)]}十${n % 10 ? CN[n % 10] : ''}`);
/** 公历的节，只放中文里人人认得的 */ const SOLAR: Record<string, string> = { '1-1': '元旦' };
const LUNAR: Record<string, string> = { '1-1': '春节', '1-15': '元宵', '5-5': '端午', '7-7': '七夕', '8-15': '中秋', '9-9': '重阳', '12-8': '腊八' };

const parts = (loc: string, at: Date, o: Intl.DateTimeFormatOptions) => Object.fromEntries(new Intl.DateTimeFormat(loc, { timeZone: ZONE, ...o }).formatToParts(at).map((x) => [x.type, x.value])) as Record<string, string>;
const MONTHS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
const dayName = (d: number) => (d <= 10 ? `初${d === 10 ? '十' : CN[d]}` : d > 20 && d < 30 ? `廿${CN[d - 20]}` : num(d));

export interface Day { /** 换没换日子，比这个 */ key: string; month: string; day: string; week: string; /** 最底下一行：过节写节，交节写节气，平日写农历 */ foot: string; /** 星期日和节日印红 */ red: boolean; /** 读屏听的 */ said: string }
export const dayOf = (at = new Date()): Day => {
  const p = parts('en-US', at, { year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short' }), y = +p.year, m = +p.month, d = +p.day, w = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  const l = lunarOf(y, m, d), q = new Date(Date.UTC(y, m - 1, d + 1)), next = lunarOf(q.getUTCFullYear(), q.getUTCMonth() + 1, q.getUTCDate()), eve = next.month === 1 && next.day === 1;
  const fest = SOLAR[`${m}-${d}`] ?? (eve ? '除夕' : l.leap ? '' : LUNAR[`${l.month}-${l.day}`] ?? ''), term = termOn(y, m, d), old = `${l.leap ? '闰' : ''}${MONTHS[l.month - 1]}月${dayName(l.day)}`;
  const month = `${num(m)}月`, week = `星期${w ? CN[w] : '日'}`;
  return { key: `${y}-${m}-${d}`, month, day: String(d), week, foot: fest || term || old, red: w === 0 || !!fest, said: [`${month}${num(d)}日`, week, `农历${old}`, fest, term].filter(Boolean).join('，') };
};
/** 报纸上写的农历：十一月、十二月照报头的老写法 */
export const lunarLine = (at = new Date()) => { const p = parts('en-US', at, { year: 'numeric', month: 'numeric', day: 'numeric' }), l = lunarOf(+p.year, +p.month, +p.day); return `农历${l.leap ? '闰' : ''}${l.month === 1 ? '正' : num(l.month)}月${dayName(l.day)}`; };
/** 杯子上的日历一年里会用到的字：scripts/window-assets/fonts.mjs 照这个把它们并进先下载的小字体，换了日子也不用再去下切片。改了上面的节日名要一起改 */
export const GLYPHS = { song: '〇一二三四五六七八九十月日星期', fang: '〇一二三四五六七八九十月初廿闰正冬腊元旦除夕春节宵端午七夕中秋重阳八清明谷雨立夏小满芒种至暑大处白露分寒霜降雪水惊蛰' };
