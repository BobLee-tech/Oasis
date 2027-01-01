// 🎵 开场的歌：一打开就默认放起来。
//   浏览器不许没碰过的网页出声：许就直接放，不许就等第一次点击、触屏或按键，再自己响起来。
//   三种情形不放：客人上次自己停掉了（放过一次歌就不再算）；省流量；别的标签页正放着。
//   一次打开只替人放这一回，之后都由客人自己管。
import { easeIn, getPlayerSnapshot, isQuiet, primeAudio } from '../hooks/useSoundscape';
import { isLateNight } from './timeContext';

let begun = false;
const nap = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const line = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('oasis-sound');
let elsewhere = false;
line?.addEventListener('message', (e) => {
  if (e.data === 'ask' && getPlayerSnapshot().isPlaying) line.postMessage('playing');
  if (e.data === 'playing') elsewhere = true;
});
/** 别的标签页正放着吗？两首歌叠在一起最难听 */
const busyElsewhere = async () => { elsewhere = false; line?.postMessage('ask'); await nap(160); return elsewhere; };

const seen = () => new Promise<void>((done) => {
  if (!document.hidden) { done(); return; }
  const f = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', f); done(); } };
  document.addEventListener('visibilitychange', f);
});

const GESTURES = ['click', 'touchend', 'keydown'] as const;
const wants = () => !begun && !isQuiet() && !getPlayerSnapshot().isPlaying
  && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

/**
 * 到了该有音乐的时候，叫一次 start。settle 是能直接放时先等的一会儿：
 * 窗边让人先看清眼前的悉尼，唱针再落下去，车才进隧道。hold 是先不去取歌的时间，
 * 免得一首几兆的歌和页面上的文章抢路。after 是 settle 从哪一刻算起（窗边：车出了洞）。返回收场函数。
 */
export const openWithMusic = (start: () => void, { settle = 0, hold = 0, after }: { settle?: number; hold?: number; after?: () => Promise<unknown> } = {}) => {
  let off = false, trying = false;
  const stop = () => { off = true; GESTURES.forEach((g) => removeEventListener(g, touched, true)); };
  const go = async (wait: number) => {
    await nap(wait); await seen();
    if (off || !wants() || await busyElsewhere() || off || !wants()) return;
    begun = true; stop();
    easeIn(isLateNight() ? .22 : .4, 3200);
    start();
  };
  const touched = (e: Event) => {
    if (off || trying || (e instanceof KeyboardEvent && (e.key === 'Escape' || e.metaKey || e.ctrlKey || e.altKey))) return;
    if (!wants()) return;
    trying = true;
    // 要在手势的当口就让浏览器认下这个播放器（iOS 过了这一刻就不认）
    void primeAudio(true).then((ok) => { trying = false; if (ok && !off) { stop(); off = false; void go(650); } });
  };
  if (wants()) {
    GESTURES.forEach((g) => addEventListener(g, touched, true));
    void (async () => {
      await nap(hold); await seen();
      if (off || trying || !wants()) return;
      if (await primeAudio() && !off) { stop(); off = false; await after?.(); void go(settle); }
    })();
  }
  return stop;
};
