// 给首页的等待画面拍照：场景坐定的那一帧，按几种屏幕宽窄各存一张到 public/window/。
//   桌面摆设、她的脸和坐姿、镜头改了就重拍：先开着站点，再 `node scripts/window-assets/posters.mjs [地址] [playwright-core 所在的 node_modules]`。
//   会顺手打印台灯在每张画里的位置，和 index.html 里 PICS 那一行对一下。
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import sharp from 'sharp';

const [, , base = 'http://localhost:5182', mods = process.cwd() + '/node_modules'] = process.argv;
const { chromium } = createRequire(resolve(mods) + '/')('playwright-core');
const SIZES = [['21x9', 1680, 720], ['16x9', 1600, 900], ['16x10', 1440, 900], ['4x3', 1200, 900], ['3x4', 834, 1112], ['9x19', 390, 844]];
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
for (const [name, width, height] of SIZES) {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: width < 600 ? 2 : 1 });
  // 一坐定就停住，拍下第一帧
  await p.addInitScript(() => { const t = setInterval(() => { if (document.querySelector('.train[data-ready]') && window.train) { window.train.st.freeze = true; clearInterval(t); } }, 1); });
  await p.goto(base + '/'); await p.waitForFunction(() => window.train?.st.freeze === true, null, { timeout: 60000 });
  await p.addStyleTag({ content: '#wait, .train .mk { display: none !important; }' }); await p.waitForTimeout(200);
  const lamp = await p.evaluate(() => { const [x, y] = window.train.project([-.372, .93, -.692]); return [Math.round(x / innerWidth * 100), Math.round(y / innerHeight * 100)]; });
  const out = resolve(import.meta.dirname, '../../public/window', `wait-${name}.webp`), info = await sharp(await p.screenshot()).blur(.7).webp({ quality: 62 }).toFile(out);
  console.log(name, '台灯', lamp.join(', '), `${(info.size / 1024).toFixed(0)} KB`); await p.close();
}
await b.close();
