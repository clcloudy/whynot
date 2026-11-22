# WhyNot 前端 v6 P2 交付日志

日期：2026-11-22  
阶段：V6-P2（`WhyNot-v6.1-出票口改版方案.md` §10）  
基线：v6 P1 已验证快照（[../redesign-v6-p1/source-after](../redesign-v6-p1/source-after/)；[source-before/](source-before/) 与其哈希一致）  
范围：`web/index.html`、`web/style.css`、`web/app.js`、`dev/acceptance-ui.mjs`；后端/API/结果票正文结构未改。

## 1. 本阶段做了什么

### 1.1 机身重绘四部位

- 新增两侧 `.machine-side`（各 12px）：`linear-gradient(100deg)` 画外侧 1px 深色沿、金属面、内侧 30° 斜面高光（以 100° 渐变近似），再加内阴影；左右镜像。
- 顶部 `.machine::before` 12px 内凹嘴（暗槽 + 下唇高光），`.machine-mouth` 8px 槽口；底部 `.machine::after` 12px 暗边；`.machine-foot` 14px，两端 34px 深色机脚。
- 金属色改为四枚 CSS 变量（`--metal-edge/1/2/hi`）：清晨钢蓝、黄昏暖铜、夜班冷钢，随主题/氛围切换。
- 机身 484 = 纸 460 + 12×2；出票态纸盖住正面，只剩两侧 12px 剖面与缝口；编辑态才看到正面（正面保持素板，按 §9.2 预算只画四处）。
- 机身材质在 100%/320、编辑/出票、三套氛围下都在 P2 检查与截图中确认。

### 1.2 三套氛围

- 恢复到 v5 的清晨/黄昏/夜班三套场景，但**不加月台光线控制**（P2.1 已撤除，记忆与用户方向都要求主题驱动）：
  - 深色主题 → 夜班（原有 dark 变量）；
  - 浅色主题 → 本地 17–20 点为黄昏，其余清晨；
  - 黄昏沿用 v5 P2 的暖天光/暖站台/浅色纸外文字；纸内仍是墨色。
- `applyTheme()` 末尾调用 `applyAtmosphere()`；系统深色变化、10 分钟定时、主题切换都会重算；`data-atmos` 只作为状态和 QA 钩子（`__setAtmos`），没有用户可见设置。
- 主题仍驱动主场景：浅/深主题切换时月台与纸外文字同时改变；黄昏只是浅色内的时间变体。
- b4 的深浅主题断言在切浅色后钉 `__setAtmos('dawn')`，避免夜间 17–20 点运行时该断言依赖墙钟。

### 1.3 220% 回流

- 根字号 > 24px（>150%）进入 `data-type="large"`：
  - `.tell` 改为 flex 自动高；票头/三行/槽/票根回到文档流，槽不再绝对定位、内部不再裁切；
  - 票面字号与行高换 rem（f-q、f-*、options、票根、chips、结果票 route/head 等），选项高度 `min-height:2.75rem`；
  - 留白在出票态 `position:relative; flex:1`，暗压仍是留白的 40%；
  - 机器 `top` 由 `--ticket-h` 跟随，页面滚动，不靠裁切保恒定；
  - 页脚在 480 以下放大后允许增高，不再被 32px 固定行高裁掉；结果票头部/区间带与操作区一起放大。
- 票面高度由“票头 + 表单”实测后写回 `--ticket-h`；ResizeObserver 只观察表单，出票态由 `:has(#lane-form[hidden])` 取上次高度，避免 RO 自反馈。
- 第一版全量验收出现 `ResizeObserver loop completed with undelivered notifications`（观察 `.tell` 且回调写 `--ticket-h` 导致循环）并使全量跑到 636s；改为观察表单、回调只写变量后，lane 组 11s、全量 71s 恢复。

### 1.4 测试

- `dev/acceptance-ui.mjs` 的 P2 改动只有 1 条：b4 深色/浅色主题对照前 `w.__setAtmos('dawn')`。
- 其余 488 条断言保持；P1 的 19 条不与 P2 检查重复覆盖，仍由 P1 regression 复跑。

## 2. 验收

### 2.1 P2 专项（[verify-p2.mjs](verify-p2.mjs)，[p2-checks.json](p2-checks.json)）

21/21：

| 组 | 实测 |
| --- | --- |
| 机身 | 两侧各 12、484=460+12×2、金属高光/深色沿、顶 12/底 12/机脚 14/嘴 8 |
| 三套氛围 | 清晨 `#cfe0f2` 深墨纸外文字；黄昏 `#f7c98e` 浅纸外文字、暖铜高光、纸内墨色不变；夜班压过黄昏、冷钢高光；主题仍改主场景 |
| 100% | 桌面 454、320 372、READY 在固定槽、出票后纸 460/两侧金属仍露 |
| 220% | 320 票高 624（打开场景 690）、槽 `static`、问句 28.6px、选项 97px、机脚随缝下移、页面 886/568 可滚、零横滚；出票态留白 213、暗压 85=40%；退出后回 372、内联变量清空 |

### 2.2 回归

- P1 十九条：29/29（[p1-regression.json](p1-regression.json)）。
- 场景：9/9（[scene-regression.json](scene-regression.json)）。
- 全量 UI：**488/488**，71s（[ui-final.json](ui-final.json)，P2 runner）。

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

### 2.3 构图与视觉（人工）

- 机身：[40-edit-dawn-1440.png](40-edit-dawn-1440.png)、[41-ticket-dawn-1440.png](41-ticket-dawn-1440.png)。
- 三套氛围，编辑/出票各一组：[42-edit-dusk-1440.png](42-edit-dusk-1440.png)、[43-ticket-dusk-1440.png](43-ticket-dusk-1440.png)、[44-edit-night-1440.png](44-edit-night-1440.png)、[45-ticket-night-1440.png](45-ticket-night-1440.png)。
- 220%：[46-large-edit-320.png](46-large-edit-320.png)、[47-large-scene-320.png](47-large-scene-320.png)、[48-large-ready-320.png](48-large-ready-320.png)、[49-large-ticket-320.png](49-large-ticket-320.png)、[50-large-ticket-bottom-320.png](50-large-ticket-bottom-320.png)。

## 3. 体积

| | raw | gzip9 |
| --- | ---: | ---: |
| v6 P1 结束 | 166,004 B | 43,299 B |
| v6 P2 结束 | 174,126 B | 44,996 B |
| P2 增量 | +8,122 B | +1,697 B |
| 相对 v5 | +24,346 B | +5,066 B |
| v6.1 上限 | +9,000 B（158,780） | +2,500 B（42,700） |
| 结果 | **超 15,346 B** | **超 2,296 B** |
| 24,576 B 参考 | — | **超 20,420 B** |

- P2 的机器/氛围/回流本身就超出 v6.1 上限；本轮照实记录，未压缩/混淆，也没有删验收换数字。若后续要回收，优先从大字号重复声明与三套氛围的变量复用下手。

## 4. 已知边界与未验项

1. **三套氛围是时间驱动、无控制**：浅色主题在 17–20 点会显示黄昏、纸外文字转浅色；P2.1 已撤除的月台光线控制没有恢复。QA 钩子 `__setAtmos` 不是用户功能。黄昏下的 polish 对比只在 P2 专项里测了颜色/纸内墨色，没有在黄昏时重跑整套 polish；b4 已钉 dawn。
2. **220% 的触发线是根字号 >24px**：100–150% 仍是固定票面（150% = 24px 不进入大字号），150% 时票面文字不随根字号增大；这是本轮对「100–150% 零位移」的取舍，200/220% 才增高。浏览器页面缩放（改 CSS 像素而非根字号）不触发大字号模式。
3. **结果票的 220%**：路线带、票头、正文 rem 放大，操作按钮仍保最小 44px 命中区（不随字号放大）；页脚在 220% 会换行，`关于与数据` 可能两行，但不再被裁。
4. **机器正面**：编辑态正面仍是素板，只画了 §9.2 的四处；「右缘渐隐」没有另加局部元素，仍由月台 `.st-veil` 的右缘与机身外阴影承担；30° 斜面用 100° 渐变近似。
5. **P1 的已知边界仍在**：`<480ms` 失败不进站分支未真实触发；失败条件用表单三行回显；20s powersave 没有等满；API 未重跑（上次 base 42/42 + interactions 112/112）。
6. **环境**：P2 开始时 8895/8766 已不在运行，已用独立进程重启（[logs/](logs/)）；之前 P0 归档的 ui-final 曾被后续复跑覆盖，P0 结论仍以其日志与 checks 为准。

## 5. 环境与归档

- 8895 预览、8766 fake-model 独立进程运行；未动其他端口；未云部署。
- Node v24.22.1；P2 检查/回归/截图均用独立 CDP Edge 活动页；临时 profile 已清理。
- [source-before/](source-before/)（P1 source-after）、[source-after/](source-after/)、[changes.patch](changes.patch)、[source-manifest.json](source-manifest.json)。
- 证据：[p2-checks.json](p2-checks.json)、[p1-regression.json](p1-regression.json)、[scene-regression.json](scene-regression.json)、[ui-final.json](ui-final.json)、40–50 截图。
- 未提交、未推送；工作区另有 P2.2 日志变动（非本阶段产生），未处理。
