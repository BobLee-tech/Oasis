// 书的最后几页：工坊里的三件作品。文字全部取自 data/projects.ts，不改口径；一件一叶，左页是整幅图版，右页起是经过。
import { PROJECTS, type Project, type StoneKind } from '../../data/projects';
import type { BlogPost } from '../../hooks/useGarden';

const WHO: Record<StoneKind, string> = { h: '人', m: '模型', r: '规则' };
const body = (p: Project) => [`![](${p.still})`, `> ${p.line}`, `${p.award.join(' · ')}`, `${p.role} · ${p.team} · ${p.stack} · ${p.when}${p.whenNote ? `（${p.whenNote}）` : ''} · 左页是${p.capture}`, '## 问题', p.problem, p.decision,
  '## 怎么运转', p.stones.map((s, i) => `${i + 1}. **${s.name}** · ${WHO[s.kind]}${s.sub ? ` · ${s.sub}` : ''}`).join('\n'), p.branch ? `${p.branch.why}时，改由${p.branch.stone.name}。` : '',
  '## 做了什么', p.did.map(([a, b]) => `- **${a}** ${b}`).join('\n'), '## 一个取舍', `**${p.adr.title}**`, p.adr.ctx, p.adr.dec, `代价：${p.adr.cost}`, '## 结果', p.result, p.resultFlag ? `*${p.resultFlag}*` : '',
  '## 出处', [`- [看短片](${p.promo})`, ...(p.posts ?? []).map((x) => `- 园中文章 [${x.title}](#/garden/${x.id})`), ...p.links.map((l) => (l.href ? `- [${l.label}](${l.href}) ${l.note}` : `- ${l.label} · ${l.note}`))].join('\n')].filter(Boolean).join('\n\n');
export const isWork = (p?: { id: string }) => !!p?.id.startsWith('atelier/');
export const WORKS: BlogPost[] = PROJECTS.map((p) => ({ id: `atelier/${p.id}`, title: p.title, excerpt: p.line, date: `${p.when} · ${p.honor}`, createdAt: +new Date(p.kuanDate), updatedAt: +new Date(p.kuanDate), growth: 'evergreen', status: 'published', type: '作品', tags: [], color: p.color, content: body(p) }) as BlogPost);
