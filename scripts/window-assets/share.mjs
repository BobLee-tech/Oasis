// 分享到别处时的预览图：真的坐到窗边，按快门。1200×630 → public/window/share.jpg
// 用法：先开着站点，再 node scripts/window-assets/share.mjs [地址] [playwright-core 所在的 node_modules] [几点=15]
// 用系统 Chrome；人物、桌面、窗外换过样子后重拍一次。
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const [, , site = 'http://localhost:5182', mods = process.cwd() + '/node_modules', hour = '15'] = process.argv;
const { chromium } = createRequire(resolve(mods) + '/')('playwright-core');
const out = resolve(import.meta.dirname, '../../public/window/share.jpg');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
const at = new Date(); at.setHours(+hour, 0, 0, 0);
await page.clock.setFixedTime(at);
await page.addInitScript(() => localStorage.setItem('oasis_quiet', '1')); // 不放歌，窗外是此刻的悉尼
await page.goto(site); await page.waitForSelector('.train[data-ready]', { timeout: 90_000 }); await page.waitForTimeout(5000);
await page.addStyleTag({ content: '#wait, .train .mk { display: none !important; }' });
await page.screenshot({ path: out, type: 'jpeg', quality: 84, scale: 'css' });
await browser.close();
