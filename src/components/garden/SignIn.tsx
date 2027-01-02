// src/components/garden/SignIn.tsx
// 🔑 登录：只有 Bob 用。一张小纸，邮箱记着，密码交给浏览器的钥匙串（Touch ID 一按就填好），登完直接去写。
//   怎么打开：地址 #/write、按 ` 键、连点右上角时钟五下，见 App.tsx。
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../hooks/useAuth';

const WHO = 'oasis_gardener';
const known = () => { try { return localStorage.getItem(WHO) ?? ''; } catch { return ''; } };
const say = (e: unknown) => {
  const t = e instanceof Error ? e.message : String(e);
  if (/invalid login|credentials/i.test(t)) return '邮箱或密码不对';
  if (/not confirmed/i.test(t)) return '这个邮箱还没验证';
  if (/rate|too many/i.test(t)) return '试得太勤了，过一会儿再来';
  return '没连上，再试一次';
};

export const SignIn = ({ toWrite, onDone, onCancel }: { toWrite: boolean; onDone: () => void; onCancel: () => void }) => {
  const { loginAdmin } = useAuth();
  const [who] = useState(known);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const pass = useRef<HTMLInputElement>(null);
  const cancel = useRef(onCancel);
  useEffect(() => { cancel.current = onCancel; });
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key !== 'Escape' || e.isComposing) return; e.stopPropagation(); cancel.current(); };
    window.addEventListener('keydown', f, true);
    return () => window.removeEventListener('keydown', f, true);
  }, []);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    // 从表单里读，不从 state 读：钥匙串自动填的不一定触发 onChange
    const f = new FormData(e.currentTarget), email = String(f.get('email') ?? '').trim();
    setBusy(true); setWrong('');
    try {
      await loginAdmin(email, String(f.get('password') ?? ''));
      try { localStorage.setItem(WHO, email); } catch { /* 记不住也不要紧 */ }
      onDone();
    } catch (err) {
      setBusy(false); setWrong(say(err));
      requestAnimationFrame(() => pass.current?.select());
    }
  };

  const field = 'w-full h-12 rounded-xl border border-[#80603f]/35 bg-white/55 px-4 font-serif text-base text-[#1f1a17] outline-none placeholder:text-[#80603f]/80 focus:border-[#80603f] focus:ring-2 focus:ring-[#80603f]/25';
  return createPortal(
    <div data-signin role="dialog" aria-modal="true" aria-label="登录" className="fixed inset-0 z-[1200] grid place-items-center bg-[#150c07]/70 px-5" onPointerDown={e => { if (e.target === e.currentTarget) onCancel(); }}>
      <form onSubmit={submit} className="flex w-full max-w-[21rem] flex-col gap-3 rounded-2xl bg-[#faeed3] p-6 shadow-[0_30px_80px_-20px_rgba(0,0,0,.75)]">
        <input name="email" type="email" required autoComplete="username" aria-label="邮箱" placeholder="邮箱" defaultValue={who} autoFocus={!who} className={field} />
        <input ref={pass} name="password" type="password" required autoComplete="current-password" aria-label="密码" placeholder="密码" autoFocus={!!who} aria-invalid={!!wrong || undefined} className={field} />
        {wrong && <p role="alert" className="font-serif text-sm text-[#a8402f]">{wrong}</p>}
        <button disabled={busy} className="mt-1 h-12 rounded-xl bg-[#16303a] font-serif text-base text-[#fff6e4] outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#39C5BB] disabled:opacity-60">{busy ? '正在登录' : toWrite ? '登录，去写' : '登录'}</button>
      </form>
    </div>, document.body);
};
