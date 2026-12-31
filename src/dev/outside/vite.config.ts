// 5197：在内存里把新玻璃（pane.ts）接进车厢，不动 src/dev/train。改的几处就是交给 5196 的接法；那边接好以后这里自动不再替换。
// npx vite --config src/dev/outside/vite.config.ts
import { tmpdir } from 'node:os'; import { join, resolve } from 'node:path'; import { defineConfig, type Plugin } from 'vite'; import react from '@vitejs/plugin-react'; import tailwindcss from '@tailwindcss/vite';
const cut = (s: string, a: string, b: string, to: string) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`接不上：${a.slice(0, 50)}`); return s.slice(0, i) + to + s.slice(j + b.length); };
const wire = (): Plugin => ({ name: 'pane', enforce: 'pre', transform(code, id) {
  if (id.endsWith('/src/dev/train/world.ts') && !code.includes('outside/pane')) { let s = "import { pane as paneOf, PANE } from '../outside/pane';\n" + code;
    s = cut(s, 'const br0 = breath()', ';', 'const br0 = paneOf(r);'); s = cut(s, 'const gu = { ...shared,', ' uRf', 'const gu = { ...shared, ...br0.uniforms, uRf'); s = cut(s, 'uFogT: { value: br0.tex },', '', '');
    s = cut(s, 'fragmentShader: /* glsl */ `precision highp float; varying vec2 vUv; varying vec3 vP; uniform sampler2D uV, uFogT', 'gl_FragColor = vec4(c, 1.); }`', 'fragmentShader: PANE(COMMON)');
    s = cut(s, 'br0.frame(dt);', '', "br0.frame(dt, { glass: st.glass, rain: st.wet, speed: st.speed, at: st.spot === 'window' });"); s = cut(s, "st.spot === 'window' ? 1.1 : 2.4", '', "st.spot === 'window' ? br0.near * 2.3 : 2.4"); s = cut(s, 'return { st, sc,', '', 'return { br0, st, sc,'); s = cut(s, '/* 画 */', '', "/* 画 */ br0.render(cam); { const k = st.spot === 'window' ? .85 : .62, w = Math.round(fx.main.width * k); if (view.width !== w) view.setSize(w, Math.round(fx.main.height * k)); }"); return s; }
  if (id.endsWith('/src/dev/train/main.tsx')) { const a = "if (s === 'window') setTimeout("; if (code.includes(a)) return code.replace(a, "if (s === ('' as Spot)) setTimeout("); }
} });
export default defineConfig({ root: resolve(import.meta.dirname, '../../..'), cacheDir: join(tmpdir(), 'oasis-outside-vite'), plugins: [wire(), react(), tailwindcss()], server: { port: 5197, strictPort: true, hmr: false } });
