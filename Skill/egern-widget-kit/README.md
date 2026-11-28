# egern-widget-kit

<p>
  <strong>简体中文</strong> | <a href="README.en.md">English</a>
</p>

> **Egern iOS 小组件通用开发知识库 + 零依赖本地出稿与静态体检工具包（AI Skill & CLI）**

---

## 这是什么

`egern-widget-kit` 是一套面向 **Egern iOS 小组件（主屏 4 档 + 锁屏 3 档）** 的通用开发技能与离线工具链，帮助开发者与 AI 助手一次性避开官方文档未写明的渲染崩溃、布局默认值陷阱与 iOS WidgetKit 刷新误区。

核心包含两部分：

1. **完整开发规范与踩坑知识库（`references/`）**
   - **DSL 崩溃黑名单与运行时真相**（[dsl-and-runtime.md](references/dsl-and-runtime.md)）：`alignItems` / `resizeMode` 致命枚举、SVG `<pattern>`/`<mask>` 限制、pull + 快照模型、`refreshAfter` 预算语义、`ctx.storage` 共享表防孤儿封装、模块 `.yaml` 与 `env_schema` 写法。
   - **画布尺寸与高度预算体系**（[layout-and-sizing.md](references/layout-and-sizing.md)）：Apple HIG 全屏宽原表、4pt 栅格、1.20× 实测行盒模型、高度余量公式、锁屏单色层次规范。
   - **出稿纪律与官方事实对账**（[draft-discipline.md](references/draft-discipline.md)、[official-facts.md](references/official-facts.md)、[support-matrix.md](references/support-matrix.md)）。
2. **零依赖 Node.js 离线工具链（`scripts/kit/`）**
   - `inspect.mjs`：静态 + 动态体检（检查端点、环境变量、未提供 `ctx` 字段、非官方属性及真机高危/失效项）。
   - `draft.mjs`：将真实脚本生成的 DSL 树 1:1 渲染为可量尺寸的 HTML 稿页，自带**交互式读数浮层（坐标 / 宽高 / Δ 间距）**、**图层显隐面板（padding / 行盒 / spacer / 容器 / 图片）**与**多屏宽档切换**。
   - `selfcheck.mjs`：一键校验渲染分支、HIG 基座、夹具回归与工具包纯净度。

## 版本选择（二选一安装）

与同源纯规范版 **[egern-widget-spec](../egern-widget-spec/README.md)** 共享同一份开发知识库，**请勿同时安装两份**（触发词重叠会导致重复激活）：

| Skill | 形态与依赖 | 适用场景 |
|---|---|---|
| **[egern-widget-spec](../egern-widget-spec/README.md)** | 纯 Markdown 规范，零脚本、零运行时依赖 | 无本地命令行能力的对话式 AI 助手，或只需规范参考、直接上真机调试 |
| **`egern-widget-kit`（当前）** | 规范 + Node.js ≥ 18 离线 CLI 体检与 1:1 预览工具 | 具备本地终端执行能力的 Coding Agent，或需本地出稿量尺寸与防崩体检 |

## 快速开始

要求 **Node.js ≥ 18**（零第三方依赖，无需 `npm install`），在 `egern-widget-kit/` 目录下执行：

```bash
# 1. 运行工具包自检
node scripts/kit/selfcheck.mjs

# 2. 对你的小组件跑静态 + 动态体检
node scripts/kit/inspect.mjs path/to/widget.js --run --family systemMedium --mock path/to/mock.json

# 3. 输出 1:1 可量尺寸的 HTML 预览稿（主屏中号 / 锁屏矩形）
node scripts/kit/draft.mjs path/to/widget.js --family systemMedium --mock path/to/mock.json --out draft-md.html
node scripts/kit/draft.mjs path/to/widget.js --family accessoryRectangular --mock path/to/mock.json --out draft-rect.html
```

用浏览器打开生成的 `.html` 文件：悬停查看元素尺寸，点击钉住基准元素再悬停其他元素即可读取精确 `Δ` 间距，右上角可切换 `padding` / `文字行盒` / `spacer` / `容器框` / `图片框` 图层。

## 作为 AI Skill 安装

将整个 `egern-widget-kit/` 目录完整复制到对应 AI 工具的技能目录下，重启会话即可自动生效（核心指令见 [SKILL.md](SKILL.md)）：

- **Antigravity**：`~/.gemini/antigravity/skills/egern-widget-kit/`（或工作区 `.agents/skills/egern-widget-kit/`）
- **Claude Code**：`~/.claude/skills/egern-widget-kit/`
- **Cursor / Codex / 其他支持 `SKILL.md` 的 Agent**：放入各自 `skills/egern-widget-kit/` 目录

## 使用边界

`draft.mjs` 生成的 HTML 稿页是浏览器 CSS 近似（采用 `Inter` / `Noto Sans SC` 开源字体替身），用于核对节点结构、层级比例与相对间距；最终字重、锁屏材质与边缘裁切请以真机为准。

## License

MIT —— 见 [LICENSE](LICENSE)。
