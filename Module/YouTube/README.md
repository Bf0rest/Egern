# YouTube 增强 + 双语字幕（Bf0rest 拼装）

自维护的 Egern 模块，非任何上游官方模块。文件：`YouTube-Enhance-DualSubs.yaml`

## 来源与拼法

| 部分 | 上游 | 拼法 |
| --- | --- | --- |
| 去广告 / 后台 / 画中画 / 4 倍速 / 自动画质 / 界面开关 | [gholts/surge](https://github.com/gholts/surge) `youtube-enhance.sgmodule`（基于 [Maasea/sgmodule](https://github.com/Maasea/sgmodule)，Apache-2.0） | scriptings 照 Surge 版逐条翻译；四个脚本原样入库在 `scripts/`，仅把裸 `$done()` / `$done(undefined)` 改成 `$done({})`——Surge 里裸 `$done()` 是放行，Egern 兼容层会中止请求（真机日志实证，log_event 首当其冲）。上游更新靠每周监控发现后重新同步 |
| 双语字幕 / 歌词 / 设置面板 | [DualSubs/YouTube](https://github.com/DualSubs/YouTube) 官方 Egern yaml v1.6.1（VirgilClyne） | scriptings 整组照搬官方，含 PreferencePanes 的 map_local 与 open_url；资源钉在 v1.6.1 |
| UDP REJECT 两条 | Egern 惯用写法 | Egern 没有 Surge 的 QUIC 开关，靠拒绝 googlevideo / youtubei 的 UDP 逼 App 走 TCP，MitM 才挂得上 |

**没有原生下载**：无 `nativeDownload` 参数、无 `offline/get_download_action` 条目。

默认值照上游：gholts 的 `block_shorts=false`、`block_vertical_live=false`，其余开关 true；DualSubs 参数照官方默认，唯 Type 默认 Translate（见真机测试清单注）。

参数说明统一用 `compat_arguments_schema`（结构化，Egern 参数界面直接渲染名称/说明/选项）；DualSubs 官方用的 `compat_arguments_desc` 是纯文本块，两者并存时谁优先未实测，为免显示打架只保留 schema，DualSubs 参数的说明文字照官方 desc 搬进 schema 的 description。

## 几个取舍

- **auto-hd 的启用条件**：Surge 版靠 `#!REQUIREMENT auto_hd==true` 才挂 videoplayback 脚本，Egern 无对应物，所以 scripting 常驻。已核对 gholts `request.js`：videoplayback 分支先读参数，`autoHd=false` 时直接跳过不读 body；initplayback 分支同样以 `autoHd!==false` 为条件。关掉开关只是多跑一次空脚本，无功能风险。
- **DualSubs 的 initplayback `oad` REJECT 规则保留**：只匹配带 `oad=` 参数的 initplayback（广告播放初始化），正常播放的 initplayback 不带这个参数，不会被误杀；被拒后 App 走正常播放路径。代价是这类请求到不了 gholts 的 ump/init 脚本，但它们本来就是广告流量，gholts 那边也不需要处理。风险点：如果 YouTube 哪天给正常播放也带上 `oad`，表现为起播失败或反复重试，届时删这条规则即可。
- **rewrites 只搬 gholts 的两条**（`www.youtube.com/pagead|pcs/` 回 404、`s.youtube.com/api/stats/ads` 回 200）。`ctier`、`stats/qoe`、`ptracking` 等埋点/画质类重写不加：自动画质已由 gholts 脚本处理，纯埋点拦了没收益还多 MitM 表面。
- **MitM 主机名**合并三方：dualsubs.github.io、www/m/tv/music/s.youtube.com、youtubei.googleapis.com、*.googlevideo.com；excludes 保留 `redirector*.googlevideo.com`。

## 冲突分析（未实测）

gholts 与 DualSubs 在以下接口同时挂了脚本，Egern 里同阶段多脚本的执行顺序与是否链式传递改动，未实测：

| 接口 | gholts 改什么 | DualSubs 改什么 | 风险 |
| --- | --- | --- | --- |
| `youtubei/v1/player` 响应（proto） | 去广告、开后台/画中画、倍速、自动画质相关字段 | 字幕轨合成、AutoCC | 两边都解 protobuf 再回写；若后跑的一方 schema 不完整、丢未知字段，先跑一方的改动可能被抹掉。表现为「去广告生效但双字幕没了」或反之 |
| `youtubei/v1/get_watch` 响应 | 同上（response 脚本覆盖） | 字幕轨 | 同上 |
| `youtubei/v1/browse` | 响应：删小游戏/商店/竖屏直播等 | 请求（proto）：为歌词/字幕预处理；响应仅 `subtype=Translate` 时翻歌词 | 阶段不同（请求 vs 响应），冲突概率低；歌词翻译响应与 gholts 的 browse 响应重叠，风险同 player |
| `player` 请求 | 无（只有 ad_break 请求） | 改请求参数要字幕轨 | 无重叠 |
| `initplayback` | ump 响应清理 + init 请求改画质参数 | `oad` 规则直接 REJECT | 见上，判断为无害 |
| `log_event` / `config` | key 脚本抓 onesie 密钥；log-event 请求删 hot-hash 头 | 无 | 无重叠 |

另外两组脚本都用持久化存储：gholts 用 `YouTubeConfig` / `YouTubeQuality` 键，DualSubs 用自己的键名，命名不撞。

合并前须把 yaml 里 7 条 `script_url` 从 `Module` 分支切到 `main`，否则删分支后脚本链接断。

## 真机测试清单

装模块、开 MitM 后，完全退出 YouTube 再打开，逐项确认：

- [ ] 首页/播放页无贴片与信息流广告
- [ ] 后台播放、画中画可用
- [ ] 倍速能拉到 4x
- [ ] 自动最高画质（auto_hd 开/关各试一次，关时不报错）
- [ ] 双语字幕：自动显示、上下位置；Type 默认 Translate（App 端带 `tlang` 的官方翻译字幕请求会返回 429「加载字幕时错误」，Translate 走翻译器不碰 YouTube 原生翻译；DualSubs v1.6.0 起声称修复了 tlang 请求返回 529 的问题，Official 可作对照试一次）
- [ ] 设置面板能打开（open_url → dualsubs.github.io/preferences），改完配置生效
- [ ] block_shorts 打开后 Shorts 入口消失，关掉恢复
- [ ] 上传入口、小游戏、商店、AI 入口按开关隐藏
- [ ] YouTube Music 歌词翻译
- [ ] 起播速度无明显变慢、无反复缓冲（initplayback 相关规则的影响）
- [ ] 模块详情里条数对得上：rules 3、rewrites 2、map_locals 1、scriptings 20（防静默丢弃）
