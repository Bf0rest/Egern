// Gemini 地区不支持原因通知（Egern http_response 脚本）
//
// 原理：Gemini App 只显示“不支持”，不说原因。原因在后端
// robinfrontend-pa.googleapis.com 的错误响应体里：
// "This service is not yet available in your location CN."
// 本脚本只盯地区判定的原话：拦截 robinfrontend 的 $rpc 错误响应，
// 解压后匹配到地区不支持的说法就发通知，告诉你出口被判成了哪个地区。
// 已知两种说法：
//   主服务："This service is not yet available in your location CN."（1060）
//   Notebook："Service not available in your region (CN)."（1160，
//   藏在 Dependency RPC failed 的堆栈里，App 只显示“无法连接到
//   Gemini Notebook，请稍后重试”）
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

  const patterns = [
    {
      regex: /This service is not yet available in your location ([A-Z]{2})\./,
      code: '1060',
      phrase: (loc) =>
        `This service is not yet available in your location ${loc}.`,
    },
    {
      regex: /Service not available in your region \(([A-Z]{2})\)/,
      code: '1160',
      phrase: (loc) => `Service not available in your region (${loc}).`,
    },
  ];
  let matched = null;
  for (const pattern of patterns) {
    const m = text.match(pattern.regex);
    if (m) {
      matched = { location: m[1], code: pattern.code, phrase: pattern.phrase(m[1]) };
      break;
    }
  }
  if (!matched) return { body: bytes };

  const location = matched.location;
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
        title: `Gemini 不支持：出口被判 ${location}（${matched.code}）`,
        body: `服务器原话：${matched.phrase}`,
      });
    } catch (e) {}
  }

  // 原样返回响应体，App 该怎么报错还怎么报错
  return { body: bytes };
}
