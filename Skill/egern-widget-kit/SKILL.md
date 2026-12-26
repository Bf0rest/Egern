---
name: egern-widget-kit
description: "Egern iOS 小组件开发规范与本地出稿工具包（Egern iOS Widget development guide & local preview toolkit）：整合实测 DSL 崩溃黑名单、运行时与刷新真相、Apple HIG 画布与 1.20× 高度预算，以及零依赖 Node.js 静态体检 / 1:1 HTML 交互读数出稿工具（与纯规范版 egern-widget-spec 二选一安装）。触发词：Egern 小组件 / 写 widget / 改版式 / 出稿 / 量尺寸 / widget module / Egern DSL。"
---

# egern-widget-kit

Egern iOS 小组件（主屏 4 档 + 锁屏 3 档）的通用开发知识库与命令行工具包（Node ≥ 18、零依赖）。
覆盖**需求评估 → DSL 编写 → 静态/动态体检 → 1:1 HTML 出稿量尺寸 → 模块打包**全流程；仅面向 Egern `generic` 类型、返回 `{ type: 'widget' }` 的小组件脚本。

---

## 一、动手前先做能力边界自检

Egern 小组件运行在 iOS WidgetKit 受限沙盒内，动手写代码前先确认需求是否可行（详见 `references/dsl-and-runtime.md`）：

| 能力 | 结论 |
|---|---|
| 通过 `ctx.http` 拉取外部公网 / 自建 API 并展示 | ✅ 支持 |
| 对外发起 HTTP 连通性 / 延迟探测 | ✅ 支持（多目标须并发，避开默认 10s 超时） |
| 用 `ctx.storage` 做多轮历史记录并用内联 SVG 绘图表 | ✅ 支持（须遵守独占前缀 + 一族一键 + 读时剪枝） |
| 读取 Egern 实时流量、连接数、规则命中或当前选中节点名 | ❌ 不支持（`ctx` 无内核状态 API；`GROUP` 仅为表单文本） |
| 在组件上点击切换节点 / 开关规则 / 手动点按重跑脚本 | ❌ 不支持（WidgetKit 静态快照，无交互回调） |
| 切换代理节点或策略组时自动刷新组件 | ❌ 不支持（平台无 `policy` 脚本类型，仅 pull 模型） |
| 控制定时刷新到精确秒级 / 1 分钟一次 | ❌ 不支持（`refreshAfter` 仅为下界建议，硬地板 ≈5 分钟，受 iOS 预算控制） |

---

## 二、标准开发工作流（5 步闭环）

1. **定能力与数据**：按 `references/dsl-and-runtime.md` 确认数据源、失败降级（取不到数据一律灰 `--`，严禁编造假值）、`ctx.storage` 缓存结构与 `$input.purpose` 契约。
2. **算画布与高度预算**：按 `references/layout-and-sizing.md` 选定目标屏宽档（通用发布取中间档 `402`），用 **4pt 栅格** 与 **1.20× 行盒模型** 提前算出各档高度余量（余量 `< 2pt` 贴死、`< 0` 溢出）。
3. **写组件与模块表单**：按 `references/dsl-and-runtime.md` 与 `references/layout-and-sizing.md` 直接编写组件脚本与模块 `.yaml`（需要缓存或打包时可直接使用文档内的 `ctx.storage` 剪枝片段与最小模块声明结构）。
4. **本地体检与出稿**：
   ```bash
   # ① 静态 + 动态体检（检查未定义 ctx 字段、非官方属性、真机致命枚举）
   node scripts/kit/inspect.mjs ./my-widget.js --run --family systemMedium --mock ./sample.json

   # ② 1:1 HTML 出稿（含读数浮层、图层面板、多屏宽切换与体检表）
   node scripts/kit/draft.mjs ./my-widget.js --family systemMedium --mock ./sample.json --out draft.html

   # ③ 验证工具链自身与纯净度
   node scripts/kit/selfcheck.mjs
   ```
5. **真机验收**：按 `references/draft-discipline.md` 边界，将稿页仅用于核对结构、层级与相对间距；真实字体字重、锁屏材质与边缘裁切必须上真机确认。

---

## 三、致命红线与避坑速查（写代码必守）

详细原理与依据见 `references/dsl-and-runtime.md` 与 `references/layout-and-sizing.md`：

1. **致命枚举会导致整档不渲染**：
   - `stack.alignItems` 仅允许 `'start'` / `'center'` / `'end'`，**严禁 `'baseline'`**。
   - `image.resizeMode` 仅允许 `'contain'` / `'cover'`，**严禁 `'fill'`**；且 `image` 应显式设 `height`。
2. **布局行为差异**：
   - 裸 `{ type: 'spacer' }` 只有在**父容器具有确定宽度**时才能弹开；带裸 `spacer` 的横向行放进无定宽嵌套列会缩成内容宽，须直挂根容器或显式设 `width`。
   - `text` 在真机不支持 `width` / `height` 撑列宽，多列右对齐请用外层 `stack` 容器。
   - 固定高度 `image` 所在行不要写 `flex: 1`（剩余空间不足时图片会溢出叠压文字）。
   - `borderWidth` / `borderColor` / `borderRadius` 仅对 `stack` / `image` 生效，写在 `widget` 根上静默无效。
3. **SVG、深浅色与透明模式**：
   - Egern SVG 光栅器**不支持 `<pattern>` 与 `<mask>`**（渲染为空白）；内联 SVG 必须编码（`encodeURIComponent` 或 `base64`，禁止裸 `#`），上限 512 KB。
   - 自适应色 `{ light, dark }` 跟随 Egern 主题设置；但内联 SVG 颜色写死在字符串中，`ctx` 无 `appearance`/`colorScheme`，含图表且需深浅同步的组件应提供手动主题参数。
   - **透明模式适配**：`widget` 根节点省略 `backgroundColor` / `backgroundGradient` / `backgroundImage` 即可适配透明模式；主屏透明风格下由 iOS 压成单色白，而在 Egern App 画廊内会应用当前主题的**卡片底色（`secondaryGroupedBackground`）**且不做单色压白 ⇒ 透明模式前景应使用 `{ light, dark }` 自适应色。
4. **锁屏三档（`accessory*`）铁律**：
   - 系统强制单色化 + 半透明，**严禁底色、药丸与边框**；一律纯文字/简洁图形，用字号与 `opacity`（`1` / `0.72` / `0.5` / `0.34`）拉层次。
5. **存储与模块表单**：
   - `ctx.storage` 为全 App 共享平铺表，无 TTL、无遍历、删脚本不清理 ⇒ 强制**独占前缀 + 一族一键 `{ v, m }` + 条目带 `ts` 读时剪枝**，键名严禁拼动态 ID 或版本号。
   - 模块 `env_schema` 的 `default_value` 仅为 UI 占位符，用户未填写时不会写入 `ctx.env` ⇒ 真实默认值必须在脚本内兜底。
6. **出稿红线**：
   - 脚本跑不起来就只报事实，**严禁手工编造假 DSL 树出稿**。
   - 模拟请求默认返回空占位响应；喂 `--mock` 样本时须注明数据来自样本，稿页像素数字不作真机裁切证据。

---

## 四、CLI 工具使用手册

> 以下命令以 **kit 根目录**（本文件所在目录）为基准；若当前在组件项目目录工作，直接将 `<skill_dir>/scripts/kit/inspect.mjs` 等路径传给 `node` 即可，无需切换工作目录。

### 参数说明

- `--family <档>`：支持官方全部 7 档，不静默兜底：
  - 主屏：`systemSmall` / `systemMedium` / `systemLarge` / `systemExtraLarge`（iPad）
  - 锁屏：`accessoryRectangular` / `accessoryCircular` / `accessoryInline`
- `--screen <档>`：按 Apple HIG 原表切换屏宽画布（默认 `402`）：`320` / `360` / `375` / `375667` / `390` / `393` / `402` / `414` / `414736` / `428` / `430`（稿页内另含 `iPad 820×1180`）。只换画布 1:1 重排，不做等比缩放。
- `--env K=V,K2=V2`：向模拟 `ctx.env` 注入环境变量。
- `--mock <file.json>`：将模拟 `ctx.http.*` 的 `json()` / `text()` 响应替换为指定 JSON 样本。多端点需区分返回体时，可直接 import `scripts/kit/lib/load.mjs` 中的 `load()` 与 `genericCtx()` 编写轻量适配脚本。

### 稿页交互读数与图层面板

打开生成的 `draft.html` 后自带两套辅助工具（无需额外配置）：

- **读数浮层**：鼠标悬停显示元素名、相对坐标与尺寸（`px = pt`）；点击钉住基准元素，再悬停另一元素即在左下角显示 `Δ左 / Δ上 / Δ右 / Δ下 / Δ中X / Δ中Y`；按 `Esc` 清除。
- **右上角图层面板**（状态持久化在 `localStorage['egwl.layers.v1']`）：

| 图层开关 | 默认 | 作用 |
|---|---|---|
| `padding` | 开 | 琥珀斜纹显示根容器内边距与内容区虚线框 |
| `文字行盒` | 关 | 蓝虚线标出每个 `text` / `date` 的真实行盒（主屏 1.20×），区分行盒留白与 `gap` |
| `spacer` | 关 | 蓝色斜纹标出弹性与定长 `spacer` 占用区域 |
| `容器框` | 关 | 灰点线标出每个 `stack` 容器边界 |
| `图片框` | 关 | 绿虚线标出每个 `image` 边界 |

### 会 `exit 2` 的保护机制（不要绕过）

- `--family` 或 `--screen` 拼写错误；
- 所选 `--screen` 在 HIG 原表中不支持锁屏组件（如 `320`），却请求输出锁屏档；
- 脚本返回值不是 `{ type: 'widget' }`（例如返回了 panel 面板的 `{ title, content }`）。

### 模拟 `ctx` 能力边界

- **真实实现**：`env`、`widgetFamily`、`storage`（内存态）、`http.{get,post,put,delete,head,options,patch}`（均响应 `--mock`）。
- **空壳占位**：`device`（字段全 `null`）、`app`（空串）、`script`（空名）、`notify`（仅记录）、`lookupIP`（恒 `null`）、`compress`（原样透传）。
- **未实现**：`ssh`（调用即抛 `SIM_UNIMPLEMENTED`，用于区分脚本自身错误与模拟层限制）。

---

## 五、参考文档与目录结构

```text
egern-widget-kit/
├── SKILL.md                     ← 总控指南（当前文件）
├── README.md / README.en.md     ← 中 / 英文说明（顶部支持一键互切）
├── KIT_VERSION / CHANGELOG.md / LICENSE
├── references/
│   ├── dsl-and-runtime.md       ← DSL 踩坑字典、崩溃黑名单、运行时真相、KV 与模块规范
│   ├── layout-and-sizing.md     ← HIG 画布尺寸、4pt 栅格、1.20× 行盒、高度预算与锁屏规范
│   ├── draft-discipline.md      ← 证据优先级与出稿可信边界
│   ├── official-facts.md        ← Egern 官方文档可查证事实索引 + 稿页差异对账表
│   └── support-matrix.md        ← 自动生成：元素 / 属性 / 默认值 / ctx 全表
└── scripts/kit/
    ├── inspect.mjs              ← 静态 + 动态体检命令
    ├── draft.mjs                ← 1:1 HTML 出稿预览命令
    ├── selfcheck.mjs            ← 工具链与纯净度一键自检
    ├── gen-support-matrix.mjs   ← 重新生成 support-matrix.md
    ├── fixtures/                ← 自检用测试夹具（非开发模板）
    └── lib/                     ← 渲染器 / HIG 基座 / 读数浮层 / 体检与模拟 ctx
```

## 六、安装方式

> **与 `egern-widget-spec` 二选一安装**（切勿同时安装，以免触发词重叠）；若所用 AI 助手无法在本地执行命令行，或不需要本地预览工具，请改用纯规范版 `egern-widget-spec`。

1. 确认本机已安装 **Node.js ≥ 18**（仅用 `node:` 标准库，零依赖，无需 `npm install`）。
2. 将整个 `egern-widget-kit/` 目录完整复制到对应 AI Agent 的技能目录：
   - **Antigravity**：`~/.gemini/antigravity/skills/egern-widget-kit/` 或工作区 `.agents/skills/egern-widget-kit/`
   - **Claude Code**：`~/.claude/skills/egern-widget-kit/`
   - **Cursor / Codex / 其他支持 `SKILL.md` 的 Agent**：放入对应工具识别的 `skills/egern-widget-kit/` 目录
3. 重开会话后即可直接下达指令（例如：「用 `egern-widget-kit` 写一个展示服务状态的 Egern 小组件并出中号和大号稿页」）。不使用 Agent 时也可直接在终端调用 `scripts/kit/` 下的命令。
