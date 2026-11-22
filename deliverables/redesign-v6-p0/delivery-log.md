# WhyNot 前端 v6 P0 交付日志

日期：2026-11-22  
阶段：V6-P0（只做结构迁移，按 `WhyNot-v6.1-出票口改版方案.md` §10）  
基线：v5 P2.3 已验收快照（HEAD `ecc1104`；[source-before/](source-before/) 哈希与 P2.3 的 source-after 一致）  
范围：`web/index.html`、`web/style.css`、`web/app.js`、`dev/acceptance-ui.mjs`（仅 887、925 两条改写）；后端/API/结果票正文结构未改。

## 1. 本阶段做了什么

### 1.1 结构（C）

- 新增 `.seam-anchor`（零高）承载 `.dock`/`.machine`，不移动 `.ticket-col` 的定位上下文；`.notice` 仍锚 `.page`。
- `.perf` / `.thead` / `.band` 从 `#lane-form` 搬出，与表单一起并入纸面 `.tell.sheet`；`.sheet` 类保留在 `.tell` 上，纸纹、遮罩、投影、内框仍由同一选择器承载。
- `#result` 从票栏第一子元素移到 `#lane-form` 之后，包进 `.dispenser`；`#result` 仍保留 `hidden`、`aria-busy`、`scroll-margin-top`。
- 旧场景机器 `.st-machine` 删除，改用页面层机身；`flashSlot()` 的唇光改挂 `.dock` 的 `.machine-mouth`。
- `.thead` 加 `aria-hidden`；票价号包成 `.thead-code`；`#lane-form` 加 `aria-describedby="lane-desc"` 指向新增 sr-only 语境。
- 新增 `.machine-space` 占位（见 §4 已知桥接），只在结果 `hidden` 时占机身高度，避免页脚压到机身上。

### 1.2 行为

- `setBusy(true)` 不再隐藏表单：ISSUING 期间表单可见、`inert`、字段禁用。
- 出票路径：结果卡渲染后先用 `clip-path` 裁窗拉出 700ms（三段关键帧），动画结束后 `setBusy(false)`、`completeTicket()` 隐藏表单、进入 TICKET；拉出路径的卡片加 `.card-pull{animation:none}`，不播 `cardIn`/`ticketIn`。
- 拉出路径不再调用 `reveal`；`focus()` 仍是全文件唯一 `preventScroll:true` 实现。
- 票面高度：编辑态由 `ResizeObserver` 把 `.tell` 实测高度写进 `--ticket-h`；按下出票时锁定内联高度，表单隐藏后票面不塌、缝不跳。
- `resetPaper()`：票头号回 `0417`、移除 `.is-eating`、移除 `.dispenser.is-pulling`、清 `#result` 内联样式；`resetForm` / `returnToForm` 调用（`useLastConditions` / `failTicket` 也一并复位）。
- `completeTicket()` 与 TICKET 下的结果重绘把 `.thead-code` 写成 `passCode(card.id)`；结果纸印同号。
- 结果卡在 busy 期间渲染会导致 swap 仍 disabled，故成功路径在 `setBusy(false)` 后补一次 `syncConditions()`，再做焦点落位（修复初次回归的「换卡后焦点在换一个」）。

### 1.3 测试改写（只两条）

- `lane/票面骨架完整且齿孔票头基线存在`：改为断言 `.tell` 内存在 `.perf/.thead/.band`、表单内不再有、遮罩在 `.tell` 上。
- `lane/ISSUING同步结果busy且三格齐了`：`form.hidden` 改为 `!form.hidden && form.inert`。

## 2. P0 五项验收（全部通过）

独立 CDP Edge 活动页，`http://127.0.0.1:8895` + fake-model `http://127.0.0.1:8766`；脚本 [verify-p0.mjs](verify-p0.mjs)，结果 [p0-checks.json](p0-checks.json)。

| # | 判据 | 实测 |
| --- | --- | --- |
| 1 | 缝 −2 | `dispenser.top − tell.bottom = −2.00`；scrollY 0/80/160 三处采样均 −2 |
| 2 | 拉出首帧 scrollY 不变 | 按压前 0 → TICKET 后 0；`scrollIntoView/scrollTo/scrollBy` 调用计数 0；50ms 采样轨迹仅 `[0]` |
| 3 | 票头搬出 | `form.querySelector('.perf,.thead,.band') === null`，`.tell` 内三件齐全 |
| 4 | 纸底 20px 是纸 | 卡底与操作区底差 20px；`elementFromPoint` 命中 `.card`；`dispenser` `overflow:visible`、`clip-path:none` |
| 5 | 齿孔从票头连续到缝 | `.tell` 遮罩为两排 radial-gradient、`repeat-x`；字段顶 − 区间带底 = 0；`.tell` 底部 = 缝 + 2 |

附加检查同批通过：`dock.top ≡ tell.bottom − 2`；票头号 = 本次 `passCode` 且结果纸同号；表单隐藏后 `.tell` 保持锁定高度（405px）；复位后票号回 `WN-0417`、表单/结果可见性恢复、锁高解除。

## 3. 全量 UI 验收

| 组 | 通过 | 失败 |
| --- | ---: | ---: |
| lane | 97 | 0 |
| state | 32 | 0 |
| timing | 12 | 0 |
| layout | 21 | 0 |
| polish | 87 | 0 |
| legends | 60 | 0 |
| completion | 48 | 0 |
| b4 | 67 | 0 |
| ix | 64 | 0 |
| **合计** | **488** | **0** |

- 运行约 70s，脚本 [run-ui.mjs](run-ui.mjs)，结果 [ui-final.json](ui-final.json)。
- 本轮未改后端/API，未重跑 API 套件；P2.3 归档记录的最近结果为 base 42/42 + interactions 112/112（合计 154/154），不能视为本轮复验。

## 4. 与方案的暂缓项 / 已知偏差（留给 P1/P2）

P0 只搬票头，`.ticket-context` 未搬。以下为 V6-P0 的临时桥接，不是 P1 完成态：

1. **票高仍是实测值**：编辑态桌面 553px、320 约 656px；出票时锁定为 READY 的折叠高度（桌面 405px）。方案固定的 454/372 与固定槽要到 P1 做。
2. **机身与黄线**：900 视口下机脚约 803px，黄线约 792px，机脚越过黄线约 11px；固定票高后回到「机脚 ≤ 黄线」。320 的 496 纵向预算同样要等固定票高与窄屏排版。
3. **拉出终点是 0 位移**：方案「96% / 留 14px 咬在缝里」未做；P0 只保证从缝下拉出、末尾不漂。
4. **`.machine-space` 是 P0 桥接**：用 `:has(#result:not([hidden]))` 在结果出现时收起，避免编辑态页脚压到机身上；固定票高后可移除。另把空的 `.share-note` 折叠掉（`min-height:0;margin:0`），为 900 视口省出约 54px，结果/反馈状态出现时会再占回高度。
5. **机身是底稿**：只画了嘴、底边、机脚和侧面深色轮廓，12px 金属剖面与四部位重绘属 P2。
6. **票面出票态留白**：TICKET 下票面只有票头 + 区间带 + 大片空白；P1 的条件条/chips、暗压、唇线会把留白解释掉。
7. **票号写入时机**：`completeTicket()` 拉出结束时写 `.thead-code`，不是 85–100% 的淡入；复位两处已具备。
8. **失败路径**：保留旧卡、表单回来、`resetPaper` 已复位；机身占位在「结果可见但正文被 phase 规则隐藏」时只由提示条撑高，未单独做视觉复核。
9. **体积**：8 个网页资源 raw 154,568 B（+4,788）、gzip9 41,054 B（+1,124），在 v6.1 的 +9K/+2.5K 内；相对 24,576 B 参考口径仍超出 16,478 B，按未达标记录。
10. **未验项**：真实读屏/200% 字号回流/forced-colors 仍是后续阶段；本轮只验结构和行为。

## 5. 视觉证据

- [01-edit-1440.png](01-edit-1440.png)：编辑态，票头/区间带/表单同纸，机身钉缝，页脚可见。
- [02-ready-1440.png](02-ready-1440.png)：三格齐，票面收成三行。
- [03-ticket-1440.png](03-ticket-1440.png)、[04-ticket-bottom-1440.png](04-ticket-bottom-1440.png)：出票后票面 + 拉出的结果纸（顶部/底部）。
- [05-edit-dark-1440.png](05-edit-dark-1440.png)、[06-ticket-dark-1440.png](06-ticket-dark-1440.png)：深色主题。
- [07-edit-390.png](07-edit-390.png)、[08-ready-390.png](08-ready-390.png)、[09-ticket-390.png](09-ticket-390.png)：390×844。
- [10-edit-320.png](10-edit-320.png)、[11-ready-320.png](11-ready-320.png)：320×568 顶部与票面。

截图脚本 [shots-p0.mjs](shots-p0.mjs)（CDP Emulation 1440×900 / 390×844 / 320×568）。

## 6. 环境与归档

- 8895 预览与 8766 fake-model 本来就在运行；本次 `Start-Process` 启动因端口占用失败（[logs/](logs/)），验收直接复用这两个独立进程，未动既有端口。
- Node v24.22.1（临时 PATH）；UI 与 P0 检查都用独立 CDP Edge 活动页；Edge 临时 profile 已清理；未做云部署。
- [source-before/](source-before/)：P2.3 已验证快照（哈希与 P2.3 source-after 一致）。
- [source-after/](source-after/)：本轮验收后的四个文件。
- [changes.patch](changes.patch)：source 与测试的最小 diff。
- [source-manifest.json](source-manifest.json)：哈希、体积与预算。
- 未提交、未推送；工作区另有 P2.2 日志变动（非本阶段产生），未处理。
