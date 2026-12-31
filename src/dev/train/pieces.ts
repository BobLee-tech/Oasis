// 副刊上印什么：一篇就是一条。选文由「挑选报纸上的诗和散文」那条线定，这里照录；每一篇的版面在 plates.ts。
import type { Season } from '../../lib/solarTerms';
import type { plates } from './plates';

export type Sky = 'rain' | 'snow' | 'fog' | 'clear' | 'cloud';
export type Hour = 'dawn' | 'day' | 'dusk' | 'night';
export interface Piece {
  id: string; /** 用哪一张版面 */ plate: keyof typeof plates; title: string; by: string; /** 出处 */ from: string; url: string;
  /** 旧诗一条一句；新诗一条一行，空条隔节；散文一条一段 */ body: string[];
  /** 什么时候拿出来；不写就是随时可以 */ when: { sky?: Sky[]; hour?: Hour[]; season?: Season[] };
  /** 配画，和画的名字 */ pic?: keyof typeof PICS; art?: string;
  /** 还在版权期内：只放本机版，公开上线前要拿掉或拿到授权 */ held?: true;
}
const at = (n: string) => `/docs/newspaper/${n}.webp`;
export const PICS = { cicada: at('cicada'), boats: at('boats'), bridge: at('bridge'), zhuting: at('zhuting'), feiyan: at('feiyan'), jiaohua: at('jiaohua'), baiyu: at('baiyu'), caoyuan: at('caoyuan'), shukui: at('shukui'), dashu: at('dashu'), muqiu: at('muqiu'), puyuan: at('puyuan'), qianfo: at('qianfo') } as const;

export const PIECES: Piece[] = [
  { id: 'huoche', plate: 'huoche', title: '火车', by: '塔朗吉', from: '译自土耳其文', url: 'https://www.milliyet.com.tr/siirler/tren-siiri-cahit-sitki-taranci-6536650', body: ['这样的深夜，你要去哪里？', '美丽的火车，奇异的火车？', '你的汽笛声那么凄楚，', '带回来多少旧事。', '我朝你挥挥手帕，不算过分吧？', '每个旅客，我多少都有些面熟。', '走吧，愿你前路敞亮；', '愿你经过的桥都结实，', '愿每条隧道里都有光。'], when: { hour: ['night'] }, pic: 'bridge', art: '葛饰北斋《锦带桥》', held: true },
  { id: 'gushi', plate: 'gushi', title: '好的故事', by: '鲁迅', from: '《野草》节选', url: 'https://zh.wikisource.org/wiki/%E5%A5%BD%E7%9A%84%E6%95%85%E4%BA%8B', body: ['我仿佛记得曾坐小船经过山阴道，两岸边的乌桕，新禾，野花，鸡，狗，丛树和枯树，茅屋，塔，伽蓝，农夫和村妇，村女，晒着的衣裳，和尚，蓑笠，天，云，竹，……都倒影在澄碧的小河中，随着每一打桨，各各夹带了闪烁的日光，并水里的萍藻游鱼，一同荡漾。诸影诸物：无不解散，而且摇动，扩大，互相融和；刚一融和，却又退缩，复近于原形。'], when: { hour: ['night'] }, pic: 'boats', art: '查士标《武陵溪》' },
  { id: 'zhuiliang', plate: 'zhuiliang', title: '夏夜追凉', by: '杨万里', from: '《宋诗钞》卷七十一', url: 'https://zh.wikisource.org/wiki/%E5%AE%8B%E8%A9%A9%E9%88%94_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E5%8D%B7071', body: ['夜热依然午热同，', '开门小立月明中。', '竹深树密虫鸣处，', '时有微凉不是风。'], when: { sky: ['clear'], hour: ['night'], season: ['summer'] }, pic: 'cicada', art: '樊圻《杂画册》' },
  { id: 'chengtian', plate: 'chengtian', title: '记承天寺夜游', by: '苏轼', from: '《东坡志林》', url: 'https://zh.wikisource.org/wiki/%E8%A8%98%E6%89%BF%E5%A4%A9%E5%AF%BA%E5%A4%9C%E9%81%8A', body: ['元丰六年十月十二日夜，解衣欲睡，月色入户，欣然起行。念无与为乐者，遂至承天寺寻张怀民。怀民亦未寝，相与步于中庭。', '庭下如积水空明，水中藻荇交横，盖竹柏影也。何夜无月？何处无竹柏？但少闲人如吾两人者耳。'], when: { sky: ['clear'], hour: ['night'] }, pic: 'zhuting', art: '沈周《竹亭》' },
  { id: 'yujing', plate: 'yujing', title: '雨景', by: '朱湘', from: '《草莽集》', url: 'https://baike.baidu.com/item/%E9%9B%A8%E6%99%AF/9682408', body: ['我心爱的雨景也多着呀：', '春夜梦回时窗前的淅沥；', '急雨点打上蕉叶的声音；', '雾一般拂着人脸的雨丝；', '从电光中泼下来的雷雨——', '但将雨时的天我最爱了。', '它虽然是灰色的却透明；', '它蕴着一种无声的期待。', '并且从云气中，不知哪里，', '飘来了一声清脆的鸟啼。'], when: { sky: ['cloud'], hour: ['dawn', 'day', 'dusk'] }, pic: 'feiyan', art: '马麟《远山飞雁》' },
  { id: 'shushi', plate: 'shushi', title: '书事', by: '王维', from: '《全唐诗》卷一二八', url: 'https://zh.wikisource.org/wiki/%E6%9B%B8%E4%BA%8B', body: ['轻阴阁小雨，', '深院昼慵开。', '坐看苍苔色，', '欲上人衣来。'], when: { sky: ['rain', 'cloud'], hour: ['day'] }, pic: 'jiaohua', art: '仇英《独乐园图》' },
  { id: 'santoka', plate: 'santoka', title: '雨中三句', by: '种田山头火', from: '《草木塔》', url: 'https://www.aozora.gr.jp/cards/000146/files/749_34457.html', body: ['落雨的故乡，我赤着脚走。', '斗笠上啪嗒一声，是山茶花。', '那背影，就这样走进时雨里去了吗。'], when: { sky: ['rain'] }, pic: 'baiyu', art: '歌川广重《庄野白雨》' },
  { id: 'caoyuan', plate: 'caoyuan', title: '造一片草原', by: '艾米莉·狄金森', from: '译自英文', url: 'https://en.wikisource.org/wiki/To_make_a_prairie_it_takes_a_clover_and_one_bee', body: ['造一片草原，要一株三叶草和一只蜂，', '一株三叶草，一只蜂，', '还有遐想。', '要是蜂儿太少，', '单有遐想也行。'], when: { sky: ['clear'], hour: ['day'] }, pic: 'caoyuan', art: '樊圻《杂画册》' },
  { id: 'houhuayuan', plate: 'houhuayuan', title: '后花园', by: '萧红', from: '《呼兰河传》节选', url: 'https://zh.wikisource.org/wiki/%E5%91%BC%E8%98%AD%E6%B2%B3%E5%82%B3/%E7%AC%AC%E4%B8%89%E7%AB%A0', body: ['花开了，就像花睡醒了似的。鸟飞了，就像鸟上天了似的。虫子叫了，就像虫子在说话似的。一切都活了。都有无限的本领，要做什么，就做什么。要怎么样，就怎么样。都是自由的。', '……蝴蝶随意的飞，一会从墙头上飞来一对黄蝴蝶，一会又从墙头上飞走了一个白蝴蝶。它们是从谁家来的，又飞到谁家去？太阳也不知道这个。', '只是天空蓝悠悠的，又高又远。'], when: { sky: ['clear'], hour: ['day'], season: ['summer'] }, pic: 'shukui', art: '中村芳中《光琳画谱》' },
  { id: 'pipa', plate: 'pipa', title: '项脊轩志', by: '归有光', from: '《震川先生集》节选', url: 'https://zh.wikisource.org/wiki/%E9%A0%85%E8%84%8A%E8%BB%92%E5%BF%97', body: ['庭有枇杷树，吾妻死之年所手植也。今已亭亭如盖矣。'], when: { hour: ['dusk'] }, pic: 'dashu', art: '仇英《独乐园图》' },
  { id: 'qiuri', plate: 'qiuri', title: '秋日', by: '里尔克', from: '译自德文', url: 'https://de.wikisource.org/wiki/Herbsttag', body: ['主啊，是时候了。夏天曾那样盛大。', '把你的影子落在日晷上，', '让风吹过田野。', '', '叫最后的果实饱满起来；', '再给它们两天南方的好天气，', '催它们成熟，把最后的甜', '赶进浓稠的酒里。', '', '如今没有屋子的人，不会再造了。', '如今独自一人的，还要独自很久，', '会醒着，读书，写长长的信，', '会在林荫道上来来回回，', '不安地走，当落叶飘飞。'], when: { season: ['autumn'] }, pic: 'muqiu', art: '神坂雪佳《暮秋》' },
  { id: 'dongtian', plate: 'dongtian', title: '冬天', by: '朱自清', from: '一九三三年，节选', url: 'https://zh.wikisource.org/wiki/%E5%86%AC%E5%A4%A9', body: ['外边虽老是冬天，家里却老是春天。有一回我上街去，回来的时候，楼下厨房的大方窗开着，并排地挨着她们母子三个；三张脸都带着天真微笑地向着我。似乎台州空空的，只有我们四人；天地空空的，也只有我们四人。', '……', '无论怎么冷，大风大雪，想到这些，我心上总是温暖的。'], when: { hour: ['night'], season: ['winter'] }, pic: 'puyuan', art: '歌川广重《蒲原夜之雪》' },
  { id: 'huxinting', plate: 'huxinting', title: '湖心亭看雪', by: '张岱', from: '《陶庵梦忆》节选', url: 'https://zh.wikisource.org/wiki/%E6%B9%96%E5%BF%83%E4%BA%AD%E7%9C%8B%E9%9B%AA', body: ['大雪三日，湖中人鸟声俱绝。', '……天与云、与山、与水，上下一白。湖上影子，惟长堤一痕，湖心亭一点，与余舟一芥，舟中人两三粒而已。'], when: { sky: ['snow'] }, pic: 'qianfo', art: '沈周《虎丘十二景》' },
];

export interface Now { sky: Sky; hour: Hour; season: Season; day: number }
const WET = new Set<Sky>(['rain', 'snow']);
/** 对得上加分，对不上扣分：下雨下雪最要紧，其次时辰，再次季节。都不全对时，拿错得最轻的 */
const score = ({ sky, hour, season }: Piece['when'], n: Now) => (sky ? (sky.includes(n.sky) || (n.sky === 'fog' && sky.includes('cloud')) ? (WET.has(n.sky) ? 6 : 2) : WET.has(n.sky) || sky.every((x) => WET.has(x)) ? -20 : -8) : 0) + (hour ? (hour.includes(n.hour) ? 2 : n.hour === 'dawn' && hour.includes('day') ? -5 : -9) : 0) + (season ? (season.includes(n.season) ? 1 : -9) : 0);
/** 此刻该拿哪一篇：挑分数高的几篇，按日子轮着来 */
export const pick = (n: Now, all = PIECES): Piece => { const k = all.map((p) => score(p.when, n)), top = Math.max(...k), near = all.filter((_, i) => k[i] >= Math.max(top < 0 ? -99 : 0, top - 3)); return near[n.day % near.length]; };
