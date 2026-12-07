# TradeClock · macOS 风格改造方案

> 评审对象：TradeClock 0.1.3（Tauri 2 + React 18 + Tailwind 4 + coss UI）
> 评审依据：`apple-design` skill 的 HIG 参考（`designing-for-macos.md`、`windows.md`、`sidebars.md`、`toolbars.md`、`settings.md`、`color.md`、`layout.md`、`typography.md`、`accessibility.md`、`liquid-glass.md`、`cross-platform.md`）。
> 说明：本文基于源码与设计令牌审阅，未运行 macOS 构建；对比度由 `src/styles.css` 中的十六进制值计算，不是从截图目测。

---

## 0. 先定前提：两种「Mac 风格」

这决定后面一半的做法，必须先选。

| | A. 真 macOS 版 | B. Windows 上的 Mac 观感 |
|---|---|---|
| 窗口 | 系统交通灯、统一工具栏、vibrancy | 保留 Windows 原生标题栏 |
| 菜单 | 菜单栏（App / 文件 / 显示 / 窗口 / 帮助） | 托盘菜单 |
| 设置 | 独立设置窗口，⌘, | 主窗口内分栏或独立窗口 |
| 字体 | SF Pro / 苹方 | 系统字体栈，不打包 SF Pro |
| 通知 | 通知中心横幅 | 保留自绘浮窗，位置改右上 |
| 风险 | 需要 macOS 构建与签名 | 不能画假交通灯，否则两头不像 |

**建议**：现在只有 `nsis` 目标、Windows 通知和提示音，产品事实是 Windows 工具。如果短期不发布 macOS 版，选 **B**：借 macOS 的布局、字体尺度、材质、克制，而不是模仿窗口控件。若确实要上 Mac，选 **A**，并按第 6 节补窗口与菜单。

两者共用第 2–5 节的设计系统。

---

## 1. 现状诊断

**产品**：CME 期货日内交易的看盘节拍器，常驻托盘，核心动作是「看一眼还有多久收盘」。
**界面主张**：一个大倒计时 + 一条 24 小时时间轴。这是全项目最好的东西，也是唯一值得被记住的东西。
**总体判断**：Needs work（一处局部 Critical 对比度，若干 High）。结构是对的，外壳偏「Web 仪表盘」：卡片、阴影、14px 圆角、粉彩时段色、Windows 字体，和 macOS 的安静不在一个语域。

### Critical（可访问性）

- **时间轴刻度文字对比度不足**：`text-label` = `#9AA4B0` 在 `#FFFFFF` 上为 **2.53:1**，字号 10.5px（`src/pages/Today.tsx:403`，`src/styles.css:84`）。低于 4.5:1。
  - 依据：`accessibility.md › Vision` — "Up to 17 pts … 4.5:1"。
  - 修：轴标改为 `#6E6E73`（白底 5.1:1，窗口底 4.7:1），字号提到 11px；刻度线本身可以继续用浅灰，因为它不是文字。

### High

- **侧边栏未选中项 4.3:1**：`#6B7684` 在 `#F5F7FA` 上（`src/App.tsx:151`，`src/styles.css:26`）。白底是 4.6:1，刚好过线；放到侧边栏底色就掉到线下。改为 `#5F6B78`（侧边栏底 5.1:1）。
- **休市条上的「休」字 3.95:1**：`#B05050` 在 `#F7DCDC` 上，10.5px（`src/pages/Today.tsx:362`）。改为 `#8C3B3B` 或直接用主文字色加中性底。
- **默认主题是浅色，不是跟随系统**：`DEFAULT_UI_PREFS.theme = "light"`（`src/lib/ui-prefs.ts:22`）。macOS 应用默认应跟随系统外观；首次启动在深色系统上闪白也不体面。
- **设置是主窗口里的 8 个横向 Tab**：`src/pages/Settings.tsx:36`。macOS 的设置是独立窗口 + 固定工具栏/侧边栏分栏；8 个标签横排已经接近一屏宽度上限，再增加就会换行。
- **窗口标题用了应用名**：`WebviewWindowBuilder::title("TradeClock")`（`src-tauri/src/lib.rs:727`）。`toolbars.md › Titles` — "Don't title windows with your app name." 应显示当前区域（今日 / 日历 / 合约）。

### Medium

- 侧边栏重复品牌：Logo 在侧边栏顶部，应用图标已经在 Dock/任务栏（`branding.md`：logo 不重复）。
- 版本号放在侧边栏底部（`src/App.tsx:174`）。`sidebars.md › Desktop` — "Avoid putting critical information or actions at the bottom of a sidebar." 这里不算关键，但窗口被拖到屏幕下方时会看不见；移到「关于」或工具栏。
- 圆角体系偏大：卡片 `rounded-xl` ≈ 14px，按钮 10px。macOS 的按钮/输入框约 6px，分组约 10px。
- 内容卡片有边框 + 阴影（`src/components/kit.tsx:27`）。macOS 内容层用发丝线，不用卡片投影；阴影只给浮层（菜单、Popover、HUD）。
- 颜色数量偏多：亚盘/欧盘/美盘三套粉彩 + 琥珀 + 红 + 紫 + 绿。信息上都有文字兜底，不算错；但视觉上抢走了倒计时的主角地位。
- 字体是 Windows 语汇：`Segoe UI Variable` + `Bahnschrift`。macOS 上应落到 SF Pro / 苹方；Bahnschrift 只适合保留为 Windows 的数字彩蛋。
- 侧边栏 176px、内容左右 32px；macOS 源列表通常 200–220px、内容边距 20–24px。

### 做得对的地方（下一轮别改掉）

- 语义令牌分两层，换肤成本低。
- 状态同时用颜色 + 文字 + 圆点，不靠颜色单独传达。
- 全局 `prefers-reduced-motion` 兜底。
- 深色令牌完整，不是简单反色。
- 倒计时 + 时间轴的组合是真正的产品观点。

---

## 2. 设计主张

> **把 Mac 的安静留给外壳，把颜色留给时间。**

- **唯一主角**：倒计时数字与时间轴上的琥珀色 now 线。
- **外壳**：系统灰、发丝线、系统字体、无卡片阴影、无品牌色。
- **标志性元素**：一条横跨 24 小时的时间轴，琥珀色现在线从上面走过；到点时线碰到刻度，倒计时轻轻落定。这个元素只属于「看盘节拍器」，换任何别的产品都不成立。
- **动效**：只保留一个时刻——进入最后 60 秒时数字与状态胶囊在 200ms 内变琥珀；其余全部静止。

---

## 3. 设计令牌

### 3.1 颜色（6 个角色，浅/深）

| 角色 | 浅色 | 深色 | 用途 | 对比度 |
|---|---|---|---|---|
| 窗口底 | `#F5F5F7` | `#1C1C1E` | 内容区背景 | 主文字 16.8:1 |
| 内容面 | `#FFFFFF` | `#2C2C2E` | 分组、列表、Popover | 次文字 5.1:1 / 4.9:1 |
| 主文字 | `#1D1D1F` | `#F5F5F7` | 标题、正文 | — |
| 次文字 | `#6E6E73` | `#98989D` | 说明、轴标、行提示 | 5.1:1 / 4.9:1 |
| 控制蓝 | `#0071E3` | `#0A84FF` | 选中、焦点环、开关、滑杆；**只做 12% 填充，不做实心按钮** | 白字 4.7:1（浅） |
| 时间琥珀 | 文字 `#965900` / 填充 `#F0A020` | 文字 `#FFB340` / 填充 `#FF9F0A` | 倒计时、now 线、关键时点、唯一的强调按钮 | 5.3:1 / 9.5:1 |
| 危险红 | `#D70015` | `#FF453A` | 数据发布、风险窗口 | 5.4:1 / 5.0:1 |
| 成功绿 | `#177030` | `#30D158` | 交易中 | 5.7:1 / — |

辅助：

```css
--separator: rgba(0, 0, 0, .09);        /* 深色 rgba(255,255,255,.10) */
--fill-hover: rgba(120, 120, 128, .10); /* 深色 .22 */
--accent-tint: rgba(0, 113, 227, .12);  /* 深色 rgba(10,132,255,.18) */
--signal-soft: #FFF4E3;                 /* 深色 #3A2B12 */
```

规则：

- **琥珀只表示「时间/注意」**：倒计时、now 线、关键时点、暂停提醒按钮。不要再用它做侧边栏选中或普通按钮。
- **蓝色只表示「可操作/已选中」**：选中行、焦点环、开关、滑杆。Apple 的系统强调色本来就是可被用户改的，Web 里用固定蓝是诚实的近似。
- **红色只表示「风险/数据」**，绿色只表示「开市」。
- 深色下不要用纯白 `#FFFFFF` 做大面积文字；`#F5F5F7` 已经够亮。

### 3.2 字体

| 用途 | 字号/行高 | 字重 |
|---|---|---|
| 窗口/工具栏标题 | 13/16 | semibold |
| 页面标题 | 17/22 | semibold |
| 分区标题 | 13/16 | semibold |
| 正文、设置行 | 13/16 | regular |
| 辅助说明、轴标 | 11/14 | regular |
| 脚注（仅次要） | 10/13 | regular |
| 英雄数字 | 56/60 | semibold，tabular，`letter-spacing: -0.02em` |
| 列表时间数字 | 12/16 | tabular |

```css
--font-ui: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC",
           "Segoe UI Variable Text", "Microsoft YaHei UI", sans-serif;
--font-num: "SF Pro Display", -apple-system, BlinkMacSystemFont,
            "Segoe UI Variable Display", "Bahnschrift", sans-serif;
```

- macOS 上落到 SF Pro；Windows 上保留 Segoe UI Variable。
- **不要在 Windows 包里打包 SF Pro**：Apple 的字体许可只覆盖 Apple 平台。想要更接近的字形，用 Inter 或系统栈。
- 现有 Bahnschrift 的数字很有性格，可以只在 Windows 的倒计时上保留；macOS 用 SF Pro Display 的 tabular 数字。
- 正文最小 13px，说明最小 11px。10px 只给非关键脚注。

### 3.3 间距、圆角、层级

```css
--space-1: 4px;  --space-2: 8px;  --space-3: 12px;
--space-4: 16px; --space-5: 20px; --space-6: 24px;

--radius-control: 6px;   /* 按钮、输入框、分段控件 */
--radius-card: 10px;     /* 分组、列表、Popover */
--radius-sheet: 14px;    /* 设置窗口内的浮层、HUD */
```

- 内容边距：`24px` 左右、`20px` 上下。
- 设置行高：44px；列表行：32–36px；侧边栏行：28px。
- **内容层零阴影**：`border: 1px solid var(--separator)` 即可。
- 浮层阴影：`0 10px 30px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.08)`。
- 焦点环：`box-shadow: 0 0 0 3.5px rgba(0,113,227,.35)`，不要 offset。macOS 的焦点环是发光，不是描边。

### 3.4 材质

| 表面 | 做法 |
|---|---|
| 侧边栏 | macOS：`window-vibrancy` + `NSVisualEffectMaterial::Sidebar`，CSS 透明；Windows：实心 `#F2F2F4` / `#232325` |
| 工具栏 | 80% 窗口底 + `backdrop-filter: blur(20px) saturate(1.6)` + 底部发丝线；滚动内容从下面淡出 |
| 内容卡片 | **不用玻璃**。`liquid-glass.md › Where the material belongs` — glass 只属于浮动的功能层 |
| 悬浮倒计时条 / Toast | 允许玻璃：这是浮在桌面上的功能层。Windows 用 `window-vibrancy` 的 Acrylic，失败时退回 92% 实心深色 |

---

## 4. 布局

### 4.1 主窗口（960×640，最小 760×520）

```text
┌──────────────────────┬──────────────────────────────────────────────┐
│  ● ● ●               │  今日              [交易中]   [暂停 15 分钟] ⚙ │ 52 toolbar
├──────────────────────┼──────────────────────────────────────────────┤
│  交易                 │  12 月 7 日 周日 · 北京时间        [DST 徽标]  │
│  ▸ 今日            ●  │                                              │
│    日历               │  00:04:31                                    │ 56/60
│    合约               │  距离下次提醒 · 15 分钟收盘                   │
│                       │  芝加哥 09:55                                │
│                       │                                              │
│  工具                 │  ┌ 24 小时时间轴 ─────────────────────────┐  │
│    设置               │  │ 亚盘 ▓▓▓  欧盘 ▓▓▓  美盘 ▓▓▓   │now│   │  │
│                       │  └────────────────────────────────────────┘  │
│                       │                                              │
│                       │  接下来                                       │
│                       │  09:00 今天   15 分钟收盘            3 分钟后 │
│                       │  09:15 今天   ES 换月                18 分钟后│
└──────────────────────┴──────────────────────────────────────────────┘
```

- 侧边栏 200px；窗口宽度 < 860px 时自动收成 64px 图标栏（像 Mail）。
- 侧边栏不放 Logo；macOS 下顶部留 38px 给交通灯。
- 设置不进侧边栏底部；放到工具栏齿轮 + 菜单命令。Windows 托盘菜单也可保留。
- 版本号移到「关于」。

### 4.2 设置（独立窗口 720×560）

```text
┌──────────────────────────────────────────────────────────┐
│  设置                                              ● ● ●  │
├──────────────────────┬───────────────────────────────────┤
│  交易品种             │  交易品种                          │
│  交易时段             │  ┌───────────────────────────────┐ │
│  关键时点             │  │ CME 股指          ES / NQ   ● │ │
│  财经日历             │  ├───────────────────────────────┤ │
│  提醒方式             │  │ COMEX 黄金        GC        ● │ │
│  外观                 │  ├───────────────────────────────┤ │
│  数据                 │  │ CME 加密          BTC       ○ │ │
│  关于                 │  └───────────────────────────────┘ │
│                      │  说明文字 11px 次要色              │
└──────────────────────┴───────────────────────────────────┘
```

- 侧边栏 200px，图标 + 13px 标签，选中 28px 圆角 6px 蓝底 12%。
- 内容最大宽 560，分组 10px 圆角、白底、发丝分隔（分隔线从文字起始处缩进 16px）。
- 窗口标题随当前分类变化；恢复上次查看的分类（`settings.md › Desktop`）。
- macOS 下 ⌘, 打开；禁用最小化/缩放按钮（`settings.md`：dim minimize and maximize）。

---

## 5. 逐文件改法

### 5.1 `src/styles.css`

1. 用第 3 节的颜色替换 `:root` / `[data-theme=dark]` 语义层；保留业务色名，避免页面大改。
2. `--radius: 6px`；新增 `--radius-card: 10px`。
3. `--font-ui` / `--font-num` 换成平台栈。
4. 焦点环从琥珀描边改为蓝色发光。
5. 滚动条宽度 10 → 8，thumb 透明边 3 → 2，颜色 `rgba(0,0,0,.22)`。
6. 删除 `.halt-stripes` 的斜纹，改中性 8% 灰 + 顶部 1px 线；「休市」文字承担语义。
7. `[data-density=compact]` 保留，但只缩间距。

### 5.2 `src/App.tsx`

- 外壳改成 `grid-cols-[200px_1fr]`，新增 52px 工具栏行。
- 侧边栏：去掉 Logo；分「交易 / 工具」两组；行 28px；图标 16px；选中是蓝底 12% + 蓝图标，不是白卡片 + 阴影。
- 页脚版本号移除，设置改为工具栏齿轮。
- 窗口标题随页面更新：`getCurrentWindow().setTitle("今日")`（或 macOS 下隐藏标题，用工具栏标题）。
- 加 `Ctrl/Cmd+1/2/3` 切页、`Ctrl/Cmd+,` 开设置；macOS 下这些同时进菜单。

### 5.3 `src/components/kit.tsx`

- `PageHead`：标题 20px → 17px；`sub` 12.5 → 11px；`aside` 移到工具栏或保留为页面内次操作。
- `Group`：`rounded-xl border shadow-xs` → `rounded-[10px] border border-separator bg-card`，无阴影。
- `Row`：`py-3` → 最小高度 44px；分隔线 `border-b` 改成伪元素从 16px 处开始（`::after`，left 16px）。
- `ChoiceGroup`：高度 28，容器 `fill-hover`，选中白底 + 1px 阴影，圆角 6。

### 5.4 `src/components/ui/button.tsx`

- 默认高度 `h-8`（32）→ `h-7`（28）；`sm` `h-7` → `h-6`（24）。macOS 默认控件 28×28，最小 20×20。
- 圆角 10 → 6。
- 主按钮：琥珀填充 `#F0A020` + 墨色文字 `#1D1D1F`（7.6:1），只给「暂停 15 分钟」这类唯一强调动作。
- 次按钮：白底 + `rgba(0,0,0,.15)` 边框 + `0 1px 1px rgba(0,0,0,.04)`。
- Ghost hover：`fill-hover` 8–10%，不要整块变色。
- 焦点：3.5px 蓝色发光。

### 5.5 `src/pages/Settings.tsx`

二选一：

- **A（推荐，真 macOS）**：独立设置窗口。新增 `settings.html` + `src/settings.tsx` 入口，`open_settings` 创建/聚焦 `settings` 窗口；8 个分类改成侧边栏。
- **B（Windows 观感）**：仍在主窗口，但把横向 Tabs 换成左侧 200px 分类栏 + 右侧内容，结构同 A。

同时：

- 默认主题改 `"system"`；主题项文案「跟随系统（推荐）」。
- 「界面密度」收进「高级」。
- 平台文案：`Windows 系统通知` → `系统通知`；`屏幕右下角浮窗` → macOS 上「屏幕右上角浮窗」；`Windows 自带提示音` → `系统提示音`。
- 「关于」里补版本号与更新入口，替代侧边栏底部的版本。

### 5.6 `src/pages/Today.tsx`

- 倒计时 60 → 56px，字重 semibold，tabular；上方加 11px「距离下次提醒」标签，替代现在混在描述里的写法。
- 状态胶囊保留（文字 + 圆点），高度 20，圆角 full。
- 暂停按钮移到工具栏；「今天不再提醒」收进 `⋯` 菜单。
- 时间轴：
  - 3 小时参考线改 6 小时；轴标 10.5 → 11px，颜色 `#6E6E73`。
  - 时段带降低饱和度：亚盘 `#E8F0FA` / 欧盘 `#EFEDF9` / 美盘 `#F9EDF4`，深色对应 `#1E3442` / `#262A4A` / `#372842`；文字 11px。
  - 休市去掉斜纹，改中性灰；「休」字色提到 4.5:1 以上。
  - now 线 2px 琥珀，端点 6px 圆点，时间胶囊 10px。
  - 风险窗口：红 8% 填充，去掉内描边。
- 「接下来」列表行高 44，时间 12px tabular，相对时间右对齐 11px。

### 5.7 `src/pages/Calendar.tsx`

- 外层卡片边框/阴影去掉，日历直接坐在窗口底上。
- 星期头 11px 次要色，周末不再用红色（红色只给风险）；用普通次要色 + 加粗即可。
- 今天：蓝底实心圆 + 白字；选中：2px 蓝环；事件 4px 圆点。
- 日详情从下方移到**右侧 280px 检查器**（分栏视图）；窄窗口时折叠到下方。
- 月/议程分段、时区下拉、上下月按钮上移到工具栏；内容区只留标题与网格。
- 导出 `.ics` 收进 `⋯` 菜单。

### 5.8 `src/pages/Contracts.tsx`

- 从「每张合约一张卡片」改成一张列表：
  - 表头 11px 次要色：合约 / 当前→下一 / 换月 / 到期 / 剩余 / 提醒。
  - 行 44px，发丝分隔线；手动覆盖日期用行内小按钮 + 日期字段，不再整块换行。
- 这样 4 个合约一屏看完，不再需要滚动。

### 5.9 `src/pages/Alerts.tsx` / `General.tsx`

- 声音模式改成 5 个单选行 + 试听按钮，不要 5 张并排模式卡。
- 「系统通知」「浮窗」「提示音」按平台改文案（见 5.5）。
- 快捷键显示从 `Ctrl + Alt + P` 改为平台格式：macOS `⌃⌥P`，Windows `Ctrl + Alt + P`。

### 5.10 `src/bar.tsx`

- 高度 30 → 36（单行）/ 52（两行），圆角 10。
- 材质：`rgba(28,28,30,.78)` + `backdrop-filter: blur(20px) saturate(1.5)` + 1px `rgba(255,255,255,.12)` 边框；Windows 用 Acrylic，失败退回 `.92` 实心。
- 文字 12/11，数字 tabular；状态点 6px。
- 到点前 60 秒：琥珀底 90%，墨色文字；风险：红底白字。
- 双击打开设置保留；拖动区域加 `cursor: grab`，拖动中 `grabbing`。

### 5.11 `index.html` 启动页

- 现有表盘 + K 线动画已经有性格，只换颜色与字体：轨道 `#E5E5EA`，填充 `#F0A020`，文字 11px `#6E6E73`；深色对应 `#2C2C2E` / `#FF9F0A`。
- 减少动效时保留静态表盘（已有）。

---

## 6. 如果做真 macOS 版（A 路线）

1. `tauri.conf.json`：`bundle.targets` 增加 `"app"`、`"dmg"`；补 macOS 图标。
2. 主窗口：

```rust
#[cfg(target_os = "macos")]
let builder = builder
    .title_bar_style(tauri::TitleBarStyle::Overlay)
    .hidden_title(true)
    .traffic_light_position(tauri::LogicalPosition::new(18.0, 20.0));
```

3. 侧边栏 vibrancy：`window-vibrancy` + `apply_vibrancy(&window, NSVisualEffectMaterial::Sidebar, None, None)`；窗口 `transparent(true)`，侧边栏 CSS 透明。
4. 菜单栏：App（关于、设置… ⌘,、退出）、文件（导出日历…）、显示（显示/隐藏侧边栏、今日/日历/合约）、窗口、帮助。**每个工具栏命令都要在菜单里有对应项**（`toolbars.md › Desktop`）。
5. 设置窗口：独立 `settings` label，`minimizable(false)`、`maximizable(false)`，标题随分类；⌘, 打开并恢复上次分类。
6. 通知：`tauri-plugin-notification` 走系统通知中心；自绘 Toast 在 macOS 上移到右上，作为可选。
7. 字体：系统栈自动落到 SF Pro / 苹方；不要打包 SF Pro。

---

## 7. 实施顺序

| 阶段 | 内容 | 预估 |
|---|---|---|
| 0 | 定 A/B；定「琥珀=时间、蓝=操作」两条颜色规则 | 0.5 天 |
| 1 | 令牌：颜色、字体、圆角、间距、焦点环、默认跟随系统 | 1–2 天 |
| 2 | 外壳：侧边栏、工具栏、窗口标题、设置窗口/分栏、菜单与快捷键 | 3–5 天 |
| 3 | 组件：按钮、输入、分段、开关、分组、列表 | 2–3 天 |
| 4 | 页面：今日、日历（分栏）、合约（列表）、提醒方式 | 4–6 天 |
| 5 | 悬浮条、Toast、启动页、应用图标 | 1–2 天 |
| 6 | 验收：对比度、760px、200% 缩放、深色、减少动效/透明度 | 1–2 天 |

先做 1，再挑「今日」做一条纵切（阶段 2 的工具栏 + 阶段 4 的时间轴），确认方向后再铺开。日历和合约是结构改动，放最后。

---

## 8. 验收底线

- 所有文字 ≥10px；正文 13px；小于 18px 的文字对比度 ≥4.5:1，深色同样检查。
- 控件 ≥28×28（桌面默认），最小不小于 20×20；开关加透明外扩热区。
- 键盘：所有命令可从菜单到达；`Ctrl/Cmd+1/2/3`、`Ctrl/Cmd+,`；焦点环可见；Esc 关闭浮层。
- 窗口最小 760×520；宽度 < 860 时侧边栏收成图标；内容不被挤到 560 以下。
- 深色跟随系统；启动不闪白（`theme-init.js` 已有，确认新令牌同步）。
- 减少动效、减少透明度、增强对比度都有回退。

---

## 9. 自我批评：这套方案是不是模板？

- 源列表 + 工具栏 + 系统灰 + SF 字体，确实是 macOS 的默认答案。**如果只做到这里，它会是另一个「Mac 风格设置面板」。**
- 让它属于 TradeClock 的是两件事：**琥珀色的 now 线**和**唯一的大数字**。所以方案里刻意把蓝色关进「选中/焦点」，把琥珀留在「时间/注意」，并且拒绝给卡片上玻璃、拒绝给外壳上品牌色。
- 第一版草稿曾想用系统蓝做全局强调色，那会让应用看起来像任何一款 Mac 工具；改成「蓝只做控件状态」之后，时间轴仍然是唯一的彩色内容。这是被改掉的地方。
- **可以删掉的东西**：侧边栏 Logo、卡片阴影、8 个设置 Tab、休市斜纹、星期头的红色。删完信息没有损失。

## 10. 不要做

- 不要在 Windows 上画红黄绿三个假交通灯。`windows.md › Best practices` — "Avoid creating custom window UI." 要么用 macOS 原生，要么保留 Windows 原生。
- 不要把 Liquid Glass 用在卡片、列表、时间轴上；玻璃只给工具栏、HUD、Popover。
- 不要在 Windows 安装包里打包 SF Pro。
- 不要把设置只藏在齿轮里；菜单命令和快捷键必须有。
- 不要为了「像 Mac」把时间轴改成纯图形；标签文字是它的可读性来源。
