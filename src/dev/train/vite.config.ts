// 「窗边」的开发服务器：npx vite --config src/dev/train/vite.config.ts，打开 http://localhost:5196/docs/train.html
// 与站点同一份配置，只多一条转发：图床没开跨域，画到书页上的图要从同源拿。
import { resolve } from 'node:path'; import { tmpdir } from 'node:os'; import { defineConfig, mergeConfig, type ConfigEnv, type UserConfig } from 'vite'; import base from '../../../vite.config';
export default defineConfig(async (env: ConfigEnv) => mergeConfig(typeof base === 'function' ? await (base as (e: ConfigEnv) => UserConfig | Promise<UserConfig>)(env) : base as UserConfig, { root: resolve(import.meta.dirname, '../../..'), cacheDir: resolve(tmpdir(), 'oasis-train-vite'), server: { port: 5196, strictPort: true, proxy: { '/__img': { target: 'https://img.boblee.dev', changeOrigin: true, rewrite: (p: string) => p.slice(6) } } } }));
