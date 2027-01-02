// 📮 待寄的文章：写下的每一篇先落在本机，传进文章库、对方确认收到了，才从这里拿走。
//   以前是「发出去就当成了」：断网、登录过期时没有提示，下一次同步又拿库里的旧列表盖掉本机，稿子就没了。
//   现在没寄到的一直留着，盖在任何一份列表（库里的、缓存的、随站发的 posts.json）上面，联网或登录后自己再寄。
//   这里不认识 Supabase：怎么寄由外面给（useGarden.ts 的 deliver），所以测得着（outbox.test.ts）。
import type { BlogPost } from '../hooks/useGarden';

/** base：改之前那一版的时间戳；新写的是 null */
export interface Parcel { post: BlogPost; base: number | null }
/** ok 收到了；newer 库里有别处刚改过的更新一版，不能盖 */
export type Delivery = 'ok' | 'newer';
export type Trouble = 'login' | 'net' | 'other';
export interface OutboxState { waiting: BlogPost[]; sending: boolean; trouble: Trouble | null; /** 本机存不下，只在这一页的内存里：关了就没了 */ frail: boolean }
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

interface Options {
  store: Store;
  /** again：不是刚写完那一次，寄之前先看看库里是不是更新 */
  deliver: (parcel: Parcel, again: boolean) => Promise<Delivery>;
  troubleOf?: (error: unknown) => Trouble;
  newId?: () => string;
  now?: () => number;
}

const KEY = 'oasis_unsent';
/** 刚寄到的再记一会儿：寄之前就出发的那次同步，这时候才带着旧列表回来 */
const LINGER = 20000;
const IDLE: OutboxState = { waiting: [], sending: false, trouble: null, frail: false };

export const createOutbox = ({ store, deliver, troubleOf = () => 'net', newId = () => crypto.randomUUID(), now = Date.now }: Options) => {
  /** 本机存不下的（满了、隐私模式）只能放在内存里 */
  const loose = new Map<string, Parcel>();
  const recent = new Map<string, { post: BlogPost | null; at: number }>();
  const listeners = new Set<(gone?: string) => void>();
  let sending = false, state = IDLE;
  let line: Promise<unknown> = Promise.resolve();

  const read = (): Record<string, Parcel> => {
    try {
      const all = JSON.parse(store.getItem(KEY) || '{}') as Record<string, Parcel>;
      return all && typeof all === 'object' ? all : {};
    } catch { return {}; }
  };
  const write = (all: Record<string, Parcel>) => {
    try {
      if (Object.keys(all).length) store.setItem(KEY, JSON.stringify(all)); else store.removeItem(KEY);
      return true;
    } catch { return false; }
  };
  const all = (): Record<string, Parcel> => ({ ...read(), ...Object.fromEntries(loose) });
  // 一打开就有没寄到的：上回就没寄成，别等这回又失败了才说
  let trouble: Trouble | null = Object.keys(all()).length ? 'other' : null;
  const remove = (id: string) => { loose.delete(id); const rest = read(); if (id in rest) { delete rest[id]; write(rest); } };
  const put = (parcel: Parcel) => {
    const kept = write({ ...read(), [parcel.post.id]: parcel });
    if (kept) loose.delete(parcel.post.id); else loose.set(parcel.post.id, parcel);
    return kept;
  };
  const tell = (gone?: string) => {
    const waiting = Object.values(all()).map(p => p.post);
    if (!waiting.length) trouble = null;
    state = waiting.length || sending ? { waiting, sending, trouble, frail: loose.size > 0 } : IDLE;
    listeners.forEach(f => f(gone));
  };
  const same = (a: Parcel | undefined, b: Parcel) => !!a && JSON.stringify(a.post) === JSON.stringify(b.post);

  /** 寄这一件，一件一件来。寄的时候又改了，就接着寄新的那版 */
  const send = (id: string, again: boolean): Promise<boolean> => {
    const job = line.then(async () => {
      for (;;) {
        const parcel = all()[id];
        if (!parcel) return true;
        sending = true; tell();
        try {
          const result = await deliver(parcel, again);
          if (result === 'newer') {
            // 别处已经有更新的一版：不盖它，把手上这份另存成草稿
            const copy: BlogPost = { ...parcel.post, id: newId(), title: `${parcel.post.title}（没传上去的那份）`, status: 'draft', slug: undefined, shareToken: undefined };
            put({ post: copy, base: null }); remove(id); tell(id);
            await deliver({ post: copy, base: null }, false);
            remove(copy.id); recent.set(copy.id, { post: copy, at: now() });
            return true;
          }
          recent.set(id, { post: parcel.post, at: now() });
          if (same(all()[id], parcel)) { remove(id); return true; }
          if (!all()[id]) return true; // 寄的途中被删了
        } catch (error) {
          trouble = troubleOf(error);
          return false;
        } finally { sending = false; tell(); }
      }
    });
    line = job.catch(() => undefined);
    return job;
  };

  return {
    /** 收下一篇，马上去寄。kept：本机存住了没有；sent：寄到了没有 */
    hold(post: BlogPost, base: number | null): { kept: boolean; sent: Promise<boolean> } {
      const before = all()[post.id];
      const kept = put({ post, base: before ? before.base : base });
      tell();
      return { kept, sent: send(post.id, !!before) };
    },
    /** 不要了（撤销、删掉）：等手上正寄的寄完，外面才好去库里删 */
    async drop(id: string) {
      remove(id); recent.set(id, { post: null, at: now() }); tell(id);
      await line;
      recent.set(id, { post: null, at: now() });
    },
    /** 删不成：别再当它不在了 */
    undrop(id: string) { recent.delete(id); },
    /** 把没寄到的盖在一份列表上面 */
    overlay(rows: BlogPost[]): BlogPost[] {
      const by = new Map(rows.map(p => [p.id, p]));
      for (const [id, { post, at }] of recent) {
        if (now() - at > LINGER) { recent.delete(id); continue; }
        if (!post) by.delete(id);
        else if ((by.get(id)?.updatedAt ?? -1) <= post.updatedAt) by.set(id, post);
      }
      Object.values(all()).forEach(({ post }) => by.set(post.id, post));
      return [...by.values()];
    },
    /** 把剩下的都再寄一遍 */
    async flush() { for (const id of Object.keys(all())) await send(id, true); return !Object.keys(all()).length; },
    /** 别的标签页动过了 */
    refresh: () => tell(),
    subscribe(f: (gone?: string) => void) { listeners.add(f); return () => { listeners.delete(f); }; },
    state: () => state,
  };
};
export const OUTBOX_KEY = KEY;
