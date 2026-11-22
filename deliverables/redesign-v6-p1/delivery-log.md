# WhyNot 前端 v6 P1 交付日志

日期：2026-11-22  
阶段：V6-P1（`WhyNot-v6.1-出票口改版方案.md` §10）  
基线：v6 P0 已验证快照（[../redesign-v6-p0/source-after](../redesign-v6-p0/source-after/)；[source-before/](source-before/) 与其哈希一致）  
范围：`web/index.html`、`web/style.css`、`web/app.js`、`dev/acceptance-ui.mjs`；后端/API/结果票正文结构未改。

## 1. 本阶段做了什么

### 1.1 版式：v6.0 的左栏决定落地

- 删除 `.board-copy`（进度 01/02/03、三枚 ghost 按钮、说明折叠）；只留 sr-only h1 和 `.ticket-col`。
- 票栏固定 460、贴页头左侧；`.board` 单列顶对齐。`缝 = 64 + clamp(18px,3.4vh,40px) + 454` 因此成立（900：548.6）。
- 「用上次 / 重填」移入票根操作行（`.sheet-stub`，`#last-conditions` / `#reset-form` 保留）；「重播进站」「说明」移入页脚；「关于与数据」保留。
- 页脚 480 以下固定 32px 行高（设置按钮仍保留 44px 命中区，向上/下溢出 6px，不参与页脚行高）。

### 1.2 固定票面与固定槽

- 票高由 CSS 固定：桌面 454、≤480 为 372；`--ticket-h`、`.dock.top`、断言三处同源；删除 P0 的实测锁高与 ResizeObserver。
- 票头带：桌面 70（perf 8 + thead 30 + band 32），320 为 40（perf 6 + thead 16 + band 18）；区间带缩成单行，320 仍保留。
- 三行 132（3×44）；`.f-body` 绝对定位进固定槽（196 / 148），一次只显示一格，槽内 `overflow:auto + overscroll-behavior:contain`；不再就地增高。
- 「出一张现在」+ 提示进槽：READY / PRESSING / ISSUING 显示 `.slot-cta`，槽高不变；票根 56（micro 6 + tear 6 + 40/44 stub，bar + 用上次/重填）。
- 槽顶新增字段名标签（`时间 / 精力 / 场景`）与问句；Enter 确认沿用，新增 Esc 回退到打开前的值（全填则回 READY）。
- 桌面选项 2/3 列、48px；≤480 全部 2 列、44px，场景的「跳过」独占 44px 行、视觉 28px（`background-clip:content-box`），220% 下仍通过既有选项测试。

### 1.3 条件条、暗压、唇线与留白

- `.ticket-context` 从结果票搬进 `.tell`：三枚 chip + 「换一张」（转发结果票的 `[data-focus="swap"]`，不直调 ask）。chip 视觉 24px、命中 44px 只垂直外扩；「换一张」是 button。
- `.tell-blank` 绝对定位：桌面 `454 − 70 − 64 = 320`，320 `372 − 40 − 94 = 238`；`aria-hidden`，只在表单隐藏或拉出时显示。
- 暗压 `::after` 0→40%、唇线 `::before` bottom 0→40%；用关键帧 `eatShade/eatLip`，按拉出位移设 15%→2%、85%→96% 中间帧，与纸的位移同步（实测最大进度差 3.57%）。
- `.is-pulling` 期间同步：纸拉出 700ms、表单 300ms 后 400ms 收进缝、chip 300ms 淡入；`.is-eaten` 保留终态，`resetPaper()` 全部清除。
- 拉出末位 `translateY(-14px)`：纸顶 14px 咬在缝内；通过 `.tell` 在纸上层的层序实现，**没有使用裁窗**，`clip-path` 全程 `none`。

### 1.4 票号、继续读、滚动

- 票头在 85–100% 段写 `passCode(ix.id)`（595ms），`is-stamped` 150ms 淡入；结果纸印同号；`resetPaper` 回 `WN-0417` 并清 `is-eating/is-eaten/is-stamped`。
- `.continue-hint`（「↓ 继续读」）是 `#result` 的兄弟、sticky bottom 14；`height 18 / margin-top -18 / line-height 18` 使净流高为 0；`dispenser.scrollHeight` 前后 536 = 536。
- 出票路径仍不调用 `reveal`；滚动 API 计数 0，scrollY 全程 0。

### 1.5 场景：离站、用户时钟、失败

- 新增 `departing / garage`；`idle` 全出画，`trainArrive` 起点同步为 110%；入库用 `data-parked` 保留车在画外。
- 离站 900ms：只动列车/头灯/速度线；头灯到 .3；不反向 worldPush、不拉长倒影；入库后 20s 静止（resting）。
- 用户时钟：出票成功后 15s 无票内交互 + 焦点不在票内 + 票在视口 → 离站；或首次滚动/按键/指针交互立即离站；reduced-motion 永不离站；`arriveScene` 在 departing 中排队到 garage 再进站。
- 失败：已进站则 WAAPI 从当前位置通过不停站；失败文案补「条件还在」，`role=alert`，焦点落在横幅标题（无可见 outline）；重试重放进站、复用 requestId、不重填、不自动重试；`<480ms` 失败的「不进站」分支保留，但见 §5 未验项。
- 测试选择器同步：resting 暂停不覆盖 departing；reduce 的 `.st-train{translate:0}` 排除 departing/parked。

### 1.6 无障碍

- `.thead` aria-hidden；sr-only 语境仍绑 `#lane-form`；`.tell-blank`、机器、齿孔、继续读 aria-hidden。
- 槽与 chip 的命中区；`forced-colors` 下焦点 `Highlight`、选中项 `Highlight/HighlightText`、槽边 `CanvasText`。
- 播报只走 `lane-status`：干净出票才写「票出来了」；返回修改写「返回X修改」；结果正文与条件不重复播报。

## 2. 验收

### 2.1 P1 十九条（[verify-p1.mjs](verify-p1.mjs)，[p1-checks.json](p1-checks.json)）

29 项检查（19 条 + 扩展）全绿：

| 组 | 结果 |
| --- | --- |
| A 几何 | 缝 −2（3 个 scrollY）、dock=dispenser、票高=var、900 机脚 696.6≤792、机身 484 两侧无遮挡、320 纵账 496/缝 442/机脚 480≤500 |
| B 留白/暗压 | 留白 320 恒定（24 帧）、暗压同步最大 3.57%、终态 128/95、回改 0、aria-hidden |
| C 票头/复位 | thead 搬出、票号=passCode、clip none、回改 0417、无 is-eating |
| D 滚动/出场 | reveal 0、scrollY 恒定、继续读在视口且不在卡内、scrollHeight 不变 |
| E 交互/降级 | ISSUING 点 chip 不重开、上下 6px 命中且右侧不越界、reduced 直切不离站、拉出路径无 cardIn/ticketIn |

### 2.2 场景（[verify-scene.mjs](verify-scene.mjs)，[scene-checks.json](scene-checks.json)）

9/9：首次交互离站、900ms 入库且车在画外、头灯 0.3、世界仍 1.03、倒影无 transform、15s 空闲自动离站、失败通过不停站、焦点在横幅标题、重试重放进站并回到结果票。

### 2.3 全量 UI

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

- 脚本 [run-ui.mjs](run-ui.mjs)，结果 [ui-final.json](ui-final.json)；约 70s。
- 测试改动：lane 913 由 `.progress` 改为 `.field.is-done`；lane 957 失败焦点改为横幅标题；lane 1050 等待 arriving/departing 收敛并允许 garage；polish 的 `.ghost` 样本改 `.masthead .brand-name`，`.progress` 样本改 `.f-name/.f-val`；其余 488 条未改断言保持。
- P0 的 887、925 两条 P0 改写仍保留；P0 结构（缝、票头搬出、出票路径无 reveal）在 P1 检查里继续成立。

## 3. 五条构图判据（人工）

1. **同轴**：票、机身、打印纸共用 460 列，缝上 2px 重叠；[22-ticket-1440.png](22-ticket-1440.png)、[31-ticket-320.png](31-ticket-320.png)。
2. **留白有解释**：320 空白由暗压 95px + 唇线 + 上下齿孔 + 缝口暗边共同承担；[31-ticket-320.png](31-ticket-320.png)。
3. **纸从缝里出来**：结果纸顶 14px 咬在缝内，两侧各 12px 机身剖面；[23-ticket-bottom-1440.png](23-ticket-bottom-1440.png)。
4. **320 站得住**：票 372、槽 148、机身 40，机脚 480 在黄线 498 之后；编辑态整页 568 不滚；[29-edit-320.png](29-edit-320.png)、[30-ready-320.png](30-ready-320.png)。
5. **主题不互串**：浅/深票据与月台各自成立，票在左、月台在右；[20-edit-1440.png](20-edit-1440.png)、[24-ticket-dark-1440.png](24-ticket-dark-1440.png)、[25-edit-dark-1440.png](25-edit-dark-1440.png)。

## 4. 体积

| | raw | gzip9 |
| --- | ---: | ---: |
| v6 P0 结束 | 154,568 B | 41,054 B |
| v6 P1 结束 | 166,004 B | 43,299 B |
| P1 增量 | +11,436 B | +2,245 B |
| 相对 v5 | +16,224 B | +3,369 B |
| v6.1 上限 | +9,000 B（158,780） | +2,500 B（42,700） |
| 结果 | **超 7,224 B** | **超 599 B** |
| 24,576 B 参考 | — | **超 18,723 B** |

- 按未达标记录。P2 的「机器重绘四部位 + 体积复测」前需要先处理这 599 B gz 与 7.2K raw 的缺口；本轮没有用压缩/混淆或删验收来换数字。
- 主要增量在固定槽/条件条/暗压/继续读（CSS+HTML）、场景时钟与失败改写（JS）；左栏删除已抵扣一部分。

## 5. 已知偏差与未验项

1. **`<480ms` 失败不进站**：失败分支已写，但请求仍在 480ms 按压结束后才发出，因此该分支本轮没有真实触发；错误文案在请求失败后立即出现，不等于「点击后 ≤150ms」。
2. **失败条件回显**：用表单三行原位回显（可点），没有把三枚 chip 固定到失败横幅里；P1 的 chip 只在 TICKET/表单隐藏时出现。
3. **200% 字号**：固定票高不随字号增长，槽内滚动；P2 的 220% 回流前不宣称「票高可增长」已满足。
4. **机身仍是 P0 底稿**：正面被纸盖住，只画了嘴/机脚/底边/侧面深色条；12px 金属剖面与四部位重绘属 P2。
5. **拉出末位**：用票/纸层序实现 14px 咬缝，未使用方案里的 700ms 裁窗；`clip-path` 全程 none。结果纸顶部 14px（含自身 perf）在缝内，视觉上不可见。
6. **`:has` 依赖**：条件条/留白的显隐使用 `.tell:has(#lane-form[hidden])`；Edge/Chrome 现代版本支持，旧引擎会在 TICKET 少显示这两块。`.machine-space` 已改为 JS 按结果高度同步（编辑/失败/出票三种剩余量都清页脚）。
7. **20s powersave**：车库后 20s 进 resting 的定时器已写，本轮只验证了入库和 15s 离站，没有等满 20s；5.1s 全周期上限未整段计时。
8. **重试与离站并发**：departing 中的 arriveScene 会排队到 garage 再进站；失败后立刻点重试时，票会比列车早到，重试测试在 5s 内等到 arriving。
9. **P0 归档的 ui-final.json** 已被后续复跑覆盖；P0 结论以 P0 日志与 [p0-checks.json](../redesign-v6-p0/p0-checks.json) 为准。P1 的 UI 结果另存 [ui-final.json](ui-final.json)。
10. **API 未重跑**：本轮只改前端；上一次合并后 API 结果仍为 base 42/42 + interactions 112/112。

## 6. 环境与归档

- 8895 预览与 8766 fake-model 是既有独立进程，本轮直接复用；未动其他端口；未云部署。
- Node v24.22.1（临时 PATH）；P1 检查、场景检查、截图均用独立 CDP Edge 活动页；临时 profile 已清理。
- [source-before/](source-before/)：v6 P0 的 source-after（P1 起点；复制时 P1 源码已开始改动，以 P0 归档哈希为准）。
- [source-after/](source-after/)、[changes.patch](changes.patch)、[source-manifest.json](source-manifest.json)。
- 证据：[p1-checks.json](p1-checks.json)、[scene-checks.json](scene-checks.json)、[ui-final.json](ui-final.json)、20–31 截图。
- 未提交、未推送；工作区另有 P2.2 日志变动（非本阶段产生），未处理。
