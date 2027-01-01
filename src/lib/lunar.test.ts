import { describe, expect, it } from 'vitest';
import { isLunarDate, lunarOf, termOn } from './lunar';

describe('农历', () => {
  it('历年春节', () => { for (const s of ['2020-1-25', '2021-2-12', '2022-2-1', '2023-1-22', '2024-2-10', '2025-1-29', '2026-2-17', '2027-2-6', '2028-1-26', '2029-2-13', '2030-2-3', '2031-1-23', '2032-2-11', '2033-1-31', '2034-2-19', '2035-2-8']) { const [y, m, d] = s.split('-').map(Number); expect(lunarOf(y, m, d), s).toEqual({ month: 1, day: 1, leap: false }); } });
  it('闰月', () => { expect(lunarOf(2020, 5, 23)).toEqual({ month: 4, day: 1, leap: true }); expect(lunarOf(2023, 3, 22)).toEqual({ month: 2, day: 1, leap: true }); expect(lunarOf(2025, 7, 25)).toEqual({ month: 6, day: 1, leap: true }); expect(lunarOf(2033, 12, 22)).toEqual({ month: 11, day: 1, leap: true }); });
  it('除了浏览器算错的那几个月，和 Intl 一致', () => { const f = new Intl.DateTimeFormat('en-u-ca-chinese', { timeZone: 'UTC', month: 'numeric', day: 'numeric' }); let off = 0; for (let t = Date.UTC(2024, 0, 1); t < Date.UTC(2032, 0, 1); t += 864e5) { const q = new Date(t), l = lunarOf(q.getUTCFullYear(), q.getUTCMonth() + 1, q.getUTCDate()); if (f.format(q) !== `${l.month}${l.leap ? 'bis' : ''}/${l.day}`) off += 1; } expect(off).toBeLessThan(140); });
  it('节气', () => { for (const [y, m, d, t] of [[2026, 12, 22, '冬至'], [2027, 1, 5, '小寒'], [2027, 2, 4, '立春'], [2027, 4, 5, '清明'], [2024, 4, 4, '清明'], [2027, 6, 21, '夏至']] as const) expect(termOn(y, m, d), t).toBe(t); });
  it('纪念日', () => { expect(isLunarDate(1, 1, new Date(2027, 1, 6))).toBe(true); expect(isLunarDate(6, 1, new Date(2025, 6, 25))).toBe(false); });
});
