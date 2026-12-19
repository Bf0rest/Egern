# YouTube 增强（Bf0rest）

自维护的 Egern 模块，非上游官方模块。文件：`YouTube-Enhance-DualSubs.yaml`（文件名沿用初版拼装时的名字，模块链接不变；内容已只剩增强部分）

双语字幕不在本模块内，单独装 [DualSubs 官方 Egern 模块](https://github.com/DualSubs/YouTube/releases/latest/download/DualSubs.YouTube.yaml)（VirgilClyne），更新走官方。2026-12-19 决定拆开：初版曾把 DualSubs v1.6.1 整组拼进来，真机验证去广告与双字幕可共存；拆开后少一个维护面，本模块只盯 gholts / Maasea。

注意：官方 DualSubs 的 Type 默认 Official，App 端带 `tlang` 的官方翻译字幕请求会返回 429「加载字幕时错误」，装完把 Type 改成 Translate（走翻译器，不碰 YouTube 原生翻译）。目标语言在播放器「字幕 → 自动翻译」里选一次即可，之后沿用上次选择。

## 来源

| 部分 | 上游 | 做法 |
| --- | --- | --- |
| 去广告 / 后台 / 画中画 / 4 倍速 / 自动画质 / 界面开关 | [gholts/surge](https://github.com/gholts/surge) `youtube-enhance.sgmodule`（基于 [Maasea/sgmodule](https://github.com/Maasea/sgmodule)，Apache-2.0） | scriptings 照 Surge 版逐条翻译；四个脚本原样入库在 `scripts/`，仅把裸 `$done()` / `$done(undefined)` 改成 `$done({})`——Surge 里裸 `$done()` 是放行，Egern 兼容层会中止请求（2026-12-19 真机日志实证，log_event 首当其冲；补丁后日志消失、功能有效）。上游更新靠每周监控发现后重新同步并重打补丁 |
| UDP REJECT 两条 | Egern 惯用写法 | Egern 没有 Surge 的 QUIC 开关，靠拒绝 googlevideo / youtubei 的 UDP 逼 App 走 TCP，MitM 才挂得上 |

**没有原生下载**：无 `nativeDownload` 参数、无 `offline/get_download_action` 条目。

默认值照上游：`block_shorts=false`、`block_vertical_live=false`，其余开关 true。参数说明用 `compat_arguments_schema`。

## 几个取舍

- **auto-hd 的启用条件**：Surge 版靠 `#!REQUIREMENT auto_hd==true` 才挂 videoplayback 脚本，Egern 无对应物，所以 scripting 常驻。已核对 gholts `request.js`：videoplayback 分支先读参数，`autoHd=false` 时直接跳过不读 body；initplayback 分支同样以 `autoHd!==false` 为条件。关掉开关只是多跑一次空脚本，无功能风险。
- **rewrites 只搬 gholts 的两条**（`www.youtube.com/pagead|pcs/` 回 404、`s.youtube.com/api/stats/ads` 回 200）。`ctier`、`stats/qoe`、`ptracking` 等埋点/画质类重写不加：自动画质已由 gholts 脚本处理，纯埋点拦了没收益还多 MitM 表面；timedtext 的 `tlang` 重定向不加，字幕交给 DualSubs。
- **MitM 主机名**只剩本模块需要的四个：www.youtube.com、s.youtube.com、youtubei.googleapis.com、*.googlevideo.com；excludes 保留 `redirector*.googlevideo.com`。字幕相关主机名由 DualSubs 官方模块自己带。

## 与 DualSubs 共存

两边在 `youtubei/v1/player`、`get_watch`、`browse` 响应上都挂了脚本，都解 protobuf 再回写。拼装版真机实测去广告与双字幕同时有效（2026-12-19）。拆成两个模块后，脚本执行顺序由模块列表顺序决定，不再是模块内写死的先后；若出现「去广告生效但双字幕没了」或反之，先调两个模块的顺序再看。

持久化存储键名不撞：gholts 用 `YouTubeConfig` / `YouTubeQuality`，DualSubs 用自己的键名。

合并前须把 yaml 里 7 条 `script_url` 从 `Module` 分支切到 `main`，否则删分支后脚本链接断。

## 真机测试清单

装模块、开 MitM 后，完全退出 YouTube 再打开，逐项确认：

- [ ] 首页/播放页无贴片与信息流广告
- [ ] 后台播放、画中画可用
- [ ] 倍速能拉到 4x
- [ ] 自动最高画质（auto_hd 开/关各试一次，关时不报错）
- [ ] block_shorts 打开后 Shorts 入口消失，关掉恢复
- [ ] 上传入口、小游戏、商店、AI 入口按开关隐藏
- [ ] 起播速度无明显变慢、无反复缓冲
- [ ] 模块详情里条数对得上：rules 2、rewrites 2、scriptings 7（防静默丢弃）
- [ ] 与官方 DualSubs 同时启用时双字幕正常（Type=Translate）

## 上游监控

上游基线（Maasea / gholts 两仓 HEAD 与关键文件 blob SHA，2026-12-19 记录；DualSubs 已拆出、不再监控）。gholts 脚本入库带 `$done({})` 补丁，上游改脚本时重新下载、重打补丁、更新头注释 SHA；改 hook 匹配、参数名或 argument 格式时同步改 yaml。
