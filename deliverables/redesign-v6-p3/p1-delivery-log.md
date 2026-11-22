# V6.3-P1 交付日志 —— 出票手感（曲线/裁窗/同速/显形）

对应方案 §2，用户拍板：拉出 840ms。基于 P0 小票化布局（票 340×234）。

## 1. 改动明细

### web/style.css

| 项 | 内容 |
| --- | --- |
| 裁窗 | `.dispenser` 常驻 `clip-path:polygon(-2000px 0,calc(100%+2000px) 0,calc(100%+2000px) 4000px,-2000px 4000px)`：顶边即缝口线，缝以上全部裁掉。P0 后票高 234 < 结果卡 ~518，裁窗从优化项变为必需项 |
| 拉出曲线 | `pullPaper` 840ms 六段关键帧（0/7/40/86/95/100%），位移以 `--pull-h` 像素驱动；40% 处 `rotate(.22deg)` 纸头微摆一次；95% 过冲 +0.6% 后回落咬缝。段缓动：啮合 ease-in → 进给 (.3,.62,.32,1) → 阻尼 (.25,.5,.4,1) → 过冲/回落 (.4,0,.6,1) |
| 表单同速 | `formEat` 重写：与 pullPaper **同分数点 + 逐段同缓动**，`translateY` 同样乘 `--pull-h`，与纸逐像素同速；表单沉入缝口后被票面齿孔 mask 自然裁切，无需 clip-path |
| 缝口反馈 | `.ticket-col:has(.dispenser.is-pulling) .machine-mouth{animation:slotLit 960ms}`：拉出期间缝口暖光 16→55%→16%（与按压 slotGlow 时序天然错开） |
| 交互件显形 | 拉出期间 `#result` 内 button/input/textarea `opacity:0`（transition:none），`is-pulling` 移除后 90ms 延迟 + 160ms 淡入 |
| chips 时机 | `chipsIn` 延迟 300ms→480ms（约 57% 进度，配合表单沉入节奏） |
| 移除 | `--pull-ease:linear` 变量及全部引用（700ms 线性滑出是「不自然」根因①） |

### web/app.js（pullPaper + resetPaper，共 4 处）

1. 拉出前注入 `ticketCol.style.setProperty('--pull-h', result.offsetHeight - 14 + 'px')`——实测结果卡 518px（视口/内容相关，远超预估 330），像素级同步靠它而非写死；
2. 兜底 timer 780ms→960ms（840 + 余量）；盖章 codeTimer 595ms→700ms（对应新时长 83% 处）；
3. `resetPaper` 增加 `--pull-h` 清理。

## 2. 验证

- **程序化验收**（[verify-p1.mjs](verify-p1.mjs)）14/14：
  裁窗常驻 / 840ms / 六段曲线 / 拉出启动 / 实测时长 862ms / **同像素速率（纸 63px vs 表单 63px @70ms 窗）** / 缝上方 elementFromPoint 零命中（clip 对命中测试生效） / 拉出期间交互件 11/11 帧 opacity=0 / 停稳显形 op=1 / chips 4 个 / 票号盖章 / 表单收起 / 失败零拉出动画 / 失败零位移。
- **逐帧取证**（[frames2.mjs](frames2.mjs) n00–n3400 + [pullshot.mjs](pullshot.mjs)）：early/mid/late/settled 四帧确认——缝口上方除小票外零泄漏（旧布局此处会露出结果票顶部）、表单沉入与纸探出方向连续、停稳后按钮/chips/输入框齐备。
- **全量回归**：488/488（lane 97 / state 32 / timing 12 / layout 21 / polish 87 / legends 60 / completion 48 / b4 67 / ix 64），72s，一次性 profile + taskkill 流程无僵尸进程。

## 3. 体积

| | raw | gzip9 |
| --- | ---: | ---: |
| P0 结束 | 174,063 B | 45,308 B |
| **P1 结束** | **176,068 B** | **45,621 B** |
| 增量 | +2,005 B | +313 B |

增量全部来自新关键帧/裁窗/slotLit/显形规则；只记录不阻断。

## 4. 调试记录（供 P2 参考）

1. **slotLit 探针假阴性**：15%→85% 之间 glow blur 在 22→20px 连续插值（如 21.4px），`includes('22px')` 必然失配；以 `getAnimations()` 确认动画在跑为准。
2. **btnOp 0.35 假卡死**：探针选中的是 `.turn-send:disabled`（合法透明度），非显形失败；换 `.card-actions` 按钮验证 op=1。
3. **同速首版失败（61 vs 37px/70ms）**：纸分段贝塞尔、表单 linear，段内瞬时速率差 ~25px；关键帧逐段复制缓动后完全同步。
4. **--pull-h 必须实测**：结果卡高度随视口/内容浮动（本机 518px），写死任何常数都会破坏同步。

## 5. 待 P2（美术打磨）

机身缝口质感、三氛围回归、220% 大字号回归、纸边裁切毛边（如需）、整机联测截图。
