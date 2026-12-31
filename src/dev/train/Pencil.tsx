// 铅笔：写字的框叠在报纸那一行上，跟着纸走。写下的只留在这台机器上，见 paper.ts 的 keep。
import { useEffect, useState, type RefObject } from 'react';
import type { Newspaper } from './paper';
import { ASK } from './issue';
type Desk = { pp: Newspaper; project(p: [number, number, number]): number[] };
export const Pencil = ({ desk, box, onDone }: { desk: () => Desk | null; box: RefObject<HTMLInputElement | null>; onDone: () => void }) => {
  const [on, setOn] = useState(false), [first] = useState(() => desk()?.pp.words() ?? '');
  useEffect(() => { let raf = 0; const f = () => { raf = requestAnimationFrame(f); const e = desk(), el = box.current; if (!e || !el) return; const l = e.pp.line((v) => e.project(v)); el.style.width = `${l.w}px`; el.style.fontSize = `${l.z}px`; el.style.transform = `translate(${l.x}px, ${l.y}px) rotate(${l.r}rad) translateY(-100%)`; }; f(); return () => cancelAnimationFrame(raf); }, [desk, box]);
  return <input ref={box} className="pencil" data-on={on || undefined} aria-label={`${ASK}写一句，只留在这台机器上`} maxLength={24} autoComplete="off" enterKeyHint="done" defaultValue={first} onFocus={() => { setOn(true); desk()?.pp.write(true); }} onChange={(e) => desk()?.pp.keep(e.target.value)} onBlur={() => { setOn(false); desk()?.pp.write(false); onDone(); }} onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); e.currentTarget.blur(); } }} />;
};
