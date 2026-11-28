# 支持矩阵（自动生成，勿手改）

> 由 `scripts/kit/gen-support-matrix.mjs` 从 `lib/nodes.mjs` 与 `lib/inspect.mjs` 生成。
> 出处：<https://egernapp.com/docs/configuration/widgets>（元素与属性）、`/docs/javascript-api`（ctx）。

## 元素类型

| `type` | 稿页能否渲染 |
|---|---|
| `widget` | 能 |
| `stack` | 能 |
| `text` | 能 |
| `image` | 能 |
| `spacer` | 能 |
| `date` | 能（文案按当前时刻模拟，加 ≈ 前缀） |

## 属性白名单

不在下表里的属性 = Egern 不认，写了也没用（`inspect` 会把它们标成「疑似无效属性」）。

`alignItems`, `backgroundColor`, `backgroundGradient`, `backgroundImage`, `borderColor`, `borderRadius`, `borderWidth`, `children`, `color`, `colors`, `dark`, `date`, `direction`, `endPoint`, `family`, `flex`, `font`, `format`, `gap`, `height`, `length`, `light`, `maxLines`, `minScale`, `opacity`, `padding`, `refreshAfter`, `resizable`, `resizeMode`, `shadowColor`, `shadowOffset`, `shadowRadius`, `size`, `src`, `startPoint`, `stops`, `text`, `textAlign`, `textColor`, `type`, `url`, `weight`, `width`, `x`, `y`

## 默认值（官方口径）

| 项 | 默认 | 出处 |
|---|---|---|
| `stack.direction` | `row` | W#stack |
| `stack.alignItems` | `center` | W#stack |
| `gap` | 0 | W#common-properties |
| `text.textColor` | 系统主色（稿页用 `var(--sys-label, #FFFFFF)` 表达） | W#text |
| `font` 整个省略 | `body` = 17pt | W#font |
| `image.resizeMode` | `contain` | W#image |
| `date.format` | `date`（可选 date / time / relative / offset / timer） | W#date |
| widget 根 cross 轴 | `flex-start`（含裸 spacer 的行会被撑宽） | W#widget-root-container |

## 字号与字重

语义字号 → 默认点值：`largeTitle`=34，`title`=28，`title2`=22，`title3`=20，`headline`=17，`body`=17，`callout`=16，`subheadline`=15，`footnote`=13，`caption1`=12，`caption2`=11

`weight`：`ultraLight` / `thin` / `light` / `regular` / `medium` / `semibold` / `bold` / `heavy` / `black`

## 图片

- `src` 三种：`sf-symbol:<name>` / `data:<mime>;base64,…` / 内联或 base64 的 `data:image/svg+xml,…`
- `resizeMode`：`contain` / `cover`（默认 `contain`）
- 内联 SVG 上限 **512 KB**，超了回退占位图标

## ctx 字段全表

`script`, `env`, `app`, `device`, `cron`, `widgetFamily`, `request`, `response`, `http`, `storage`, `notify`, `lookupIP`, `compress`, `ssh`, `respond`, `abort`

**没有** `appearance` / `colorScheme` —— 脚本侧拿不到系统深浅。

## 配置默认值

- env 优先级：Module > Widget > Script
- `update_interval` 默认 86400 秒；`timeout` 默认 10 秒（上限 600）；`max_size` 默认 1048576 字节
