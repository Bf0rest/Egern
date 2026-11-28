# egern-widget-spec

<p>
  <a href="README.md">简体中文</a> | <strong>English</strong>
</p>

> **Pure Knowledge & Specification AI Skill for Egern iOS Widgets (Markdown-only, zero scripts, zero runtime dependencies).**

---

## Overview

`egern-widget-spec` is a pure specification AI Skill for building **Egern iOS Widgets** across all 7 official families (`systemSmall`, `systemMedium`, `systemLarge`, `systemExtraLarge`, `accessoryCircular`, `accessoryRectangular`, `accessoryInline`). It helps both developers and AI assistants avoid undocumented render crashes, layout default traps, WidgetKit refresh misconceptions, and height overflow.

The entire package consists strictly of Markdown documents with **no Node.js, CLI tools, or local runtime requirements**, making it suited for:

- **Chat-based AI assistants without local terminal access**;
- Workflows that only need verified rules and specifications before testing directly on a real iOS device.

## Included Specifications (`references/`)

1. **[dsl-and-runtime.md](references/dsl-and-runtime.md)**: Capability boundaries, fatal enum blacklist (`alignItems: 'baseline'`, `resizeMode: 'fill'`), layout differences, SVG `<pattern>`/`<mask>` limits, WidgetKit pull-snapshot refresh budgets, `ctx.storage` pruning snippet, and `.yaml` module / `env_schema` rules.
2. **[layout-and-sizing.md](references/layout-and-sizing.md)**: Apple HIG per-screen canvas table, 4pt grid, verified `1.20×` line-box model, height budget formulas, Lock Screen monochrome hierarchy, and corner-radius clearance rules.
3. **[official-facts.md](references/official-facts.md)**: Verifiable Egern official documentation index and complete Apple HIG device dimension tables.
4. **[support-matrix.md](references/support-matrix.md)**: Complete reference of supported elements, property whitelist, default values, font scales, and `ctx` fields.

## Choosing Between `egern-widget-spec` and `egern-widget-kit`

Both Skills share the same core specification source. **Install only one** — installing both may cause overlapping trigger activation:

| Skill | Footprint & Requirements | Best For |
|---|---|---|
| **`egern-widget-spec` (this package)** | Pure Markdown specification, zero scripts or runtime dependencies | Chat-based AI assistants without local shell access, or workflows testing directly on a real iOS device |
| **[egern-widget-kit](../egern-widget-kit/README.en.md)** | Full spec + zero-dependency Node.js ≥ 18 CLI for linting & 1:1 HTML drafting | Coding agents with local terminal access, or workflows needing offline DSL checks and visual measurement |

## Installation

- **AI Agents with local skill directories**: Copy the entire `egern-widget-spec/` folder (preserving `SKILL.md` and `references/`) into your agent's skill directory and restart the session:
  - **Antigravity**: `~/.gemini/antigravity/skills/egern-widget-spec/` (or workspace `.agents/skills/egern-widget-spec/`)
  - **Claude Code**: `~/.claude/skills/egern-widget-spec/`
  - **Cursor / Codex / other `SKILL.md`-compatible agents**: place under your agent's `skills/egern-widget-spec/` folder
- **Chat-based AI assistants without local directories**: Attach or provide `SKILL.md` and `references/*.md` directly as knowledge context.

## License

MIT — see [LICENSE](LICENSE).
