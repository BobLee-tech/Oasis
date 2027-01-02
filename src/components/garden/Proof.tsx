// src/components/garden/Proof.tsx
// 📖 校样：发表前最后看一眼，书里会是什么样子。左右两页就是书页本身（src/dev/train/galley.ts），不是另画的预览。
//   日期写的是今天，也就是发表的这一天；想写成开稿那天，点一下日期。
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { BlogPost, PostStatus } from '../../hooks/useGarden';
import type { Galley } from '../../dev/train/galley';

interface ProofProps {
  title: string;
  content: string;
  id: string | null;
  /** 哪天开的稿；头一回写、还没存过的没有 */
  begun?: number;
  posts: BlogPost[];
  color: string;
  onBack: () => void;
  onPublish: (status: PostStatus, origin: { x: number; y: number }, date?: number) => void;
}

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
const day = (at: number) => new Date(at).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });

export const Proof: React.FC<ProofProps> = ({ title, content, id, begun, posts, color, onBack, onPublish }) => {
  const [today] = useState(() => Date.now());
  const [useBegun, setUseBegun] = useState(false);
  const [unlisted, setUnlisted] = useState(false);
  const [g, setG] = useState<Galley | 'bad' | null>(null);
  const [n, setN] = useState(0);
  const left = useRef<HTMLDivElement>(null), right = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null);
  const date = useBegun && begun ? begun : today;
  const older = begun !== undefined && !sameDay(begun, today);
  // 这一刻的样子：打开校样以后正文不会再变
  const draft = useMemo(() => ({ id: id ?? 'new', title: title.trim() || '还没有题目', content, createdAt: today }) as BlogPost, [id, title, content, today]);
  const [shelf] = useState(() => posts.filter(p => p.status === 'published' && p.id !== id));

  useEffect(() => {
    let off = false;
    import('../../dev/train/galley')
      .then(m => m.galley(draft, shelf, 1))
      .then(r => { if (!off) setG(r); }, (e: unknown) => { console.error('校样没排出来', e); if (!off) setG('bad'); });
    return () => { off = true; };
  }, [draft, shelf]);

  useEffect(() => {
    if (!g || g === 'bad') return;
    const [l, r] = g.draw(n, date);
    for (const [box, c] of [[left.current, l], [right.current, r]] as const) { c.style.cssText = 'display:block;width:100%;height:100%'; if (box && box.firstChild !== c) box.replaceChildren(c); }
  }, [g, n, date]);

  const spreads = g && g !== 'bad' ? g.spreads : 1;
  const turn = (d: number) => setN(v => Math.max(0, Math.min(spreads - 1, v + d)));
  useEffect(() => { root.current?.focus(); }, []);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      // 校样开着时，底下写作页的快捷键都先歇着；⌘⏎ 连按两下也不会一路按到发表
      if (e.metaKey || e.ctrlKey) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); } return; }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); setN(v => Math.max(0, Math.min(spreads - 1, v + (e.key === 'ArrowLeft' ? -1 : 1)))); }
    };
    window.addEventListener('keydown', f, true);
    return () => window.removeEventListener('keydown', f, true);
  }, [spreads]);

  const quiet = 'min-h-10 px-4 rounded-full font-serif text-sm text-[#f3e6cf]/85 hover:text-[#fff6e4] hover:bg-white/10 outline-none focus-visible:ring-2 focus-visible:ring-[#39C5BB] transition-colors disabled:opacity-25 disabled:pointer-events-none';
  return createPortal(
    <div ref={root} tabIndex={-1} data-writer role="dialog" aria-modal="true" aria-label="校样" className="fixed inset-0 z-[1000] flex flex-col items-center justify-center gap-5 px-6 py-6 outline-none bg-[radial-gradient(120%_90%_at_50%_30%,#3d2819_0%,#21140c_70%,#150c07_100%)]">
      <div className="relative flex min-h-0 flex-1 w-full items-center justify-center">
        {/* 一页 1024 比 1467，两页并排；宽高哪边紧就按哪边 */}
        <div className="relative flex shadow-[0_30px_80px_-20px_rgba(0,0,0,.75)] rounded-[3px] overflow-hidden bg-[#faeed3]" style={{ width: 'min(calc(100vw - 9rem), calc((100vh - 8.5rem) * 1.396))', aspectRatio: '2048 / 1467' }} aria-label={`第 ${n + 1} 个对开，共 ${spreads} 个`}>
          <div ref={left} className="w-1/2 h-full" />
          <div ref={right} className="w-1/2 h-full" />
          {!g && <p role="status" className="absolute inset-0 grid place-items-center font-serif text-[#80603f]">正在排版</p>}
          {g === 'bad' && <p role="alert" className="absolute inset-0 grid place-items-center font-serif text-[#80603f]">校样没排出来，稿子没事。可以直接发表，也可以回去再试一次。</p>}
        </div>
        <button type="button" aria-label="前一页" disabled={n <= 0} onClick={() => turn(-1)} className={`${quiet} absolute left-0 grid h-14 w-14 place-items-center !px-0`}><svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M14.5 5.5 8 12l6.5 6.5" /></svg></button>
        <button type="button" aria-label="后一页" disabled={n >= spreads - 1} onClick={() => turn(1)} className={`${quiet} absolute right-0 grid h-14 w-14 place-items-center !px-0`}><svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9.5 5.5 16 12l-6.5 6.5" /></svg></button>
      </div>
      <div className="flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <button type="button" onClick={onBack} className={quiet}>回去改</button>
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-serif text-sm text-[#f3e6cf]/85">
          {older ? <button type="button" onClick={() => setUseBegun(v => !v)} className={`${quiet} underline decoration-dotted underline-offset-4`} title={useBegun ? '改回今天' : `写成开稿那天：${day(begun)}`}>{day(date)}{useBegun ? '（开稿那天）' : '（今天）'}</button> : <span className="px-4">{day(date)}</span>}
          <button type="button" aria-pressed={unlisted} onClick={() => setUnlisted(v => !v)} className={`${quiet} underline decoration-dotted underline-offset-4`} title={unlisted ? '改成谁都看得到' : '改成不进书、不进目录，只有拿到链接的人能看'}>{unlisted ? '拿到链接才看得到' : '所有人都看得到'}</button>
          {!title.trim() && <span role="status" className="px-2 text-[#ffb7a0]">还没有题目</span>}
          {g && g !== 'bad' && g.missing > 0 && <span role="status" className="px-2 text-[#ffb7a0]">有 {g.missing} 张图在书里显示不出来</span>}
        </div>
        <button type="button" disabled={!g} onClick={e => { const r = e.currentTarget.getBoundingClientRect(); onPublish(unlisted ? 'unlisted' : 'published', { x: r.left + r.width / 2, y: r.top + r.height / 2 }, useBegun ? begun : undefined); }}
          className="min-h-10 rounded-full px-8 font-serif text-sm text-white shadow-lg outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-30" style={{ backgroundColor: color }}>发表</button>
      </div>
    </div>, document.body);
};
