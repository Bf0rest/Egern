#!/usr/bin/env node
import { render, takeIssues } from './lib/render.mjs';
import { check as baselineCheck } from './lib/baseline.mjs';
import { load, genericCtx } from './lib/load.mjs';
import { staticReport, treeReport, widgetTreeCheck } from './lib/inspect.mjs';
import { writePage } from './lib/page.mjs';
import { FACTS } from './lib/nodes.mjs';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const kitRoot = fileURLToPath(new URL('../..', import.meta.url));

let bad = 0, warn = 0;
const ok = (name, cond, detail) => {
  if (!cond) bad++;
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  → ' + detail : ''}`);
};
const note = (name, detail) => { warn++; console.log(`  WARN  ${name}  → ${detail}`); };

console.log('① 渲染分支（官方默认值）');
const one = (tree) => { const h = render(tree, 'w-md'); takeIssues(); return h; };

ok('stack 省略 direction ⇒ row', /flex-direction:row/.test(one({ type: 'widget', children: [{ type: 'stack', children: [] }] })));
ok('text 省略 textColor ⇒ 系统主色变量', /color:var\(--sys-label/.test(one({ type: 'widget', children: [{ type: 'text', text: 'x' }] })));
ok('text 默认行高 ⇒ 1.20', /line-height:1\.20/.test(one({ type: 'widget', children: [{ type: 'text', text: 'x' }] })));
ok('image 省略 resizeMode ⇒ contain', /object-fit:contain/.test(one({ type: 'widget', children: [{ type: 'image', src: 'data:,x' }] })));
ok('image 显式 resizeMode:cover 生效', /object-fit:cover/.test(one({ type: 'widget', children: [{ type: 'image', src: 'data:,x', resizeMode: 'cover' }] })));
ok('date 节点渲染出模拟文案（≈ 前缀）', /≈/.test(one({ type: 'widget', children: [{ type: 'date', date: new Date().toISOString(), format: 'relative' }] })));
ok('未知节点画占位而不是消失', /unsupported: /.test(one({ type: 'widget', children: [{ type: 'progress' }] })));
ok('根容器 align-items:flex-start', /align-items:flex-start/.test(one({ type: 'widget', children: [] })));
ok('根下含裸 spacer 的行补 align-self:stretch',
  /align-self:stretch/.test(one({ type: 'widget', children: [{ type: 'stack', direction: 'row', children: [{ type: 'text', text: 'a' }, { type: 'spacer' }] }] })));
ok('渐变 stops 生效', /%/.test(one({ type: 'widget', backgroundGradient: { type: 'linear', colors: ['#000000', '#FFFFFF'], stops: [0, 1] }, children: [] })));
ok('backgroundImage 优先于渐变', /background-image:url\(/.test(one({ type: 'widget', backgroundImage: 'data:image/svg+xml,<svg/>', backgroundGradient: { colors: ['#000000', '#FFFFFF'] }, children: [] })));
ok('自适应色按一侧落色', /color:#FFFFFF/.test(one({ type: 'widget', children: [{ type: 'text', text: 'x', textColor: { light: '#000000', dark: '#FFFFFF' } }] })));
ok('borderRadius:"auto" ⇒ inherit', /border-radius:inherit/.test(one({ type: 'widget', children: [{ type: 'stack', borderRadius: 'auto', children: [] }] })));
ok('shadow* ⇒ box-shadow', /box-shadow:1px 2px 4px #000000/.test(one({ type: 'widget', children: [{ type: 'stack', shadowRadius: 4, shadowOffset: { x: 1, y: 2 }, shadowColor: '#000000', children: [] }] })));
ok('shadowRadius 省略 ⇒ 不画阴影', !/box-shadow/.test(one({ type: 'widget', children: [{ type: 'stack', shadowColor: '#000000', children: [] }] })));
ok('非官方字号键 ⇒ 落 body 默认', /font-size:17px/.test(one({ type: 'widget', children: [{ type: 'text', text: 'x', font: { size: 'title1' } }] })));
note('一条与真机不同的已知行为（`references/official-facts.md` 那张差异表的 12 行）',
  '给 text 写 width/height 稿页会生效（官方只对 stack/image）；minScale 已按比例近似实现（只保证不溢出）');

console.log('\n② 基座（画布/圆角事实源）');
const bc = baselineCheck();
ok('每条值都有来源、无 assumed', bc.problems.length === 0, bc.problems.join('; ') || 'ok');
if (bc.deltas.length) note('台账里有"实测 vs 官方"的已知偏差（按设计只作校验）', bc.deltas.join('; '));
else console.log('  PASS  实测与官方无超差');

console.log('\n③ 接入 / 体检 / 出稿（examples/weather）');
const example = fileURLToPath(new URL('../../examples/weather/weather.js', import.meta.url));
const { fn, code } = await load(example);
const stat = staticReport(code);
ok('load 拿到 export default 函数', typeof fn === 'function');
ok('静态体检发现两个端点', stat.endpoints.length === 2, stat.endpoints.join(' '));
const { ctx } = genericCtx({ family: 'systemMedium', env: { CITY: 'Shanghai' } });
const tree = await fn(ctx);
const dyn = treeReport(tree);
ok('模拟 ctx 能跑出树（走"取数失败"分支，不崩）', !!tree && Object.keys(dyn.types).length > 0, Object.entries(dyn.types).map(([k, v]) => k + '×' + v).join(' '));
ok('树里没有未支持节点', dyn.unsupported.length === 0, dyn.unsupported.join(',') || 'ok');
const out = path.join(mkdtempSync(path.join(tmpdir(), 'egern-kit-')), 'selfcheck.html');
writePage(out, `<!DOCTYPE html><html><body><div class="widget w-md">${render(tree, 'w-md')}</div></body></html>`);
const html = readFileSync(out, 'utf8');
ok('出稿带读数浮层（writePage 幂等注入）', html.includes('eg-bar'));
ok('出稿带图层开关（padding / 行盒 / spacer / 容器 / 图片 可逐个显隐）', html.includes('eg-layers'));

console.log('\n④ 边界（模拟面 / family / 致命枚举检查）');
const { ctx: c2 } = genericCtx({ mock: { a: 1 } });
const METHODS = ['get', 'post', 'put', 'delete', 'head', 'options', 'patch'];
ok('模拟 ctx 有官方 7 个 http 方法', METHODS.every((m) => typeof c2.http[m] === 'function'),
  METHODS.filter((m) => typeof c2.http[m] !== 'function').join(',') || 'ok');
const resp = await c2.http.post('https://x/y', { body: '1' });
ok('post 也能拿到 --mock 的样本（不再掉进 catch）', (await resp.json()).a === 1);
ok('ctx.ssh 抛的是"模拟层未实现"而不是 TypeError',
  await c2.ssh.connect().then(() => false, (e) => /模拟 ctx 没有实现/.test(e.message)));
ok('ctx 面按官方表补齐（device/app/notify/lookupIP/compress）',
  !!(c2.device && c2.device.wifi && c2.app && typeof c2.notify === 'function'
     && typeof c2.lookupIP === 'function' && c2.compress && typeof c2.compress.gzip === 'function'));

const pitTree = treeReport({
  type: 'widget',
  borderWidth: 2,
  children: [
    { type: 'stack', alignItems: 'baseline', children: [{ type: 'text', text: 'a', width: 40 }] },
    { type: 'image', src: 'data:image/svg+xml,<svg><pattern id="p"/></svg>#bad', resizeMode: 'fill' }
  ]
});
ok('treeReport 能检出 6 类真机高危/失效项', pitTree.pitfalls.length === 6, `${pitTree.pitfalls.length} 项`);

const { execFileSync } = await import('node:child_process');
const draftCli = fileURLToPath(new URL('./draft.mjs', import.meta.url));
const rcOf = (args) => {
  try { execFileSync(process.execPath, [draftCli, ...args], { stdio: 'pipe' }); return 0; }
  catch (e) { return e.status; }
};
ok('锁屏三档都能出稿（exit 0）',
  ['accessoryRectangular', 'accessoryCircular', 'accessoryInline']
    .every((f) => rcOf([example, '--family', f, '--out', path.join(tmpdir(), `kit-${f}.html`)]) === 0));
{
  const p = path.join(tmpdir(), 'kit-lock-shape.html');
  let h = '';
  try { execFileSync(process.execPath, [draftCli, example, '--family', 'accessoryRectangular', '--out', p], { stdio: 'pipe' }); h = readFileSync(p, 'utf8'); } catch (e) { h = ''; }
  ok('锁屏稿按 HIG 槽位画布（矩形 160×72）+ 半透明辅助底',
    /width:160px;height:72px/.test(h) && /background:rgba\(0,0,0,\.45\)/.test(h));
}
ok('拼错的 family 报错（→ exit 2）', rcOf([example, '--family', 'medium']) === 2);
ok('四档主屏都能出稿（exit 0）',
  ['systemSmall', 'systemMedium', 'systemLarge', 'systemExtraLarge']
    .every((f) => rcOf([example, '--family', f, '--out', path.join(tmpdir(), `kit-${f}.html`)]) === 0));
{
  const p = path.join(tmpdir(), 'kit-screen.html');
  let h = '';
  try { execFileSync(process.execPath, [draftCli, example, '--family', 'systemMedium', '--screen', '430', '--out', p], { stdio: 'pipe' }); h = readFileSync(p, 'utf8'); } catch (e) { h = ''; }
  ok('稿页带「屏宽档」下拉（同一棵树换画布），没有多余的组件尺寸下拉',
    /id="eg-scr"/.test(h) && /const SIZES = \{/.test(h) && !/id="eg-fam"/.test(h));
  ok('--screen 430 ⇒ 中件画布 364×170（官方表值，不做比例缩放）', /w-md\{width:364px;height:170px\}/.test(h));
}
ok('--screen 拼错 → exit 2', rcOf([example, '--family', 'systemMedium', '--screen', '999']) === 2);
{
  const p = path.join(tmpdir(), 'kit-size-rules.html');
  let h = '';
  try { execFileSync(process.execPath, [draftCli, example, '--family', 'systemLarge', '--out', p], { stdio: 'pipe' }); h = readFileSync(p, 'utf8'); } catch (e) { h = ''; }
  const rules = h.match(/\.widget\.w-[a-z]+\{[^}]*\}/g) || [];
  ok('稿页每个档位的画布都写死宽高（缺规则会退化成一列按内容撑开的盒子）',
    rules.length >= 7 && rules.every((r) => /width:\d/.test(r) && /height:\d/.test(r)),
    rules.length + ' 条规则');
}
ok('官方表里没有锁屏组件的屏宽档（320）出锁屏稿 → exit 2',
  rcOf([example, '--family', 'accessoryRectangular', '--screen', '320']) === 2);

console.log('\n⑤ 通用 7 档模板与对外纯净度');
const starterJs = fileURLToPath(new URL('../../examples/starter/widget.js', import.meta.url));
const starterMockPath = fileURLToPath(new URL('../../examples/starter/mock.json', import.meta.url));
const starterYamlPath = fileURLToPath(new URL('../../examples/starter/module.yaml', import.meta.url));
const starterMock = JSON.parse(readFileSync(starterMockPath, 'utf8'));
const starterLoaded = await load(starterJs);

let starterClean = true;
const starterProblems = [];
for (const fam of FACTS.widgetFamilies) {
  for (const [label, mock] of [['mock', starterMock], ['fallback', null]]) {
    const { ctx: sc } = genericCtx({ family: fam, mock });
    const t = await starterLoaded.fn(sc);
    const chk = widgetTreeCheck(t);
    if (!chk.ok) { starterClean = false; starterProblems.push(`${fam}/${label}: ${chk.why}`); continue; }
    const rep = treeReport(t);
    if (rep.unsupported.length || rep.badProps.length || rep.pitfalls.length) {
      starterClean = false;
      starterProblems.push(`${fam}/${label}: ${[...rep.unsupported, ...rep.badProps, ...rep.pitfalls].join(';')}`);
    }
  }
}
ok('starter 模板在全部 7 档 ×（正常/降级）均零告警通过', starterClean, starterProblems.join(' | ') || '14/14 ok');
ok('starter 模板全部 7 档可正常出稿（exit 0）',
  FACTS.widgetFamilies.every((f) => rcOf([starterJs, '--family', f, '--mock', starterMockPath, '--out', path.join(tmpdir(), `starter-${f}.html`)]) === 0));
const yamlText = readFileSync(starterYamlPath, 'utf8');
ok('starter/module.yaml 含 env_schema / scriptings / widgets',
  /env_schema:/.test(yamlText) && /scriptings:/.test(yamlText) && /widgets:/.test(yamlText));

const LEAK_RULES = [
  { name: '局域网地址', re: /\b192\.168\.\d+\.\d+\b/ },
  { name: '本机绝对路径', re: /[A-Za-z]:\\Users\\|\/Users\/[^/\s]+/ }
];
const leaks = [];
(function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { walk(full); continue; }
    if (!/\.(md|mjs|js|yaml|yml|json)$/.test(e.name)) continue;
    const rel = path.relative(kitRoot, full).split(path.sep).join('/');
    if (rel === 'scripts/kit/selfcheck.mjs') continue;
    const lines = readFileSync(full, 'utf8').split('\n');
    lines.forEach((line, i) => {
      for (const r of LEAK_RULES) {
        if (r.re.test(line)) leaks.push(`${rel}:${i + 1} [${r.name}] ${line.trim().slice(0, 80)}`);
      }
    });
  }
})(kitRoot);
ok('工具包全目录无局域网地址与本机路径泄露', leaks.length === 0, leaks.slice(0, 5).join(' | ') || 'clean');

console.log(bad ? `\n❌ ${bad} 项未通过` : `\n✅ 全部通过${warn ? `（${warn} 条已知偏差，见 WARN）` : ''}`);
if (bad) process.exitCode = 1;
