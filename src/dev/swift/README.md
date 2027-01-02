# 省时省力（窗边的加载与算力）

**2026-12-27 已写进 `src/dev/train` 和 `src/dev/outside/ways.ts`，5196 就是优化后的版本。** 写之前的整套源码在 `before.tgz`（`tar xzf src/dev/swift/before.tgz` 会覆盖回去，先看清楚）。以后只剩一件事：换了 glb 就重跑 `pack.mjs`。下面的 5209 和 `apply.mjs` 是写入之前用的，现在再跑会报对不上。

试看：`npx vite --config src/dev/swift/vite.config.ts` → http://localhost:5209/docs/train.html 。和 5196 同一套源码，读文件时套上 `patches.mjs`，源码不动。

## 素材或代码换了以后，按这个顺序重跑
1. `node src/dev/swift/pack.mjs --check`：看压缩版还是不是最新的（按原件内容和代码里用到的表情比）。
2. 旧了就 `node src/dev/swift/pack.mjs`：读 `world.ts` 里写着的 `cabin.glb`、`awan.glb`，写到 `docs/train/swift/` 同样的路径。原件不动，不减面、不缩图。
3. `node src/dev/swift/apply.mjs`：核对每条改动还能不能对上，不写文件。某条对不上会指出是哪一处，到 `patches.mjs` 里照新代码改那一条的原文。
4. 打开 5209 和 5196 比一遍，确认之后 `node src/dev/swift/apply.mjs --write` 写进源码。只写一次。写完 5209 就不用了，`load.ts`、`pack.mjs`、`docs/train/swift/` 要留着。

## 要知道的
- 每秒画多少由 `pace.ts` 管：窗在画面里就满帧，撑不住时稳在一半，再不行稳在三分之一；看书看信且手停着、或人在用别的窗口，才隔一帧画一次。
- 不经检查直接换掉同名的 glb，页面会继续读旧的压缩版。所以换素材后先跑第 1 步。
- 着色器报错平时不显示，改着色器时地址加 `?check`。
- 开发服务器偶尔慢几秒是它自己在转换文件（开发版要传约 16 MB、一百多个文件）；打包后脚本只有约 1.6 MB。

## 停顿都从哪儿来（2026-12-30 整页量过一遍）
- **头一次用的着色器**：要在用到之前就备好。信纸和花瓣在 `world.ts` 的 `late()` 里用 `early()` 先画一遍；窗外的画笔（`outside/looks.ts` 的 `ready`）在点歌时由 `fetchWay` 备。新加会忽然出现的东西，也照这样加进 `spare()`。
- **读画布**：`getImageData` 要等显卡把手上的都画完，忙时能停九十到三百毫秒。能用画布互相拷贝就别读；非读不可，用 `toBlob` + `createImageBitmap` 在后台读（`music.ts` 的 `peek`）。
- **改画布尺寸**：换精细度时只改中间那几张图，画布本身不动（`world.ts` 的 `size`）。
- **长文排版**：拆字在 `parse.worker.ts`，排版每 3 毫秒让一次（`flow.ts` 的 `flowing`）。worker 里没有 `document`，那里垫了一张字符表。
- 进隧道后窗外的东西一帧备一样（`outside/terra.ts` 的 `warm`），头一次听某一类歌仍会有几小下 40 到 90 毫秒，偶尔一下到 200，是显卡在备料，躲不掉，只能放在黑里。
- 量之前先看显卡闲不闲：别的页面在画时，读数会差一倍。

## 谁先下、谁后下（2027-01-01）
分三拍，别往前挤：
1. **坐定前**：先是场景的脚本、样式和 `early-*` 字，再是车厢和她的模型、贴图。地址由 `scripts/window-assets/plugin.mjs` 写进 `index.html`，脚本还没到就开始下（模型在 `window.oasisCargo`）。**线上按先来后到送**，不大看浏览器标的轻重：两个模型排在前头时，脚本和等待画面要晚一到两秒（2027-01-02 量的）。新加坐定前要用的字，也写进 plugin 的 `WORDS`。
2. **`aboard`（沉的都到了）**：窗外的图、唱片封套、手机里的图、信里的画、书里的小景。坐下来那一刻看不见的都放这里。车在洞里等窗外备好才出去（`st.hold`，最多 12 秒）。
3. **`seated`（坐定了）**：别的文章的配图、第二种云、剩下的光照图，一样一样来。
- 搭桌面要等的小图（信封上的画、报头的字）标 `fetchPriority = 'high'`，同一张只要一次：低优先的会被压在窗外的大图后头，场景就一直等着。
- `loadWindow` 只能取一次：第二次 `import()` 时 Vite 见样式的 link 已在就不等它，场景先跑起来，画布上的字会用错字体。
- 现画的零碎（封套、图标）走 `inTurn()` 排队，别各画各的，否则开场后连着顿。
- 新加字体先看是不是真的有人用它写字：从前给全部正文要了两种没用上的毛笔字，白下约 6 MB。
- 撑不住的机器记在 `localStorage.oasis_sharp`，三天内从上回稳住的那档起。调精细度前先清掉它。
- 系统低电量模式会让显卡慢将近一半；量之前看 `pmset -g | grep powermode`，也看有没有游戏在跑。
