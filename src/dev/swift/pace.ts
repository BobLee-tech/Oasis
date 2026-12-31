// 每秒画多少：平时屏幕能多快就多快；这台机器一时撑不住，就稳稳地隔一格、隔两格画一次（120 赫兹的屏是 60、40 帧）。忽快忽慢比慢更难看。
const TICK = 1000 / 120;
/** 返回一个问句：这一帧画不画。t 是这次 rAF 的时刻，easy 是这会儿慢一半也看不出来（看书看信且手停着，或人在用别的窗口）；key 是人在哪儿，换了地方就试着快一档 */
export const pace = () => { let last = -1, drew = -1, fast = false, run = 0, dull = 0, div = 1, was = 1, slow = 0, lost = 0, since = 0, until = 0, rest = 10000, good = 0, at = ''; const clear = (t: number) => { slow = lost = 0; since = t; };
  return (t: number, easy: boolean, key = ''): boolean => { const gap = last < 0 ? 99 : t - last; last = t; if (key !== at) { at = key; rest = 10000; if (div > 1) { div -= 1; until = t + rest; } }
    /* 只有高刷新率的屏才有得省：见过一串 8 毫秒的、或者 25 毫秒的（60 赫兹的屏上不会有）才算；隔着画的时候还老见不到，就是换到慢的屏了 */ if (gap < 10.5 || Math.abs(gap - 25) < 2) { run += 1; dull = 0; if (run > 8) fast = true; } else if (was > 1 && (dull += 1) > 40) { fast = false; div = 1; run = dull = 0; }
    const n = fast ? Math.max(div, easy ? 2 : 1) : 1; if (n !== was) { was = n; dull = 0; clear(t); }
    if (drew >= 0 && t - drew < (n - .5) * TICK) return false;
    const over = drew < 0 ? 0 : Math.round((t - drew) / TICK) - n; drew = t; if (!fast) return true;
    /* 一秒之内漏掉两成，而且不止一两下：慢一档，过一阵再试着快回来；接连不行就隔得更久 */ if (over > 0 && over < 48) { slow += 1; lost += over; }
    if (slow > 2 && lost > 24 && n === div && div < 3) { div += 1; until = t + rest; rest = Math.min(rest * 2, 160000); good = 0; clear(t); }
    else if (t - since > 1000) { if (!lost && div === 1 && (good += 1) > 8) rest = 10000; clear(t); if (div > 1 && t > until && !easy) { div -= 1; until = t + rest; } }
    return true; }; };
