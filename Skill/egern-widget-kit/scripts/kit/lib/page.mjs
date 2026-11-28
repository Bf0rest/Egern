import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { overlayJs } from './overlay.mjs';

export function minScaleJs() {
  return `(function () {
  function fit() {
    var els = [].slice.call(document.querySelectorAll('[data-eg-minscale]'));
    els.forEach(function (el) {
      var min = parseFloat(el.getAttribute('data-eg-minscale')) || 1;
      if (!(min > 0 && min < 1)) return;
      var wg = el.closest('.widget');
      if (!wg) return;
      var cs = getComputedStyle(wg);
      var pr = parseFloat(cs.paddingRight) || 0;
      var pl = parseFloat(cs.paddingLeft) || 0;
      var wr = wg.getBoundingClientRect();
      var right = wr.right - pr;
      var left = wr.left + pl;
      var base = parseFloat(el.getAttribute('data-eg-base') || '');
      if (!(base > 0)) {
        base = parseFloat(getComputedStyle(el).fontSize);
        if (!base) return;
        el.setAttribute('data-eg-base', String(base));
      }
      el.style.fontSize = base + 'px';
      var scale = 1;
      var guard = 0;
      function over() {
        var r = el.getBoundingClientRect();
        return Math.max(r.right - right, left - r.left);
      }
      while (over() > 0.5 && scale > min + 0.001 && guard++ < 80) {
        scale = Math.max(min, scale - 0.02);
        el.style.fontSize = (base * scale).toFixed(2) + 'px';
      }
    });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener('load', fit);
  setTimeout(fit, 300);
})();`;
}

export function layerToggles() {
  return `(function () {
  var KEY = 'egwl.layers.v1';
  var DEF = { pad: true, lines: false, spacer: false, box: false, img: false };
  var LAYERS = [['pad', 'padding'], ['lines', '文字行盒'], ['spacer', 'spacer'], ['box', '容器框'], ['img', '图片框']];
  var css = [
    '.wl-off-pad .pm,.wl-off-pad .pm-line,.wl-off-pad .pm-tag{display:none !important}',
    '.wl-on-lines .widget [data-eg="text"],.wl-on-lines .widget [data-eg="date"]{outline:1px dashed rgba(147,197,253,.85);outline-offset:-1px}',
    '.wl-on-spacer .widget [data-eg="spacer"]{background:repeating-linear-gradient(45deg,rgba(96,165,250,.22) 0 5px,rgba(96,165,250,0) 5px 11px);outline:1px dashed rgba(96,165,250,.45)}',
    '.wl-on-box .widget [data-eg="stack"]{outline:1px dotted rgba(148,163,184,.5);outline-offset:-1px}',
    '.wl-on-img .widget [data-eg="image"]{outline:1px dashed rgba(52,211,153,.75);outline-offset:-1px}',
    '#eg-layers{position:fixed;right:12px;top:12px;z-index:9999;font:11px/1.5 Inter,-apple-system,sans-serif;',
    'background:rgba(11,12,14,.92);border:1px solid #334155;border-radius:8px;padding:7px 9px;color:#CBD5E1;',
    'display:flex;flex-direction:column;gap:2px;user-select:none}',
    '#eg-layers b{color:#93C5FD;font-weight:600;font-size:10.5px;letter-spacing:.04em}',
    '#eg-layers label{display:flex;align-items:center;gap:5px;cursor:pointer;white-space:nowrap}',
    '#eg-layers input{margin:0;accent-color:#60A5FA}'
  ].join('\\n');
  function apply(state) {
    var c = document.body.classList;
    c.toggle('wl-off-pad', !state.pad);
    c.toggle('wl-on-lines', !!state.lines);
    c.toggle('wl-on-spacer', !!state.spacer);
    c.toggle('wl-on-box', !!state.box);
    c.toggle('wl-on-img', !!state.img);
  }
  function boot() {
    var st = DEF;
    try { var raw = localStorage.getItem(KEY); if (raw) st = Object.assign({}, DEF, JSON.parse(raw)); } catch (e) {}
    var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    var box = document.createElement('div'); box.id = 'eg-layers';
    var head = document.createElement('b'); head.textContent = '图层'; box.appendChild(head);
    LAYERS.forEach(function (pair) {
      var lab = document.createElement('label');
      var cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = !!st[pair[0]];
      cb.addEventListener('change', function () {
        st[pair[0]] = cb.checked;
        try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
        apply(st);
      });
      lab.appendChild(cb); lab.appendChild(document.createTextNode(pair[1]));
      box.appendChild(lab);
    });
    document.body.appendChild(box);
    apply(st);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();`;
}

export function withOverlay(html) {
  if (html.indexOf('eg-bar') >= 0) return html;
  if (html.indexOf('</body>') < 0) return html;
  return html.replace('</body>', () => `<script>\n${minScaleJs()}\n${overlayJs()}\n${layerToggles()}\n</script>\n</body>`);
}

export function writePage(out, html) {
  mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  writeFileSync(out, withOverlay(withPaddingAuto(html)));
  return out;
}

export function frame(html, padding) {
  const p = (padding && typeof padding === 'object' && !Array.isArray(padding)) ? padding.padding : padding;
  return `<div class="egcard">${html}${paddingMarks(p)}</div>`;
}

const PAD_CSS = `
  .egcard { position:relative; display:inline-block; }
  .egcard .pm { z-index:6; }
  .egcard .pm-tag { z-index:7; }
`;

function withPaddingAuto(html) {
  let out = html;
  if (out.indexOf('eg-card-css') < 0) {
    const css = `<style data-eg="eg-card-css">${paddingMarkCss()}${PAD_CSS}</style>`;
    out = out.indexOf('</head>') >= 0 ? out.replace('</head>', css + '</head>') : css + out;
  }
  const force = `<script data-eg="pad-on">(function(){try{
    if(!document.querySelector('.egcard .pm')) return;
    var k='egwl.layers.v1', s={};
    try{s=JSON.parse(localStorage.getItem(k)||'{}')}catch(e){}
    s.pad=true; localStorage.setItem(k, JSON.stringify(s));
    document.body.classList.remove('wl-off-pad');
    var cb=document.querySelector('#eg-layers input'); if(cb) cb.checked=true;
  }catch(e){}})();</script>`;
  return out.indexOf('</body>') >= 0 ? out.replace('</body>', force + '</body>') : out + force;
}

export function paddingMarkCss() {
  return `
  .pm { position:absolute; pointer-events:none;
        background:repeating-linear-gradient(45deg,
          rgba(251,191,36,.38) 0 5px, rgba(251,191,36,0) 5px 11px); }
  .pm-t { left:0; right:0; top:0; }
  .pm-b { left:0; right:0; bottom:0; }
  .pm-l { left:0; }
  .pm-r { right:0; }
  .pm-line { position:absolute; border:1px dashed rgba(251,191,36,.45); border-radius:2px;
             pointer-events:none; }
  .pm-tag { position:absolute; left:5px; pointer-events:none; font-size:8.5px; line-height:11px;
            color:#FCD34D; background:rgba(5,6,7,.62); padding:0 3px; border-radius:3px;
            white-space:nowrap; }
`;
}

export function paddingMarks(padding) {
  const p = typeof padding === 'number'
    ? [padding, padding, padding, padding]
    : (Array.isArray(padding) && padding.length === 2
      ? [padding[0], padding[1], padding[0], padding[1]]
      : padding);
  if (!Array.isArray(p) || p.length !== 4) return '';
  const [t, r, b, l] = p;
  if (!t && !r && !b && !l) return '';
  const same = t === r && r === b && b === l;
  const tag = same ? `padding ${t}` : `padding ${t}/${r}/${b}/${l}`;
  return `<div class="pm pm-t" style="height:${t}px"></div>`
    + `<div class="pm pm-b" style="height:${b}px"></div>`
    + `<div class="pm pm-l" style="top:${t}px;bottom:${b}px;width:${l}px"></div>`
    + `<div class="pm pm-r" style="top:${t}px;bottom:${b}px;width:${r}px"></div>`
    + `<div class="pm-line" style="top:${t - 1}px;right:${r - 1}px;bottom:${b - 1}px;left:${l - 1}px"></div>`
    + (t >= 12 ? `<div class="pm-tag" style="top:${Math.max(0, (t - 11) / 2)}px">${tag}</div>` : '');
}
