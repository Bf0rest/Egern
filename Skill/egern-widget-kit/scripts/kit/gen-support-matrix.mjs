#!/usr/bin/env node
import {
  ELEMENT_TYPES, FONT_SIZE, WEIGHTS, STACK_DIRECTION_DEFAULT, STACK_ALIGN_DEFAULT,
  DEFAULT_TEXT_COLOR, GAP_DEFAULT, DATE_FORMATS, DATE_FORMAT_DEFAULT,
  IMAGE_RESIZE_MODES, IMAGE_DEFAULT_FIT, MAX_SVG_BYTES, WIDGET_ROOT_ALIGN, FACTS
} from './lib/nodes.mjs';
import { OFFICIAL_PROPS } from './lib/inspect.mjs';

const out = [];
out.push('# 支持矩阵（自动生成，勿手改）');
out.push('');
out.push('> 由 `scripts/kit/gen-support-matrix.mjs` 从 `lib/nodes.mjs` 与 `lib/inspect.mjs` 生成。');
out.push('> 出处：<https://egernapp.com/docs/configuration/widgets>（元素与属性）、`/docs/javascript-api`（ctx）。');
out.push('');
out.push('## 元素类型');
out.push('');
out.push('| `type` | 稿页能否渲染 |');
out.push('|---|---|');
for (const t of ELEMENT_TYPES) out.push(`| \`${t}\` | ${t === 'date' ? '能（文案按当前时刻模拟，加 ≈ 前缀）' : '能'} |`);
out.push('');
out.push('## 属性白名单');
out.push('');
out.push('不在下表里的属性 = Egern 不认，写了也没用（`inspect` 会把它们标成「疑似无效属性」）。');
out.push('');
out.push('`' + [...OFFICIAL_PROPS].sort().join('`, `') + '`');
out.push('');
out.push('## 默认值（官方口径）');
out.push('');
out.push('| 项 | 默认 | 出处 |');
out.push('|---|---|---|');
out.push(`| \`stack.direction\` | \`${STACK_DIRECTION_DEFAULT}\` | W#stack |`);
out.push(`| \`stack.alignItems\` | \`${STACK_ALIGN_DEFAULT}\` | W#stack |`);
out.push(`| \`gap\` | ${GAP_DEFAULT} | W#common-properties |`);
out.push(`| \`text.textColor\` | 系统主色（稿页用 \`${DEFAULT_TEXT_COLOR}\` 表达） | W#text |`);
out.push(`| \`font\` 整个省略 | \`body\` = ${FONT_SIZE.body}pt | W#font |`);
out.push(`| \`image.resizeMode\` | \`contain\` | W#image |`);
out.push(`| \`date.format\` | \`${DATE_FORMAT_DEFAULT}\`（可选 ${DATE_FORMATS.join(' / ')}） | W#date |`);
out.push(`| widget 根 cross 轴 | \`${WIDGET_ROOT_ALIGN}\`（含裸 spacer 的行会被撑宽） | W#widget-root-container |`);
out.push('');
out.push('## 字号与字重');
out.push('');
out.push('语义字号 → 默认点值：' + Object.entries(FONT_SIZE).map(([k, v]) => `\`${k}\`=${v}`).join('，'));
out.push('');
out.push('`weight`：' + Object.keys(WEIGHTS).map((k) => `\`${k}\``).join(' / '));
out.push('');
out.push('## 图片');
out.push('');
out.push(`- \`src\` 三种：\`sf-symbol:<name>\` / \`data:<mime>;base64,…\` / 内联或 base64 的 \`data:image/svg+xml,…\``);
out.push(`- \`resizeMode\`：${IMAGE_RESIZE_MODES.map((m) => `\`${m}\``).join(' / ')}（默认 \`${IMAGE_DEFAULT_FIT}\`）`);
out.push(`- 内联 SVG 上限 **${MAX_SVG_BYTES / 1024} KB**，超了回退占位图标`);
out.push('');
out.push('## ctx 字段全表');
out.push('');
out.push('`' + FACTS.ctxFields.join('`, `') + '`');
out.push('');
out.push('**没有** `appearance` / `colorScheme` —— 脚本侧拿不到系统深浅。');
out.push('');
out.push('## 配置默认值');
out.push('');
out.push(`- env 优先级：${FACTS.envPriority}`);
out.push(`- \`update_interval\` 默认 ${FACTS.updateIntervalDefault} 秒；\`timeout\` 默认 ${FACTS.timeoutDefault} 秒（上限 600）；\`max_size\` 默认 ${FACTS.maxSizeDefault} 字节`);
console.log(out.join('\n'));
