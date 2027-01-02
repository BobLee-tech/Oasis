// 🚃 窗边：正式首页。火车窗边坐着奈，桌上的书是文章、唱机是曲库、信是尺牍、手机是工坊的三件作品。
//   场景本身在 src/dev/train/（Seat.tsx 起头，全程 three.js，不进首屏包），与演示页 docs/train.html 同一份代码。
//   Bob 登录了，桌上多一支笔：点它就摊开写作页（由 App.tsx 打开），发表完书翻到那一篇。
//   这里只管四件事：提笔、懒加载、起不来时交回原来的入口页（onFail）、站名点开后去别处的那一排门。
import { Component, Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { AppView } from '../types/auth';
import { PLACE_NAME } from '../lib/places';
import { openPalette } from '../lib/palette';
import { OasisDock } from './OasisDock';

/** 只取一次：第二次 import 时 Vite 看见样式表的 link 已经在，就不等它下完，场景会先跑起来，信和书上的字拿后备字体画 */
let coming: Promise<{ default: typeof import('../dev/train/Seat').Site }> | null = null;
/* eslint-disable-next-line react-refresh/only-export-components -- App 在渲染前就先去取 */
export const loadWindow = () => (coming ??= import('../dev/train/Seat').catch(() => new Promise((k) => setTimeout(k, 1500)).then(() => import('../dev/train/Seat'))).then((m) => ({ default: m.Site }), (e: unknown) => { coming = null; throw e; })); // 断一次就再取一次
const Site = lazy(loadWindow);

/** 等待画面：index.html 里那段（车厢里先亮一盏灯）。坐定过一次以后，回来就不再等 */
const wait = () => (window as unknown as { oasisWait?: { show: () => void; done: () => void; hide: () => void } }).oasisWait;
let seated = false;

class Guard extends Component<{ onFail: () => void; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.bad ? null : this.props.children; }
}

interface OasisWindowProps {
  onGo: (view: AppView, origin?: { x: number; y: number }) => void;
  /** 没有 WebGL2、断网、脚本没下来：换回原来的入口页 */
  onFail: () => void;
  /** 登录了才有：拿起桌上那支笔，带 id 是改那一篇 */
  onWrite?: (id?: string) => void;
  /** 写作页开着 */
  away?: boolean;
  /** 书的那一份文章只在坐下时取一次：发表以后换一个数，让它重新坐一回 */
  issue: number;
}

const link = 'min-h-11 px-4 font-serif text-[15px] tracking-[0.12em] text-[#fff6e4] cursor-pointer rounded-full outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#39C5BB] transition-colors';

export const OasisWindow = ({ onGo, onFail, onWrite, away, issue }: OasisWindowProps) => {
  const [open, setOpen] = useState(false);
  const reduce = !!useReducedMotion();
  // 一打开就是窗边：等待画面已经亮着，不再淡入；从别处走回来才浮起来
  const [cold] = useState(() => !seated && document.getElementById('wait')?.dataset.on !== undefined);
  const ready = useCallback(() => { seated = true; wait()?.done(); }, []);
  useEffect(() => { (window as unknown as { oasisHold?: () => void }).oasisHold?.(); /* 手机的保险，见 index.html */ if (!seated) wait()?.show(); return () => wait()?.hide(); }, []);
  const toggle = useCallback(() => setOpen((v) => !v), []);

  // 门开着时，Esc 只关门，不传给场景
  useEffect(() => {
    if (!open) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    window.addEventListener('keydown', f, true);
    return () => window.removeEventListener('keydown', f, true);
  }, [open]);

  return (
    <motion.div
      className="absolute inset-0 z-10 isolate"
      initial={{ opacity: cold ? 1 : 0 }} animate={{ opacity: 1, transition: { duration: reduce ? 0.2 : 0.7, ease: [0.4, 0, 0.3, 1] } }}
      /* 化开之前先停一拍，底下那一处趁这时备好；去处直接从窗边里显出来，中间没有空白 */
      exit={{ opacity: 0, pointerEvents: 'none', transition: reduce ? { duration: 0.2 } : { duration: 0.75, delay: 0.3, ease: [0.4, 0, 0.3, 1] } }}
    >
      <Guard onFail={onFail}>
        <Suspense fallback={<div className="absolute inset-0 bg-[#0d0906]" aria-hidden />}>
          <Site key={issue} onName={toggle} onFail={onFail} onReady={ready} onWrite={onWrite} away={away} />
        </Suspense>
      </Guard>
      <AnimatePresence>
        {open && (
          <motion.div
            key="doors"
            className="fixed inset-0 z-[90] flex flex-col items-center justify-end gap-2 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] bg-gradient-to-t from-[#140b06]/70 via-[#140b06]/15 to-transparent"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0.1 : 0.28 }}
            onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
          >
            <div className="flex items-center gap-1">
              <button type="button" className={link} onClick={() => onGo('orchard')}>{PLACE_NAME.orchard}</button>
              <button type="button" className={link} onClick={() => onGo('yuantu')}>展卷看园</button>
              <button type="button" className={link} onClick={() => { setOpen(false); openPalette(); }}>寻找</button>
            </div>
            {/* 车厢里总是暗底，用夜里那一套颜色才看得清 */}
            <div className="dark"><OasisDock currentView="welcome" onViewChange={onGo} /></div>
            <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="px-3 py-1 font-serif text-xs text-[#fff6e4]/80 hover:text-[#fff6e4] rounded outline-none focus-visible:ring-2 focus-visible:ring-[#39C5BB]">窗外的天气来自 Open-Meteo</a>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
