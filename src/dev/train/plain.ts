// 书页上用的两件小事：把 Markdown 收成白文（题图页的摘句、透过来的背字），日期怎么写。Seat.tsx 和校样（galley.ts）共用
import { stripCoverDef } from '../../lib/coverImage';

export const plain = (s: string) => stripCoverDef(s).replace(/```[\s\S]*?```/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/^\s*[-*_]{3,}\s*$/gm, '').replace(/^[#>\-*+\s]+/gm, '').replace(/[*_`~$|]/g, '').trim();
export const dayOf = (at: number) => { const d = new Date(at); return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`; };
