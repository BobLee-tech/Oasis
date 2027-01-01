import { describe, expect, it } from 'vitest';
import { termOn } from '../../lib/lunar';
import { dayOf, GLYPHS } from './almanac';

const on = (s: string) => dayOf(new Date(`${s}T12:00:00+10:00`));

describe('杯子上的日历', () => {
  it('元旦印红，写节不写农历', () => expect(on('2027-01-01')).toMatchObject({ month: '一月', day: '1', week: '星期五', foot: '元旦', red: true }));
  it('平日写农历，不印红', () => expect(on('2027-01-28')).toMatchObject({ day: '28', week: '星期四', foot: '腊月廿一', red: false }));
  it('星期日印红', () => expect(on('2027-01-10')).toMatchObject({ week: '星期日', red: true }));
  it('除夕与春节', () => { expect(on('2027-02-05').foot).toBe('除夕'); expect(on('2027-02-06').foot).toBe('春节'); });
  it('中秋', () => expect(on('2027-09-15').foot).toBe('中秋'));
  it('按悉尼的日子：世界时还在除夕夜，悉尼已是元旦', () => { expect(dayOf(new Date('2026-12-31T13:30:00Z')).key).toBe('2027-1-1'); expect(dayOf(new Date('2026-12-31T12:30:00Z')).key).toBe('2026-12-31'); });
  it('一年恰好二十四个节气', () => { let n = 0; for (let i = 0; i < 365; i += 1) { const q = new Date(Date.UTC(2027, 0, 1 + i)); if (termOn(2027, q.getUTCMonth() + 1, q.getUTCDate())) n += 1; } expect(n).toBe(24); });
  it('先下载的小字体带齐了三年里要用的字', () => { for (let i = 0; i < 1096; i += 1) { const d = dayOf(new Date(Date.UTC(2027, 0, 1 + i, 2))); for (const c of d.month + d.week) expect(GLYPHS.song).toContain(c); for (const c of d.foot) expect(GLYPHS.fang, d.key).toContain(c); } });
});
