import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// 曲目工坊（/__studio）：apply: 'serve'，只在开发服务器里存在，见 docs/music-design.md P3
import musicStudio from './scripts/music-studio/plugin.mjs'
// 写作抽屉的本地上传（/__upload/image）：同样只在开发服务器里，压 webp 传 R2，与 npm run img 同一条路
import imageUpload from './scripts/image-upload/plugin.mjs'
// 窗边（首页）的素材在 docs/ 下：构建时只挑用得到的拷进 dist，路径不变
import windowAssets from './scripts/window-assets/plugin.mjs'
// 文章库连不上时先用的那一份文章，构建时存进 dist/posts.json
import postSnapshot from './scripts/post-snapshot/plugin.mjs'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(), // 注入 Tailwind v4 编译灵魂
    musicStudio(),
    imageUpload(),
    windowAssets(),
    postSnapshot(),
  ],
  // 窗边把文章配图画到书页上，图床没开跨域，得从同源拿；线上由 vercel.json 的同名转发接手
  server: { proxy: { '/__img': { target: 'https://img.boblee.dev', changeOrigin: true, rewrite: (p) => p.slice(6) } } },
  worker: { format: 'es' }, // 窗边排长文的 worker 里有动态 import
  build: {
    // 灯火页的两套中文字（朱雀仿宋、志莽行书）切成几百片：小于 4 KB 的片默认会被 base64 塞进 CSS，
    // 一进灯火就得下完整整 200 KB 的 CSS。让它们保持独立文件，按 unicode-range 用到哪片取哪片。
    assetsInlineLimit: (file) => (/zhuque-fangsong|zhi-mang-xing|noto-serif-sc/i.test(file) ? false : undefined),
  },
})