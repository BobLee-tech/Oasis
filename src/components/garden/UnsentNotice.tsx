// src/components/garden/UnsentNotice.tsx
// 📮 没能传到文章库的，说一声。稿子在这台电脑上，会自己再传（lib/outbox.ts），这里只负责让人知道、能催一下。
import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { outbox } from '../../hooks/useGarden';

const WHY = { login: '登录过期了，重新登录就会接着传。', net: '网络没通，通了会自动再传。', other: '文章库没收下，过一会儿会自动再传。' } as const;

export const UnsentNotice = ({ onSignIn }: { /** 没登录时才有 */ onSignIn?: () => void }) => {
  const { waiting, sending, trouble, frail } = useSyncExternalStore(outbox.subscribe, outbox.state);
  if (!waiting.length || !trouble) return null;
  return createPortal(
    <div role="status" className="fixed left-1/2 top-5 z-[1100] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-4 rounded-2xl bg-[#2a1a10]/95 px-5 py-3 font-serif text-sm leading-relaxed text-[#fff6e4] shadow-2xl">
      <span>{waiting.length > 1 ? `${waiting.length} 篇文章` : `《${waiting[0].title}》`}还没传到文章库，{frail ? '这台电脑也存不下了，先别关这一页。' : '已经存在这台电脑上。'}{WHY[onSignIn ? 'login' : trouble]}</span>
      <button type="button" disabled={sending && !onSignIn} onClick={() => (onSignIn ? onSignIn() : void outbox.flush())} className="min-h-9 shrink-0 rounded-full border border-[#fff6e4]/40 px-4 outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#39C5BB] disabled:opacity-50">{onSignIn ? '登录' : sending ? '正在传' : '现在再传'}</button>
    </div>, document.body);
};
