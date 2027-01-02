// src/App.tsx
import { useState, useEffect, useRef, useCallback, Suspense, lazy } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { layerVariants, reducedLayerVariants, BLOOM_EASE, type RippleOrigin } from './lib/transitions';
import { useAuth } from './hooks/useAuth';
import { useGarden, filterVisible } from './hooks/useGarden';
import { playTrack, getPlayerSnapshot, switchTrack, PLAYLIST } from './hooks/useSoundscape';
import { useHashRoute, parseHash } from './lib/route';
import { useAutoTheme } from './hooks/useAutoTheme';
import { isLateNight } from './lib/timeContext';
import { openWithMusic } from './lib/opening';
import { termTint } from './lib/solarTerms';
import { NIGHT_REMINDERS, MIKU_WHISPERS } from './data/quotes';

// 🚃 首页是窗边；画不了 3D 的浏览器、上回被系统关掉的手机（index.html 里的保险）用原来的入口页
const hasWebGL2 = !(window as unknown as { oasisLight?: boolean }).oasisLight && (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();

const WHISPERS = [...NIGHT_REMINDERS, ...MIKU_WHISPERS];
import { useCoarsePointer } from './hooks/useCoarsePointer';
import { getVisitorAlias } from './lib/visitor';
import { onRipple } from './lib/rippleSignal';

import { OasisBackground } from './components/OasisBackground';
import { OasisGarden } from './components/OasisGarden';
import { OasisBottomChrome } from './components/OasisBottomChrome';
import { OasisWindow, loadWindow } from './components/OasisWindow';
import { UnsentNotice } from './components/garden/UnsentNotice';
import { SignIn } from './components/garden/SignIn';
import type { Shown } from './components/garden/Writer';
import { GardenViewSwitch } from './components/GardenViewSwitch';
import { SCENE_OF } from './components/yuantu/scenes';
import { OasisPalette, type PaletteView } from './components/OasisPalette';
import { openPalette } from './lib/palette';

// 🪷 次级场所懒加载：首屏只需外壳（窗边的场景在 OasisWindow 里自己懒加载），其余场所（含各自的
//    markdown/highlight.js/图表等重依赖）按需拆包，切换时才拉取，减轻首屏体积。
const OasisOrchard = lazy(() => import('./components/OasisOrchard').then(m => ({ default: m.OasisOrchard })));
const OasisGallery = lazy(() => import('./components/OasisGallery').then(m => ({ default: m.OasisGallery })));
const OasisResonance = lazy(() => import('./components/OasisResonance').then(m => ({ default: m.OasisResonance })));
const OasisLights = lazy(() => import('./components/OasisLights').then(m => ({ default: m.OasisLights })));
const OasisAtelier = lazy(() => import('./components/OasisAtelier').then(m => ({ default: m.OasisAtelier })));
// 📜 园图：three.js 与卷的引擎都在这个 chunk 里，只有展卷时才拉
const OasisYuantu = lazy(() => import('./components/OasisYuantu').then(m => ({ default: m.OasisYuantu })));

import type { BgPhase, AppView } from './types/auth';

// 🌾 噪点是静态纹理，预烘焙后只需平铺一次；移动端仍隐藏以节省合成层。
const NoiseOverlay = () => (
  <div
    aria-hidden
    className="oasis-noise pointer-events-none absolute inset-0 z-50 opacity-[0.035] hidden md:block"
    style={{ backgroundImage: 'url(/textures/noise-128.png)', backgroundRepeat: 'repeat' }}
  />
);

// 🫧 涟漪：只为「留下痕迹」的动作晕开一圈水波——发布文章、留下一片落叶、⌘K 执行命令，
//   由 emitRipple() 精确触发（见 lib/rippleSignal.ts），而不是每次点击都响一次。
//   到处响的信号等于没有信号；切换场所另有专属的 RippleBloom，不重复。
type Ripple = { id: number; x: number; y: number; color: string };
const ClickRipples = () => {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  // 触屏设备走轻量版：只保留主涟漪细环，去掉模糊柔光与余韵二环，滑动/点按不掉帧
  const coarse = useCoarsePointer();
  const reduceMotion = !!useReducedMotion();

  useEffect(() => {
    // 与界面主色调呼应的柔和色板：初音绿 / 樱粉 / 月白
    const palette = ['rgba(57,197,187,0.55)', 'rgba(255,183,197,0.5)', 'rgba(226,232,240,0.55)'];
    let i = 0;
    const unsubscribe = onRipple(({ x, y }) => {
      if (reduceMotion) return;
      const id = performance.now() + Math.random();
      const color = palette[i++ % palette.length];
      setRipples(prev => [...prev.slice(-4), { id, x, y, color }]);
      window.setTimeout(() => setRipples(prev => prev.filter(r => r.id !== id)), 3200);
    });
    return unsubscribe;
  }, [reduceMotion]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[300] overflow-hidden">
      <AnimatePresence>
        {ripples.map(r => (
          <span key={r.id} className="absolute" style={{ left: r.x, top: r.y }}>
            {/* 落点的一点柔光，像水珠触面后缓缓晕开 */}
            {!coarse && (
              <motion.span
                className="absolute rounded-full blur-[4px]"
                style={{ x: '-50%', y: '-50%', background: `radial-gradient(circle, ${r.color} 0%, transparent 72%)` }}
                initial={{ width: 14, height: 14, opacity: 0.55 }}
                animate={{ width: 78, height: 78, opacity: 0 }}
                transition={{ duration: 1.7, ease: 'easeOut' }}
              />
            )}
            {/* 主涟漪细环：从容地荡开，长长的尾韵 */}
            <motion.span
              className="absolute rounded-full"
              style={{ x: '-50%', y: '-50%', border: `1.5px solid ${r.color}` }}
              initial={{ width: 6, height: 6, opacity: 0.55 }}
              animate={{ width: 230, height: 230, opacity: 0 }}
              transition={{ duration: 2.5, ease: [0.22, 0.61, 0.36, 1] }}
            />
            {/* 第二圈延迟扩散，水波荡开的余韵 */}
            {!coarse && (
              <motion.span
                className="absolute rounded-full"
                style={{ x: '-50%', y: '-50%', border: `1px solid ${r.color}` }}
                initial={{ width: 6, height: 6, opacity: 0 }}
                animate={{ width: 168, height: 168, opacity: [0, 0.32, 0] }}
                transition={{ duration: 2.8, ease: [0.22, 0.61, 0.36, 1], delay: 0.35, times: [0, 0.25, 1] }}
              />
            )}
          </span>
        ))}
      </AnimatePresence>
    </div>
  );
};

// 🌙 深夜低语：23:00–4:59 到访时，底部浮起一句温柔提醒后缓缓散去；每次会话只说一次，不扰人。
const NightWhisper = () => {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!isLateNight() || sessionStorage.getItem('oasis_night_whispered')) return;
    // ⚠️ 标记必须在真正展示（show 定时器触发）时才写入，不能在这里同步写：
    //   StrictMode 开发模式会先「挂载→卸载」空跑一次 effect 再正式挂载，若在此处同步标记，
    //   空跑的那一次会抢先占用标记，导致真正存活的那次直接被挡在门外、永远不展示。
    const show = setTimeout(() => {
      sessionStorage.setItem('oasis_night_whispered', '1');
      setMsg(WHISPERS[Math.floor(Math.random() * WHISPERS.length)]);
    }, 4000);   // 等入场安顿好再轻声说
    const hide = setTimeout(() => setMsg(null), 14000);  // 停留 10 秒后散去
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, []);
  return (
    <AnimatePresence>
      {msg && (
        <motion.div
          initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -8, filter: 'blur(6px)' }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[350] rounded-full backdrop-blur-md bg-white/40 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 shadow-sm pointer-events-none px-6 py-3"
        >
          <span className="font-serif text-sm text-slate-500 dark:text-slate-300 whitespace-nowrap">
            <span className="mr-2">🌙</span>{msg}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const Clock = () => {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <>{time.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' })} · OASIS</>;
};

const OasisHUD = ({ showClock, tucked, onClockTap }: { showClock: boolean; tucked?: boolean; onClockTap?: () => void }) => (
  <div className="pointer-events-none absolute inset-5 md:inset-8 z-40 flex flex-col justify-between mix-blend-difference text-slate-400">
    <div className="flex justify-between items-start">
      <span className="font-mono text-xs leading-none opacity-30 max-md:invisible">+</span>
      {/* 手机上时钟和左上那排按钮同一行，不落到页头的字上 */}
      <div className={`flex flex-col items-end gap-3 max-md:pt-3 transition-opacity duration-300 ${tucked ? 'max-md:opacity-0 max-md:invisible' : ''}`}>
        <span className="font-mono text-xs leading-none opacity-30 max-md:hidden">+</span>
        <AnimatePresence>
          {showClock && (
            <motion.div onClick={onClockTap} initial={{ opacity: 0, x: 10 }} animate={{ opacity: .75, x: 0 }} transition={{ duration: 2 }} className="font-mono text-[10px] tracking-[0.3em] whitespace-nowrap pointer-events-auto select-none">
              <Clock />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
    <div className="flex justify-between items-end">
      <span className="font-mono text-xs leading-none opacity-30">+</span><span className="font-mono text-xs leading-none opacity-30">+</span>
    </div>
  </div>
);

// 🌫️ 单层视图容器：先退场再入场（AnimatePresence mode="wait"），避免新旧两个重量级场所
// 同时挂载导致内容重叠、争抢主线程；底层 OasisBackground 常驻，退场期间露出的是禅境底色而非闪白。
// 只动 opacity + 极轻 scale（合成器层），永不触发整屏重绘，因此丝滑无抖动。
const ViewLayer = ({ reduce, view, children }: { reduce: boolean; view: AppView; children: ReactNode }) => (
  <motion.div
    className="absolute inset-0 flex items-center justify-center"
    custom={view}
    variants={reduce ? reducedLayerVariants : layerVariants}
    initial="initial" animate="animate" exit="exit"
  >
    {children}
  </motion.div>
);

// 🪷 场所骨架：懒加载的场所（含各自的 markdown/highlight.js 等重依赖）拉取期间的占位。
//   关键在于它挂在 ViewLayer 内部——涟漪转场终于有了一个「已经在场」的东西可以落地，
//   而不是荡在 Suspense fallback={null} 留下的空白上。只用 opacity 呼吸，合成器友好。
const PlaceSkeleton = () => {
  const reduce = !!useReducedMotion();
  return (
    <div className="w-full max-w-2xl px-6 flex flex-col items-center gap-5" aria-hidden>
      <motion.div
        className="h-2 w-28 rounded-full bg-oasis-teal/25"
        animate={reduce ? undefined : { opacity: [0.35, 0.6, 0.35] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      />
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="h-24 w-full rounded-3xl bg-slate-400/[0.08] dark:bg-white/[0.05]"
          animate={reduce ? undefined : { opacity: [0.35, 0.55, 0.35] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', delay: i * 0.15 }}
        />
      ))}
    </div>
  );
};

// 🫫 水波涟漪：落点处一圈圈细环渐次荡开，如雨滴落水般轻盈舒缓；中心仅一抹弥散柔光衬底。
// 仅 transform scale + opacity（合成器友好），细环带微模糊柔边，airy 不厚重、无廉价硬环。
// 前往音乐页时只荡一圈、用正在放的那首歌的颜色——告诉你走进的是这首歌，而不是又一次开场。
//   颜色在这道涟漪挂载时取一次（每次切换 key 都换，所以是那一刻的曲目）。
const RippleBloom = ({ origin, view }: { origin: RippleOrigin; view: AppView }) => {
  const [tint] = useState(() => (view === 'soundscape' ? getPlayerSnapshot().track.color : undefined));
  const anchor = { left: origin.x, top: origin.y, x: '-50%', y: '-50%' } as const;
  // 三圈错峰荡开的涟漪：渐次延迟 + 渐淡，营造水面一圈圈舒展、缓缓平息的层次。
  const rings = tint
    ? [{ color: `color-mix(in srgb, ${tint} 55%, transparent)`, w: 1.5, to: 5.4, op: 0.6, delay: 0, dur: 0.9 }]
    : [
      { color: 'rgba(57,197,187,0.42)', w: 1.5, to: 5.4, op: 0.7, delay: 0, dur: 1.6 },
      { color: 'rgba(57,197,187,0.30)', w: 1.2, to: 4.6, op: 0.55, delay: 0.18, dur: 1.7 },
      { color: 'rgba(255,183,197,0.34)', w: 1.2, to: 3.9, op: 0.5, delay: 0.36, dur: 1.8 },
    ];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[39]">
      {/* 中心弥散柔光：轻轻衬底，不抢戏 */}
      <motion.span
        className="absolute rounded-full"
        style={{
          ...anchor, width: 360, height: 360, filter: 'blur(10px)',
          background: tint
            ? `radial-gradient(circle, color-mix(in srgb, ${tint} 28%, transparent) 0%, color-mix(in srgb, ${tint} 9%, transparent) 44%, transparent 72%)`
            : 'radial-gradient(circle, rgba(57,197,187,0.30) 0%, rgba(57,197,187,0.10) 44%, transparent 72%)',
        }}
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: 2.2, opacity: [0, 0.55, 0] }}
        transition={{ duration: tint ? 0.9 : 1.5, ease: BLOOM_EASE, times: [0, 0.14, 1] }}
      />
      {/* 渐次荡开的涟漪细环 */}
      {rings.map((r, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{ ...anchor, width: 150, height: 150, border: `${r.w}px solid ${r.color}`, filter: 'blur(0.6px)' }}
          initial={{ scale: 0.3, opacity: r.op }}
          animate={{ scale: r.to, opacity: 0 }}
          transition={{ duration: r.dur, ease: BLOOM_EASE, delay: r.delay }}
        />
      ))}
    </div>
  );
};

// 🖋️ 收藏 #/write，点开就写：写作页先出来，窗边等写完再坐进去，不和打字抢
const pen = () => import('./components/garden/WindowWriter');
const WindowWriter = lazy(() => pen().then(m => ({ default: m.WindowWriter })));
const WRITE = '#/write';
const startWriting = window.location.hash === WRITE;
if (startWriting) void pen().catch(() => undefined);

// 🚃 一打开就是窗边的话，不演黑场：等待画面在 index.html 里，场景的代码也不等 React，先去取
const startAtWindow = hasWebGL2 && parseHash(window.location.hash).view === 'welcome';
if (startAtWindow && !startWriting) void loadWindow().catch(() => undefined);
else (window as unknown as { oasisWait?: { hide: () => void } }).oasisWait?.hide(); // 没有 WebGL2：收起等待画面，走旧入口页

function App() {
  const { isAdmin, isLoading: authLoading, logout } = useAuth();

  const { route, navigate } = useHashRoute();

  const [terminalStatus, setTerminalStatus] = useState<'checking' | 'locked' | 'granted'>(startAtWindow ? 'granted' : 'checking');
  const [bgPhase, setBgPhase] = useState<BgPhase>(startAtWindow ? 'zen' : 'cyber');
  // 🧭 带 hash 直达：刷新 / 分享链接进入 #/garden 等地址时跳过欢迎入场，直落对应场所
  const [appView, setAppView] = useState<AppView>(() => parseHash(window.location.hash).view);
  
  const [simulateGuest, setSimulateGuest] = useState(false);
  const effectiveIsAdmin = isAdmin && !simulateGuest;
  
  // 🌗 日夜：默认 AUTO 跟随时间流转，也可手动锁定
  const { mode: themeMode, isDark: isDarkMode, cycleMode } = useAutoTheme();

  // 📱 窄屏：往下读时把顶上那排按钮和时钟收起来，不压在字上；回到顶上再出来
  const [tuckedIn, setTuckedIn] = useState<AppView | null>(null);
  const tucked = tuckedIn === appView;
  useEffect(() => {
    const f = (e: Event) => {
      const t = e.target instanceof Element ? e.target : document.scrollingElement;
      if (!t || t.clientHeight < window.innerHeight * 0.5) return; // 横着滑的筛选栏、小面板不算
      setTuckedIn(t.scrollTop > 48 ? appView : null);
    };
    document.addEventListener('scroll', f, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', f, { capture: true });
  }, [appView]);

  // 🫧 涟漪转场：记录每次切换的落点（被点击的 Dock 图标中心），并用自增 key 触发一道扩散水波。
  const prefersReducedMotion = useReducedMotion();
  // 📱 触屏：场所切换关闭水波转场，减少额外合成层，缓解移动端卡顿。
  const coarse = useCoarsePointer();
  const [revealOrigin, setRevealOrigin] = useState<RippleOrigin>({
    x: typeof window !== 'undefined' ? window.innerWidth / 2 : 0,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.92 : 0,
  });
  const [waveKey, setWaveKey] = useState(0);

  // 🚃 窗边起不来（没有 WebGL2、断网）就落回原来的入口页
  const [windowOk, setWindowOk] = useState(hasWebGL2);
  const atWindow = appView === 'welcome' && windowOk;
  // 刚从窗边出来：新的一处在窗边底下先到位，不另外淡入
  const [fromWindow, setFromWindow] = useState(atWindow);
  if (atWindow && !fromWindow) setFromWindow(true);
  const handleWindowFail = useCallback(() => setWindowOk(false), []);

  // 🌫️ 转场闸门：场所交接期间给根节点打标记，让超大模糊层与混合层暂时退场。
  const [transitioning, setTransitioning] = useState(false);
  const transitionTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
  }, []);

  // 📜 园图从哪一处进来：卷展到那一景、页脚的「回到」也回那里
  const [yuantuFrom, setYuantuFrom] = useState<AppView | undefined>(undefined);

  const handleViewChange = (view: AppView, origin?: RippleOrigin) => {
    if (origin) setRevealOrigin(origin);
    setWaveKey(k => k + 1);
    setTransitioning(true);
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
    // 0.5s 退场 + 0.6s 入场，再留一点懒加载余量；音乐页是 0.2s + 0.28s（lib/transitions.ts）。
    transitionTimer.current = window.setTimeout(() => setTransitioning(false), view === 'soundscape' ? 650 : 1250);
    setAppView(view);
    if (view === 'yuantu') {
      setYuantuFrom(appView);
      navigate('yuantu', SCENE_OF[appView]); // #/yuantu/<景>：刷新或分享也展到同一景
    } else {
      navigate(view); // 同步地址栏，切换场所即可被收藏 / 分享 / 后退
    }
  };


  // ⬅️ 浏览器后退 / 前进：hash 变化时把场所切回对应视图（首页是窗边时也能退回座位；退路用的旧入口页会自动进园，不回）
  //   渲染期比对上一次的 route.view，不在 effect 里 setState（省一轮级联渲染）
  const [prevRouteView, setPrevRouteView] = useState(route.view);
  if (route.view !== prevRouteView) {
    setPrevRouteView(route.view);
    if ((route.view !== 'welcome' || windowOk) && route.view !== appView) {
      setWaveKey(k => k + 1);
      setAppView(route.view);
    }
  }

  // 🎵 借景到一首歌：#/resonance/<曲目 id>（文章里写 [歌名](#/resonance/y_23_04) 即可）
  //   选中那首；正在放就换过去接着放，没在放就只摆上唱机，不替读者按播放。
  useEffect(() => {
    if (route.view !== 'soundscape' || !route.itemId) return;
    const t = PLAYLIST.find(x => x.id === route.itemId);
    if (t) switchTrack(t);
  }, [route.view, route.itemId]);

  useEffect(() => {
    if (isDarkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [isDarkMode]);

  // 📱 手机状态栏的颜色跟着眼前的画面：车厢是深木色，别处跟昼夜（手动锁定昼夜时也对）
  useEffect(() => {
    const c = atWindow ? '#17100b' : isDarkMode ? '#0A0F1D' : '#FAF8F3';
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', c));
  }, [atWindow, isDarkMode]);

  // 🚪 默认即访客：入场节奏自己掌控，不再挂在鉴权结果上——
  //   受限/内嵌浏览器里 supabase 依赖的 navigator.locks 偶尔会卡死，鉴权慢一点只该让
  //   「站主功能」（isAdmin 相关的编辑按钮/草稿）晚一拍到位，绝不该让访客永远卡在黑屏。
  //   useAuth 内部的 getSession() 有独立的 3s 超时兜底，isAdmin 最终仍会正确落定。
  useEffect(() => {
    const t = setTimeout(() => {
      setTerminalStatus('granted'); setBgPhase('zen');
    }, 600);
    return () => clearTimeout(t);
  }, []);

  // 🖋️ 提笔：桌上那支笔、` 键、#/write、连点时钟，都到这里。登录过就直接摊开写作页，没登录先登录，登完接着写
  const [desk, setDesk] = useState<{ n: number; id?: string } | null>(null);
  const [writing, setWriting] = useState(false);
  const [issue, setIssue] = useState(0);
  const [signIn, setSignIn] = useState<'write' | 'only' | null>(null);
  const [writeFirst, setWriteFirst] = useState(startWriting); // 直奔写作来的：窗边先不开
  const [wanted, setWanted] = useState(startWriting);         // 地址要写，等登录状态有了说法
  const opened = useRef(false);
  const write = useCallback((id?: string) => { setSimulateGuest(false); setDesk(d => ({ n: (d?.n ?? 0) + 1, id })); }, []);
  const askWrite = useCallback(() => {
    if (document.querySelector('[data-writer], [data-signin]')) return; // 已经开着
    if (isAdmin) write(); else setSignIn('write');
  }, [isAdmin, write]);
  const leaveDesk = useCallback(() => {
    if (window.location.hash === WRITE) window.history.replaceState(null, '', '#/');
    setWriteFirst(false);
  }, []);
  const handleOpen = useCallback((open: boolean) => {
    setWriting(open);
    if (open) opened.current = true;
    else if (opened.current) { opened.current = false; leaveDesk(); }
  }, [leaveDesk]);
  const handleWritten = useCallback((shown: Shown | null) => {
    if (!shown || !atWindow) return; // 花园的列表自己会变，只有窗边的书要重新坐下、翻到那篇
    window.history.replaceState(null, '', shown.gone ? '#/' : `#/book/${encodeURIComponent(shown.id)}`);
    setIssue(v => v + 1);
  }, [atWindow]);
  useEffect(() => {
    const f = () => { if (window.location.hash === WRITE) setWanted(true); };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  useEffect(() => {
    if (!wanted || authLoading) return;
    const t = setTimeout(() => { setWanted(false); askWrite(); }, 0);
    return () => clearTimeout(t);
  }, [wanted, authLoading, askWrite]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t.isContentEditable;
      // 按键位认：中文输入法下这个键打出来的是「·」
      if ((e.code === 'Backquote' || e.key === '`') && !typing && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) { e.preventDefault(); askWrite(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [askWrite]);
  // 登录了，写作页就先备着，点了马上开
  useEffect(() => {
    if (!isAdmin) return;
    const t = setTimeout(() => { void pen().catch(() => undefined); }, startWriting ? 0 : 6000);
    return () => clearTimeout(t);
  }, [isAdmin]);

  // 手机上没有那个键：2.5 秒内连点右上角时钟 5 次
  const clockTaps = useRef<number[]>([]);
  const handleClockTap = () => {
    const now = Date.now();
    clockTaps.current = [...clockTaps.current.filter(ts => now - ts < 2500), now];
    if (clockTaps.current.length >= 5) { clockTaps.current = []; askWrite(); }
  };

  useEffect(() => {
    // 🎵 打开就有音乐。窗边由唱机自己落针（Seat.tsx），别处在这里放
    if (atWindow || terminalStatus !== 'granted') return;
    return openWithMusic(() => playTrack(getPlayerSnapshot().track), { hold: 3000 });
  }, [atWindow, terminalStatus]);

  // 登出后回到访客欢迎页，而非终端锁屏
  const handleLogout = async () => {
    await logout(); setSimulateGuest(false); setAppView('welcome'); navigate('welcome');
  };

  // ✨ 核心修复：纯原生 CSS 类名驱动背景，彻底解放 transition
  const bgClass = bgPhase === 'cyber' ? 'bg-[#050505]' : 'bg-[#FAF8F3] dark:bg-[#0A0F1D]';

  // 🌾 季节光：暖纸底光的主色随四季缓缓流转，变化幅度极小，只为让常客隐约觉得「这里在呼吸」
  const seasonTint = termTint();

  // ⌘K 命令面板：独立的 useGarden 实例（与 Gallery/Orchard 同一模式，频道名自随机，互不冲突）
  const { posts: rawAllPosts } = useGarden();
  const allPosts = filterVisible(rawAllPosts, effectiveIsAdmin);
  const paletteView: PaletteView =
    appView === 'garden' || appView === 'soundscape' || appView === 'orchard' || appView === 'lights' || appView === 'atelier' || appView === 'yuantu'
      ? appView : 'welcome';
  const themeLabel = themeMode === 'auto' ? `AUTO · ${isDarkMode ? '☽' : '☼'}` : themeMode === 'light' ? 'LIGHT' : 'DARK';

  return (
    <div
      data-oasis-transition={transitioning ? 'on' : undefined}
      className={`relative w-screen h-dvh overflow-hidden flex items-center justify-center transition-colors duration-[1500ms] ease-in-out ${bgClass} ${isDarkMode ? 'dark' : ''}`}
    >
      {/* 🌾 暖纸底光：仅亮色可见。左上一抹暖白、右下极淡青，替代纯平「实验室白」，让庭园有和纸的温度。
          夜色下 dark:opacity-0 隐去，交还给星河底色。 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-[1500ms] dark:opacity-0"
        style={{
          background:
            `radial-gradient(120% 90% at 15% 12%, ${seasonTint.wash} 0%, rgba(250,248,243,0.45) 42%, transparent 70%), radial-gradient(90% 80% at 88% 92%, ${seasonTint.accent} 0%, transparent 60%)`,
        }}
      />
      {!atWindow && <NoiseOverlay />}
      <ClickRipples />
      {appView !== 'yuantu' && !atWindow && <OasisHUD showClock={terminalStatus === 'granted' && bgPhase === 'zen'} tucked={tucked} onClockTap={handleClockTap} />}

      <AnimatePresence>
        {terminalStatus === 'granted' && bgPhase === 'zen' && appView !== 'welcome' && (
          <motion.div 
            data-oasis-avoid
            initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 1 }}
            className="absolute top-5 left-5 md:top-8 md:left-8 z-[100] max-w-[calc(100vw-7rem)]"
          >
            <div className={`flex flex-wrap items-center gap-2 md:gap-3 transition-opacity duration-300 ${tucked ? 'max-md:opacity-0 max-md:invisible' : ''}`}>
            <button
              onClick={openPalette}
              className="flex items-center justify-center gap-1.5 font-mono text-[9px] tracking-[0.2em] uppercase w-9 h-9 md:w-auto md:px-3 rounded-full border transition-all duration-700 outline-none backdrop-blur-md bg-white/40 dark:bg-white/5 border-slate-300/40 dark:border-white/10 text-slate-500 dark:text-slate-300 hover:text-[#39C5BB] dark:hover:text-[#39C5BB] hover:border-[#39C5BB]/50 shadow-sm"
              title="⌘K 寻找一片叶子"
              aria-label="打开命令面板"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 shrink-0"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
              <span className="hidden md:inline">⌘K</span>
            </button>

            <button
              onClick={cycleMode}
              className="flex items-center justify-center font-mono text-[9px] tracking-[0.2em] uppercase px-3 py-2 md:px-4 rounded-full border transition-all duration-700 outline-none backdrop-blur-md bg-white/40 dark:bg-white/5 border-slate-300/40 dark:border-white/10 text-slate-500 dark:text-slate-300 hover:text-[#39C5BB] dark:hover:text-[#39C5BB] hover:border-[#39C5BB]/50 shadow-sm"
              title="AUTO 跟随时间自动调节日夜"
            >
              {themeMode === 'auto' ? `◐ AUTO · ${isDarkMode ? '☽' : '☼'}` : themeMode === 'light' ? '☼ LIGHT' : '☽ DARK'}
            </button>

            {isAdmin && (
              <>
                <button 
                  onClick={() => setSimulateGuest(!simulateGuest)} 
                  className={`flex items-center justify-center font-mono text-[9px] tracking-[0.2em] uppercase px-4 py-2 rounded-full border transition-all duration-700 outline-none backdrop-blur-md shadow-sm ${simulateGuest ? 'bg-[#39C5BB] text-white border-[#39C5BB]' : 'bg-white/40 dark:bg-white/5 border-slate-300/40 dark:border-white/10 text-slate-500 dark:text-slate-300 hover:text-slate-600 dark:hover:text-white'}`}
                >
                  {simulateGuest ? '[ VISITOR : ON ]' : '[ VISITOR : OFF ]'}
                </button>
                <button 
                  onClick={handleLogout} 
                  className="flex items-center justify-center font-mono text-[9px] tracking-[0.2em] uppercase px-4 py-2 rounded-full border border-transparent transition-all duration-700 outline-none text-slate-400 dark:text-slate-500 hover:text-[#FFB7C5] dark:hover:text-[#FFB7C5] hover:bg-white/40 dark:hover:bg-white/5"
                >
                  DISCONNECT
                </button>
              </>
            )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!atWindow && <div className="pointer-events-none absolute inset-0 z-30 shadow-[inset_0_0_150px_rgba(0,0,0,0.05)] dark:shadow-[inset_0_0_150px_rgba(0,0,0,0.8)] transition-shadow duration-[1500ms]" />}
      {/* 窗边、尺牍与园图自带不透明的地，樱瓣在底下一瓣也看不见：淡出后停画 */}
      <OasisBackground phase={bgPhase} isDark={isDarkMode} covered={atWindow || appView === 'lights' || appView === 'yuantu'} />
      {terminalStatus === 'granted' && !atWindow && <NightWhisper />}
      <div className="relative w-full h-full flex items-center justify-center z-10">
        {/* 窗边叠在别处上面：走时窗边化开、回来时浮起，底下那一处始终在，不先退空再进来 */}
        <AnimatePresence>
          {terminalStatus === 'checking' && <motion.div key="checking" className="absolute inset-0 bg-[#050505] z-50" exit={{ opacity: 0, transition: { duration: 1 } }} />}
          {terminalStatus === 'granted' && bgPhase === 'zen' && atWindow && !writeFirst && <OasisWindow key="window" onGo={handleViewChange} onFail={handleWindowFail} onWrite={effectiveIsAdmin ? write : undefined} away={writing} issue={issue} />}
          {terminalStatus === 'granted' && bgPhase === 'zen' && appView === 'welcome' && !windowOk && (
            <OasisGarden key="garden" visitorName={effectiveIsAdmin ? "Bob Lee" : (getVisitorAlias() ?? "Visitor")} isReturningUser={effectiveIsAdmin || getVisitorAlias() !== null} onEnterGarden={() => handleViewChange('garden')} onOpenScroll={() => handleViewChange('yuantu')} />
          )}
          {terminalStatus === 'granted' && bgPhase === 'zen' && appView !== 'welcome' && (
            <motion.div key="oasis-arena" className="absolute inset-0 isolate flex items-center justify-center" initial={{ opacity: fromWindow ? 1 : 0 }} animate={{ opacity: 1, transition: { duration: 0.9, ease: [0.32, 0.72, 0, 1] } }} exit={{ opacity: windowOk ? 0.99 : 0 /* 垫在窗边底下，等它浮满；写 1 会当场撤掉 */, transition: { duration: windowOk ? 0.7 : 0.45, ease: [0.4, 0, 0.9, 0.2] } }}>
              {/* 🌫️ 交叉溶解：新旧界面同时在场、同步淡入淡出，无空档不闪白 */}
              {(() => {
                const reduce = !!prefersReducedMotion || coarse;
                // Suspense 挂在每个 ViewLayer 内部（而非包在 AnimatePresence 外层）：
                // 新场所层先完成入场动画、露出骨架，chunk 到位后骨架原地换成真内容——
                // 涟漪转场落在这层「已经在场」的骨架上，而不是 fallback={null} 留下的空白。
                const wrap = (key: string, node: ReactNode) => (
                  <ViewLayer key={key} reduce={reduce} view={appView}>
                    <Suspense fallback={<PlaceSkeleton />}>{node}</Suspense>
                  </ViewLayer>
                );
                return (
                  <AnimatePresence mode="wait" custom={appView}>
                    {appView === 'soundscape' && wrap('sound-space', <OasisResonance isOwner={effectiveIsAdmin} />)}
                    {appView === 'garden' && wrap('garden-space', <OasisGallery isAdmin={effectiveIsAdmin} />)}
                    {appView === 'orchard' && wrap('orchard-space', <OasisOrchard
                      isAdmin={effectiveIsAdmin}
                      itemId={route.view === 'orchard' ? route.itemId : undefined}
                      onNavigate={(id) => navigate('orchard', id)}
                    />)}
                    {appView === 'lights' && wrap('lights-space', <OasisLights isDark={isDarkMode} />)}
                    {appView === 'atelier' && wrap('atelier-space', <OasisAtelier />)}
                    {appView === 'yuantu' && wrap('yuantu-space', <OasisYuantu
                      from={yuantuFrom}
                      scene={route.view === 'yuantu' ? route.itemId : undefined}
                      posts={allPosts}
                      isDark={isDarkMode}
                      onEnter={(view) => handleViewChange(view)}
                      onBack={() => handleViewChange(yuantuFrom && yuantuFrom !== 'yuantu' ? yuantuFrom : 'welcome')}
                    />)}
                  </AnimatePresence>
                );
              })()}
              {!prefersReducedMotion && !coarse && waveKey > 0 && <RippleBloom key={waveKey} origin={revealOrigin} view={appView} />}
              {/* 🗺️ 文章的两种看法：列表 / 星图。星图不占 Dock 一格，入口在这里（窄屏不显示） */}
              <AnimatePresence>
                {(appView === 'garden' || appView === 'orchard') && (
                  <GardenViewSwitch key="garden-view-switch" view={appView} onSwitch={handleViewChange} />
                )}
              </AnimatePresence>
              {/* 📜 园图是一处单独的去处：Dock 与 Miku 在那里收起，出口是卷下的「回到…」与签条 */}
              <AnimatePresence>
                {appView !== 'yuantu' && (
                  <OasisBottomChrome key="bottom-chrome" currentView={appView} onViewChange={handleViewChange} isOwner={effectiveIsAdmin} />
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {bgPhase === 'blooming' && <motion.div className="absolute inset-0 z-[5] pointer-events-none bg-gradient-to-tr from-[#39C5BB]/15 via-transparent to-[#FFB7C5]/15" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1.5, opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 2.5, ease: "easeInOut" }} />}
      </AnimatePresence>

      {/* 📮 有没传上去的文章就说一声 */}
      <UnsentNotice onSignIn={isAdmin ? undefined : () => setSignIn('only')} />

      {/* ⌘K 命令面板：搜文章 / 去往场所 / 切主题，全站唯一的漫游入口 */}
      {terminalStatus === 'granted' && (
        <OasisPalette
          posts={allPosts}
          currentView={paletteView}
          themeLabel={themeLabel}
          onGo={(view) => handleViewChange(view)}
          onOpenPost={(id) => navigate('garden', id)}
          onToggleTheme={cycleMode}
        />
      )}

      {/* 🖋️ 写作页与登录。登录中途过期也不撤写作页，手上的字还在 */}
      {desk && (isAdmin || writing) && <Suspense fallback={null}><WindowWriter desk={desk} onOpen={handleOpen} onDone={handleWritten} /></Suspense>}
      {signIn && <SignIn toWrite={signIn === 'write'} onDone={() => { setSignIn(null); if (signIn === 'write') write(); }} onCancel={() => { setSignIn(null); if (!writing) leaveDesk(); }} />}
    </div>
  );
}

export default App;
