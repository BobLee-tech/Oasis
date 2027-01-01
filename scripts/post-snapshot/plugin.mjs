// 文章的随站副本：构建时取一份已发表的文章，写成 dist/posts.json，和网站一起发。
//   平时用不着它；文章库几秒没回应，又是头一回来（本机没有缓存）时，页面先用这一份（useGarden.ts 的 spare），
//   库回来了再换成最新的。取的是匿名能读到的那些，草稿和凭链接可读的都不在里面。
//   构建时也取不到：说一声，照常构建，那一版就没有副本。
import { loadEnv } from 'vite';

const ask = async (url, key) => {
  for (let i = 1; ; i += 1) {
    try {
      const r = await fetch(`${url}/rest/v1/garden_posts?select=*&status=eq.published`, { headers: { apikey: key, authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) { if (i >= 4) throw e; await new Promise((k) => setTimeout(k, 1500 * i)); }
  }
};

export default () => {
  let env = {};
  return {
    name: 'oasis-post-snapshot', apply: 'build',
    configResolved(c) { env = loadEnv(c.mode, c.root, 'VITE_SUPABASE_'); },
    async generateBundle() {
      const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = env;
      if (!url || !key) { this.warn('没有 Supabase 的地址，这一版不带文章副本'); return; }
      try {
        const rows = (await ask(url, key)).filter((p) => p.status === 'published').map(({ share_token: _, ...p }) => p);
        if (rows.length) this.emitFile({ type: 'asset', fileName: 'posts.json', source: JSON.stringify(rows) });
      } catch (e) { this.warn(`文章副本没取到（${e.message}），这一版不带`); }
    },
  };
};
