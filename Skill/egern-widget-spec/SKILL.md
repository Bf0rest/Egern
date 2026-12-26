---
name: egern-widget-spec
description: "Egern iOS 小组件纯知识与开发规范 Skill（Egern iOS Widget pure specification & best-practices guide）：纯 Markdown、零脚本与运行时依赖，覆盖平台能力边界、实测 DSL 崩溃黑名单、WidgetKit 刷新与 ctx.storage 规范、Apple HIG 画布与 1.20× 高度预算、锁屏单色排版与模块 YAML 规范（与带本地预览工具的 egern-widget-kit 二选一安装）。触发词：Egern 小组件 / 写 widget / 改版式 / widget module / Egern DSL。"
---

# egern-widget-spec

Egern iOS 小组件（主屏 4 档 + 锁屏 3 档）的**纯知识与开发规范 Skill**（纯 Markdown、零运行时依赖）。
覆盖**需求评估 → 画布与高度预算 → DSL 与模块 YAML 编写 → 真机验收**全流程；仅面向 Egern `generic` 类型、返回 `{ type: 'widget' }` 的小组件脚本。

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

## 二、标准开发工作流（4 步）

1. **定能力与数据**：按 `references/dsl-and-runtime.md` 确认数据源、失败降级（取不到数据一律灰 `--`，严禁编造假值）、`ctx.storage` 缓存结构与 `$input.purpose` 契约。
2. **算画布与高度预算**：按 `references/layout-and-sizing.md` 选定目标屏宽档（通用发布取中间档 `402`），用 **4pt 栅格** 与 **1.20× 行盒模型** 提前算出各档高度余量（余量 `< 2pt` 贴死、`< 0` 溢出），并同步核算 `375` 与 `430` 两端画布表现。
3. **写组件与模块表单**：按 `references/dsl-and-runtime.md`、`references/layout-and-sizing.md` 与 `references/support-matrix.md` 直接编写组件脚本与模块 `.yaml`（需要缓存或打包时可直接使用文档内的 `ctx.storage` 剪枝片段与最小模块声明结构）。
4. **真机验收**：在 Egern 客户端内加载脚本或模块，上真机确认各档位字体字重、换行与截断、锁屏单色层次及边缘圆角避让。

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
5. **存储、降级与模块表单**：
   - `ctx.storage` 为全 App 共享平铺表，无 TTL、无遍历、删脚本不清理 ⇒ 强制**独占前缀 + 一族一键 `{ v, m }` + 条目带 `ts` 读时剪枝**，键名严禁拼动态 ID 或版本号。
   - 任何接口或解析失败时，对应显示字段一律降级为 `--` 或明确错误文案，**严禁编造假数据**。
   - 模块 `env_schema` 的 `default_value` 仅为 UI 占位符，用户未填写时不会写入 `ctx.env` ⇒ 真实默认值必须在脚本内兜底。

---

## 四、参考文档与目录结构

```text
egern-widget-spec/
├── SKILL.md                     ← 总控指南（当前文件）
├── README.md / README.en.md     ← 中 / 英文说明（顶部支持一键互切）
├── KIT_VERSION / CHANGELOG.md / LICENSE
└── references/
    ├── dsl-and-runtime.md       ← DSL 踩坑字典、崩溃黑名单、运行时真相、KV 与模块规范
    ├── layout-and-sizing.md     ← HIG 画布尺寸、4pt 栅格、1.20× 行盒、高度预算与锁屏规范
    ├── official-facts.md        ← Egern 官方文档可查证事实索引与 HIG 全表
    └── support-matrix.md        ← 元素 / 属性 / 默认值 / ctx 全表
```

---

## 五、安装与版本说明

> **与 `egern-widget-kit` 二选一安装**（切勿同时安装，以免触发词重叠）；本 Skill 不含任何命令行脚本或运行时依赖，可直接用于各类支持 `SKILL.md` 的 AI Agent，或将文档直接作为知识上下文提供给无本地终端能力的对话式 AI 助手。

- **Antigravity**：`~/.gemini/antigravity/skills/egern-widget-spec/` 或工作区 `.agents/skills/egern-widget-spec/`
- **Claude Code**：`~/.claude/skills/egern-widget-spec/`
- **Cursor / Codex / 其他支持 `SKILL.md` 的 Agent**：放入对应工具识别的 `skills/egern-widget-spec/` 目录
- **无本地终端的对话式 AI 助手**：直接上传或粘贴本目录下的 `SKILL.md` 与 `references/*.md` 即可使用。
