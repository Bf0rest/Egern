// Gemini 地区不支持原因通知（Egern http_response 脚本）
//
// 原理：Gemini App 只显示“不支持”，不说原因。原因在后端
// robinfrontend-pa.googleapis.com 的 400 响应体里，形如
// "This service is not yet available in your location CN." 加错误码 1060。
// 本脚本拦截这类响应，解压后把判定地区提取出来发通知。
//
// 只读响应状态、响应体和 URL 里的方法名，不读请求头、不碰账号信息。
// 响应体原样返回，不影响 App 本身的行为。
//
// 配套模块：gemini-region-alert.yaml
// env 可选：COOLDOWN_MINUTES 通知冷却分钟数，默认 10
//（App 启动时 GetNotebookUser 和 ListConversations 会同时报 400，只通知一次）

export default async function (ctx) {
  if (!ctx.response || ctx.response.status !== 400) return;

  const url = (ctx.request && ctx.request.url) || '';
  if (!url.includes('robinfrontend-pa.googleapis.com')) return;

  let bytes;
  try {
    bytes = new Uint8Array(await ctx.response.arrayBuffer());
  } catch (e) {
    return;
  }
  if (!bytes.length) return { body: bytes };

  // 响应体是 gzip 压缩的 protobuf，先解压再找明文
  let data = bytes;
  const encoding = (ctx.response.headers.get('content-encoding') || '').toLowerCase();
  if (encoding.includes('gzip')) {
    try {
      const out = await ctx.compress.gunzip(bytes);
      if (out && out.length) data = out;
    } catch (e) {}
  }

  const text = new TextDecoder('utf-8', { fatal: false }).decode(data);

  const locMatch = text.match(/location ([A-Z]{2})\b/);
  const codeMatch = text.match(/[(（](\d{4})[)）]/) || text.match(/\b(1060)\b/);
  const isRegionError =
    !!locMatch ||
    text.includes('1060') ||
    text.includes('尚未在你所在的地区推出') ||
    /not (yet )?(available|supported) in your (location|country)/i.test(text);

  if (!isRegionError) return { body: bytes };

  const location = locMatch ? locMatch[1] : '未知';
  const code = codeMatch ? codeMatch[1] : '1060';
  const method = url.split('/').pop().split('?')[0] || 'RobinService';
  const now = Date.now();
  const cooldownMs = (parseFloat((ctx.env && ctx.env.COOLDOWN_MINUTES) || '10') || 10) * 60000;

  // 冷却期内同一地区只通知一次，避免启动时两条 400 连发两条通知
  let last = null;
  try { last = ctx.storage.getJSON('gemini-region-alert:last'); } catch (e) {}
  const shouldNotify = !last || last.location !== location || now - (last.at || 0) > cooldownMs;

  try {
    ctx.storage.setJSON('gemini-region-alert:last', { at: now, location, code, method });
  } catch (e) {}

  if (shouldNotify) {
    const serverText =
      location !== '未知'
        ? `This service is not yet available in your location ${location}.`
        : 'Gemini 尚未在你所在的地区推出。';
    try {
      ctx.notify({
        title: `Gemini 不支持：出口被判 ${location}（${code}）`,
        body:
          `服务器原话：${serverText}\n` +
          `触发请求：${method}\n` +
          `当前 AI 节点的出口被 Google 判定为 ${location}，换一个节点再打开 Gemini。` +
          `具体是哪个节点看 Egern 连接记录里 robinfrontend-pa.googleapis.com 那条。`,
      });
    } catch (e) {}
  }

  // 原样返回响应体，App 该怎么报错还怎么报错
  return { body: bytes };
}
