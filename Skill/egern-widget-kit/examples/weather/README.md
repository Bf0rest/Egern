# 天气示例（最小类目）

与具体业务解耦的最小公开 API 示例，用于验证 `inspect` / `draft` / 读数浮层在常规外部接口下的完整流程。

```bash
# 体检（静态）
node scripts/kit/inspect.mjs examples/weather/weather.js

# 出稿（模拟 ctx：所有请求返回空占位 ⇒ 走"取数失败"降级分支）
node scripts/kit/draft.mjs examples/weather/weather.js --family systemMedium --env CITY=Shanghai --out weather.html

# 传入真实响应样本查看结构
node scripts/kit/draft.mjs examples/weather/weather.js --family systemMedium --mock sample.json --out weather-mock.html
```

注意：`--mock` 会把所有 `json()` 请求都返回同一份样本，而本示例调用两个不同端点（geocoding + forecast）；如需分端点模拟，可基于 `scripts/kit/lib/load.mjs` 的 `genericCtx` 编写轻量适配脚本。
