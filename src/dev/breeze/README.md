# 窗边的一阵风

车厢里只有一阵风，桌上几样东西都跟着它。读诗的时候它停下来，合上报纸它再回来。

- 试看：`npx vite --config src/dev/breeze/vite.config.ts`，打开 http://localhost:5212/docs/breeze.html（`?poem=yujing` 指定哪一篇，`?check` 查着色器）
- 5212 直接用 `src/dev/train` 的代码，补丁只套在内存里

## 做了什么
- **风**（`breeze.ts`）：和全站同一个钟（`src/lib/wind.ts`），从左边窗帘走到右边花瓶，走得到才动。出隧道、放下手里的东西，也会带起一点。
- **花**（`flowers.ts`）：每枝自己摆；手扫过会让一让，点一下轻轻颤。坐两三分钟以后，趁一阵风落一片，桌上最多两片。花瓣有细脉，花蕊是一粒粒的。
- **香**：烟从手指两边绕过去再合上；凑近时香头亮一些。
- **诗**：报纸拿稳半秒后，风停、烟直、花不动、唱机和窗光也缓下来。读满 5 秒再合上，照那首诗应一声：花的落一片，雨的窗上多落一阵雨珠，夜里的灯低一低。其余只是风回来。哪首应什么在 `REPLY`。
- **别的**：报纸角、窗帘下摆、茶的热气、她的发梢、她的小书（`nv.wind`）都读同一阵风。
- **故意不动**：信、大书、手机、唱机原来的手势。

## 并入 5196
2026-12-28 已并入，备份在 `output/breeze/before-20261228073840`。以后改 `breeze.ts`、`flowers.ts` 直接在 5196 生效。当时的步骤：
1. `node src/dev/breeze/merge.mjs` 只核对。有一处对不上就全都不写，并说出是哪一处。
2. `node src/dev/breeze/merge.mjs --go` 先备份到 `output/breeze/` 再写。改 `train/cabin.ts`、`paper.ts`、`world.ts`、`main.tsx` 和 `incense/incense.ts`。
3. `src/dev/breeze/breeze.ts` 与 `flowers.ts` 留在原处，`world.ts` 从那里引。
4. 不动 Blender 素材，不用重烘，也不用跑 `swift/pack.mjs`。

花瓶位置读 `PLACE.vase`（没有 `y` 就当瓶口高 .818）。车厢里 stem、petal、yolk、bluef、leaf、curtain 这几个材质名不能改，花瓣和花茎不能焊在一起。

撤回：把 `output/breeze/before-…` 里的文件拷回 `src/dev/`（那之后别人若又改过这几个文件，要手工挑）。
