// Gemini 错误原因通知（Egern http_response 脚本）
//
// 原理：Gemini App 只显示“不支持”之类的笼统提示，不说原因。
// 原因在后端 robinfrontend-pa.googleapis.com 的错误响应体里，例如
// "This service is not yet available in your location CN." 加错误码 1060。
// 本脚本拦截 robinfrontend 所有 $rpc 请求的非 200 响应
//（GetNotebookUser、ListConversations、GetUserPreferences 等），
// 解压后提取判定地区、错误码和服务器原话，发通知说明原因。
//
// 能识别的：
//   地区不支持（location XX / 1060，状态码可能是 400 也可能是 500，
//   同一个 BardStatusException 在不同请求上会以不同状态码出现）
//   401 / 403 登录失效或权限被拒
//   429 请求太频繁或额度受限
//   5xx Google 服务器错误
//   其他非 200：带状态码和服务器原话片段通知
// 识别不了的：
//   “Sending when back online”这类离线提示是 App 在请求根本没通
//   （节点不通、超时、DNS/TLS 失败）时自己显示的，服务器没有返回
//   任何响应，响应脚本无从拦截。那种情况看 Egern 连接记录里
//   robinfrontend-pa.googleapis.com 那条是超时还是被拒。
//
// 只读响应状态、响应体和 URL 里的方法名，不读请求头、不碰账号信息。
// 响应体原样返回，不影响 App 本身的行为。
//
// 配套模块：gemini-region-alert.yaml
// env 可选：COOLDOWN_MINUTES 通知冷却分钟数，默认 10
//（App 启动时多条请求会同时报错，同类错误只通知一次）
//
// 通知聚合：启动时 ListBots 这类次要请求可能先报一个笼统的 500，
// 紧接着主请求才报明确的 1060 地区错误。两条都立刻通知会互相矛盾，
// 所以笼统的 5xx / 依赖失败先压住不发，等 15 秒看有没有更明确的
// 错误出现：有明确错误就把压住的丢弃，只通知明确的；15 秒内没有，
// 下一条 robin 请求进来时再把压住的补发。地区错误出现后 2 分钟内
// 的笼统 5xx 直接丢弃，不再补发。

const STATE_KEY = 'gemini-region-alert:state';
const PENDING_HOLD_MS = 15000;
const REGION_SUPPRESS_MS = 120000;

function loadState(ctx) {
  let state = null;
  try { state = ctx.storage.getJSON(STATE_KEY); } catch (e) {}
  if (!state || typeof state !== 'object') {
    state = { lastKey: null, lastAt: 0, lastRegionAt: 0, pending: null };
  }
  return state;
}

function saveState(ctx, state) {
  try { ctx.storage.setJSON(STATE_KEY, state); } catch (e) {}
}

// 压住的笼统错误超过等待时间、且期间没有地区错误，就补发
function flushPending(ctx, state, now) {
  const pending = state.pending;
  if (!pending) return;
  if (state.lastRegionAt > pending.at) {
    state.pending = null;
    return;
  }
  if (now - pending.at < PENDING_HOLD_MS) return;
  state.pending = null;
  state.lastKey = pending.key;
  state.lastAt = now;
  try {
    ctx.notify({
      title: pending.title,
      body: pending.body + '\n（等了 15 秒没有更明确的错误，这条先报给你）',
    });
  } catch (e) {}
}

export default async function (ctx) {
  if (!ctx.response) return;
  const status = ctx.response.status;
  const url = (ctx.request && ctx.request.url) || '';
  if (!url.includes('robinfrontend-pa.googleapis.com')) return;

  const now = Date.now();
  const state = loadState(ctx);

  // 正常响应不读 body，只借这次机会把压住的笼统错误补发出去
  if (status >= 200 && status < 300) {
    flushPending(ctx, state, now);
    saveState(ctx, state);
    return;
  }

  let bytes;
  try {
    bytes = new Uint8Array(await ctx.response.arrayBuffer());
  } catch (e) {
    return;
  }

  // 响应体是 gzip 压缩的 protobuf，先解压再找明文
  let data = bytes;
  const encoding = (ctx.response.headers.get('content-encoding') || '').toLowerCase();
  if (encoding.includes('gzip') && bytes.length) {
    try {
      const out = await ctx.compress.gunzip(bytes);
      if (out && out.length) data = out;
    } catch (e) {}
  }
  const text = data.length ? new TextDecoder('utf-8', { fatal: false }).decode(data) : '';

  const locMatch = text.match(/location ([A-Z]{2})\b/);
  const codeMatch = text.match(/[(（](\d{4})[)）]/) || text.match(/\b(1060)\b/);
  // 地区判定不看状态码：GetNotebookUser 等返回 400，
  // GetUserPreferences 同一个 1060 可能以 500 出现，响应体说了算
  const isRegionError =
    !!locMatch ||
    text.includes('1060') ||
    text.includes('尚未在你所在的地区推出') ||
    /not (yet )?(available|supported) in your (location|country)/i.test(text);

  // 从 protobuf 里捞一段可读的服务器原话，优先带关键词的
  function serverSnippet() {
    const runs = text.match(/[\x20-\x7e]{12,}/g) || [];
    const useful = runs.filter((s) =>
      /error|exception|not |permission|denied|available|supported|quota|limit|unauthenticated|invalid/i.test(s)
    );
    let pick = (useful[0] || runs[0] || '').trim();
    // protobuf 长度字节偶尔是可打印字符，会粘在原话开头，如 "dcom.google..."
    const comIdx = pick.indexOf('com.google.');
    if (comIdx > 0 && comIdx <= 2) pick = pick.slice(comIdx);
    return pick.length > 160 ? pick.slice(0, 160) + '…' : pick;
  }

  const method = url.split('/').pop().split('?')[0] || 'RobinService';
  const location = locMatch ? locMatch[1] : null;
  const code = codeMatch ? codeMatch[1] : null;

  let title, reason, dedupeKey;
  if (isRegionError) {
    title = `Gemini 不支持：出口被判 ${location || '未知地区'}（${code || '1060'}）`;
    reason =
      `服务器原话：This service is not yet available in your location ${location || '?'}.` +
      `\n当前 AI 节点的出口被 Google 判定为 ${location || '不支持的地区'}，换一个节点再打开 Gemini。` +
      `具体是哪个节点看 Egern 连接记录里 robinfrontend-pa.googleapis.com 那条。`;
    dedupeKey = `region:${location || '?'}`;
  } else if (status === 401 || status === 403) {
    title = `Gemini 登录或权限被拒（${status}）`;
    reason = '服务器拒绝了这次请求的身份，可能是登录失效或账号权限问题，重新登录 Gemini 试试。';
    dedupeKey = `auth:${status}`;
  } else if (status === 429) {
    title = 'Gemini 请求受限（429）';
    reason = '服务器说请求太频繁或额度受限，等一会儿再试，或换节点排除共享出口被限流。';
    dedupeKey = 'rate-limit';
  } else if (text.includes('Dependency RPC failed')) {
    title = `Gemini 后端依赖调用失败（${status}）`;
    reason =
      '服务器内部依赖服务调用失败，单看这条定不了是不是地区问题。' +
      '如果同时有 1060 地区通知，以那个为准；没有就重试一次，或换节点对比。';
    dedupeKey = `dependency:${status}`;
  } else if (status >= 500) {
    title = `Gemini 服务器错误（${status}）`;
    reason = 'Google 后端返回服务器错误，稍后再试；如果反复出现，换节点对比排除出口问题。';
    dedupeKey = `server:${status}`;
  } else {
    title = `Gemini 请求失败（${status}${code ? ' / ' + code : ''}）`;
    reason = '服务器返回了非预期的错误状态，原因见下面的服务器原话。';
    dedupeKey = `other:${status}:${code || ''}`;
  }

  const snippet = isRegionError ? '' : serverSnippet();
  const cooldownMs = (parseFloat((ctx.env && ctx.env.COOLDOWN_MINUTES) || '10') || 10) * 60000;
  const body =
    `${reason}\n触发请求：${method}，状态码 ${status}` +
    (snippet ? `\n服务器原话：${snippet}` : '');

  // 笼统的 5xx / 依赖失败：先压住，等更明确的错误
  const isVague = !isRegionError && status >= 500;
  if (isVague) {
    if (now - (state.lastRegionAt || 0) < REGION_SUPPRESS_MS) {
      // 刚报过地区错误，这条笼统 500 是同一件事的余波，丢弃
      state.pending = null;
    } else if (!state.pending || state.pending.key !== dedupeKey) {
      // 先把之前压住且已到期的补发，再压住这条
      flushPending(ctx, state, now);
      state.pending = { key: dedupeKey, title, body, at: now };
    }
    saveState(ctx, state);
    return { body: bytes };
  }

  // 明确错误（地区 / 登录 / 限流 / 其他 4xx）：丢弃压住的笼统错误，立刻通知
  state.pending = null;
  if (isRegionError) state.lastRegionAt = now;
  const shouldNotify =
    state.lastKey !== dedupeKey || now - (state.lastAt || 0) > cooldownMs;
  if (shouldNotify) {
    state.lastKey = dedupeKey;
    state.lastAt = now;
    try { ctx.notify({ title, body }); } catch (e) {}
  }
  saveState(ctx, state);

  // 原样返回响应体，App 该怎么报错还怎么报错
  return { body: bytes };
}
