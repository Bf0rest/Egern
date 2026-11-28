# egern-widget-spec

<p>
  <strong>简体中文</strong> | <a href="README.en.md">English</a>
</p>

> **Egern iOS 小组件纯知识与开发规范技能（Pure Markdown AI Skill —— 零脚本、零运行时依赖）**

---

## 这是什么

`egern-widget-spec` 是一套面向 **Egern iOS 小组件（主屏 4 档 + 锁屏 3 档）** 的纯知识型 AI Skill，帮助开发者与 AI 助手一次性避开官方文档未写明的渲染崩溃、布局默认值陷阱、iOS WidgetKit 刷新误区与尺寸溢出问题。

全包仅由 Markdown 文档组成，**不依赖 Node.js、命令行或任何本地运行环境**，适合以下场景：

- 在**无本地命令行/终端能力的对话式 AI 助手**中直接挂载或投喂规范文档；
- 只需要清晰、无噪音的规范与红线约束，编写后直接上真机调试验证的开发者。

## 核心规范内容（`references/`）

1. **[dsl-and-runtime.md](references/dsl-and-runtime.md)**：平台能力边界、致命崩溃枚举（`alignItems: 'baseline'`、`resizeMode: 'fill'`）、布局行为差异、SVG `<pattern>`/`<mask>` 限制、pull + 快照模型、`refreshAfter` 预算语义、`ctx.storage` 共享表剪枝封装、模块 `.yaml` 与 `env_schema` 规范。
2. **[layout-and-sizing.md](references/layout-and-sizing.md)**：Apple HIG 全屏宽原表、4pt 栅格、1.20× 实测行盒模型、高度余量公式、锁屏单色层次规范与圆角避让判据。
3. **[official-facts.md](references/official-facts.md)**：Egern 官方文档可查证事实索引与 HIG 全设备尺寸原表。
4. **[support-matrix.md](references/support-matrix.md)**：支持元素、属性白名单、默认值、字号字重与 `ctx` 字段全表。

## 版本选择（二选一安装）

与同源完整套件 **[egern-widget-kit](../egern-widget-kit/README.md)** 共享同一份开发知识库，**请勿同时安装两份**（触发词重叠会导致重复激活）：

| Skill | 形态与依赖 | 适用场景 |
|---|---|---|
| **`egern-widget-spec`（当前）** | 纯 Markdown 规范，零脚本、零运行时依赖 | 无本地命令行能力的对话式 AI 助手，或只需规范参考、直接上真机调试 |
| **[egern-widget-kit](../egern-widget-kit/README.md)** | 规范 + Node.js ≥ 18 离线 CLI 体检与 1:1 预览工具 | 具备本地终端执行能力的 Coding Agent，或需本地出稿量尺寸与防崩体检 |

## 安装方式

- **具备本地技能目录的 AI Agent**：将整个 `egern-widget-spec/` 目录复制到对应技能目录下重启会话即可（核心指令见 [SKILL.md](SKILL.md)）：
  - **Antigravity**：`~/.gemini/antigravity/skills/egern-widget-spec/`（或工作区 `.agents/skills/egern-widget-spec/`）
  - **Claude Code**：`~/.claude/skills/egern-widget-spec/`
  - **Cursor / Codex / 其他支持 `SKILL.md` 的 Agent**：放入各自 `skills/egern-widget-spec/` 目录
- **无本地目录的对话式 AI 助手**：直接上传或附加本目录下的 `SKILL.md` 与 `references/*.md` 即可作为上下文知识使用。

## License

MIT —— 见 [LICENSE](LICENSE)。
