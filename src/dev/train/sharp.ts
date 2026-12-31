// 画面画多细：先照屏幕的实际像素画，一格不省。这台机器真的撑不住了，才少画一点；过一阵、换了地方再试着画回来。
/** 从细到粗：[一帧最多画多少像素, 窗外按车厢的几成画]。先让窗外粗一点，桌上的字和她最后才动 */ const TIER = [[9e6, .9], [9e6, .74], [9e6, .66], [9e6, .5], [5.4e6, .5], [3.3e6, .62]] as const;
export const sharp = (apply: (most: number, view: number) => void) => { let k = 0, now = 0, last = -1, bad = 0, n = 0, slow = 0, from = 0, at = '', wait = 40000, until = 0; const set = () => { if (k !== now) { now = k; apply(TIER[k][0], TIER[k][1]); } };
  /** 每画完一帧报一次；key 是人在哪儿、放哪首；calm 是这会儿本来就画得慢（隔一帧画），不算数；heavy 是窗外在放花火，一上来就从第五档起 */
  return (t: number, key: string, calm: boolean, heavy: boolean) => { const gap = last < 0 ? 0 : t - last; last = t; key += heavy; if (key !== at) { const was = at.endsWith('true'); at = key; n = slow = bad = 0; from = t; if (heavy) k = Math.max(k, 4); else if (was) k = 0; else if (k && t > until) { k -= 1; until = t + wait; wait = Math.min(wait * 2, 6e5); } set(); return; }
    /* 刚换地方的头一秒要送贴图、编着色器，不作数；停了很久的那一下是切走了 */ if (calm || gap > 400 || t - from < 1200) return; n += 1; if (gap > 21) slow += 1; if (n < 45) return;
    /* 连着两段都有近两成的帧不到 48，就是撑不住了 */ bad = slow > n * .18 ? bad + 1 : 0; n = slow = 0; if (bad >= 2 && k < TIER.length - 1) { bad = 0; k += 1; until = t + wait; set(); } }; };
