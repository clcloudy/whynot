# WhyNot v6.1「出票口」改版方案（终稿）

日期：2026-11-22。状态：**方案终稿，未动代码**。`web/` 与仓库其它文件零改动。
关系：取代 `WhyNot-v6-出票口改版方案.md`（v6.0）。v6.0 的五条诉求与设计主张保留；结构、数值、时序、验收以本文件为准。

---

## 0. 这一版改了什么

v6.0 是「布局方案」；v6.1 把它收成一个能施工的物理模型。六处关键变化：

| # | v6.0 | v6.1 |
| --- | --- | --- |
| 1 | 删左栏、票栏左移 | 保留；票栏固定 460，机器与票同栏，`#result` 移到表单之后 |
| 2 | 表单票 + 结果票两张 | 票头与条件条归属同一张「票」（`.tell`）；结果纸是从缝里出来的打印纸；两者同号 |
| 3 | 机器在 `.stage`、`left:20%` | 机器在页面层、`absolute` 钉在缝上（`top: 票底 − 2`）；不靠百分比 |
| 4 | 结果票 366 叠在表单下 | 列高 818；出票态必滚，用纯标记「↓ 继续读」提示，不自动滚 |
| 5 | 700ms 拉出 | 三段曲线（8px 缓起 → linear 到 96% → 4px 下垂）；「被吞」贯穿 0–100% |
| 6 | 离站 400ms 后自动 | 用户时钟：首次交互或 15s 空闲才离站；900ms 只动远景 |

---

## 1. 设计主张

> **你在出票口，按下一个键，列车进站，票从机器里拉出来，列车离站，月台还给你。**

v6.1 把页面收成三件东西：

- **一张票**（`.tell`，454 高）：票头、三行条件、196 固定槽、票根。填写时它是表单；出票后它是「已验票面」——条件收成 64px 条，其余留白被暗压吞掉。
- **一台机器**（`.dock`，484 宽）：钉在票底 −2px 的缝上，机身站在黄线之后；票从它的嘴里出来。
- **一张打印纸**（`#result`，366 高）：从缝里向下走纸，压住机身正面，两侧各露 12px 金属剖面。

**同号**：票头在出票末段改写为 `passCode(ix.id)`，打印纸印同一个号；屏上只有一个号，两处出现。这是「同一笔交易」的证据，不是两张票。

**三条物理不变量**：

1. 票根与票刚性同体：`dock.top ≡ dispenser.top ≡ 票底 − 2`，缝零位移。
2. 纸从缝里向下走：收据姿态，纸压机身、下沿垂过机脚。
3. 机身站黄线之后、纸越过黄线到读者这一侧：`机脚 ≤ 黄线`，纸是前景。

---

## 2. 结构（C）

### 2.1 DOM

```
.ticket-col                       ← 不加 position；--ticket-h 定义在这里
├─ .seam-anchor                  ← 第一个子元素；position:relative; height:0; isolation:isolate
│   └─ .dock                    ← position:absolute; top:calc(var(--ticket-h) - 2px); z-index:1
│       └─ .machine             ← 484 宽，机身 150/130/240 高
├─ .tell                        ← 纸，height:var(--ticket-h); z-index:2
│   ├─ .perf / .thead / .band    ← 从 #lane-form 搬出
│   ├─ #lane-form                ← 只留三行 + 196 槽 + 票根；出票后 hidden
│   ├─ .ticket-context           ← P1 从 #result 搬入（3 枚 context-key）
│   └─ .tell-blank               ← 高度恒定；::before 唇线 / ::after 暗压
├─ .dispenser                    ← position:relative; z-index:2; margin-top:-2px；无 overflow
│   ├─ #result                   ← 只留结果正文；出票前 hidden
│   └─ .continue-hint            ← .card 的兄弟；sticky; bottom:14px; pointer-events:none
└─ .foot                         ← 页脚，position:relative; z-index:3
```

硬约束：

- **`#result` 必须在 `#lane-form` 之后**（当前 `index.html:92` 在 94 之前）。两者任一时刻只显示一个，tab 序与 `lane` 943 不受影响；不移动会把纸画在票卡上面。
- **`.ticket-col` 不加 `position:relative`**。`.notice` 现在锚 `.page`，是跨页宽顶部横幅；给票栏加定位会静默把它缩成票栏宽。用零高 `.seam-anchor` 承载 `.dock`。
- `.dispenser` 全程**不用 `overflow`**，只用 `clip-path`。`overflow` 会建滚动容器，`focus(h2)` 会把拉出初始位滚歪；忘记移除还会永久裁掉纸尾与投影，且不红任何断言。

### 2.2 2px 重叠的位置

2px 发生在**纸 ↔ 票**之间，不在纸 ↔ 机身：

- `dock.top = --ticket-h − 2`
- `dispenser.top = --ticket-h − 2`（`margin-top:-2px`）
- 纸顶与机身顶齐平；纸顶压住票底 2px。

做到机身那边会让纸顶陷进机身、侧面剖面错位。

### 2.3 层序

```
月台（fixed stage） < 右缘渐隐 z0 < 机身 z1 < 纸/票 z2 < 页脚 z3 < 「继续读」 z4
```

右缘渐隐挂 `.seam-anchor` 或 `.tell`，**不挂 `.ticket-col`**；`width:calc(100% + 24px)` 必须配 `margin-inline:-12px`，否则剖面变成 24/0。

---

## 3. 几何与断点

### 3.1 票与纸

| 区 | 桌面 | 320 |
| --- | ---: | ---: |
| 票头带 | 70 | 40 |
| 三行 | 132（3×44） | 132（3×44） |
| 固定槽 | 196 | 148 |
| 票根 | 56 | 52 |
| **票（`.tell`）** | **454** | **372** |
| 打印纸 `#result` | 366 | 344 |
| 票底 20px 纸边 | 含在 366 内 | 含在 344 内 |

`--ticket-h` 必须定义在 `.ticket-col`：

```css
.ticket-col{ --ticket-h:454px }
@media (max-width:480px){ .ticket-col{ --ticket-h:372px } }
```

`.tell{height:var(--ticket-h)}`、`.dock{top:calc(var(--ticket-h) - 2px)}`、断言三处同源。仓库此前 `grep` 0 命中，这是新增的硬依赖。

### 3.2 机器

| 视口高 | `--mh` | 说明 |
| --- | ---: | --- |
| 320×568 | 40 | 只留机身条 |
| 390×844 | 150 | 封顶 |
| 768 | 130 | 媒体查询覆盖 |
| 900 | 150 | 封顶 |
| 1080 | 240 | 机脚低于列车地坪，读作前景 |

```css
--mh:clamp(40px, calc(0.846 * 100dvh - 518px), 150px);
@media (max-height:820px){ --mh:130px }
@media (min-height:1000px){ --mh:240px }
```

- 系数 `0.846` 已折进 `padTop: clamp(18px,3.4vh,40px)`；不要再用 `0.88` 或 `100dvh − 558`。
- 768 用 130（公式给 131.7，0 余量，1px 取整就破）。
- 1080 的 240 来自「机脚低于列车地坪」的下限 233.7；200 会停在中景。
- 机身 484 = 纸 460 + 两侧 12。机脚只在 `scrollY === 0` 校核。

### 3.3 缝

```
缝 y = 64 + clamp(18px, 3.4vh, 40px) + 454
     = 768: 544.1／900: 548.6／320: 442
dock.top = 缝 − 2
         = 768: 542.1／900: 546.6
```

### 3.4 总高与滚动

列高 **818** = 454 + 366 − 2。板高 = `0.966 * 100dvh − 152`。

| 视口 | 列高 | 板高 | 溢出 |
| --- | ---: | ---: | ---: |
| 900 | 818 | 717 | **101** |
| 768 | 818 | 590 | **228** |

`vh ≥ 1006` 才不滚。出票态必滚是 C 结构的真实代价，不自动滚，用纯标记提示。

### 3.5 320×568

| 区 | 高 |
| --- | ---: |
| masthead | 52（`nowrap`，日期压 `11.22`） |
| 票头带 | 40 |
| 三行 | 132 |
| 槽 | 148 |
| 票根 | 52 |
| 机身 | 40 |
| 页脚 | 32 |
| **合计** | **496** |

余 8（浏览器 chrome 64 时）。缝 442、机脚 482、黄线 500，余 18。

前提两条，缺一条账就破：

1. masthead 必须 `nowrap` + 日期压缩，否则 `flex-wrap` 打回 64–88；
2. 「跳过」的 28px 视觉行，命中区含上下各 8px 既有间距，实测 ≥44。

### 3.6 黄线

出票态挡在黄线上的是**机身 484**（纸 460 + 两侧金属 12×2），不是纸 460。

- 断言：`viewport − 484`，机身左右边界之外各 ≥24px 无遮挡；
- 按 460 写会差 24px，正好等于余量阈值，会误判通过；
- 编辑态由机身承担，出票态由两侧 12px 金属剖面承担；断言按态分开。

---

## 4. 表单与交互

### 4.1 固定槽

一次只问一件事的「顺序引导」被放弃，换成**一屏看全、点哪改哪**：

- 三行常驻（时间/精力/场景），点任意一行，选项渲染进票面下半的**固定槽**；
- 槽顶显示该行字段名与问句（「时间」「你有多少时间？」），不会答错题；
- 首次默认展开第一格；选完自动推进到下一个未填格（保留这条，四尺寸循环 28 条与 31 条断言靠它存活）；
- 只允许一格展开；槽高固定，不就地增高；票根与出票键不随展开位移。

### 4.2 槽的三态

| 态 | 槽内容 |
| --- | --- |
| 未填/编辑 | 选项（4/3/5 项，44px 热区；≤480 场景 5 项 2 列 + 跳过独立 28px 行） |
| 三格齐 | 「出一张现在」+ 提示（仍占 196，不跳） |
| 出票后 | 结果正文：第一步 102 + 刻度 32 + 类别 28 + 34 余量 = 196 |

### 4.3 键盘与语义

- 原生 radio，一套提交模型：方向键选中即回填；`Enter` 收起并跳到下一个未填；`Esc` 收起并回退到打开前的值；指针单击选中并收起。
- **删 `aria-haspopup`**（`true` = menu，错）；**删非模态 Tab 陷阱**（规范只给模态 dialog；非模态弹层 Tab 只落已选项一次，循环模型会破坏 radio 契约）。
- 不再给 radio 叠 `aria-live`：原生 `checked` 已播报，叠了会双播。

### 4.4 出票后回改

- 64px 条件条贴票头下沿（70–134），三枚 chip + 「换一张」。
- 点 chip = 回表单 + 焦点落该字段；结果票保留到下次成功。
- 「换一张」转发既有 swap 按钮：`result.querySelector('[data-focus="swap"]')?.click()`；不要直调 `ask()`，会绕开 `exitCard` / `sendFeedback` 的互斥位。
- 播报只由 `lane-status` 出一次。

### 4.5 复位

`resetPaper()` 一条函数，`resetForm()` 与 `returnToForm()` 共同调用：

1. 票头号 → `0417`；
2. 移除 `.is-eating`；
3. `clip-path → none`。

**一个前提**：`returnToForm` 若保留结果票可见，票头号不要回 `0417`（否则票头 0417 + 结果票 passCode 两号同屏），只复位暗压与 `clip-path`。二选一：回改时隐藏结果票，或票头保持 `passCode`。

### 4.6 票号

- 表单初始 `WN-0417`（`index.html:96` 只作初始值）；
- 出票末段 85–100% 把 `.thead-code` 改为 `passCode(ix.id)`，150ms 淡入，与唇光同刻——号是「打」上去的；
- 结果纸印同一个号；
- `.thead` 整块 `aria-hidden`；未就绪时保持 `0417`，绝不出现空号；
- 复位两处都调 `resetPaper()`。

---

## 5. 出票动画（700ms）

### 5.1 拉出曲线

| 段 | 进度 | 动作 | 缓动 |
| --- | --- | --- | --- |
| 1 | 0–15% | 慢探 8px | 缓起 |
| 2 | 15–85% | 恒速到 96% | **linear** |
| 3 | 85–100% | 4px 下垂 + 1px 回弹 | 轻收 |

中段必须 linear：`cubic-bezier(.2,.9,.25,1)` 一进第二段就跑掉 80% 行程，实机读作「弹出」而不是「送纸」。

- 末位停在 96%，留 14px 咬在缝里；改 100% 会看出「纸浮在缝下面」。
- 裁剪窗口 = 票高 + 12px，只在 700ms 内用 `clip-path`；`animationend` 后清 `none`。
- `translateY` 混 px 写 `calc(-96% + 48px)`；末段下垂会被裁剪窗口吃掉，窗口多留 6px 或下垂降为 2px。

### 5.2 「被吞」贯穿 0–100%

「被吞」不是 mask、不是透明。纸不会变透明；透明读作玻璃，不读作纸。

- 0–100% 与纸的位移同步：下面出来多少、上面少多少，是同一个位移的两端；
- 终点同帧：暗压到 40%、纸到 96%；
- 105ms 吞 390px 会读作「内容消失」，必须贯穿全程。

### 5.3 暗压与唇线

- `.tell-blank` 高度恒定：`calc(var(--ticket-h) - 70px - var(--chips-h))`；缩高度会让缝上移、机器跟着走，`--ticket-h` 与 `dock.top` 两个不变量同时变假。
- `.tell-blank::after`（暗压）：`height:0→40%`、`opacity:0→1`，渐变 `transparent → rgba(8,14,26,.55)`；`z-index:0`。
- `.tell-blank::before`（唇线）：1px `rgba(255,231,190,.34)`，`bottom:0→40%` 随行；**`z-index:1`**，否则被 `::after` 吃掉一截。
- 齿孔带下半段必须入暗区，**不许加 `z-index` 抬高**；抬起来像画在玻璃上。
- 缝口**不再**单独加 0–10px 辊轴阴影；暗压底端承担，两层色温不同会在缝口出现分界。
- 实现用关键帧，不用 `--eaten`：

```css
.is-eating .tell-blank::after{ animation:eatShade 700ms var(--pull-ease) both }
.is-eating .tell-blank::before{ animation:eatLip 700ms var(--pull-ease) both }
@keyframes eatShade{ 0%{height:0;opacity:0} 100%{height:40%;opacity:1} }
@keyframes eatLip{ 0%{bottom:0} 100%{bottom:40%} }
```

自定义属性默认不可动画；`transition:--eaten` 会直接跳终值，`@property` 要 Firefox 126+。关键帧零 JS 逐帧，复位只移除一个类，且百分比与拉出曲线同源、天然锁相。

### 5.4 表单淡出与 `hidden`

- `setBusy(true)` **不要**再 `laneForm.hidden = true`；门闩期间表单保持可见（只 `disable`）。
- 拉出开始后 300ms：`opacity/clip` 收进缝；300ms 定时器与 `transitionend` 取先到。
- 置 `hidden` **晚于** `focus(#result)`；`focus()` 已 `preventScroll:true`，不要写「补」。
- `completeTicket` 里的 `hidden` 同样挪到 700ms 后；`failTicket` 的 `hidden=false` 保留。
- reduced-motion：直接终态 + 立即 `hidden`。
- 前提：纸面背景在 `.tell` 上、表单透明，否则淡出露出页面底色。

### 5.5 入场动画

- `.card` 自带 `cardIn 260ms`，`.card.ticket-in` 有 `ticketIn 550ms`；
- 拉出路径 `.card{animation:none}`，否则「一边滑出、一边淡入上浮」，700ms 白做；
- 换票/反馈路径保留；
- 断言按路径写：拉出路径不含 `cardIn/ticketIn`；换票路径只断言不含 `ticketIn`（`cardIn` 被 `.card-refresh{animation:none}` 关掉，不断言）。

---

## 6. 场景相位与离站

### 6.1 相位

六个视觉相位：`idle / arriving / stopped / departing / garage / resting`。`holding`、`pulling` 是 flags，不占 `data-phase`。

| from → to | 触发 | 备注 |
| --- | --- | --- |
| idle → arriving | 出票 / 重播进站 | `void offsetWidth` 强制重排 |
| arriving → stopped | 2400ms | |
| arriving → departing | 失败「通过不停站」 | WAAPI 从当前位置接管 |
| stopped → resting | 20s | |
| stopped → departing | 出票成功 + 用户时钟 | |
| departing → garage | 900ms | |
| garage → arriving | 下次出票 / 重播 | |
| 任意 → stopped | reduced-motion | 直切 |

冲突点：

- `resting` 的 `animation-play-state:paused !important` 会冻住 `departing`（慢请求 25s > 20s 静息）→ 选择器排除 `departing`，离站触发时清 `sceneRestTimer`。
- `arriveScene()` 无 `departing` 守卫 → 离站中出票会瞬移回右侧；加守卫。
- `@media reduce` 的 `.st-train{translate:0 0 !important}` 会把离站拉回站内 → 排除 `departing`。
- `idle` 改全出画，`trainArrive` 的 `from` 也要同步改；否则出票瞬间车从画外瞬移到 200px。
- `settleScene()` 只认 `arriving→stopped`；失败语义整体改写。

### 6.2 离站：用户时钟

不定时 400ms。三条件与：

1. 票在视口；
2. 焦点不在票内；
3. 15s 无票内交互。

或用户首次交互（滚动/反馈/按键）立即触发。reduced-motion **永不离站**。

- 900ms，只动远景三层（车 / 头灯 / 速度线）；
- 头灯到 `.3`，不归零；
- **不反向 `worldPush`**（票不动背景动 = 票在飘）；
- **不拉长倒影**（会拖过票栏下沿）；
- 5.1s 是上限，不是日程。

### 6.3 失败

- 错误文本 ≤150ms 可见；`<480ms` 失败**不进站**，车不动；
- 已进站才走「通过不停站」，WAAPI 从当前位置 900–1200ms 出画；
- 门闩只在成功路径 `await`；失败不叠加 1500+1600；
- 条件快照原位回显可点；`role="alert"` 播一次，focus 横幅标题；重试重放进站、不重填、不自动重试；文案含「条件还在」。

---

## 7. 滚动

出票路径的滚动源只有 `reveal()` 一处。

- **出票路径完全不调 `reveal`**。结束帧纸顶 544/548.6 本就在视口内，`reveal` 条件不成立；唯一触发是拉出初始帧 `translateY(-96%)` 的瞬态。调用包在 `if (result.contains(document.activeElement))` 里，`focus(result)` 让 activeElement 正是 `#result`，`contains` 含自身 → 必然执行，所以「不调」是零损失。
- `focus()` 已 `node?.focus({preventScroll:true})`（`app.js:266`），全文件唯一实现；方案里不要写「补 preventScroll」。
- `state.pulling` 一处守三件：`reveal`、暗压驱动、一切会滚的 API。
- 断言：出票路径 `scrollIntoView/scrollTo/scrollBy` 调用计数 **0**；`scrollY` 从按压到 `animationend + 500ms` 恒定；换票路径允许变化（防「为过断言把 reveal 全删」）。

### 「↓ 继续读」纯标记

- 不是按钮：`pointer-events:none`、`aria-hidden`、不进 tab 序；11px / `.55`；贴纸底 20px；
- `position:sticky; bottom:14px; margin-top:-20px`；
- 必须是 `.card` 的**兄弟节点**，`.dispenser` `overflow:visible`——`.card{overflow:hidden}` 会让内部 sticky 等价于 static；
- 出现/消失由状态驱动：纸底超出视口即显示；距折线 <80px 开始 200ms 淡出；不是 4s 定时器；
- 负 margin 不得改变 `.dispenser` 的 `scrollHeight`（否则纸变高、缝上移、机器跟着动）。

---

## 8. 无障碍

- 三组原生 radio，方向键 / Enter / Esc 一套提交；无 `aria-haspopup`、无 Tab 陷阱。
- `.thead` 整块 `aria-hidden`；`#lane-form` 加 `aria-describedby` 指向 sr-only：

  > 此刻线 · 站台 03。一张单程票：你挑一个时间跨度，票就开到你选的那一刻。三格填完就能出票。

  不做动态更新：字段值读屏走到 radio 时自然读到，动态改反而与播报打架。
- `hidden` 晚于 `focus(#result)`；`aria-busy` 转 false 后再移 `h2`；`focus()` 已 `preventScroll`。
- 单播报节点 `role="status" aria-live="polite" aria-atomic="true"`；写入前清空、同文本不重写；SELECTING 不播「已选 X」；出票只播一次「票出来了」；「已验票」一次。
- 条件条 24px 视觉、命中区 **44px 只垂直外扩**（水平不扩，避免相邻 chip 热区重叠）；「换一张」统一为 `button`；命中测试用 `document.elementFromPoint`，伪元素外扩不进 `getBoundingClientRect`。
- `forced-colors` 下焦点环 `Highlight`、选中行 `Highlight/HighlightText`、凹槽 `border-color:CanvasText`。
- 200% 字号允许票高增长、页面滚动；「零位移」是排版不变量（100–150%），不是无障碍不变量。`overflow:clip` 不能一刀切，槽用 `overflow:auto` + `overscroll-behavior:contain`。
- 暗压/唇线/齿孔/机器/「继续读」全部 `aria-hidden`；页面文案与状态只走 `lane-status`。

---

## 9. 视觉细节

### 9.1 纸

- 纸色 `#fbf8f0`，墨 `#1b2334`，次级 `#5a5f70`，纸内橙 `#b8480c`，纸外橙 `#d95f0e`；
- 上下两排齿孔用 `mask` 真透明（R4、节距 16、圆心距边 8），`mask-composite:intersect`；
- 双线内框内缩 8（1px `.28` + 2px 纸色 + 1px `.13`）；
- 168° 三档色阶 + `feTurbulence` 纸纤维（.05）；
- 6×6 锯齿撕线 + 两端 R5 掐口；齿孔内缩 12px，不用负 margin 出血，否则被 `clip-path` 削；
- 投影只一层，挂在父层 `filter:drop-shadow`；**不给纸尾叠第二层 shadow**（会从「垂着的纸」变「浮着的卡」）；
- 纸底 20px 是纸边，不被裁；圆角 2px，不新增。

### 9.2 机器

正面板永远被纸盖住，重绘预算只给四处永远可见的部位：

1. 两侧 12px 剖面；
2. 机脚；
3. 底 12px 暗边；
4. 顶 12px 内凹嘴（兼作末段下垂的裁剪缓冲）。

12px 必须画金属：内侧 30° 斜面高光 + 外侧 1px 深色沿；否则读成「纸的描边」。

### 9.3 反清单

1. 不给纸尾叠第二层 shadow；
2. 不给 `.dispenser` 加 `overflow`；
3. 不让留白高度变化；
4. 不给齿孔抬 `z-index`；
5. 不叠第二道缝口阴影；
6. 拉出路径不播 `cardIn` / `ticketIn`；
7. 不做 68px 纸尾；
8. 不用 mask / 透明做「被吞」；
9. 不用 `--eaten`；
10. 不用 `aria-haspopup`、不做非模态 Tab 陷阱；
11. 出票路径不调 `reveal`；
12. 「继续读」不做按钮；
13. 不做两套竞争计时器（15s 离站并进 `sceneRestTimer` 一条链：15s→departing→20s→powersave）。

---

## 10. 分阶段

| 阶段 | 内容 | 验收 |
| --- | --- | --- |
| **V6-0** | 本方案 + 静态预览（无后端，快速视觉拍板） | 人工过稿；P0 五项 |
| **V6-P0** | 搬 `.perf/.thead/.band`；`#result` 后移；`.seam-anchor`；`resetPaper`；不调 `reveal`；sr-only 语境 | `lane` 887/925 两条改写；P0 五项全绿 |
| **V6-P1** | `.ticket-context`/chips 搬入 `.tell`；暗压 + 唇线；sticky 标记；用户时钟；失败改写 | 19 条断言 + 五条构图判据 |
| **V6-P2** | 机器重绘四部位；三套氛围；220% 回流；体积复测 | `polish` + 截图归档 |

P0 只搬票头，**不搬** `.ticket-context`——避免同时改可见性、`inert` 作用域、busy 守卫三件事。P1 搬的时候必须同时加 `state.busy` 短路（`returnToForm`），否则门闩期间能触发第二次 `ask`。

**体积**：+6~8K raw / +1.8~2.2K gz9（现 40.2KB gz9）；上限 raw +9K、gz9 +2.5K（总 ≤42.7K）。关键帧方案比 `--eaten` + JS 省约 0.2K，暗压 + 唇线约 +0.15K，`.seam-anchor` + `.tell` 并入 `.sheet` 选择器约 +60B。

**测试**：`lane` 只改 887、925 两条；7 条 `form.hidden` 全活；28 条四尺寸循环靠「保留首次自动推进」存活（砍掉则 +31 条）；`.f-q` 不删。累计硬改 ≤7 条，P0 阶段只动 2 条。

---

## 11. 验收（19 条，按行为五组）

### A. 几何

1. `dispenser.top − ticket.bottom ≡ −2`（±0.5），≥3 个 `scrollY` 采样一致；
2. `dock.top ≡ dispenser.top`（±0.5）；
3. `ticket.height ≡ var(--ticket-h)`（±0.5；先判 `--ticket-h` 非空，防空字符串假绿）；
4. `scrollY===0 && machine.bottom ≤ 0.88·innerHeight`；
5. 机身 484 左右边界之外各 ≥24px 无遮挡（黄线可见区）；
6. 320×568 纵账 496 余 8；缝 442、机脚 482 ≤ 500。

### B. 留白与暗压

7. `.tell-blank` 高度恒定（每 100ms 采样）；
8. 暗压与纸的 `translateY` 进度差 <5%（或 <12px），采样 ≥5 帧；
9. 终态 `::after` 高度 ≈128px（桌面）/ 95px（320），±1；回改后 `0px`；
10. `.tell-blank[aria-hidden]`。

### C. 票头与复位

11. `form.querySelector('.thead') === null`；
12. 出票后 `.tell` 票头号 === 本次 `passCode`；`resetForm` 后 === `0417`；
13. 出票后 `clipPath === 'none'`；回改后票头号 `0417`、无 `.is-eating`。

### D. 滚动与出场

14. 出票路径 `reveal` 调用计数 0；`scrollY` 从按压到 `animationend + 500ms` 恒定；
15. 换票路径 `scrollY` 允许变化；
16. 纸底超出视口时 `hintRect` 在视口内；`card.contains(hint) === false`；`dispenser.overflow === 'visible'`；
17. `hint` 不改变 `dispenser.scrollHeight`。

### E. 交互与降级

18. ISSUING 期点 chip → `openingCalls` 计数不变；`elementFromPoint` 上下各 6px 命中、右侧不越界；
19. reduced-motion 全链路直切、无离站动画；拉出路径 `animationName` 不含 `cardIn/ticketIn`。

**P0 先跑五项**：1（缝 −2）、拉出首帧 `scrollY` 不变、11（票头搬出）、纸底 20px 是纸、齿孔从票头连续到缝。

---

## 12. 已接受的代价与风险

1. **固定槽替代「点哪展开哪」**：空间对应弱化为「点哪行、槽顶换哪题」，换来零位移、零遮挡、320 站得住。**首用必须 5 人测试**——这是唯一没被数字证明的假设。
2. **出票态机器不可见**：纸 366 长于机身 150/240，本就该盖住下半截；机器只在拉出前 300ms 承担叙事。
3. **出票态必滚**（900 滚 101、768 滚 228）：不自动滚，纯标记提示；这是 C 结构的真实代价。
4. **留白构图**：320px 空白靠暗压 + 唇线 + 齿孔 + 辊轴阴影解释；四条判据缺一就退回「布局塌了」。
5. **220% 字号**：票高增长、机器下移、允许滚动；不能靠裁切保恒定。
6. **回改两号**：`returnToForm` 若保留结果票可见，票头号不要回 `0417`；二选一在 P1 定。

---

## 13. 不改动清单

- 后端、API 契约、错误码、模型调用与兜底；
- 反馈/完成幂等、分享降级链、记忆管理、主题与 `theme-color`、manifest/图标；
- 结果票**正文内容结构**（第一步/刻度/类别/动作）；
- 票头与条件条按本方案迁移，不属于「不动」范围；
- `web/` 在本方案阶段零改动。

---

## 14. 一句话

**结构是 C：纸在流内、机身钉缝；票是 454 恒定；暗压与唇线替掉 mask；滚动只守 `reveal` 一处；P0 只搬票头。**
