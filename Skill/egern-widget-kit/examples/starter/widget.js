// ENV 参数说明（模块 env_schema 的 default_value 仅作 UI 占位，脚本内必须自行兜底）
// TITLE    : 卡片标题（默认 Service Status）
// ENDPOINT : 状态 JSON 接口地址（默认 https://status.example.com/api/summary.json）
// THEME    : 深色 / 浅色（默认 深色）
// STYLE    : 默认 / 透明（透明模式不绘制背景渐变）
// REFRESH  : 下次建议刷新分钟数（0 = 不设，最小生效下界 5）

const KV_KEY = 'starter_status';
const KV_VER = 1;
const KV_TTL = 24 * 3600 * 1000;
const KV_MAX = 24;

function kvLoad(storage) {
  try {
    const raw = storage.getJSON(KV_KEY);
    if (!raw || raw.v !== KV_VER || !raw.m || typeof raw.m !== 'object') return { v: KV_VER, m: {} };
    const now = Date.now();
    const clean = {};
    let dirty = false;
    for (const [k, item] of Object.entries(raw.m)) {
      if (item && Number.isFinite(item.ts) && now - item.ts <= KV_TTL) clean[k] = item;
      else dirty = true;
    }
    const keys = Object.keys(clean);
    if (!keys.length) {
      if (dirty) storage.delete(KV_KEY);
      return { v: KV_VER, m: {} };
    }
    if (dirty) storage.setJSON(KV_KEY, { v: KV_VER, m: clean });
    return { v: KV_VER, m: clean };
  } catch {
    return { v: KV_VER, m: {} };
  }
}

function kvPut(storage, id, data) {
  try {
    const doc = kvLoad(storage);
    doc.m[id] = { data, ts: Date.now() };
    const entries = Object.entries(doc.m).sort((a, b) => b[1].ts - a[1].ts).slice(0, KV_MAX);
    storage.setJSON(KV_KEY, { v: KV_VER, m: Object.fromEntries(entries) });
  } catch {}
}

function barSvg(points, w, h, fill) {
  const n = 12;
  const arr = Array.isArray(points) ? points.slice(-n) : [];
  const vals = arr.filter((v) => Number.isFinite(v) && v >= 0);
  const max = Math.max(100, ...vals);
  const gap = 6;
  const bw = Math.max(4, Math.floor((w - gap * (n - 1)) / n));
  const usedW = bw * n + gap * (n - 1);
  const x0 = Math.floor((w - usedW) / 2);
  const rects = [];
  for (let i = 0; i < n; i++) {
    const idx = i - (n - arr.length);
    const v = idx >= 0 ? arr[idx] : null;
    const x = x0 + i * (bw + gap);
    if (Number.isFinite(v) && v >= 0) {
      const bh = Math.max(6, Math.round((Math.min(v, max) / max) * (h - 4)));
      rects.push(`<rect x="${x}" y="${h - bh}" width="${bw}" height="${bh}" rx="3" fill="${fill}"/>`);
    } else {
      rects.push(`<rect x="${x}" y="${h - 6}" width="${bw}" height="6" rx="3" fill="${fill}" fill-opacity="0.18"/>`);
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${rects.join('')}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

export default async function (ctx) {
  const env = (ctx && ctx.env) || {};
  const title = (env.TITLE || '').trim() || 'Service Status';
  const endpoint = (env.ENDPOINT || '').trim() || 'https://status.example.com/api/summary.json';
  const light = String(env.THEME || '').includes('浅');
  const glass = String(env.STYLE || '').includes('透');
  const refreshMin = parseInt(env.REFRESH, 10) || 0;
  const fam = (ctx && ctx.widgetFamily) || 'systemMedium';

  let data = null;
  let errMsg = '';
  try {
    const r = await ctx.http.get(endpoint);
    const j = await r.json();
    if (!j || typeof j !== 'object' || j.uptime == null) throw new Error('响应缺少 uptime');
    data = j;
    if (ctx.storage) kvPut(ctx.storage, 'last', { uptime: j.uptime, latencyMs: j.latencyMs });
  } catch (e) {
    errMsg = String((e && e.message) || e).slice(0, 32);
  }

  const dead = !data;
  const uptimeText = dead ? '--' : `${Number(data.uptime).toFixed(2)}%`;
  const latencyText = dead || !Number.isFinite(data.latencyMs) ? '--' : `${Math.round(data.latencyMs)} ms`;
  const regionText = dead || !data.region ? '--' : String(data.region);
  const statusText = dead ? '取数失败' : String(data.status || 'Operational');
  const series = dead ? [] : (Array.isArray(data.series) ? data.series : []);

  if (typeof $input !== 'undefined' && $input && $input.purpose === 'panel') {
    return {
      title,
      content: dead ? `状态：取数失败（${errMsg || '无数据'}）` : `可用率：${uptimeText}\n延迟：${latencyText}\n区域：${regionText}`
    };
  }

  const C = light
    ? {
        bg: ['#F8FAFC', '#EEF2F6'],
        fg: '#0F172A',
        sub: '#475569',
        muted: '#64748B',
        ok: '#059669',
        bar: '#0071E3',
        dead: '#64748B'
      }
    : {
        bg: ['#0C0D0F', '#141619'],
        fg: '#F8FAFC',
        sub: '#CBD5E1',
        muted: '#64748B',
        ok: '#34D399',
        bar: '#34D399',
        dead: '#64748B'
      };

  const accent = dead ? C.dead : C.ok;
  const iconName = dead ? 'questionmark.circle.fill' : 'checkmark.circle.fill';
  const refreshAfter = refreshMin >= 5 ? new Date(Date.now() + refreshMin * 60000).toISOString() : undefined;

  const txt = (s, o) => Object.assign({ type: 'text', text: String(s), font: { size: 12 }, textColor: C.fg }, o || {});
  const kvRow = (k, v) => ({
    type: 'stack',
    direction: 'row',
    alignItems: 'center',
    children: [
      txt(k, { font: { size: 12 }, textColor: C.muted }),
      { type: 'spacer' },
      txt(v, { font: { size: 12, weight: 'medium' }, textColor: C.sub, textAlign: 'right', maxLines: 1, minScale: 0.75 })
    ]
  });

  if (fam === 'accessoryInline') {
    return {
      type: 'widget',
      refreshAfter,
      children: [
        {
          type: 'stack',
          direction: 'row',
          alignItems: 'center',
          gap: 4,
          children: [
            { type: 'image', src: `sf-symbol:${iconName}`, width: 12, height: 12 },
            txt(`${title} ${uptimeText}`, { font: { size: 12, weight: 'semibold' }, maxLines: 1, minScale: 0.7 })
          ]
        }
      ]
    };
  }

  if (fam === 'accessoryCircular') {
    return {
      type: 'widget',
      padding: 4,
      refreshAfter,
      children: [
        { type: 'spacer' },
        {
          type: 'stack',
          direction: 'row',
          alignItems: 'center',
          children: [
            { type: 'spacer' },
            { type: 'image', src: `sf-symbol:${iconName}`, width: 24, height: 24 },
            { type: 'spacer' }
          ]
        },
        {
          type: 'stack',
          direction: 'row',
          alignItems: 'center',
          children: [
            { type: 'spacer' },
            txt(dead ? '--' : `${Math.round(Number(data.uptime))}%`, { font: { size: 12, weight: 'bold' }, maxLines: 1, minScale: 0.7 }),
            { type: 'spacer' }
          ]
        },
        { type: 'spacer' }
      ]
    };
  }

  if (fam === 'accessoryRectangular') {
    return {
      type: 'widget',
      padding: [4, 8, 4, 8],
      gap: 2,
      refreshAfter,
      children: [
        txt(title, { font: { size: 12, weight: 'semibold' }, opacity: 0.72, maxLines: 1, minScale: 0.75 }),
        txt(uptimeText, { font: { size: 16, weight: 'bold' }, opacity: 1, maxLines: 1, minScale: 0.75 }),
        txt(`${statusText} · ${latencyText}`, { font: { size: 10 }, opacity: 0.5, maxLines: 1, minScale: 0.7 })
      ]
    };
  }

  const rootBg = glass ? {} : {
    backgroundGradient: {
      type: 'linear',
      colors: C.bg,
      startPoint: { x: 0.5, y: 0 },
      endPoint: { x: 0.5, y: 1 }
    }
  };

  const headRow = (size) => ({
    type: 'stack',
    direction: 'row',
    alignItems: 'center',
    gap: 6,
    children: [
      { type: 'image', src: `sf-symbol:${iconName}`, width: size, height: size, color: accent },
      txt(title, { font: { size, weight: 'semibold' }, maxLines: 1, minScale: 0.75 }),
      { type: 'spacer' },
      txt(statusText, { font: { size: 10, weight: 'medium' }, textColor: accent, maxLines: 1 })
    ]
  });

  const footRow = () => ({
    type: 'stack',
    direction: 'row',
    alignItems: 'center',
    gap: 4,
    children: [
      txt(dead ? (errMsg || '暂无可用响应') : regionText, { font: { size: 10 }, textColor: C.muted, maxLines: 1, minScale: 0.75 }),
      { type: 'spacer' },
      { type: 'date', date: new Date().toISOString(), format: 'time', font: { size: 10 }, textColor: C.muted }
    ]
  });

  if (fam === 'systemSmall') {
    return Object.assign({
      type: 'widget',
      padding: 12,
      gap: 4,
      refreshAfter,
      children: [
        {
          type: 'stack',
          direction: 'row',
          alignItems: 'center',
          gap: 4,
          children: [
            { type: 'image', src: `sf-symbol:${iconName}`, width: 12, height: 12, color: accent },
            txt(title, { font: { size: 12, weight: 'semibold' }, maxLines: 1, minScale: 0.7 })
          ]
        },
        txt(uptimeText, { font: { size: 32, weight: 'bold' }, textColor: accent, maxLines: 1, minScale: 0.65 }),
        txt(`${statusText} · ${latencyText}`, { font: { size: 10 }, textColor: C.sub, maxLines: 1, minScale: 0.7 }),
        { type: 'spacer' },
        footRow()
      ]
    }, rootBg);
  }

  if (fam === 'systemMedium') {
    return Object.assign({
      type: 'widget',
      padding: 12,
      gap: 8,
      refreshAfter,
      children: [
        headRow(12),
        {
          type: 'stack',
          direction: 'row',
          alignItems: 'center',
          gap: 8,
          children: [
            txt(uptimeText, { font: { size: 24, weight: 'bold' }, textColor: accent, maxLines: 1, minScale: 0.75 }),
            { type: 'spacer' },
            txt(latencyText, { font: { size: 12, weight: 'medium' }, textColor: C.sub })
          ]
        },
        {
          type: 'stack',
          direction: 'row',
          alignItems: 'center',
          children: [
            { type: 'image', src: barSvg(series, 324, 44, dead ? C.dead : C.bar), height: 44, flex: 1, resizeMode: 'contain' }
          ]
        },
        { type: 'spacer' },
        footRow()
      ]
    }, rootBg);
  }

  const isXl = fam === 'systemExtraLarge';
  const chartW = isXl ? 688 : 324;
  const chartH = isXl ? 96 : 96;
  const heroSize = isXl ? 36 : 32;

  return Object.assign({
    type: 'widget',
    padding: 12,
    gap: 12,
    refreshAfter,
    children: [
      headRow(16),
      txt(uptimeText, { font: { size: heroSize, weight: 'bold' }, textColor: accent, maxLines: 1, minScale: 0.7 }),
      kvRow('当前状态', statusText),
      kvRow('响应延迟', latencyText),
      kvRow('服务区域', regionText),
      { type: 'spacer' },
      {
        type: 'stack',
        direction: 'row',
        alignItems: 'center',
        children: [
          { type: 'image', src: barSvg(series, chartW, chartH, dead ? C.dead : C.bar), height: chartH, flex: 1, resizeMode: 'contain' }
        ]
      },
      footRow()
    ]
  }, rootBg);
}
