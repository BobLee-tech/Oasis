// 给首页的等待画面拍照：场景坐定的那一帧，按几种屏幕宽窄各拍三张到 public/window/，全是场景自己打的光：
//   wait-*.webp   隧道里，只亮着台灯
//   pass-*.webp   洞壁的灯正好掠过，照见整节车厢（窗上的灯按车速拖成虚影：连拍一串取平均）
//   blink-*.webp  她闭上眼，只留眼睛那一小块（玻璃里的她也在），别处透明
//   桌面摆设、她的脸和坐姿、镜头改了就重拍：先开着站点，再 `node scripts/window-assets/posters.mjs [地址] [playwright-core 所在的 node_modules]`。
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import sharp from 'sharp';

const [, , base = 'http://localhost:5182', mods = process.cwd() + '/node_modules'] = process.argv;
const { chromium } = createRequire(resolve(mods) + '/')('playwright-core');
const SIZES = [['21x9', 1680, 720], ['16x9', 1600, 900], ['16x10', 1440, 900], ['4x3', 1200, 900], ['3x4', 834, 1112], ['9x19', 390, 844]];
const N = 14, out = (kind, name) => resolve(import.meta.dirname, '../../public/window', `${kind}-${name}.webp`);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
const shoot = async ([name, width, height]) => {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: width < 600 ? 2 : 1 });
  // 一坐定就停住，拍下第一帧
  await p.addInitScript(() => { const t = setInterval(() => { if (document.querySelector('.train[data-ready]') && window.train) { window.train.st.freeze = true; clearInterval(t); } }, 1); });
  await p.goto(base + '/'); await p.waitForFunction(() => window.train?.st.freeze === true, null, { timeout: 60000 });
  await p.addStyleTag({ content: '#wait, .train .mk { display: none !important; }' }); await p.waitForTimeout(200);
  // 停着只换光：run 是车走到哪儿，十三步一盏灯。wall 另给时，窗外那面墙走到 wall，车厢里的光仍照 at
  const raw = async (at, wall = at) => { await p.evaluate(([at, wall]) => { const w = window.train, k = 13 * 20; let n = 0; Object.defineProperty(w.st, 'run', { configurable: true, get: () => (++n === 2 ? k + 13 * wall : k + 13 * at), set() {} }); w.frame(0); }, [at, wall]); return sharp(await p.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true }); };
  const dark = await raw(0), { info } = dark, size = { raw: info }, sum = new Float32Array(dark.data.length);
  for (let i = 0; i < N; i += 1) { const { data } = await raw(.5, .28 + .44 * (i + .5) / N); for (let j = 0; j < sum.length; j += 1) sum[j] += data[j] / N; }
  // 闭眼：把眼睛那一项钉在 1，别的都不动
  await p.evaluate(() => window.train.sc.traverse((m) => { const i = m.morphTargetDictionary?.Fcl_EYE_Close; if (i !== undefined) Object.defineProperty(m.morphTargetInfluences, i, { get: () => 1, set() {} }); }));
  const shut = await raw(0), mask = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < mask.length; i += 1) { const j = i * 3; if (Math.abs(shut.data[j] - dark.data[j]) + Math.abs(shut.data[j + 1] - dark.data[j + 1]) + Math.abs(shut.data[j + 2] - dark.data[j + 2]) > 14) mask[i] = 255; }
  const one = { raw: { width: info.width, height: info.height, channels: 1 } }, soft = await sharp(await sharp(mask, one).blur(5).linear(4, 0).extractChannel(0).raw().toBuffer(), one).blur(1.6).extractChannel(0).raw().toBuffer();
  const r = await Promise.all([
    sharp(dark.data, size).webp({ quality: 66 }).toFile(out('wait', name)),
    sharp(Buffer.from(Uint8Array.from(sum, Math.round)), size).webp({ quality: 58 }).toFile(out('pass', name)),
    sharp(shut.data, size).joinChannel(soft, one).webp({ quality: 66 }).toFile(out('blink', name)),
  ]);
  console.log(name, r.map((i) => `${(i.size / 1024).toFixed(0)} KB`).join(' / '), `眼睛 ${mask.reduce((a, v) => a + (v ? 1 : 0), 0)} 点`); await p.close();
};
for (let i = 0; i < SIZES.length; i += 2) await Promise.all(SIZES.slice(i, i + 2).map(shoot));
await b.close();
