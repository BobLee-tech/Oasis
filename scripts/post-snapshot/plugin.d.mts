import type { Plugin } from 'vite';

/** 构建时把已发表的文章存一份到 dist/posts.json，文章库连不上时先用它；取不到就跳过，不拦构建。 */
export default function postSnapshot(): Plugin;
