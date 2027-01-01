# 窗外：接进车厢要改的地方

**已接好（12-24），看场景用 5196。**下面是当时改的地方，留作参考：`src/dev/train/world.ts` 四处，`src/dev/train/main.tsx` 一处。

1. 窗外的着色器换成这一版，导出名与原来一致（`LAND`、`landUniforms`、`skyAt`、`Sky`）：
   `from './land'` → `from '../outside/land'`
2. 加一行 `import { skyRow } from '../outside/mood';`
3. 取天气那一行 `= W[st.weather],` → `= skyRow() ?? W[st.weather],`
4. 玻璃虚化 `st.spot === 'home' ? 1.9 : 2.6` → `st.spot === 'home' ? .35 : 2.4`

5. `main.tsx` 里 `const e = await world(el)` 之后调一次 `const off = attach(e)`（`import { attach } from '../outside/mood'`），卸载时先 `off()` 再 `dispose()`。它自己跑，不用每帧喂。

## 它会写 `world.st` 的
- `tod` / `todTo` / `auto`：时辰跟着悉尼。人拖窗改了 `todTo` 就让着，松手 90 秒后回来。
- `tunT`：放歌时隧道由歌定，平时照旧。
- 点窗换 `weather` 照旧，90 秒后回到悉尼的天。

## 它读的
- `src/hooks/useSoundscape`（正在放的歌、进度、低音）、`src/lib/trackMood*`、`src/lib/sun`、`src/lib/solarTerms`。
- 静态文件 `docs/outside/clouds.webp`（路径写在 land.ts 的 `landUniforms` 里，搬家要改）。
- 联网只有 Open-Meteo，一刻钟一次，只发悉尼坐标；查不到就用「雨后」。上线要署名，免费档限非商用。

没有新的 npm 依赖。季节、节气给桌上的花用：`sydney.ts` 的 `seasonHere()`、`termsHere().felt`。

## 预览参数
`?hour=10.5&season=autumn`、`?code=45&cover=100`（大雾）、`?code=73&cover=100&season=winter&hour=10`（雪）。
加了新歌要重跑 `node src/dev/outside/score.mjs`，写出 `score.generated.json`。

# 玻璃：雨、哈气、写字（12-24 第十版，已接进 5196）

`pane.ts`（引擎＋着色）、`pane.css`（歇手时按钮退开）。下面是当时改的地方，留作参考。

`src/dev/train/world.ts`：
1. `import { pane as paneOf, PANE } from '../outside/pane';`，去掉 `import { breath } from './breath'`（breath.ts 不再用）。
2. `const br0 = breath();` → `const br0 = paneOf(r);`
3. `const gu = { ...shared, uRf…` → `const gu = { ...shared, ...br0.uniforms, uRf…`，并删掉 `uFogT: { value: br0.tex },`
4. 玻璃材质的整段 `fragmentShader` → `fragmentShader: PANE(COMMON)`
5. `br0.frame(dt);` → `br0.frame(dt, { glass: st.glass, rain: st.wet, speed: st.speed, at: st.spot === 'window', held: st.held });`
6. 虚化 `st.spot === 'window' ? 1.1 : 2.4` → `st.spot === 'window' ? br0.near * 2.3 : 2.4`
7. `/* 画 */` 那行开头加：`br0.render(cam); { const k = st.spot === 'window' ? .85 : .62, w = Math.round(fx.main.width * k); if (view.width !== w) view.setSize(w, Math.round(fx.main.height * k)); }`
8. `dispose()` 里加 `br0.dispose();`

`src/dev/train/main.tsx`：去掉 `go('window')` 里自动呵的那一口（`if (s === 'window') setTimeout(…)` 整句）。它一进去就挡住风景。

`puff`、`draw` 的用法没变，`blow / hold / write` 不用动。

# 一首歌一程路（12-24 第六轮）

不放歌，窗外是悉尼此刻。歌一响，车进隧道，出来就到了那首歌的时辰、天气和地方；停下 14 秒没再放，再过一个隧道回到悉尼。换场约两秒。

- `trips.ts`：110 首各走哪一程、几时走到几时（手定的表；没列的新歌按情绪猜）。改一首歌的去处只改这里。
- `ways.ts`：新的七片风景（夏野、芒野、花道、林间、夜城、云上、海底）。另外五程（夏海、水田、月海、花火、雪国）走 `land.ts` 的水。
- `paint.html`：画片都是在这里用画布画的，烘成 `docs/outside/*.webp`（共约 2 MB，用到哪一程才下载）。`?k=sun` 看一张，`window.save()` 取图。
- 每一程只有一样主角，副歌（`uPk`）才来：花吹雪、流星、鲸、烟花、对岸开过的列车、风。
- `uTilt`：好看的在天上时，把天往窗里让一让；靠到窗前让得少些。
- 玻璃：头一回坐到窗前，角上自己起一小团雾、画个笑脸，代替那行「按住呵一口气，再划开写字」。碰过玻璃就不再来。

# 隧道与窗户的操作（12-24 第七轮）

**隧道**（`tunnel.ts`）是铁道上真有的一段，不是把画面淡黑：山脚和石砌洞口从左边扫过，里头是墙、电缆和十三步一盏的灯，出口先透进天光。`land()` 在这里，外面的风景由 `land.ts` 的 `view()` 画。
- 两个数定全部：进口 `uTa`、出口 `uTb`，都是相对车厢的横坐标，随车速往右走。`enter()` 前面来一个洞口，`leave()` 前面见着出口，`sealed` 为真时整扇窗都在洞里，`mood.ts` 只在这时候换风景。
- `st.stay` 外面还没换好、别出去；`st.keep` 至少再待几秒；`st.hop` 这一趟是为了换歌（她在倒影里看你一眼，换歌的隧道只有头一回有，最后一次副歌前的那趟每首都有）。
- 时间：落针后约 1.4 秒进洞，里头 2 到 3 秒多，再过约 1 秒出来。最后一次副歌前的那个，洞口正好在副歌开口时到。

**窗户**：手指碰到玻璃就起雾，按着越呵越大，一划就能画（玻璃干净也行，雾会先到）。没有换天气了。
- 引路只给还没碰过玻璃的人（本机 `oasis_window_touched`）：坐着时桌上的光照过一圈后，窗上自己画一个小笑脸；坐到窗前再画一次；鼠标停着不动，指尖那儿起一点雾。碰过一次就都不再来。
- 按钮只在键盘操作时出现：「回座位」「呵一口气」。

# 更耐看、会变的窗外（12-24 第八轮）

- 画片换成 Blender 渲的（`docs/outside/v7/`，约 11 MB，走到哪一程才下载哪几张）。每样两张：颜色和 `_l` 受光（高日、低日、天光三路），着色器按当时的时辰合起来。渲染脚本在 `src/dev/vista/blender/`。
- 一程之内会变：`stretch()` 管一段有一段没有（树林、村子、花田），`mark()` 管难得一见的（灯塔、鸟居、山），天上的云随着歌从一种走到另一种（`trips.ts` 的 `skies`）。每一程自己的色调是 `tone`。
- 每一程单独编一份着色器：`world.ts` 里的 `split(lm, r)` 打开它，`uWay` 换场时跟着换。不调它也能跑，只是慢。现在 `world.ts` 用的是 `scape = scenery(lm, r)`（里头调了 `split`）：风景 `view()` 先画到一张贴图，隧道 `BORE` 另用一份只编一次的着色器盖上去，全黑时不画风景。裹在一起时，头一次走进某一程要连隧道重编，停 0.35 到 1.9 秒；拆开后剩 0.1 到 0.17 秒，落在全黑里。`land.ts` 里 `/*<view*/`、`/*<bore*/` 这几个记号就是切口，别删。隧道里若要再用别的 `view()` 之内的函数，得挪到 `<view` 记号之前。
- 坡地上远处的花、芒、草是同一张画片一行压一行（`ways.ts` 的 `plain`、`blossom`），别改回一块色。
- 试画面用 `npx vite --config src/dev/vista/vite.config.ts`（5202）的 `src/dev/vista/bench.html`。`src/dev/vista` 是这一轮的草稿，正式的在本目录。
- 换回旧版：`output/outside-v6/wired/` 是接入前的 `land / ways / trips / mood / world`。`land`、`ways`、`trips` 可以直接拷回；`mood.ts`、`world.ts` 之后别人又改过，只退 `SKIES`/`cast`/`uTone` 和 `split` 那几处。旧画片还在 `docs/outside/`。

# 路堑、真倒影、下雨才画（12-24 第八轮）

- **隧道两头**：原来的山脚是竖着切开的一片，扫过窗前就是横截面。现在是 `slope()`：两层坡面都朝着车窗、往后仰，越近洞口越高（近的草坡被速度拉成横条，远的是长树的山），再接 `stone()` 石墙，和洞壁同一个面。别再画垂直于铁道的面。洞口还有 40 步时开始见到远山，`enter()` 的 lead 不能小于这个数，不然山会凭空出现。
- **倒影**：`world.ts` 用一台翻到玻璃那边的镜头 `mir` 把同一刻的车厢和她再画一遍（出来左右相反，`pane.ts` 取 `1. - s.x`）。没有第二套姿势，她换什么动作都对得上；每帧都画，不再隔一帧。隧道里那一眼是她真的转头看玻璃里的镜头位置（`st.gazeT`、`st.gaze`），所以倒影里的脸正好朝着你。
- **窗户**：`st.wet > WET`（`w.rainy()`）时才能起雾、画画，笑脸、指尖的雾和「呵一口气」也只在这时有；放歌时按那首歌的天气。点一下就回座位，滚轮、Esc、后退也行；刚画过 2.5 秒内的点算在画里添一点，按久了是呵气。上一节「手指碰到玻璃就起雾」「玻璃干净也行」以这里为准。
- 拆两次画之前的 `land / ways / mood / tunnel / world` 在 `output/outside-v6/wired2/`。
- 换歌的时长（12-24 实测）：落针后 2.9 秒全黑，5 到 5.9 秒见到出口，再约 1 秒出来。最后一次副歌（y_17_04，64.74 秒）前，出口在 63.63 秒露面，约 64.7 秒到窗前。
- **远坡的林子**：`wood()` 一棵棵画，低处的先画、挡着高处的（每点最多看 10 棵，盖满就停）。阔叶和杉由 `con` 分，四季的颜色跟 `uSe`，积雪跟 `uSnow`；山脊线是 `ridge()`，树梢会高出它。头一回的停顿和旧版轮着各量四次，没有变长。
- **哈气只由划来**：`rainy()` 时手指划过，雾沿笔画铺开（`haze`，半秒长到满），碰、按、悬停都不起雾；雨一停雾和字按 3.5 倍的速度散掉。不下雨时划窗什么都不发生，也不算点一下。

# 烟花重做、一首歌一种画法（12-26 第九轮）

- **`fire.ts`**：烟花是真在飞的火星（最多 16 发、每发 560 颗，带拖尾、重力、风和烟），先画到一张贴图，`land.ts` 的 `sky()` 和水面都从那张取，所以倒影是同一朵。什么时候放哪一种由 `show()` 按小节排：主歌远处零星几朵，副歌一小节一发，最后一次副歌收在一排锦冠。花型和颜色在 `LOOK`，一首一套。暂停时开着的那几朵会落完，不再放新的。
- **`looks.ts`**：风景画好、隧道盖上之后，整扇窗再过一道笔。清透（不过笔）、水彩、厚涂、新版画、胶片、波普六种；`ALBUM` 是一张专辑的底子，`SONG` 是单首另定，改一首歌的画法只改这里。不放歌时永远是清透。星、灯、火星这类小亮点最后从原画里点回来；有花火时（`uFest`）光晕处用原画，不然笔会把它切成台阶。
- 花火那一程水上多了屋形船和河灯（`land.ts` 的 `boats()`，`uFest`）。
- 量过（1440×860，一倍和两倍屏）：中位 16.7 毫秒一帧，和上一版一样；换歌的停顿 0.1 到 0.22 秒，都落在全黑里。
- 换回旧版：把 `output/outside-v7/src/` 的 `land / ways / mood` 拷回本目录，删掉 `fire.ts`、`looks.ts`。只想关掉画法：让 `lookOf` 永远返回 `'clear'`。

# 一片真的地形（12-27 第十轮）

Bob 要「有层次感和变化感，而不是卡片图层以及重复」。

- **`terra.ts`**：不再叠平行于车窗的画片。地是一张网（离窗 4.2 米到 11 公里），高低由 `hgt()` 算；树、花、芒一株株立在各自的远近上（`sow()`），房子和楼是立体的（`build()` / `face()`），云一朵朵各在各的高处。位置全由整数随机数按格子现算，没有周期。
- **`places.ts`**：每一程的地、种什么、盖什么、什么颜色，都在这里按 `WAY` 分。改「一段有一段没有」就改 `ch(X, 多长一换, 种子, 占几成)`。
- `land.ts` 的 `view()` 先取 `uTer`（立体的那一层），空着的地方才画天和水；`uMir` 是同一片地倒过来画的水中影。夏野、芒野眼前没有河时不画倒影：`terra.ts` 的 `wet()` 与 `places.ts` 的 `river()` 用同一套随机数，改一处要改两处。
- 素材 `docs/outside/v7/` 里的单株图集（grove、koyo8、sakura8、suns、reeds、ferns、firs、trunks、canopy），由 `src/dev/vista/blender/solo.py` 渲、`pack.mjs` 压。旧的成排画片已不下载，留着是为了能换回。
- 头一回进某一程时，材质在隧道全黑里一帧备一样（`terra()` 的 `dark`），免得显卡一口气停住。
- 量过（1440×860，两倍屏）：夜城、夏野、花道、花火、雪国中位 16.7 毫秒一帧；换歌五次只有夜城在全黑里停过 0.13 秒。
- 换回旧版：把 `output/outside-v9/src/` 的 `land.ts`、`ways.ts` 拷回本目录，删掉 `terra.ts`、`places.ts`。那里的 `world.ts` 只是当时的留底，别拷。
- **洞口的山 `portal.ts`**（同日接上）：以前 `tunnel.ts` 里的 `slope()`、`wood()` 是画在车窗前的两层坡，现在换成一座真的山，和外头的地画在同一张网、同一个远近里，山脚自己没进田里、水里，树用这一程自己的。隧道里头、石墙、进出洞的时间都没动。`uHill` 是山的遮罩（水田、海、花道、夜城用），让电杆、船、灯和高架落在山后面。
- 花火最密的一段（y_17_06 第 268 秒起）量过：低电量模式、两倍屏，平均 52 到 60 帧（之前是 40）。
- 只退洞口：`output/outside-v10/src/` 的 `land / ways / terra / tunnel` 拷回，删掉 `portal.ts`。
- **窗外的清晰度**（12-30，Bob 嫌有层模糊）：三处来源。① 雾气：`terra.ts` 的 hazeOf、`land.ts` 的水面和远山，雾不到 .45 时只铺原来的一半，过 .8 才是真大雾；② 玻璃取样 `uBl` 坐着时原是 .35 级的糊，改为 0；③ 窗外精细度 .66 → .74（`train/sharp.ts` 多了一档，撑不住先退回 .66）。`pane.ts` 里再把细处提清 .65，不越过四邻的明暗，不描白边。退回用 `output/outside-v11/src`（world.ts 别整份盖，只退 `uBl` 和 `VIEW` 两处）。
- **玻璃擦净、东西不再冒出来、转场**（12-30 晚，Bob：「玻璃还是太模糊」「会突然出现物品，转场不够自然」）。备份 `output/outside-v12/src/`（`world.ts`、`sharp.ts` 属 `src/dev/train`）。
  - 玻璃：只有正下着雨雪才有雾边；灯光的暖色只在隧道里蒙；倒影里暗的东西（椅背、后墙）夜里不显；`land.ts` 的 `tone()` 把黄昏和夜里的暗处从棕灰洗成青蓝。窗外精细度多了 .9 这一档，撑不住自动退回 .74。
  - 山坡从画外来：`portal.ts` 的 `rim` 随深度往里收，山脚线斜着走；洞口提前量由 `tunnel.ts` 的 `lead()` 按镜头算，别再写死 36、40。水里不照地底下的山脚（`uFlip < 0.` 那句），去掉会有一片绿影扫过水面。
  - 路堑 `tn.cut()`：一首歌里换地势（海湾、开阔海、水田……）不再在眼前升降，等坡挡住整扇窗（`tn.covered`）才换，见 `mood.ts` 的 `ground`。安静的歌最后一次副歌前原是五秒白雾，也改成它；只有云上和海底仍穿过一片白。
  - `terra.ts` 的排布两边多留出最宽一株（`wide`、`fat`），新加大件要照填；云多云少是淡入淡出；鸟从画外飞进来；过钢轨接缝的一颠是连续的。
- **模型与场景再打磨、倒影画清楚**（12-30 夜，Bob：「窗外的建模和场景打磨一下，细节和整体都打磨迭代一下」「窗户不要太模糊，有自然合适的清晰感」）。备份 `output/outside-v13/`（`src/` 全份、`art/` 旧图集、`solo.py`、`kit.py` 旧脚本）。
  - 糊的根子在水：坐着时窗里大半是倒影，它原来只按半幅、再虚一层来画。现在 `uMir` 按 .8 幅、取样不虚，水面多一层细波的明暗（`land.ts` 粼粼之前那句）。云边由 `terra.ts` 的 cloudF 打碎成一小团一小团。`pane.ts` 里 `uBl` 乘 .40：看桌上东西时窗外只虚一点点。`looks.ts` 的 `brush` 半径都收细两成左右，更清楚也更快。
  - 树：`docs/outside/v8/` 的 grove、koyo8、trunks、firs（`ways.ts` 的 `NEW` 指过去），由 `src/dev/vista/blender/solo.py` 重渲，树干分枝、叶子成团长在梢头；同一株左右随机翻。远处的树多埋一截，只露树冠，山脊上不再立着一根根。
  - `places.ts`：水边多了礁石、岬角、灌木；岸石有层理、裂缝和水线；水上有帆船和渔船（`build` 的 `kind == 3`，`terra.ts` 的 `SHIP`，花火和大雾时没有）；房子四角都踩着地才盖。远山露岩壁在 `terra.ts` 的 groundF。
  - 量过（1440×860，两倍屏）：悉尼、夏海 60，雪国 52 到 57（改前 40 到 52），芒野厚涂 50 到 55，花火最密处 60。
  - 退回：`output/outside-v13/src/` 的 `land / looks / pane / places / terra / ways` 拷回本目录；`docs/outside/v8/` 留着不碍事。
- **光影、建模、质感**（2027-01-01，Bob 嫌飞鸟和灯穿在一起，要窗外再打磨）。备份 `output/outside-v14/src/`，前后对比图在同一目录。
  - 投影 `shadow.ts`：从太阳那边记一张高度图，铺在地上跟着地走，车走出十来米或过一秒才重画；树、房、坡都投影。
  - 鸟、路灯、电杆在 `alive.ts`，立在真的位置上，会被岛、树、房子挡住，倒影里也对得上。
  - 坡面的草（`places.ts`）扭曲量要小（`t0 * .14`、`t * .22`），大了就成大理石的漩涡；远山岩面的颗粒和裂隙在 `terra.ts` 的 groundF；树根、灌木底由 plantF 按米算出一圈草尖收住。
  - 洞口石墙（`tunnel.ts` 的 stone）竖缝要和横缝一样深，不然跑起来只剩横线，像木屋顶；洞口的山（`portal.ts` 的 hill）从 24 米起往下收，再往后留高就会单独立着一座光土包。它同时是路堑，改完要验 `tn.covered` 时整扇窗还挡得住。
  - 试看 `src/dev/vista/bench.html?old=1` 读本目录，不带参数读草稿；`window.cost()` 量每帧毫秒，机器忙时比帧率可靠。没有换素材。
  - 退回：`output/outside-v14/src/` 的 `land / places / portal / terra / tunnel` 拷回，删掉 `alive.ts`、`shadow.ts`。
