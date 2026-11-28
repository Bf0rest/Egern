# 通用 7 档开发骨架（Starter Template）

可直接复制起步的 Egern 小组件完整模板，覆盖：

- 官方全部 7 档 `widgetFamily`（主屏 `systemSmall` / `systemMedium` / `systemLarge` / `systemExtraLarge` + 锁屏 `accessoryCircular` / `accessoryRectangular` / `accessoryInline`）
- `generic` 双契约（自动识别 `$input.purpose === 'panel'`）
- 规范化的 `ctx.storage` 单键剪枝封装（独占前缀 + `{ v, m }` + TTL + 容量封顶）
- 严格遵循 4pt 栅格、1.20× 高度预算与锁屏无底色单色规范
- 配套的 `module.yaml` 表单与 `mock.json` 样本

## 本地命令示例（在 kit 根目录执行）

```bash
# 1. 动态体检（正常数据态）
node scripts/kit/inspect.mjs examples/starter/widget.js --run --family systemLarge --mock examples/starter/mock.json

# 2. 出稿：主屏中号 / 大号（有数据态）
node scripts/kit/draft.mjs examples/starter/widget.js --family systemMedium --mock examples/starter/mock.json --out starter-md.html
node scripts/kit/draft.mjs examples/starter/widget.js --family systemLarge --mock examples/starter/mock.json --out starter-lg.html

# 3. 出稿：降级失败态（不传 --mock，验证灰 -- 与问号图标）
node scripts/kit/draft.mjs examples/starter/widget.js --family systemMedium --out starter-fallback.html

# 4. 出稿：锁屏矩形（160×72pt 单色层次）
node scripts/kit/draft.mjs examples/starter/widget.js --family accessoryRectangular --mock examples/starter/mock.json --out starter-rect.html
```
