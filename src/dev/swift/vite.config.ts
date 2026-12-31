// 省时省力的试看版：和 5196 同一套代码，读文件时套上 patches.mjs 里的改动。5196 不动。
// npx vite --config src/dev/swift/vite.config.ts → http://localhost:5209/docs/train.html
import { readFileSync } from 'node:fs'; import { relative, resolve } from 'node:path'; import { tmpdir } from 'node:os'; import { defineConfig, mergeConfig, type Plugin } from 'vite'; import base from '../train/vite.config';
// @ts-expect-error 纯脚本，没有类型
import { patch, PATCHES } from './patches.mjs';
const root = resolve(import.meta.dirname, '../../..'), src = root + '/src/dev/train/', names = new Set((PATCHES as [string][]).map((p) => p[0]));
const swift = (): Plugin => ({ name: 'swift', enforce: 'pre', load(id) { const p = id.split('?')[0], n = relative(src, p); if (names.has(n)) return (patch as (n: string, c: string) => string)(n, readFileSync(p, 'utf8')); } });
export default defineConfig(async (env) => mergeConfig(await (base as (e: typeof env) => Promise<object>)(env), { plugins: [swift()], cacheDir: resolve(tmpdir(), 'oasis-swift-vite'), server: { port: 5209, strictPort: true } }));
