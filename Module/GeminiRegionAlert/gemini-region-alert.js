// Gemini 地区不支持原因通知（Egern http_response 脚本）
//
// 原理：Gemini App 只显示“不支持”，不说原因。原因在后端
// robinfrontend-pa.googleapis.com 的错误响应体里：
// "This service is not yet available in your location CN."
// 本脚本只盯这一句：拦截 robinfrontend 的 $rpc 错误响应，
// 解压后匹配到这句就发通知，告诉你出口被判成了哪个地区。
// 其他错误一律不通知——探索阶段确认过，启动时的 500、403
// 都是这句地区判定的连带结果，单独报只会添乱。
//
// 只读响应状态、响应体和 URL 里的方法名，不读请求头、不碰账号信息。
// 响应体原样返回，不影响 App 本身的行为。
//
// 配套模块：gemini-region-alert.yaml
// env 可选：COOLDOWN_SECONDS 通知冷却秒数，默认 60
//（启动时多条请求会同时报同一句，只通知一次）

export default async function (ctx) {
  if (!ctx.response || ctx.response.status < 400) return;

  const url = (ctx.request && ctx.request.url) || '';
  if (!url.includes('robinfrontend-pa.googleapis.com')) return;

  let bytes;
  try {
    bytes = new Uint8Array(await ctx.response.arrayBuffer());
  } catch (e) {
    return;
  }
  if (!bytes.length) return { body: bytes };

  // 响应体是 gzip 压缩的 protobuf，先解压再找那句话
  let data = bytes;
  const encoding = (ctx.response.headers.get('content-encoding') || '').toLowerCase();
  if (encoding.includes('gzip')) {
    try {
      const out = await ctx.compress.gunzip(bytes);
      if (out && out.length) data = out;
    } catch (e) {}
  }
  const text = new TextDecoder('utf-8', { fatal: false }).decode(data);

  const match = text.match(
    /This service is not yet available in your location ([A-Z]{2})\./
  );
  if (!match) return { body: bytes };

  const location = match[1];
  const method = url.split('/').pop().split('?')[0] || 'RobinService';
  const now = Date.now();
  const cooldownMs =
    (parseFloat((ctx.env && ctx.env.COOLDOWN_SECONDS) || '60') || 60) * 1000;

  let last = null;
  try { last = ctx.storage.getJSON('gemini-region-alert:last'); } catch (e) {}
  const shouldNotify =
    !last || last.location !== location || now - (last.at || 0) > cooldownMs;

  try {
    ctx.storage.setJSON('gemini-region-alert:last', { at: now, location, method });
  } catch (e) {}

  if (shouldNotify) {
    try {
      ctx.notify({
        title: `Gemini 不支持：出口被判 ${location}（1060）`,
        body:
          `服务器原话：This service is not yet available in your location ${location}.\n` +
          `当前 AI 节点的出口被 Google 判定为 ${location}，换一个节点再打开 Gemini。` +
          `具体是哪个节点看 Egern 连接记录里 robinfrontend-pa.googleapis.com 那条。\n` +
          `触发请求：${method}，状态码 ${ctx.response.status}`,
      });
    } catch (e) {}
  }

  // 原样返回响应体，App 该怎么报错还怎么报错
  return { body: bytes };
}
