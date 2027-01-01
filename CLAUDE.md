# Oasis — 个人数字花园(博客)

React 19 + Vite 8 + TypeScript + Tailwind CSS 4 + Framer Motion 单页应用。无 react-router、无状态库。后端 Supabase(数据 + Auth),音频托管在 Cloudflare R2,部署 Vercel。UI 文案/注释多为中文,美学关键词:初音绿 `#39C5BB`、樱粉 `#FFB7C5`、禅意/水波涟漪。

## 命令
- 开发:`npm run dev`(preview 用 `.claude/launch.json` 的 `oasis-dev`,端口 5180)
- 构建:`npm run build`(tsc -b + vite build);Lint:`npm run lint`

## 架构(src/, 共约 5700 行)
- [App.tsx](src/App.tsx) — 根组件:视图切换(AnimatePresence 交叉溶解 + RippleBloom 涟漪转场)、日夜主题、终端暗门(按 `` ` `` 或 2.5s 内连点右上角时钟 5 次唤起登录终端)、深夜低语、点击涟漪、访客模拟开关。
- **首页是窗边**(`welcome`):[OasisWindow.tsx](src/components/OasisWindow.tsx) 懒加载 `src/dev/train/Seat.tsx`,与演示页 `docs/train.html`(5196)是同一份代码,**`src/dev/{train,outside,swift,breeze,incense}` 因此是线上代码**(还用到 `qushui2/covers.ts`、`yimai/fonts.ts`)。没有 WebGL2、断网、起不来就退回旧入口页 OasisGarden。站名「Oasis」点开是去别处的门(Dock、星图、园图、⌘K),别处的 Dock 第一格回窗边。场景里的地址是 `#/book/<文章>`、`#/phone/<作品>`(路由仍算 welcome;演示页沿用 `#/garden`、`#/atelier`)。**默认有音乐**（Bob 2027-01-01 定，`lib/opening.ts`）：坐定先看几秒此刻的悉尼，唱针自己落下，车过隧道开进「今天那首」（按本地日子换；同一天回来接着上次那张）。浏览器拦住就等第一次点击 / 触屏 / 按键；客人自己停掉记在 `oasis_quiet`，下次不自动放；别的标签页在放、省流量时也不放；演示页 5196 不放。离开时车厢留在内存里,回来不重建(`settled`)。
  - 素材留在 `docs/{train,outside,newspaper}`,构建时由 `scripts/window-assets/` 从源码里写的路径推出要用的那些,拷进 dist 同一路径,缺文件构建会停;`node scripts/window-assets/files.mjs` 可列清单。文章配图走同源 `/__img/`(开发在 `vite.config.ts`,线上在 `vercel.json`)。
  - **等待画面**在 `index.html`（`#wait`，`window.oasisWait`）：不等脚本，黑里台灯拧亮、车厢显出来，洞壁的灯一盏盏掠过，她隔一阵眨一下眼，`onReady` 时化进真场景；`world.ts` 的 `seated()` 让场景第一帧和它对上。三张画（`wait` / `pass` / `blink`）都是场景自己打的光，在 `public/window/`；桌面摆设、她的脸或坐姿、镜头改了要重拍：开着站点跑 `node scripts/window-assets/posters.mjs`。别再用遮罩一圈圈扩开（Bob 嫌怪）。
  - **坐定前的下载**：要用的中文字各合成一个小文件（`src/dev/train/fonts/early-*`，字体名另起 `Early Song` 等；同名浏览器会把切片一起下），问字体走 `type.ts` 的 `need()`；桌上换了字就重跑 `scripts/window-assets/fonts.mjs` 再 `fonts.py`（没跑也不缺字，只是多下几片）。换了车厢贴图跑 `node src/dev/swift/avif.mjs`，换了模型跑 `pack.mjs`。
  - **进出窗边**：窗边叠在别处上面化开（`App.tsx` 顶层 AnimatePresence 不用 mode="wait"），中间不许有空白。分享预览图 `public/window/share.jpg` 由 `scripts/window-assets/share.mjs` 拍，样子变了和等待画面一起重拍。
  - 不要在 Seat 里引 `gu.css` / `qushui.css`(全局类名会漏到别处),底子在 `seat.css`。
- 视图(AppView):`welcome`(见上;OasisGarden 是退路) / `garden`(OasisGallery 博客) / `soundscape`(OasisResonance 音乐播放器) / `orchard`(OasisOrchard 知识星图) / `lights`(OasisLights 邻家尺牍：友链做成信，见下) / `atelier`(OasisAtelier 工坊:简历三件作品的册页,数据在 `src/data/projects.ts`,规矩见 `atelier/atelier.css` 文件头) / `yuantu`(OasisYuantu 园图,见下)。底部 OasisDock 四格:共鸣 · 花园 · 工坊 · 尺牍(原名灯火,2026-10-25 随信件设计改名;场所中文名只在 [lib/places.ts](src/lib/places.ts) 一处,Dock、⌘K、园图签条都读它)。星图不占格子,是文章的另一种看法:`garden` / `orchard` 顶上的「列表 / 星图」切换 [GardenViewSwitch.tsx](src/components/GardenViewSwitch.tsx)(窄屏不显示),在星图时 Dock 亮「花园」;内部仍是两个场所,路由与 Miku 场所台词照旧。
- [lib/route.ts](src/lib/route.ts) — 极轻 hash 路由:`#/garden|resonance|constellation|letters|atelier|yuantu`(旧的 `#/lanterns` 仍可进),带条目的有 `#/garden/<postId>`、`#/constellation/<postId>`、`#/atelier/<projectId>`、`#/resonance/<曲目 id>`(App 里选中那首:在放就换着放,没放只摆上唱机)、`#/yuantu/<景>`。注意 URL 段与内部 view 名不同(orchard↔constellation, soundscape↔resonance)。
- [lib/supabase.ts](src/lib/supabase.ts) — 客户端,需 `.env.local` 里 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`。

### Hooks(数据层)
- [useGarden.ts](src/hooks/useGarden.ts) — 博客文章。Supabase `garden_posts` 表为权威源 + localStorage(`oasis_garden_posts`)缓存兜底;实时订阅表变更;云端失败静默回落本地。第一份由 `index.html` 里几行脚本先去要（`window.oasisPosts`，没登录时），各实例共用；`settled` 前列表空着是「还没到」，不写「没有文章」。文章库 2.5 秒没回应、本机又没缓存时，先用随站发的 `dist/posts.json`（`scripts/post-snapshot/` 构建时存的已发表文章，不写缓存），库回来再换成最新的。API:`{ posts, settled, plantSeed, updateSeed, uprootSeed }`(均支持可选 `series` 参数)。BlogPost 含 `series?`(合集名);合集内序号不存库,按 createdAt 在合集内推导(OasisGallery 的 `chapterOf`)。
- [useCategories.ts](src/hooks/useCategories.ts) — 自定义分类,`garden_categories` 表,同样 localStorage 兜底。
- [useAuth.ts](src/hooks/useAuth.ts) — Supabase Auth;`isAdmin` = 有 session。getSession 有 3s 超时兜底(受限浏览器 navigator.locks 会卡死)。
- [useSoundscape.ts](src/hooks/useSoundscape.ts) — 音乐核心:内嵌 110 首曲库 `PLAYLIST`(Yorushika/Atarayo/Miku,含情绪色);全局单例 `<audio>`;`resolveAudioUrl()` 在设置了 `VITE_AUDIO_BASE` 时把 `/audio/...flac` 改写为 R2 上的 `.m4a`,否则回退 `public/audio/` 原始文件(本地开发)。**没有 `useSoundscape()` hook 了**:命令(`switchTrack`/`togglePlay`/`seek`…)是直接 import 的模块函数;状态用 `usePlayer(selector)` 按需订阅(selector 只能返回原始值或已有对象);进度不进 React,用 `getPlaybackTime()` + ticker 写 DOM。`isPlaying` 是播放意图,命令当帧改。音乐页的交互四规矩见 [OasisResonance.tsx](src/components/OasisResonance.tsx) 文件头与 [docs/music-design.md](docs/music-design.md);开发环境下 `window.__uiProbe.run(fn)` 可逐帧检查瞬移/错位。
- [useAutoTheme.ts](src/hooks/useAutoTheme.ts) — auto/light/dark 三态,auto 按时间;dark 通过 `document.documentElement.classList` 切换。
- useDiary / usePostResonance — 日记回声与文章共鸣(点赞类)。

### 大组件
- [OasisGallery.tsx](src/components/OasisGallery.tsx)(~1160 行) — 博客主界面:列表(分类/合集/标签筛选 + 按月归档)、全屏写作编辑器(admin;createPortal 到 body 的 z-[210] 覆盖层,元信息收在底部抽屉,⌘⏎ 发布)、阅读舱(含合集目录导航)。Markdown.tsx: react-markdown + gfm + highlight + rehype-raw。封面条：正文里有能上封面的图就是那幅画（`lib/coverImage.ts` 选图：图注带「插画」> 无图注 > 「摄/来源」照片，图解不上；手选封面写成正文末尾一行 `[oasis-cover]: 地址|none`（不改表、阅读舱不显示），写作抽屉 Cover 一栏 `garden/CoverPicker.tsx` 选：自动 / 文中 / 本地上传（只在 dev，`/__upload/image` 插件 `scripts/image-upload/` 与 `npm run img` 共用 `scripts/lib/post-image-core.mjs`）/ 资源包（`src/data/coverPacks.ts`，一次摊开一包、面板只取 320 宽缩略图：百々世草 12、浮世绘风雨雪月 11、琳派金屏 8、宋元小品 8、明清册页 10，都在 `public/garden/<包>/`，克利夫兰 CC0，出处与裁法见 `public/garden/CREDITS.md`；独乐园图画心 8 片借园图切片）/ 不用图；取景框写在地址 `#focus=x0,y0,x1,y1`，`garden/CoverFocusEditor.tsx` 拖出来，`garden/CoverImage.tsx` 保证框整个露出、装不下就缩小垫虚影；有测试），没有才是一条纸 `garden/CoverPaper.tsx`(分类→纸在 `garden/paperKind.ts`:随笔=花笺木刻、笔记=帘纹界格、项目=云纹缎;逐像素打光,昼窗左上、夜里悬停是烛;自定义分类仍是渐变+图标),某月只有一篇时卡片占满两列。文末落款 `OasisReader.tsx` 的 Colophon:干支·节气·七十二候(`lib/hou.ts`,有测试)竖排 + 园图卷尾那方印,读到文末钤一次(本机 `oasis_sealed_posts`)。
- [OasisResonance.tsx](src/components/OasisResonance.tsx)(~900 行) — 播放器 UI。整体版式「一个房间，三种距离」见 `docs/music-stage-redesign-demo.html`:进场是延续(唱盘/唱臂按播放器快照起步,不每次“开机”;前往音乐页转场 200+280ms、涟漪单圈染曲目色);右栏一条左对齐轴(铭牌 → `LinerSlip` 内页条 → 选碟台表头即分类);音量 `VolumePopover` 悬停弹出,氛围开关在切换条左边;进度条是声波(`PlaybackBar` 读 `src/data/trackPeaks.generated.json`,独立 chunk,编码在 `scripts/lib/peaks-core.mjs`,`npm run song:analyze -- --peaks` 补;加新歌后 `song:analyze` 默认也会补),没峰值时退回细线;贴纸与内页条联动高亮,首访提示一次(`oasis_notes_hint_seen`),`I` 键开合内页。桌面盘面是着色器 `resonance/vinylSurface.ts`(lib/gl.ts;高光按声槽切线算、钉在光源侧——昼窗左上、夜烛随指针;同专辑几首按 `trackPeaks.generated.json` 的 `durations` 排成声槽带、带内粗糙度取峰值;停着不画;画布自建自拆;手机仍是 CSS 盘),唱针落在当前曲目那条带里(`armTarget` 反求角度)。**水的着色保留原版,不要改**。三处水的语汇(演示与取舍见 `docs/music-ripple-notes-demo.html`、`docs/music-lyrics-stage-demo.html`):
  - 内页 `resonance/RippleReveal.tsx` + `LinerNotes.tsx`:贴纸(盘面声槽仍是播放)或歌名点开,波前由 ticker 推进、直写 clip-path,WebGL2 画波的明暗;几何与节奏是纯函数 `lib/ripple.ts`(有测试)。
  - 歌词近景:唱片 transform 退到舞台左缘,纵向量歌词水线与舞台边界定位(圆心对水线,不越界、给走带留 76px 空带),进度是半圈 `ProgressArc`;大走带隐去,换成左下 `CloseUpTransport` 一行,`useIdle` 闲置 2.5s 隐去、暂停常显,切换条随之退到 38%;`LyricField` 焦点 0.5 是水线,当前句底边贴线,线下 `.lyric-water` 是将唱(桌面 backdrop 模糊),间奏由水线起伏+倒计时承担;阅读设置收进 `LyricPanel` 的 Aa 弹层。
  - 纯器乐 `resonance/InstrumentalPond.tsx`:`lib/waterSim.ts` 高度场(有测试)+ 着色器,鼓点落滴、高频细雨、`mood.sections` 段落雨密,无频谱按 `mood.bpm` 兜底;氛围关 / 无 WebGL2 回退静止 CSS 水纹。WebGL 小封装在 `lib/gl.ts`。
- [OasisOrchard.tsx](src/components/OasisOrchard.tsx) — 星图「砂与星」:昼为枯山水砂庭、夜为星池,同一套几何只换光。视觉基准 `docs/sandprototype-v5.1.html`,取舍见 `docs/constellation-v5.1-refinement.md`。石/星=文章(大小=篇幅五档,种子=实线浅卵石、常青覆苔/四角芒),庭=分类,合集=枯流れ(砂纹自身沿章序流成的窄溪,不画连接线;夜里是星座连线)+源头灯笼,石桥/鹊桥=双链,砂纹=整座庭一张距离场的等值线。月亮是固定在右上角的 `orchard/Moon.tsx`(悉尼所见、南半球倒置)。本文件只管版面外的 React 部分(页头、庭记目录、星卡、时光拨盘);**星图内不提供长文阅读**,星卡跳 `#/garden/<id>`。已拍板去掉:星等切换、未种下的星、待照料模式、手机版(窄屏只给告示,入口只在文章页的「列表 / 星图」切换,窄屏不显示切换)。每次从别的场所切进来都走一遍进场编排(相机俯身落定 → 石逐块落定 → 砂纹耙出 → 注记淡入)。
  - [orchard/sandScene.ts](src/components/orchard/sandScene.ts) — 地图引擎,**全程不进 React**:相机直写 transform,屏幕尺寸恒定的东西放 `scale(1/k)` 子组;定位写 SVG transform 特性、CSS 动画放内层 g(CSS transform 会覆盖特性);注记在屏幕空间择位、canvas 量真实字宽;最近邻拾取。样式在同目录 `sand.css`(`.oasis-sand` 昼 / `.dark .oasis-sand` 夜;color-mix 只能写在 CSS 里)。砂面浮雕 `orchard/sandSurface.ts`:同一张 sandField 上传成 R16F 贴图耙成沟,光从悉尼的太阳来(`lib/sun.ts`,有测试;夜里换右上的月),石影按 RH 与太阳高度解析地算;垫在 .sky 与 SVG 底下,进场耙纹演完才 `.sand-relief` 淡入、SVG 的线与固定石影同时淡去;只在相机/光变时画;建不起 WebGL 一切照旧。
  - [lib/sandGarden.ts](src/lib/sandGarden.ts) — 纯数据层:落座「出生时择邻,此后终生不迁」(按 createdAt 依次落座,新分类上黄金角螺线),测试守着前缀不变量(新增文章不移动旧石)与 `MIN_SEP`;关系推导(小径/桥/同话题);砂纹 smooth-min 距离场 + marching squares。

### 尺牍 · 邻家来信(友链,原名灯火)
- [OasisLights.tsx](src/components/OasisLights.tsx) — 一位邻居一封信：移近拆封窥信、点击抽出摊开读、⌘/Ctrl 点击直达（热区就是普通链接）；末尾一只「虚席以待」空信封，回帖里有可复制名帖与来信。数据 `src/data/friends.ts`（`color`=笺色，`since`=结邻日，落款写成干支节气），别再放占位邻居。演示稿 `docs/chidu-demo.html`。
  - [lights/letterScene.ts](src/components/lights/letterScene.ts) — 引擎，**全程不进 React**：three.js 信封/封舌/对折八行笺 + GSAP 时间线；昼=竹影天光、夜=秉烛跟指针。可点之物是 React 渲染的 DOM，引擎只写位置、挂事件。防穿模三条（铰链过竖直才下沉、封舌不回弹、封舌躺平前笺不出封口）写在文件头，改开合时别破。画布每次自建自拆。省电省显存：阴影图 1024、骑缝印下半是共用贴花、笺不随信封画（`drawSheet`，随机数 `fork` 保证先画后画一样；桌面上信落定后趁空闲分三步画好传进显卡，手机等点开）、闲时 30 帧＋阴影 15 次/秒；纸会弯（顶点着色器 `BEND` 按弧长积分，customDepthMaterial 让影子同弯；笺还有一截在封里时不许弯）、洒金会闪（金箔层 + 离屏开窗屋 PMREM）、一阵风（风钟 `lib/wind.ts` 的 gust 摇竹影、掀没封口的封舌、吹烛、颤笺）；读信景深（桌面离屏两遍高斯，笺在 layer 1 另画，替代原来的幕）；超过四封（非手机）品字形两排（纯函数 `lights/pyramid.ts`，有测试：上少下多、上排嵌在下排缝上；镜头尽量近、整组中轴尽量对着屏幕中线，只在上排碰到页头的字时往右让；七封以内不互压；摆不下才退回老的两行错落；移近时同排压着它的左右分开让；口袋面投影；叠放一封比左邻高 `STACK_DZ` 2.2，小了左邻的封舌会穿过虚席敞开的封舌；演示 `docs/chidu-many.html`）。验收数字与提案在实验台 `docs/chidu-next.html`。
  - 写什么在 [lights/letters.ts](src/components/lights/letters.ts)；样式 `lights/lights.css`；素材 `public/lights/`（出处见 CREDITS.md），纸色与纸面法线借园图的 `public/yuantu/tex/`。字随本 chunk 自托管（朱雀仿宋、志莽行书、Homemade Apple、IM Fell），`vite.config.ts` 里这两套中文字的切片不内联进 CSS。

### 园图(一图 · 四处 · 一伴)
- [OasisYuantu.tsx](src/components/OasisYuantu.tsx) — 全站的总图与地标:仇英《独乐园图》卷,七景对到去处(弄水轩→共鸣、读书堂→花园、种竹斋→工坊、浇花亭→尺牍、见山台→星图;采药圃、钓鱼庵「未开」)。**不进 Dock**:两扇门是入口页「或者，展卷看园」与 ⌘K;从哪一处进来(App 记 `yuantuFrom`)地址就带那一景、卷展到那一景、签条标「你在这里」,右上角「回到…」回原处。在园图里 Dock / Miku / 四角准星收起,⌘K 与昼夜胶囊照旧。做成懒加载场所而非另开一页:整页跳转会掐断正在放的歌。页脚近况是借景(正在放的歌、新近一篇、三件作品、邻居数、石与庭),全取真数据。
  - [yuantu/scrollScene.ts](src/components/yuantu/scrollScene.ts) — 卷的引擎,**全程不进 React**(three.js 自成一包,不进首屏):纸带三段(左轴/平铺/右杆)顶点全在着色器里算、切片按视口远近懒加载(GPU 最多 9 张)、签条阻尼摆、解带展卷(只给第一次来的人,途中再点一下跳过)、卷起、卷尾钤印(只记本机)、夜里烛光照出绢纹、昼里浮尘。画布由引擎每次自建自拆(React 开发模式会挂载两次,复用画布会拿到已丢失的上下文);建不起 WebGL 就退回「七景的门」列表。GLSL 里别写 pow(负数, 2.)(部分 GPU 出 NaN),用 sq()。移植自 `docs/shuzhai-v6.html` 的「庭」。
  - [yuantu/scenes.ts](src/components/yuantu/scenes.ts) 七景坐标与去处、本机记忆 `oasis_yuantu_*`;样式 `yuantu/yuantu.css`(这一处自己的「地」:引首纸 / 灯下桌面)。
  - 卷切片优先读 KTX2（`npm run yuantu:ktx2` 生成，转码器在 `public/yuantu/basis/`）：显卡里贴图 131 → 78 MB，下载多约 2 MB；读不到或建不起转码器就退回 webp。卷首 t17、t18 要题字仍走 webp。
  - 素材在 `public/yuantu/`(约 6 MB,出处见 `public/yuantu/CREDITS.md`,全部 CC0 / OFL);要挪到 R2 时设 `VITE_YUANTU_BASE`(别用 `VITE_ART_BASE`,那个变量另有用途)。
- 借景(板块之间的串联):工坊作品在 `projects.ts` 的 `posts` 里记园中文章 id,工坊「出处」多一行「园中文章」,那篇读完的落款下也会指回册页(`OasisReader.tsx` 的 WorkshopNote);文章里写 `[歌名](#/resonance/<曲目 id>)` 就能借景到那首歌;文章侧栏的 Today's Resonance 本来就是借景。

### 其他
- 纸类场所共用：[lib/paper/](src/lib/paper/)（画布工具、可分叉的种子随机、弯纸着色器 `bendify`、`pace.ts` 进场不卡：贴图分帧上传、着色器按画布/离屏/阴影图并行预编、像素比调速（连着慢就降档，有测试）；只被懒加载的 3D 场所引用。线上 `checkShaderErrors` 关着，不然第一帧同步等编译）；[lib/paperSound.ts](src/lib/paperSound.ts)（纸声，WebAudio 现合成，默认关，⌘K 里开，放歌时让位；尺牍拆信、工坊翻册页、园图展卷/卷起/钤印）；[lib/wind.ts](src/lib/wind.ts)（风钟：全站同一阵风，樱瓣、尺牍、园图浮尘都读它）。
- [OasisBackground.tsx](src/components/OasisBackground.tsx) 全站樱瓣:按 DPR 建画布、渐变预渲成精灵、按秒积分;取向是真三维(正背两面 × 四档受光,窗在左上);尺牍、园图里 `covered` 淡出停画。园图引擎静止时不 render(frame() 末尾比状态签名,夜里烛闪 15 帧)。
- [lib/solarTerms.ts](src/lib/solarTerms.ts) 二十四节气、[lib/timeContext.ts](src/lib/timeContext.ts) 时段判断(深夜=23:00–4:59)、[data/quotes.ts](src/data/quotes.ts) 语录、[data/friends.ts](src/data/friends.ts) 友链。

## Supabase
- 建表脚本:[supabase/garden_posts.sql](supabase/garden_posts.sql)、[supabase/garden_categories.sql](supabase/garden_categories.sql)、[supabase/post_resonances.sql](supabase/post_resonances.sql)、[supabase/track_felt.sql](supabase/track_felt.sql)（曲目 felt，仅园丁可读写）。RLS:公开内容所有人可读,写入仅限 `is_gardener()`(站主邮箱白名单);留言表匿名可 insert(服务端限长 + 禁 `[_REPLY_]` 标记防伪造站主回复),改删仅园丁。不建表应用也能跑(纯 localStorage)。

## 曲目档案与工坊(详见 docs/music-design.md)
- `music-data/tracks/<id>.json`(进 git):顶层是站主写的(intro / note / mood / relations / lyrics.outroMs / lyrics.readings),`sources.*` 是导入层(`npm run music:netease`、工坊网页导入);`sources.draft` 是据网络资料与歌词起草的草稿层,**已生效**(人标 > 草稿 > 导入 > 自动 > 专辑默认,出处 `draft`,曲目卡署「网络资料整理」;`profile-merge.mjs` 的 `DRAFT_LAYER` 可关),工坊里只校不填。专辑叙事与心境默认在 `music-data/albums/<slug>.json`(原 lyrics-config/albums 已迁入,translate-lyrics 改读这里)。
- 曲目情绪是多维的([docs/song-emotion-design.md](docs/song-emotion-design.md)):`mood.feels` 10 维 0–3 强度、词/曲分离效价、段落 arc、意象;推导核心 `scripts/lib/mood-core.mjs` 被构建脚本与前端 `trackMood.ts` 共用,**改维度只改这一处**。`felt`(它让你怎样)不进档案,存 Supabase。arc 认的段落标签(intro/verse/pre/chorus/bridge/outro)与自动意象由 `npm run song:analyze` 从歌词算出,写进 `trackFeatures.generated.json` 的 `segments` / `imagery`(不解码音频也会全体重算)。
- `npm run music:build`(prebuild)合并成 `src/data/trackProfiles.generated.json`,前端经 `src/lib/trackProfile.ts` 按需加载;曲目卡 `resonance/LinerNotes.tsx`。notePrivate 构建期就不写 note。Miku 的 `trackMoodData.ts` 也读这份生成文件,**不要再 glob 原始档案**(会把导入记录与私密 note 打进公开 chunk)。
- 曲目工坊 `/__studio`:只在 `npm run dev` 下存在(`scripts/music-studio/`,前端 `src/dev/studio/`)。改了 `scripts/music-studio/api.mjs` 或它引用的 `scripts/lib/*` 要重启开发服务器(Node 模块缓存)。
- 歌词读音层:`scripts/lib/kana.mjs`(行内注音 > 网易云罗马音 > kuromoji),发布 JSON 的 `LyricLine.kana`;五道闸在 `scripts/lib/lyrics-gate.mjs`,`post-lyrics` 强制版本/洁净闸。

## 音频流程(详见 docs/audio-hosting.md)
加歌用 `npm run song -- <文件|文件夹>`([scripts/post-song.mjs](scripts/post-song.mjs)):归档到 `public/audio/`(不部署) → 转 AAC 256k 到 `dist-audio/`(gitignored) → rclone 传 `oasis-r2:oasis-audio` → curl 校验 `audio.boblee.dev` 可访问 → 打印 PLAYLIST 代码行(`color`/`lyric` **故意留空**手填)。批量重转用 `scripts/transcode-audio.sh`;线上设 `VITE_AUDIO_BASE`。脚本总览见 [scripts/README.md](scripts/README.md)。

## 注意事项
- 移动端性能敏感:噪点层 `hidden md:block`、触屏走轻量涟漪(pointer: coarse)、动画只用 opacity/transform;改动画时保持合成器友好并尊重 `prefers-reduced-motion`。
- README 中的 Miku 图片(`public/image/Girl.jpg` / `Miku.jpg`)是主人心头好,不要动(见 git 历史 "Give my miku back!")。
- Live2D Miku 样例模型不进 git(授权不许随源码分发):本地在 `public/live2d/miku/`(gitignored,只有重排过动作分组的 `model3.json` 进库),线上 `vercel.json` 把 `/live2d/miku/*` 反代到 `img.boblee.dev/live2d/miku/`(R2 `r2:oasis-picture`;R2 不回 CORS 头,所以走同源反代而不是直连)。改了模型文件要重新传上去,且必须带缓存头(Vercel 边缘只认上游 R2 对象自带的 Cache-Control,vercel.json 里那条只管浏览器):`rclone copy public/live2d/miku r2:oasis-picture/live2d/miku --exclude 'miku_sample_t04.2048/**' --header-upload 'Cache-Control: public, max-age=86400, s-maxage=604800'`。浏览器缓存 1 天、边缘 7 天,急着换就去 Vercel 后台清 CDN 缓存。Cubism Core 是 Redistributable Code,留在 `public/live2d/core/`。
- 曲库路径与 R2 文件名必须严格一致(含空格/日文);改曲目 url 时同步检查实际文件。
