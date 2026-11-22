# V6.3-P2 交付日志 —— 美术打磨六条 + 回归

对应方案 §3 六条克制清单。基于 P1（裁窗/840ms/同速）之上，全部为绘制层改动，几何与行为契约零触碰。

## 1. 改动明细（六条）

| # | 方案条目 | 实现 |
| --- | --- | --- |
| 1 | 机身实体化 | `.machine` 七层背景：四角螺丝（radial 3px 高光+暗环）、45° 高光带（115° 渐变）、竖向拉丝（repeating 1px/3px）、原三段金属渐变；缝口上唇（`.machine-mouth::before` 2px 高光条）/下唇（`::after` 1px）分离；铭牌 `.machine-plate`（HTML 新增 1 节点，6px mono letter-spacing .26em，刻在顶部暗带上，≤480 隐藏）；出票键实体化：双层同心凹槽（inset 0/5/6px 三环）+ 按下边缘亮线 `rgba(255,224,180,.35)` |
| 2 | 票纸质感 | `.sheet`/`.card` 增加 45° 极浅纤维纹（repeating 45deg 1px/4px，α.016）；网点加密 5px→4px；`.sheet` 纸缘 1px 背面投影（drop-shadow(1px 1px 0)）；双色错位印刷感从标题扩展到 `.f-val`/`.rb-to b`（+10′/+15′ 数字） |
| 3 | 三层阴影分离 | 票→机身 `drop-shadow(0 6px 10px rgba(8,14,26,.20))`；机身接地已有 `0 16px 26px`；结果纸缝口接触阴影 `.card` inset 顶 2px + 右下 1px 纸缘（保留 26px 环境影断言） |
| 4 | 月台地面 | `.st-platform` 两层瓷砖接缝竖线（34px/62px 双周期近似透视，α.045-.05）；`.st-track` 增加 `0 -1px 0` 站台边缘暗接缝；黄线未动 |
| 5 | 光 | 拉出全程缝口溢光在纸面投暖带：`.dispenser.is-pulling .card::before` 30px 渐变带，warmBand 840ms 从缝口下移 110px 淡出（峰值 opacity .12 ≤ 上限），reduced-motion 下基态 opacity:0 自动隐藏 |
| 6 | 排版校准 | `.thead`/`.ticket-code` 补 tabular-nums（全票 mono 数字统一）；`.micro` letter-spacing .02→.05em；票号与条形码基线对齐：`.sheet-void` line-height 18px=条码高、`.ticket-void` 24px=结果票条码高 |

### HTML 改动
仅 1 处：`.machine` 内新增 `<i class="machine-plate">WHYNOT · TICKETING · PLATFORM 03</i>`（aria-hidden 容器内，无 a11y 影响）。

## 2. 验证

- **全量回归 488/488**（lane 97 / state 32 / timing 12 / layout 21 / polish 87 / legends 60 / completion 48 / b4 67 / ix 64）。首跑 482/488：6 条「通道纸面不叠加硬投影」失败——filter 多函数误用逗号分隔（应为空格）导致整条声明失效、`.sheet` filter 变 none；改为空格分隔后全绿。
- **截图取证**（[shots-p2.mjs](shots-p2.mjs)，10 张）：dawn/dusk/night × edit/ticket、320、220% 大字号（`p2-*.png`）。局部 4x 放大（`z-*.png`）：螺丝点、铭牌刻字、拉丝明暗、票缘齿孔、网点+纤维均确认在位。
- **断言护栏**：`.card` 阴影含 26px、`#lane-form` 子元素无硬投影、`.sheet` filter 含 drop-shadow、radial 网点、h2 套色偏移——全部保持。

## 3. 体积

| | raw | gzip9 |
| --- | ---: | ---: |
| P1 结束 | 176,068 B | 45,621 B |
| **P2 结束** | **178,829 B** | **46,099 B** |
| 增量 | +2,761 B | +478 B |

增量集中在 `.machine` 七层背景与两处关键帧；只记录不阻断。

## 4. 三轮收尾状态

- V6.3 P0（布局+弹层+键上机身）→ P1（出票手感）→ P2（美术六条）全部完成，488/488。
- 累计未提交改动：web/ 四文件 + dev/acceptance-ui.mjs + deliverables/redesign-v6-p3/（方案、三轮日志、验收脚本、截图）。提交与否待用户明示。
- README 行为描述未更新（本轮范围外）。
