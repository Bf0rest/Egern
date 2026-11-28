# CHANGELOG

## 1.1.0

- **新增同源纯规范 Skill `egern-widget-spec`**：纯 Markdown、零脚本与运行时依赖，适合无本地命令行执行能力的 AI 助手或直接真机调试场景；与完整开发套件 `egern-widget-kit` 共享规范文档，按需二选一安装。
- **取消 `examples/` 模板目录**：将工具链自检样本收编为校验夹具 `scripts/kit/fixtures/`；将 `ctx.storage` 读时剪枝封装与最小模块 `.yaml` 结构片段直接内嵌至 `references/dsl-and-runtime.md`。
- **规范文档去耦**：`references/layout-and-sizing.md` 移除本地脚本路径耦合，确保两套 Skill 的核心文档完全同源共享。

## 1.0.0

- **升级为通用 Egern 小组件完整开发 Skill**：
  - 重写 `SKILL.md` 并新增中英双语 `README.md`，从单纯的「出稿工具手册」扩展为覆盖需求边界、DSL 编写、体检出稿到模块打包的端到端指南。
  - 新增 `references/dsl-and-runtime.md`（DSL 崩溃黑名单、布局陷阱、SVG 限制、WidgetKit 刷新与预算真相、`ctx.storage` 规范、模块 YAML 与 `env_schema` 规范）。
  - 新增 `references/layout-and-sizing.md`（Apple HIG 画布表、4pt 栅格、1.20× 文本行盒、高度预算公式、锁屏单色层次规范）。
  - 清洗 `references/draft-discipline.md`、`references/official-facts.md` 与 `scripts/kit/` 文本，移除所有私有项目依赖与内部路径。
- **体检与渲染增强**：
  - `lib/inspect.mjs` 新增 `pitfalls` 动态检查：自动标出 `alignItems:'baseline'`、`resizeMode:'fill'`、`widget` 根 `border*`、SVG `<pattern>`/`<mask>`、未编码 `#` 与 `text` 宽高设置。
  - `lib/render.mjs` 文本默认行高由 `1.25` 校准为实测值 `1.20`。
  - `selfcheck.mjs` 新增通用 7 档模板全量校验与工具包对外纯净度扫描。
- **新增通用开发模板 `examples/starter/`**：提供覆盖全部 7 档 `widgetFamily`、含 `ctx.storage` 读时剪枝封装与降级 `--` 的完整骨架、配套 `module.yaml` 表单与 `mock.json` 样本。

## 0.4.4

- 新增 `frame(html, treeOrPadding)` 与 `frameTree(node, cls)`，`writePage` 自动幂等注入 padding 标记样式与开关保护。
- 提升深色卡片下 padding 斜纹可见度（不透明度 0.16 → 0.38）。

## 0.4.3

- 稿页右上角新增「图层」面板（`padding` / `文字行盒` / `spacer` / `容器框` / `图片框`），选择持久化至 `localStorage['egwl.layers.v1']`。

## 0.4.2

- 稿页支持绘制根容器 `padding` 标记（琥珀色斜纹与内容区虚线框）。
- 渲染层增加 `minScale` 近似缩放逻辑，对齐官方防溢出语义。

## 0.4.1

- 画布尺寸收拢为单表驱动（`lib/baseline.mjs`），出稿前自检各档位写死宽高规则，缺失时 `exit 3`。

## 0.3.0

- 重核 `official-facts.md` 渲染差异对账表并纳入 `selfcheck.mjs` 自动化断言。

## 0.2.0

- 统一定名为 `egern-widget-kit`，明确定位为小组件开发辅助工具（出稿、量尺寸、静态体检）。

## 0.1.0

- 首次发布零依赖渲染器、HIG 基座表、交互读数浮层、静态/动态体检脚本与最小天气示例。
