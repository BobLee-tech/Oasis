// 每首歌坐哪一程。一首一首按歌名、歌词里的东西和情绪定的，同一张专辑里挨着的两首不走同一程。
// 时辰：dawn day dusk night，rain 是下着雨的夜（水田是下着雨的白天）。
import type { ResolvedTrackMood } from '../../lib/trackMood';

export type WayName = 'umi' | 'himawari' | 'hana' | 'susuki' | 'machi' | 'tsuki' | 'hanabi' | 'wood' | 'yuki' | 'kumo' | 'soko' | 'mizuta';
export type Hour = 'dawn' | 'day' | 'dusk' | 'night' | 'rain';
/** way 是着色器里的号；路是水的那几程由 stops 说主歌、副歌、间奏各在水的哪一段 */
interface Way { cn: string; way: number; mt: number; stops?: [string, string, string]; snow?: number; moon?: number; hanabi?: number; tilt?: number; /** 色调：红绿蓝各乘多少，浓淡 */ tone: [number, number, number, number]; /** 这一程天上常见的云（SKIES 的名字） */ skies: string[] }
export const WAY: Record<WayName, Way> = {
  umi: { cn: '夏海', way: 0, mt: .3, stops: ['cove', 'open', 'shoal'], tone: [0.97, 1.02, 1.03, 1.12], skies: ['tower', 'fair', 'wisp'] }, mizuta: { cn: '水田', way: 0, mt: 1, stops: ['field', 'lake', 'field'], tone: [0.98, 1.02, 0.98, 1.04], skies: ['fair', 'scale', 'sheet'] }, tsuki: { cn: '月海', way: 0, mt: .2, stops: ['mirror', 'moonsea', 'shoal'], moon: 1, tilt: .13, tone: [0.92, 1.0, 1.1, 1.05], skies: ['wisp', 'bare'] },
  hanabi: { cn: '花火', way: 0, mt: .5, stops: ['bay', 'bay', 'bay'], hanabi: 1, tilt: .16, tone: [1.0, 0.97, 1.08, 1.1], skies: ['bare'] }, yuki: { cn: '雪国', way: 8, mt: 1.2, stops: ['field', 'field', 'lake'], snow: 1, tone: [.87, .99, 1.13, 1.04], skies: ['wisp', 'sheet'] },
  himawari: { cn: '夏野', way: 1, mt: .8, tilt: .05, tone: [1.04, 1.01, 0.95, 1.14], skies: ['tower', 'fair'] }, susuki: { cn: '芒野', way: 2, mt: .7, tilt: .06, tone: [1.07, 1.0, 0.92, 1.06], skies: ['scale', 'wisp'] }, hana: { cn: '花道', way: 3, mt: .6, tilt: .06, tone: [1.12, 1.10, 1.16, .98], skies: ['sheet', 'wisp', 'fair'] }, wood: { cn: '林间', way: 4, mt: 0, tone: [0.96, 1.04, 0.95, 1.02], skies: ['bare'] }, machi: { cn: '夜城', way: 5, mt: 0, tilt: .07, tone: [1.02, 0.97, 1.08, 1.12], skies: ['bare'] }, kumo: { cn: '云上', way: 6, mt: 0, tilt: .15, tone: [1.0, 1.0, 1.03, 1.05], skies: ['wisp', 'scale', 'bare'] }, soko: { cn: '海底', way: 7, mt: 0, tilt: .10, tone: [0.92, 1.02, 1.05, 1.05], skies: ['bare'] },
};
/** 天上的云：[积云, 卷云, 鱼鳞云, 层云, 看哪一幅积云]。一首歌里从一种慢慢变到另一种 */
export const SKIES: Record<string, [number, number, number, number, number]> = { tower: [1, .28, 0, 0, 0], fair: [1, .22, 0, 0, 1], wisp: [.22, 1, 0, 0, 1], scale: [.15, .22, 1, 0, 0], sheet: [.45, .20, .10, .80, 1], bare: [0, .32, 0, 0, 0] };
/** 从几时走到几时（skyAt 的刻度）：一首歌里天光在走，最后一次副歌正好走到最好看的时候 */
export const HOUR: Record<Hour, [number, number]> = { dawn: [.03, .15], day: [.30, .52], dusk: [.655, .80], night: [.92, 1], rain: [.93, 1] };
const TABLE: Record<string, `${WayName} ${Hour}`> = {
  // 夏草が邪魔をする
  y_17_01: 'wood day', y_17_02: 'hana dusk', y_17_03: 'umi dusk', y_17_04: 'himawari day', y_17_05: 'kumo day', y_17_06: 'hanabi night', y_17_07: 'kumo dusk',
  // 負け犬にアンコールはいらない
  y_18_01: 'soko day', y_18_02: 'machi night', y_18_03: 'susuki dusk', y_18_04: 'mizuta rain', y_18_05: 'kumo dusk', y_18_06: 'machi night', y_18_07: 'himawari day', y_18_08: 'yuki day', y_18_09: 'umi day',
  // だから僕は音楽を辞めた
  y_19_01: 'himawari dusk', y_19_02: 'kumo day', y_19_03: 'tsuki night', y_19_04: 'machi dusk', y_19_05: 'mizuta day', y_19_06: 'himawari day', y_19_07: 'machi rain', y_19_08: 'wood day', y_19_09: 'machi night', y_19_10: 'mizuta dawn', y_19_11: 'hana dusk', y_19_12: 'tsuki night', y_19_13: 'wood dawn', y_19_14: 'susuki dusk',
  // エルマ
  y_19e_01: 'mizuta dusk', y_19e_02: 'soko night', y_19e_03: 'hanabi night', y_19e_04: 'machi rain', y_19e_05: 'mizuta dawn', y_19e_06: 'hana dusk', y_19e_07: 'himawari day', y_19e_08: 'susuki dusk', y_19e_09: 'tsuki night', y_19e_10: 'wood day', y_19e_11: 'kumo dusk', y_19e_12: 'umi day', y_19e_13: 'soko night', y_19e_14: 'umi dawn',
  // 盗作
  y_20_01: 'machi night', y_20_02: 'himawari dusk', y_20_03: 'machi rain', y_20_04: 'susuki dusk', y_20_05: 'mizuta dusk', y_20_06: 'machi night', y_20_07: 'hana dusk', y_20_08: 'umi dusk', y_20_09: 'soko night', y_20_10: 'machi night', y_20_11: 'hanabi night', y_20_12: 'himawari day', y_20_13: 'kumo night', y_20_14: 'mizuta day',
  // 幻燈
  y_23_01: 'hana dusk', y_23_02: 'himawari day', y_23_03: 'wood day', y_23_04: 'tsuki night', y_23_05: 'machi night', y_23_06: 'susuki day', y_23_07: 'umi day', y_23_08: 'mizuta dusk', y_23_09: 'hana day', y_23_10: 'kumo night',
  // あたらよ
  a_01: 'susuki dusk', a_02: 'hanabi night', a_03: 'hana day', a_04: 'tsuki night', a_05: 'mizuta dusk', a_06: 'machi night', a_07: 'soko night', a_08: 'himawari day', a_09: 'machi rain', a_10: 'umi dusk', a_11: 'kumo dawn',
  // 初音ミク
  m_01: 'tsuki night', m_02: 'kumo night', m_03: 'machi night', m_04: 'mizuta dawn', m_05: 'kumo dawn', m_06: 'hana day', m_07: 'machi night', m_08: 'himawari day', m_09: 'yuki day', m_10: 'kumo day', m_11: 'machi night', m_12: 'umi day', m_13: 'yuki day', m_14: 'kumo dusk', m_15: 'himawari day', m_16: 'soko night', m_17: 'machi night', m_18: 'yuki night', m_19: 'umi dusk', m_20: 'mizuta dusk', m_21: 'hana day', m_22: 'susuki dusk', m_23: 'machi night', m_24: 'tsuki night', m_25: 'machi rain', m_26: 'kumo dawn', m_27: 'wood day', m_28: 'soko day', m_29: 'himawari day', m_30: 'machi rain', m_31: 'hanabi night',
};
/** 表里没有的新歌：按情绪给一程 */
const guess = (m: ResolvedTrackMood): `${WayName} ${Hour}` => { const f = m.feels, x = (k: keyof typeof f) => f[k] ?? 0, im = m.imagery as string[]; if (im.includes('rain')) return 'machi rain'; if (im.includes('moon')) return 'tsuki night'; if (im.includes('snow')) return 'yuki day'; if (im.includes('sea')) return m.valence < 0 ? 'umi dusk' : 'umi day'; if (im.includes('flower')) return m.valence < -.2 ? 'hana dusk' : 'hana day'; if (x('transcendence') + x('wonder') >= 3) return 'kumo night'; if (x('tense') + x('defiant') + x('power') >= 4) return 'machi night'; if (x('sad') >= 3) return 'soko night'; if (x('joyful') >= 2) return 'himawari day'; if (x('nostalgic') >= 2) return 'susuki dusk'; return m.arousal < .3 ? 'mizuta dawn' : 'umi day'; };
export const tripOf = (id: string, m: ResolvedTrackMood): { name: WayName; hour: Hour } & Way => { const [name, hour] = (TABLE[id] ?? guess(m)).split(' ') as [WayName, Hour]; return { ...WAY[name], name, hour }; };
