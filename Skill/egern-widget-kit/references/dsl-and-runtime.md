# Egern 小组件 DSL 踩坑字典与运行时规范

> 本文汇总 Egern iOS 小组件在实际开发与真机验证中反复出现的平台硬边界、致命崩溃项、运行时机制、`ctx.storage` 键值规范与模块 YAML 打包规范。官方属性定义与出处见 `references/official-facts.md`。

---

## 1. 能力边界（开工前先判断能不能做）

Egern 小组件本质上是 iOS WidgetKit 扩展里运行的受限 JavaScript 脚本，通过 `export default async function (ctx)` 返回一棵 JSON DSL 渲染树。

- **能做**：
  - 用 `ctx.http.{get,post,put,delete,head,options,patch}` 访问外部公网 API 或自建服务端接口。
  - 发起对外 HTTP 探测（连通性、响应码、并发测速）。
  - 用 `ctx.storage` 保存轻量历史缓存，并用内联 SVG（`data:image/svg+xml`）绘制静态折线/柱状图。
  - 用 `ctx.env` 读取用户在小组件或模块表单里填写的配置参数。
- **不能做**：
  - **读不到 Egern 内核状态**：`ctx` 不提供当前选中节点名、实时流量统计、连接列表或分流规则命中状态。表单里常见的 `GROUP` 等变量只是用户手填的字符串，不会随节点切换而变化。
  - **无点击交互与控制能力**：小组件是静态快照，不支持点击按钮切代理、开关规则或「点一下立即重跑脚本」。节点上挂 `url` 仅用于点击跳转打开对应链接 / Deep Link。
  - **不响应节点切换事件**：Egern 只有 5 种脚本类型（`http_request` / `http_response` / `schedule` / `generic` / `network`），没有 `policy` 脚本；`network` 仅响应 Wi-Fi / 蜂窝 / VPN 等物理网络变化。

---

## 2. DSL 致命崩溃与布局陷阱

### 2.1 会导致整档不渲染的枚举（高危）

无效枚举在 Egern 中**不会被静默忽略**，而是直接导致**使用了该枚举的那一档 widget 整体渲染失败**（白屏 / 加载不出）：

| 属性 | 合法值 | 已知崩溃值 | 处理方式 |
|---|---|---|---|
| `stack.alignItems` | `'start'` / `'center'` / `'end'` | `'baseline'` | 严禁写 `'baseline'`；需要近似基线对齐时，外包一层 `stack` 并加 `padding: [top, 0, 0, 0]` 补偿 |
| `image.resizeMode` | `'contain'` / `'cover'` | `'fill'` | 只用 `'contain'`（默认）或 `'cover'`，并且给 `image` 显式写 `height` |

### 2.2 布局机制硬事实

1. **显式写 `direction`**：官方文档标明 `stack` 的默认 `direction` 为 `'row'`（而 `widget` 根容器默认纵向）。为了避免歧义，所有 `stack` 均应显式写出 `direction: 'row'` 或 `direction: 'column'`。
2. **`text` 不支持 `width` / `height` 撑开列宽**：
   - 同行多个 `text` 会紧挨排列，无法靠给 `text` 设 `width` 做出固定列宽或对齐列。
   - 正确做法：外层套 `stack`（`{ type: 'stack', direction: 'row', width: 48, children: [{ type: 'spacer' }, textNode] }` 或给容器设 `flex: 1`）。
   - 多行 `text` 需要右对齐时，同时在 `text` 上显式写 `textAlign: 'right'`。
3. **弹性 `spacer` 的父宽前提**：
   - 裸 `{ type: 'spacer' }`（省略 `length`）是弹性的，会自动吸收剩余空间。
   - **前提**：只有父容器有确定宽度（如直挂 `widget` 根下，或显式设置了 `width`）时，横向行里的裸 `spacer` 才能撑开。把带裸 `spacer` 的行嵌套进无定宽的列 `stack` 时，行会收缩成内容宽，`spacer` 拿到 `0pt`，导致左右元素黏在一起。
   - **纵向定长 `spacer` 不可靠**：`{ type: 'spacer', length: N }` 建议只用于横向间距；纵向间距优先用父容器 `gap` 或子节点外层 `padding`。
4. **固定高度 `image` 所在行严禁写 `flex: 1`**：
   - 若上方有弹性 `spacer`，同行再写 `flex: 1` 会平分剩余高度，把行高压扁到小于图片设定高度；此时图片会溢出盒子边界，视觉上叠压在上方文字上。
   - 正确做法：固定高度图片所在行不设 `flex`，让弹性 `spacer` 单独吸收多余纵向空间。
5. **`borderWidth` / `borderColor` / `borderRadius` 的适用范围**：
   - 官方仅对 `stack` 和 `image` 生效，**写在 `widget` 根节点上在真机完全不生效**。
   - 组件外框圆角由 iOS 系统容器决定，不要在根容器手画圆角。
6. **`gap` 的自限与底对齐**：
   - 内容顶到内容区底线后，继续增大 `gap` 不会产生溢出，只会停在边界；调整纵向留白分配需配合调整根 `padding` 或使用弹性 `spacer`。
7. **无层叠、无滚动、无动画**：
   - 不支持 `zstack` / `overlay` / `absolute` 定位；需要在图形上叠加文字时，只能直接绘制到内联 SVG 的 `<text>` 中。
   - 不支持滚动与动效；文字防溢出只有三条路径：`minScale`（主力缩放）、截断省略号、`maxLines` 限行。

---

## 3. 配色、自适应色与锁屏限制

- **自适应色 `{ light, dark }`**：
  - 支持在 `backgroundColor`、`textColor`、渐变 `colors` 中传入 `{ light: '#...', dark: '#...' }`，省略 `textColor` 时默认使用系统主色。
  - 自适应色跟随 **Egern App 内的外观设定**（Egern 默认跟随 iOS 系统，若用户手动锁定深色/浅色则按 Egern 设定解析）。
- **脚本无法感知当前深浅模式**：
  - `ctx` 中**没有** `appearance` 或 `colorScheme` 字段。
  - 内联 SVG 里的颜色必须写死在字符串中，无法使用 `{ light, dark }` 对象。如果组件包含自绘 SVG 图表且需要兼顾深浅配色，应提供显式的 `THEME` 环境变量由用户选择，避免背景跟系统变而图表颜色不跟。
- **透明模式（适配主屏透明风格）与主题卡片底色复用**：
  - **实现方式**：`widget` 根节点**省略** `backgroundColor`、`backgroundGradient` 与 `backgroundImage`（即不设置任何根节点背景字段），将容器底色交给宿主与系统接管。
  - **双端行为**：在 iOS 主屏透明风格（Clear / Liquid Glass）下，系统呈现透明玻璃底并将组件文字与图形统一压成单色白；但在 **Egern App 内画廊**（非主屏透明渲染环境）下，Egern 会直接将当前主题的 **卡片底色（`secondaryGroupedBackground`）** 应用于该 Widget 的背景/底色，且**不做**单色压白。
  - **配色建议**：适配透明模式时，前景色（文字、图标、纯 DSL 图形/渐变等）应使用 `{ light, dark }` 自适应色，以同时保证在 Egern 主题深/浅卡片底色下的可读性，且不影响主屏透明风格的系统单色渲染。
- **锁屏三档（`accessoryCircular` / `accessoryRectangular` / `accessoryInline`）无色彩语义**：
  - iOS 会将锁屏小组件统一压成**单色 + 半透明**，脚本设置的 `textColor` 与 `backgroundColor` 会全部失色，色块背景/药丸/边框都会变成一片半透明白。
  - 锁屏档一律采用纯文字或简洁矢量图标，通过**字号、字重与 `opacity`（`1` / `0.72` / `0.5` / `0.34`）**表达信息层级。
  - 锁屏下 `textAlign: 'center'` 不稳定，居中优先用两侧 `{ type: 'spacer' }` 夹住。

---

## 4. 内联 SVG 绘图规范

- **支持的元素与属性**：`<svg>`（必须含 `xmlns` 和 `viewBox`）、`<rect>`、`<circle>`、`<path>`、`<line>`、`<linearGradient>`、`fill-opacity`、`stroke-opacity`、`<text>`（支持 `font-size`、`font-weight`、`text-anchor`、`dominant-baseline="central"`、`font-family="sans-serif"` 与中文）。
- **明确不支持的元素**：**`<pattern>` 与 `<mask>` 在 Egern SVG 光栅器中渲染为空白**。绘制点阵或纹理时，可用多条 `<line>` 配合 `stroke-dasharray` + `stroke-linecap="round"`，或直接生成有限数量的 `<circle>` / `<rect>`。
- **编码与体积上限**：
  - 严禁裸拼含 `#` 颜色值的 SVG 字符串（`#` 会被当成 URI fragment 截断），必须使用 `'data:image/svg+xml,' + encodeURIComponent(svg)` 或 `base64`。
  - 单个内联 SVG 上限为 **512 KB**，超限会回退为系统占位图标。
- **简单圆点不必画 SVG**：直接用 `{ type: 'stack', width: 6, height: 6, borderRadius: 3, backgroundColor: '#...' }` 即可。

---

## 5. 运行时、网络探测与刷新机制

### 5.1 Pull + 快照模型

- 主屏与锁屏上的小组件是系统提前渲染好的**静态快照**，观看时脚本并不运行。
- 切回主屏、锁屏解锁、切换代理节点都**不会**触发脚本重跑。
- 在 Egern App 内的小组件画廊中，切入页面那一刻会触发一次渲染，但停留在画廊页时同样不会持续自刷新。

### 5.2 `refreshAfter` 与 iOS 刷新预算

- 根节点属性 `refreshAfter`（ISO 8601 字符串）对应 Apple `TimelineReloadPolicy` 的「**最早不早于**」下界建议，**不是定时器**。
- WidgetKit 硬下限约为 **5 分钟**（设得更小无效）；设得太大只会推迟刷新，不会让系统更勤快。
- 实际刷新频率由 iOS 动态预算主导（高频查看的小组件通常约 **40–70 次/天**，折合每 **15–60 分钟**一次；长时间不被看到时会大幅降频）。
- **不要与 `update_interval` 混淆**：脚本或模块配置里的 `update_interval`（默认 `86400` 秒）仅控制**远端脚本文件的下载缓存有效期**，不触发小组件重渲。开发调试期可设为 `60`，正式发布建议留空使用默认或较大值。

### 5.3 `date` 节点行为

- `{ type: 'date', date: isoString, format }` 由系统自行推进显示，不需要重跑脚本。
- 注意：`format: 'relative'` 在 iOS 上会渲染成带实时跳秒的 `分:秒` 样式（类似计时器），不适合作为静态的「上次更新于 x 分钟前」文案；如只需显示更新时刻，优先使用 `format: 'time'` 或在脚本中格式化文本。

### 5.4 网络请求与超时控制

- 脚本默认超时时间为 **10 秒**（模块 YAML 中可配置 `timeout`，上限 600 秒，但小组件应尽量在 2–5 秒内完成）。
- **多目标请求必须并发**：使用 `Promise.all` / `Promise.allSettled`，严禁在循环里串行 `await`（单接口超时会拖垮整棵组件树）。
- **数据失败原则**：任何网络请求或 JSON 解析失败，界面对应字段必须回退为清晰的降级态（如灰色 `--` 或简短失败提示），**严禁编造假数值**。
- 如做多节点/多目标 HTTP 延迟探测，首包通常包含建连与握手开销；对同一 host 先发一次预热请求再测后续请求（`HEAD`），测得结果更接近真实连接延迟。

---

## 6. `generic` 一脚本两契约

同一个 `generic` 脚本在 Egern 中可能同时被**桌面小组件**和 **App 内信息面板（Panel）**调用：

- `purpose === 'widget'`（或未传入 `$input`）：返回 `{ type: 'widget', ... }` DSL 树。
- `purpose === 'panel'`：必须返回 `{ title, content }` 对象（给面板返回 widget 树会导致渲染失败）。

若脚本可能被挂到信息面板，在入口顶部判断 `typeof $input !== 'undefined' && $input && $input.purpose === 'panel'` 并分叉返回。

---

## 7. `ctx.storage` 持久化键值规范（强制）

Egern 的 `ctx.storage` 只有 `get` / `set` / `getJSON` / `setJSON` / `delete` 五个方法，且具有三个关键特性：
① **全 App 共享同一张平铺 KV 表**（跨脚本/跨模块可见）；② **没有 TTL、没有 `keys()` 遍历、没有 `clear()`**；③ **删除脚本或模块不会自动清理写入过的键**。

因此任何写入 `ctx.storage` 的脚本都应遵循以下 5 条规范，防止永久孤儿键与隐私泄漏：

1. **独占前缀**：所有键名统一格式 `<组件短名>_<数据族>`（如 `srvmon_history`），避免与其他脚本撞键。
2. **一族一键**：同一类缓存只占用**一个**键，多条记录放进值的 `m` 字典中：`{ v: 1, m: { [id]: { data, ts } } }`。**严禁**把动态 ID（如 IP、域名、日期）拼进键名，否则过期后无人再读会永久残留。
3. **键名不含版本号与敏感数据**：数据结构升级时改值里的 `v` 字段（读到旧版本直接丢弃并原地覆写），不要把键名改成 `_v2` 留下孤儿键；键名中不出现 IP / URL / SSID 等隐私信息。
4. **条目带 `ts` + 读时剪枝**：常量定义 TTL，每次读取时剔除过期条目并写回；若 `m` 已空则直接 `ctx.storage.delete(key)`。
5. **容量封顶**：对 `m` 或时序数组设上限（如最多保留最近 32 条），防止单键无界增长。

可复用剪枝封装写法：

```js
const KV_KEY = 'mywidget_cache';
const KV_VER = 1;
const KV_TTL = 24 * 3600 * 1000;
const KV_MAX = 24;

function kvLoad(storage) {
  try {
    const raw = storage.getJSON(KV_KEY);
    if (!raw || raw.v !== KV_VER || !raw.m || typeof raw.m !== 'object') return { v: KV_VER, m: {} };
    const now = Date.now();
    const clean = {};
    let dirty = false;
    for (const [k, item] of Object.entries(raw.m)) {
      if (item && Number.isFinite(item.ts) && now - item.ts <= KV_TTL) clean[k] = item;
      else dirty = true;
    }
    if (!Object.keys(clean).length) {
      if (dirty) storage.delete(KV_KEY);
      return { v: KV_VER, m: {} };
    }
    if (dirty) storage.setJSON(KV_KEY, { v: KV_VER, m: clean });
    return { v: KV_VER, m: clean };
  } catch {
    return { v: KV_VER, m: {} };
  }
}

function kvPut(storage, id, data) {
  try {
    const doc = kvLoad(storage);
    doc.m[id] = { data, ts: Date.now() };
    const entries = Object.entries(doc.m).sort((a, b) => b[1].ts - a[1].ts).slice(0, KV_MAX);
    storage.setJSON(KV_KEY, { v: KV_VER, m: Object.fromEntries(entries) });
  } catch {}
}
```

---

## 8. 模块 YAML 与 `env_schema` 打包规范

对外分发小组件时，推荐使用 **Egern 模块（`.yaml`）** 同时打包脚本、组件声明与可视化配置表单：

- **结构**：顶层可含 `name`、`description`、`env_schema`、`scriptings`（数组，含 `generic` 或 `schedule`）与 `widgets`（数组）。
- **`default_value` 只是 UI 占位符**：`env_schema` 中设置的 `default_value` 仅在界面输入框展示提示；如果用户未显式填写保存，该键**不会**出现在 `ctx.env` 中。脚本内必须自行读取并兜底默认值。
- **模块级 `env` 共享**：通过模块安装的同名组件实例共享同一份模块 `env` 配置；同一条 `widgets[]` 声明允许用户在桌面添加多个实例，**不要预先声明大量空槽位**（模块声明过的 widget 条目在画廊里无法单独删除，只能卸载重装模块）。
- **DNS 覆写注意**：模块支持 `real_ip_domains` 与 `dns.hosts`（与用户主配置深度合并），但 `dns.hosts` 对全设备对应域名生效，非必要不写硬编码 IP。

最小模块 YAML 结构参考：

```yaml
name: My Widget
description: Egern 小组件模块说明。

env_schema:
  TITLE:
    name: 卡片标题
    description: 显示在组件顶部的标题文案。
    default_value: My Widget
  THEME:
    name: 主题配色
    options: ["深色（默认）", "浅色"]

scriptings:
- generic:
    name: MyWidgetScript
    script_url: https://example.com/widgets/my-widget.js
    timeout: 15
    update_interval: 86400

widgets:
- name: My Widget
  script_name: MyWidgetScript
```
