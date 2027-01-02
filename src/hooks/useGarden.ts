// src/hooks/useGarden.ts
// 🌱 数字花园数据层：Supabase 云端为权威源 + localStorage 本地缓存兜底。
//   · 首屏：先用本地缓存瞬时点亮，再向云端拉取最新覆盖（不白屏、不等待）。
//   · 实时：订阅 garden_posts 表变更，博客与知识星图（同源 useGarden）跨标签页/设备自动同步。
//   · 离线 / 表未建：读不到就回落到本地缓存。
//   · 写：每一篇先进「待寄」（lib/outbox.ts），库里确认收到才算完；没寄到的留在本机、说出来、自己再寄。
// 公开 API 与旧版完全一致：{ posts, plantSeed, updateSeed, uprootSeed }。
import { useState, useCallback, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { stripCoverDef } from '../lib/coverImage';
import { createOutbox, OUTBOX_KEY, type Trouble } from '../lib/outbox';

// 🌱 条目类型：内置随笔 / 周报 / 学习笔记 / 成长 / 项目复盘 + 用户自定义分类（见 useCategories）
export type PostType = string;

// 🌱🌿🌳 生长度：花园里的植物会长大——种子刚种下 / 正在生长 / 已长成常青树，纯自述性质，不影响排序
export type Growth = 'seedling' | 'growing' | 'evergreen';
// 📝 可见性：draft（仅园丁本人，RLS 挡在外面）/ unlisted（凭 shareToken 单篇可读，不进列表与站外索引）/ published（对所有人可读且列出）
export type PostStatus = 'draft' | 'unlisted' | 'published';

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  date: string;          // 展示用的友好日期串
  createdAt: number;     // 真实时间戳，用于可靠排序与按月归档
  updatedAt: number;     // 🌿 最近一次被「照料」（updateSeed）的时间戳；从未改过则等于 createdAt
  growth: Growth;
  status: PostStatus;
  type: PostType;        // 条目类型
  tags: string[];
  color: string;
  content: string;
  series?: string;       // 📚 合集：同一主题的连载归属（如「悉尼生活」）；序号按 createdAt 在合集内推导
  slug?: string;         // 🔗 可读短链（唯一）：/p/:slug 优先于 /p/:id，留空则外链回落用 id
  shareToken?: string;   // 🔒 仅 unlisted 用：/p/:token 通过 RPC 单篇读取，不随 status 改回后自动作废
}

// ✍️ 种下 / 照料一颗种子时传入的字段：plantSeed 全部必填即用，updateSeed 对既有文章打补丁
export interface SeedInput {
  title: string;
  tags: string[];
  color: string;
  content: string;
  type?: PostType;
  series?: string;
  growth?: Growth;
  status?: PostStatus;
  slug?: string;         // 留空 → 从 title 自动生成
  excerpt?: string;      // 留空 → makeExcerpt 自动截断正文
}

/** 种下 / 改过之后：那篇文章；本机存住了没有；寄进文章库了没有 */
export interface Planted { post: BlogPost; kept: boolean; sent: Promise<boolean> }

/** 没填标签就空着。以前会补一个「Draft」，发表以后还挂在文章上 */
const tagsOf = (tags: string[]) => (tags.length === 1 && tags[0] === 'Draft' ? [] : tags);

const TABLE = 'garden_posts';
const CACHE_KEY = 'oasis_garden_posts';

export const makeExcerpt = (content: string) =>
  stripCoverDef(content).slice(0, 110).replace(/[#*`>![\]()]/g, '').replace(/\n+/g, '\n').trim() + '…';

// 🔗 slug 化：中文标题保留汉字直接进 URL（现代浏览器地址栏会自动解码，比强行转拼音/随机串更可读），
//   只清掉标点符号、空白折成连字符。纯符号/纯 emoji 标题会滑出空串，交给调用方兜底。
const slugify = (s: string) =>
  s.trim().toLowerCase()
    .replace(/[「」『』《》〈〉【】〔〕（）()[\]{}"'“”‘’、，,。.!！?？:：;；~～·`/\\]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

// 唯一 slug：与既有文章（排除自己）撞名则加短后缀；slugify 结果为空（纯符号/emoji 标题）则退回短 id
const uniqueSlug = (title: string, custom: string | undefined, existing: BlogPost[], selfId?: string) => {
  const base = slugify(custom || title) || `post-${Date.now().toString(36)}`;
  const taken = new Set(existing.filter(p => p.id !== selfId).map(p => p.slug).filter(Boolean));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${base}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
};

const friendlyDate = (ts: number) =>
  new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const DEFAULT_POSTS: BlogPost[] = [
  {
    id: 'p1', title: 'The Architecture of a Digital Garden',
    excerpt: '打破传统博客时间轴的暴政。探讨如何构建一个具有疗愈感与空间隐喻的数字避难所。',
    date: friendlyDate(Date.now()), createdAt: Date.now(), updatedAt: Date.now(),
    growth: 'seedling', status: 'published', type: 'thought',
    tags: ['UI/UX', 'Psyche'], color: '#39C5BB',
    content: '## 逃离内卷\n\n在充满内卷与信息焦虑的时代，我们需要一种非竞争性的数字表达方式。数字花园不按时间线强制排序，它允许思想自由生长。\n\n### Markdown 与图片支持\n\n你现在可以像这样插入图片：\n\n![Oasis Vibe](https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=2000&auto=format&fit=crop)'
  }
];

const sortByNewest = (arr: BlogPost[]) => [...arr].sort((a, b) => b.createdAt - a.createdAt);

// 🩹 老数据迁移：为缺失字段的旧文章补齐 type / createdAt / tags / growth / status / updatedAt
type LegacyPost = Omit<Partial<BlogPost>, 'createdAt' | 'updatedAt'> & { createdAt?: unknown; updatedAt?: unknown };
const hydrate = (raw: LegacyPost[]): BlogPost[] =>
  raw.map((p, i) => {
    const createdAt = typeof p.createdAt === 'number'
      ? p.createdAt
      : (Date.parse(p.date ?? '') || (Date.now() - i * 86400000));
    return {
      id: '', title: '', excerpt: '', color: '', content: '',
      type: 'thought' as PostType,
      growth: 'seedling' as Growth,
      status: 'published' as PostStatus,
      ...p,
      createdAt,
      updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : createdAt,
      tags: Array.isArray(p.tags) ? p.tags : [],
      date: p.date || friendlyDate(createdAt),
    };
  });

// —— 本地缓存读写 ——
const readCache = (): BlogPost[] | null => {
  try {
    const stored = localStorage.getItem(CACHE_KEY);
    return stored ? sortByNewest(hydrate(JSON.parse(stored))) : null;
  } catch { return null; }
};
// 🔒 草稿全文不落盘：登出后 / 借用设备时，localStorage 缓存不该还留着没发布的文字。
//   draft 被整条剔除（下次加载先短暂看不到草稿，直到 fetchCloud 回来即刻补上，admin 体验上无感）；
//   unlisted 本就允许匿名凭 token 读到，缓存无妨。
/** 🎐 只读窥一眼本地缓存（给 Miku 的事实黑板用）：不订阅、不发请求，所以不会多出一条 Supabase 实时连接。
 *  缓存本就不含草稿；调用方若要「推荐给访客」，还应再滤掉 unlisted。 */
export const peekCachedPosts = (): BlogPost[] => readCache() ?? [];

const writeCache = (posts: BlogPost[]) => {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(posts.filter(p => p.status !== 'draft'))); } catch { /* 容量/隐私模式失败可忽略 */ }
};

// —— DB 行 ⇄ BlogPost 映射（snake_case ⇄ camelCase） ——
// growth/status/updated_at 三列可能来自尚未跑迁移脚本（supabase/garden_posts.sql）的老库，
// 缺失时兜底为 seedling / published / createdAt，与本地 hydrate() 的默认值保持一致。
interface PostRow {
  id: string; title: string; excerpt: string; date?: string | null;
  created_at: number | string; updated_at?: number | string | null;
  growth?: string | null; status?: string | null; type: PostType;
  tags?: string[] | null; color: string; content: string;
  series?: string | null; slug?: string | null; share_token?: string | null;
}
const fromRow = (r: PostRow): BlogPost => {
  const createdAt = typeof r.created_at === 'number' ? r.created_at : Number(r.created_at);
  return {
    id: r.id,
    title: r.title,
    excerpt: r.excerpt,
    date: r.date || friendlyDate(createdAt),
    createdAt,
    updatedAt: typeof r.updated_at === 'number' ? r.updated_at : (Number(r.updated_at) || createdAt),
    growth: (r.growth as Growth) || 'seedling',
    status: (r.status as PostStatus) || 'published',
    type: r.type,
    tags: Array.isArray(r.tags) ? r.tags : [],
    color: r.color,
    content: r.content,
    series: r.series || undefined,
    slug: r.slug || undefined,
    shareToken: r.share_token || undefined,
  };
};
const toRow = (p: BlogPost) => ({
  id: p.id, title: p.title, excerpt: p.excerpt, date: p.date,
  created_at: p.createdAt, updated_at: p.updatedAt, growth: p.growth, status: p.status,
  type: p.type, tags: p.tags, color: p.color, content: p.content,
  series: p.series ?? null, slug: p.slug ?? null, share_token: p.shareToken ?? null,
});

/** 多久没回音就算没寄到（毫秒） */
const SEND_LIMIT = 20000;
const troubleOf = (error: unknown): Trouble => {
  const { code = '', message = '', status } = (error ?? {}) as { code?: string; message?: string; status?: number };
  if (status === 401 || code === '42501' || code.startsWith('PGRST30') || /jwt|row-level security/i.test(message)) return 'login';
  return code && /^[0-9A-Z]{5}$/.test(code) ? 'other' : 'net';
};
/** 寄一篇进文章库。整行写进去再要回 id：权限不够时有的写法不报错、只是什么都没改，得看见回执才算 */
const putRow = async (post: BlogPost) => {
  const { data, error, status } = await supabase.from(TABLE).upsert(toRow(post), { onConflict: 'id' }).select('id').abortSignal(AbortSignal.timeout(SEND_LIMIT));
  if (error) throw Object.assign(error, { status });
  if (!data?.length) throw Object.assign(new Error('row-level security'), { code: '42501' });
};
export const outbox = createOutbox({
  store: localStorage,
  troubleOf,
  deliver: async ({ post, base }, again) => {
    if (again) {
      const { data, error } = await supabase.from(TABLE).select('updated_at').eq('id', post.id).abortSignal(AbortSignal.timeout(SEND_LIMIT)).maybeSingle();
      if (error) throw error;
      if (data && Number(data.updated_at) > Math.max(post.updatedAt, base ?? 0)) return 'newer';
    }
    try { await putRow(post); } catch (error) {
      // 短链和别的文章撞了（多半是在另一台电脑上起的）：加个短尾巴再寄，不为这个退稿
      if ((error as { code?: string }).code !== '23505' || !post.slug) throw error;
      await putRow({ ...post, slug: `${post.slug}-${post.id.slice(0, 4)}` });
    }
    return 'ok';
  },
});
// 还有没寄到的：一打开、联上网、重新登录、回到这一页时都再寄一次；平时隔半分钟试一回
const resend = () => { const s = outbox.state(); if (s.waiting.length && !s.sending && navigator.onLine) void outbox.flush(); };
outbox.refresh();
if (outbox.state().waiting.length) setTimeout(resend, 1500);
window.addEventListener('online', resend);
window.addEventListener('storage', (e) => { if (e.key === OUTBOX_KEY) outbox.refresh(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) resend(); });
let known: boolean | undefined;
supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_IN') {
    if (known === false) first = null; // 登录前问来的那份没有草稿，别再拿它当第一份
    setTimeout(resend, 0);
  }
  known = !!session;
});
setInterval(() => { if (!document.hidden) resend(); }, 30000);

/** 问云端要全部文章。第一次来、手里什么都没有时多问两回：多半只是路上断了一下 */
const askCloud = async (times: number) => {
  for (let i = 1; ; i += 1) {
    const { data, error } = await supabase.from(TABLE).select('*');
    if (!error) return data;
    if (i >= times) throw error;
    await new Promise(r => setTimeout(r, 1200 * i));
  }
};

/**
 * 一打开要的那一份，全站几处（阅读、⌘K、星图、窗边）共用，只取一次。
 * 没登录的人由 index.html 里那几行在脚本下完之前就先问好了（window.oasisPosts）；没问到照常再问。
 */
let first: Promise<unknown[] | null> | null = null;
const firstPosts = (times: number) => (first ??= (async () => {
  const w = window as unknown as { oasisPosts?: Promise<unknown> };
  const early = await w.oasisPosts;
  delete w.oasisPosts;
  return Array.isArray(early) && early.length > 0 ? early as unknown[] : askCloud(times);
})().finally(() => { setTimeout(() => { first = null; }, 4000); }));

/** 随站发的那一份文章（scripts/post-snapshot，构建时存的）。开发时没有，拿到的是网页，当作没有 */
let kept: Promise<BlogPost[]> | null = null;
const spare = () => (kept ??= fetch('/posts.json')
  .then(async r => (r.ok && /json/.test(r.headers.get('content-type') ?? '') ? (await r.json() as PostRow[]).map(fromRow) : []))
  .catch(() => { kept = null; return []; }));
/** 文章库多久没回应就先用那一份（毫秒）；平时一秒上下就回来了 */
const PATIENCE = 2500;
/** 还没到那时候就先把它下着：头一次打开路上挤，到点才去要还得再排一两秒 */
const AHEAD = 700;

export const useGarden = () => {
  const [posts, setPosts] = useState<BlogPost[]>(() => { const c = readCache(); return c ? sortByNewest(outbox.overlay(c)) : []; });
  // 云端问过一次、有了说法（拿到了，或确实拿不到）。在这之前列表空着只是还没到，别说成「没有文章」
  const [settled, setSettled] = useState(false);
  // 始终持有最新 posts，供事件回调读取，避免把 posts 列进 useCallback 依赖造成订阅反复重建
  //   只经 commit 改，所以不必在渲染期同步
  const postsRef = useRef(posts);

  // 统一更新入口：写状态 + 同步本地缓存
  const commit = useCallback((next: BlogPost[]) => {
    const sorted = sortByNewest(outbox.overlay(next)); // 没寄到的盖在上面，谁的旧列表都抹不掉它
    postsRef.current = sorted;
    setPosts(sorted);
    writeCache(sorted);
  }, []);

  // 手上一篇都没有时，先垫上随站发的那一份。不写缓存：它可能比库里旧，库一回来就换掉
  const layIn = useCallback(async () => {
    const rows = postsRef.current.length ? [] : await spare();
    if (!rows.length || postsRef.current.length) return;
    postsRef.current = sortByNewest(outbox.overlay(rows));
    setPosts(postsRef.current);
  }, []);

  const fetchCloud = useCallback(async (fresh = true) => {
    try {
      const times = readCache() ? 1 : 3;
      const data = await (fresh ? askCloud(times) : firstPosts(times));
      setSettled(true);
      if (data && data.length > 0) {
        commit((data as PostRow[]).map(fromRow));
      } else if (!readCache()) {
        // 云端为空且本地也无缓存：植入默认首篇（并尝试上云）
        commit(DEFAULT_POSTS);
        supabase.from(TABLE).insert(DEFAULT_POSTS.map(toRow)).then(() => undefined);
      }
    } catch {
      // 云端不可用（离线 / 表未建 / 凭证缺失）：有缓存就用缓存
      const cached = readCache();
      if (!cached) await layIn();
      setSettled(true);
      if (cached) commit(cached);
      else if (!postsRef.current.length) { postsRef.current = DEFAULT_POSTS; setPosts(DEFAULT_POSTS); } // 占位的那篇只垫着，不存进本机，下次来照样去云端取
    }
  }, [commit, layIn]);

  useEffect(() => {
    const ahead = setTimeout(() => { if (!postsRef.current.length) void spare(); }, AHEAD);
    const late = setTimeout(() => { void layIn(); }, PATIENCE);
    // fetchCloud 的 setState 都在 await 之后，不是同步级联渲染；编译器看不穿 async，这里放行
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchCloud(false);
    // 🛰️ 实时订阅：任意端增删改 → 本地刷新，博客与星图同步。
    // ⚠️ 频道名必须每个 hook 实例唯一：博客与星图（OasisGallery / OasisOrchard）会在切换转场时
    //    短暂同时挂载，两个 useGarden 实例若共用固定频道名，第二个 .on() 会在该频道 subscribe() 之后
    //    被调用而抛错，导致整页崩白。用随机后缀隔离，各实例各自独立的频道。
    const channel = supabase
      .channel(`garden_posts_sync_${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, () => fetchCloud())
      .subscribe();
    // 刚登录：再问一次，草稿只有园丁问得到。切回标签页也会报 SIGNED_IN，那不算
    let inside: boolean | undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const fresh = event === 'SIGNED_IN' && inside === false;
      inside = !!session;
      if (fresh) setTimeout(() => { void fetchCloud(); }, 0);
    });
    // 同一页里的几处（花园、⌘K、窗边的书）跟着一起变，不必等库里传回来
    const off = outbox.subscribe((gone) => {
      if (!postsRef.current.length) return;
      commit(gone ? postsRef.current.filter(p => p.id !== gone) : postsRef.current);
    });
    return () => { subscription.unsubscribe(); off(); clearTimeout(ahead); clearTimeout(late); supabase.removeChannel(channel); };
  }, [fetchCloud, layIn, commit]);

  // 返回新种下的文章（含生成的 id）：调用方需要它来实现「撤销」——
  //   落定成 draft 那一刻若被撤销，得知道 uproot 哪一条。
  const plantSeed = useCallback((input: SeedInput): Planted => {
    const now = Date.now();
    const title = input.title.trim() || 'Untitled Thought';
    const status = input.status ?? 'published';
    const newPost: BlogPost = {
      id: crypto.randomUUID(),
      title,
      excerpt: input.excerpt?.trim() || makeExcerpt(input.content),
      date: friendlyDate(now), createdAt: now, updatedAt: now,
      growth: input.growth ?? 'seedling', status,
      type: input.type ?? 'thought',
      tags: tagsOf(input.tags), color: input.color, content: input.content,
      series: input.series?.trim() || undefined,
      slug: uniqueSlug(title, input.slug, postsRef.current),
      // 🔒 只有 unlisted 才需要令牌；draft/published 都靠 RLS 直接判定，不必生成一个用不上的 token
      shareToken: status === 'unlisted' ? crypto.randomUUID() : undefined,
    };
    const { kept, sent } = outbox.hold(newPost, null);
    commit([newPost, ...postsRef.current]); // 乐观更新
    return { post: newPost, kept, sent };
  }, [commit]);

  // 🌿 opts.touch：是否算一次「照料」（updatedAt 刷新，供 Colophon / 「最近照料」展示）。
  //   默认 true——编辑器里显式点 Update/Publish 一直是明确的照料动作，不改这条老路径的语义。
  //   传 false 用于「关闭编辑器即落定」这类顺手保存：调用方已经算过 diff 够不够格，
  //   不够格（只是改错别字）就不该让这篇文章显得「刚被认真修订过」。
  //   草稿头一回公开，日期按发表这天算，不按开稿那天。opts.date 给了就用给的（撤销、或执意用开稿那天）。
  const updateSeed = useCallback((id: string, input: SeedInput, opts?: { touch?: boolean; date?: number }): Planted => {
    const existing = postsRef.current.find(p => p.id === id);
    if (!existing) return plantSeed(input);
    const now = Date.now();
    const title = input.title.trim() || 'Untitled';
    const status = input.status ?? 'published';
    const debut = existing.status === 'draft' && status !== 'draft';
    const createdAt = opts?.date ?? (debut ? now : existing.createdAt);
    const post: BlogPost = {
      ...existing,
      title, tags: tagsOf(input.tags),
      color: input.color, content: input.content, type: input.type ?? 'thought',
      excerpt: input.excerpt?.trim() || makeExcerpt(input.content),
      series: input.series?.trim() || undefined,
      createdAt,
      date: createdAt === existing.createdAt ? existing.date : friendlyDate(createdAt),
      updatedAt: debut ? now : (opts?.touch ?? true) ? now : existing.updatedAt,
      growth: input.growth ?? 'seedling', status,
      slug: uniqueSlug(title, input.slug, postsRef.current, id),
      // 沿用已有令牌（旧分享链接不会因为改回 unlisted 而失效）；首次转 unlisted 才现生成一个
      shareToken: status === 'unlisted' ? (existing.shareToken ?? crypto.randomUUID()) : existing.shareToken,
    };
    const { kept, sent } = outbox.hold(post, existing.updatedAt);
    commit(postsRef.current.map(p => p.id === id ? post : p));
    return { post, kept, sent };
  }, [commit, plantSeed]);

  const uprootSeed = useCallback(async (id: string) => {
    const dropped = outbox.drop(id);
    commit(postsRef.current.filter(p => p.id !== id));
    await dropped;
    const { error } = await supabase.from(TABLE).delete().eq('id', id);
    if (error) { outbox.undrop(id); await fetchCloud(); } // 没删成：让它回来，别假装删了
  }, [commit, fetchCloud]);

  // ☁️ 一键迁移：把当前所有本地文章 upsert 到云端（按 id 去重，可重复安全执行）。
  //    返回 { count } 表示同步条数；若表未建 / 未登录 / 离线则抛错，由调用方提示。
  const syncToCloud = useCallback(async (): Promise<{ count: number }> => {
    const all = postsRef.current;
    if (all.length === 0) return { count: 0 };
    const { error } = await supabase.from(TABLE).upsert(all.map(toRow), { onConflict: 'id' });
    if (error) throw error;
    return { count: all.length };
  }, []);

  return { posts, settled: settled || posts.length > 0, plantSeed, updateSeed, uprootSeed, syncToCloud };
};

// 🔒 草稿可见性：RLS 已在服务端把草稿挡在匿名读取之外，这层过滤只为「访客模拟」开关服务——
//   admin 本人的已登录会话仍会把草稿一并拉下来，模拟访客视角时需要在客户端把它们滤掉，
//   否则「模拟」名不副实。真实访客的 posts 里本就不会有草稿，这个过滤对他们是无操作。
//   ⚠️ unlisted 故意不在这里过滤：这份返回值是「能被直接导航/引用到」的集合（深链、反向链接、
//   合集目录都靠它），unlisted 的全部含义就是「知道链接的人能读到」，过滤掉反而打破分享链接。
//   真正把 unlisted 挡在主列表/归档/搜索之外的是 OasisGallery 里另建的 listedPosts。
export const filterVisible = (posts: BlogPost[], isAdmin: boolean): BlogPost[] =>
  isAdmin ? posts : posts.filter(p => p.status !== 'draft');
