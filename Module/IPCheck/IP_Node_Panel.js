// IP Check 所点节点版：点哪个策略组/节点，就看哪个的出口
// IP 信息 URL 填 http://ip-api.com/json/${ip}，Egern 把所点对象的出口 IP 填进 URL
// 本脚本从请求 URL 读出该 IP，再查 ip-api 全字段 + 本地 GeoIP 库互校
// 纯净度：IPPure 只认请求自己的出口；参数填策略组名，逐组实测，出口与所点 IP 一致才采用

const COUNTRY_ZH = {
  US: '美国', JP: '日本', HK: '香港', TW: '台湾', SG: '新加坡', KR: '韩国',
  GB: '英国', DE: '德国', FR: '法国', NL: '荷兰', CA: '加拿大', AU: '澳大利亚',
  CN: '中国', MO: '澳门', CH: '瑞士', SE: '瑞典', ES: '西班牙', IT: '意大利',
  IN: '印度', BR: '巴西', RU: '俄罗斯', TR: '土耳其', AE: '阿联酋', MY: '马来西亚',
  TH: '泰国', VN: '越南', PH: '菲律宾', ID: '印度尼西亚', NZ: '新西兰', PL: '波兰',
  FI: '芬兰', NO: '挪威', DK: '丹麦', IE: '爱尔兰', AT: '奥地利', BE: '比利时',
};

function flagOf(code) {
  if (!code || code === 'TW' || !/^[A-Z]{2}$/.test(code)) return '';
  return String.fromCodePoint(0x1F1E6 + code.charCodeAt(0) - 65, 0x1F1E6 + code.charCodeAt(1) - 65) + ' ';
}

function countryName(code, fallback) {
  if (code && COUNTRY_ZH[code]) return COUNTRY_ZH[code];
  try {
    const n = new Intl.DisplayNames(['zh-Hans'], { type: 'region' }).of(code);
    if (n && n !== code) return n;
  } catch (e) {}
  return fallback || code || '未知';
}

export default async function (ctx) {
  try {
    return await main(ctx);
  } catch (e) {
    return {
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: { '脚本异常': String((e && e.message) || e),
              '请求URL': String((ctx.request && ctx.request.url) || '(无)') },
    };
  }
}

async function main(ctx) {
  let ip = '';
  try {
    const m = String((ctx.request && ctx.request.url) || '').match(/(?:ip-api\.com\/json\/|ipwho\.is\/)([^/?#]+)/);
    if (m) ip = decodeURIComponent(m[1]);
  } catch (e) {}

  if (!ip || ip.includes('${')) {
    return {
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: { '当前所点': '没读到出口 IP\nIP 信息 URL 需显式填 http://ip-api.com/json/${ip}' },
    };
  }

  async function fetchInfo(target) {
    try {
      const fields = 'status,country,countryCode,regionName,city,zip,lat,lon,timezone,offset,isp,org,as,asname,reverse,mobile,proxy,hosting,query';
      const r = await ctx.http.get(
        'http://ip-api.com/json/' + encodeURIComponent(target) + '?lang=zh-CN&fields=' + fields,
        { policy: 'DIRECT', timeout: 6000 }
      );
      if (r && r.status === 200) return await r.json();
    } catch (e) {}
    return null;
  }

  function buildBody(target, info, local) {
    const body = {};
    body['IP地址'] = target;
    const code = (info && info.countryCode) || (local && local.country) || '';
    if (info && info.status === 'success') {
      const parts = [flagOf(code) + (info.country || countryName(code))];
      if (info.regionName && info.regionName !== info.country) parts.push(info.regionName);
      if (info.city && info.city !== info.regionName) parts.push(info.city);
      body['出口'] = parts.join(' · ');
      body['互联网服务提供商'] = info.org || info.isp || '未知';
      if (info.as) body['网络编号'] = info.as;
      const types = [];
      if (info.hosting) types.push('机房IP（云服务器）');
      if (info.proxy) types.push('代理IP（被标记为代理出口）');
      if (info.mobile) types.push('移动网络IP');
      body['IP类型'] = types.length ? types.join('、') : '普通IP（未被标记为代理或机房）';
    } else if (local && local.country) {
      body['出口'] = flagOf(local.country) + countryName(local.country);
      if (local.organization) body['互联网服务提供商'] = local.organization;
      if (local.asn) body['网络编号'] = 'AS' + local.asn;
    }
    if (info && info.countryCode && local && local.country) {
      body['地理判定'] = '在线库：' + countryName(info.countryCode, info.country)
        + ' / 本地库：' + countryName(local.country);
    }
    if (info && info.reverse) body['服务器域名'] = info.reverse;
    return body;
  }

  let info = await fetchInfo(ip);
  if (!info || info.status !== 'success') {
    try { info = await ctx.response.json(); } catch (e) {}
  }
  let local = null;
  try { local = ctx.lookupIP(ip); } catch (e) {}
  let body = buildBody(ip, info, local);

  const groups = String((ctx.env && ctx.env.GROUPS) || '')
    .split(/[,，、;；\n]+/).map((x) => x.trim()).filter(Boolean).slice(0, 8);
  if (groups.length) {
    const tiers = [[15,'优质'],[25,'良好'],[40,'普通'],[50,'低危'],[70,'中危'],[100,'高危']];
    const tierOf = (s) => (tiers.find(([max]) => s <= max) || [0,'高危'])[1];
    let matched = null;
    const measured = [];
    await Promise.all(groups.map(async (g) => {
      try {
        const r = await ctx.http.get('https://my.ippure.com/v1/info', { policy: g, timeout: 6000 });
        if (r && r.status === 200) {
          const d = await r.json();
          if (d && d.ip) {
            measured.push({ group: g, data: d });
            if (d.ip === ip && !matched) matched = { group: g, data: d };
          }
        }
      } catch (e) {}
    }));
    let tappedIsLocal = false;
    if (!matched && measured.length) {
      // 查直连出口：所点 IP 若与直连一致，说明 Egern 没测出所点出口、${ip} 回落了本地地址
      try {
        const dr = await ctx.http.get('https://my.ippure.com/v1/info', { policy: 'DIRECT', timeout: 6000 });
        if (dr && dr.status === 200) {
          const dd = await dr.json();
          if (dd && dd.ip === ip) tappedIsLocal = true;
        }
      } catch (e) {}
    }
    if (!matched && tappedIsLocal && measured.length) {
      // 所点 IP 是本地回落，面板主体无效。正确答案就在组实测里：
      // 按组分段显示各组出口的完整信息，不猜你点的是哪个
      const sections = {};
      sections['说明'] = '所点 IP（' + ip + '）是本地地址，Egern 未测出所点对象的出口，以下为各组实测';
      for (const m of measured) {
        const mInfo = await fetchInfo(m.data.ip);
        let mLocal = null;
        try { mLocal = ctx.lookupIP(m.data.ip); } catch (e) {}
        const sub = buildBody(m.data.ip, mInfo, mLocal);
        if (typeof m.data.fraudScore === 'number') {
          sub['纯净度'] = m.data.fraudScore + '（' + tierOf(m.data.fraudScore) + '）';
          sub['网络属性'] = (m.data.isResidential ? '住宅' : '机房')
            + ' · ' + (m.data.isBroadcast ? '广播' : '原生');
        }
        for (const [k, v] of Object.entries(sub)) {
          sections['「' + m.group + '」' + k] = v;
        }
      }
      body = sections;
      matched = measured[0];
    }
    if (tappedIsLocal && measured.length) {
      // 已按组分段显示，纯净度在各段内
    } else if (matched && typeof matched.data.fraudScore === 'number') {
      const score = matched.data.fraudScore;
      body['纯净度'] = score + '（' + tierOf(score) + '，经「' + matched.group + '」实测）';
      body['网络属性'] = (matched.data.isResidential ? '住宅' : '机房')
        + ' · ' + (matched.data.isBroadcast ? '广播' : '原生');
    } else if (measured.length) {
      body['纯净度'] = '未对上，所点 IP 与组实测出口不一致。组实测：' + measured.map((m) => {
        const s = m.data.fraudScore;
        const t = typeof s === 'number' ? '，纯净度 ' + s + '（' + tierOf(s) + '）' : '';
        return '「' + m.group + '」出口 ' + m.data.ip + t;
      }).join('；');
    } else {
      body['纯净度'] = '未测到（参数里的策略组请求 IPPure 失败）';
    }
  }

  const apiKey = String((ctx.env && ctx.env.API_KEY) || '').trim();
  if (apiKey) {
    const apiUrl = String((ctx.env && ctx.env.API_URL) || 'https://api.deepseek.com/chat/completions').trim();
    const model = String((ctx.env && ctx.env.MODEL) || 'deepseek-chat').trim();
    const facts = Object.entries(body).map(([k, v]) => k + '：' + v).join('\n');
    try {
      const r = await ctx.http.post(apiUrl, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + apiKey,
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          max_tokens: 500,
          ...(String((ctx.env && ctx.env.SEARCH) || '').includes('开启')
            ? { thinking: { type: 'disabled' }, tools: [{ type: 'deepseek_web_search' }] }
            : {}),
          messages: [
            { role: 'system', content: '你是网络出口解读助手。只根据用户给的事实，用通俗中文写3到4句解读：这个出口在哪、是什么类型；并根据IP类型、代理/托管标记、运营商和地理判定一致性，定性判断这个出口被网站风控（验证码、限制、封禁）的概率高低、适合什么用途。风控判断只给定性结论，禁止给出纯净度或风险分数。不要编造事实里没有的信息，不要用专业黑话。' },
            { role: 'user', content: facts },
          ],
        }),
        timeout: 100000,
      });
      const data = r ? await r.json() : null;
      const text = data && data.choices && data.choices[0] && data.choices[0].message
        && data.choices[0].message.content;
      body['AI解读'] = text ? String(text).trim()
        : '调用失败（HTTP ' + (r ? r.status : '无响应') + '），检查接口地址、Key 和模型名';
    } catch (e) {
      body['AI解读'] = '调用失败：' + String((e && e.message) || e);
    }
  }

  return {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body,
  };
}
