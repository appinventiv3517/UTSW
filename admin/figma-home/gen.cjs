/* Writes the use_figma call bodies for the Home Screen rebuild.
     node admin/figma-home/gen.cjs <packDir> <outDir> [ids.json]
   ids.json (after the first calls) holds { icons: {name: id}, comps: {key: id} }. */
const fs = require('fs'), path = require('path');
const [, , PK, OUT, IDS] = process.argv;
fs.mkdirSync(OUT, { recursive: true });
const rd = f => JSON.parse(fs.readFileSync(path.join(PK, f), 'utf8'));
const common = rd('common.json'), comps = rd('comps.json'), icons = rd('icons.json');
const ids = IDS && fs.existsSync(IDS) ? JSON.parse(fs.readFileSync(IDS, 'utf8')) : { icons: {}, comps: {} };
const builder = fs.readFileSync(path.join(__dirname, 'builder.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map(l => l.trim()).filter(Boolean).join('\n');
/* The file's color variables (MyCare color) by use, and its text styles by font settings */
const V = {
  fill: { '#004278': 'VariableID:104:3', '#f7f8fa': 'VariableID:104:10', '#ffffff': 'VariableID:104:11', '#ebf0f5': 'VariableID:104:12', '#d6e4f0': 'VariableID:104:14', '#b0003a': 'VariableID:104:17', '#eaf5e6': 'VariableID:104:20', '#2c6e1b': 'VariableID:104:19', '#00a9e0': 'VariableID:104:21', '#e87722': 'VariableID:104:22' },
  text: { '#333333': 'VariableID:104:6', '#5b6770': 'VariableID:104:7', '#ffffff': 'VariableID:104:8', '#d6e4f0': 'VariableID:104:9', '#004278': 'VariableID:104:3', '#b0003a': 'VariableID:104:18', '#2c6e1b': 'VariableID:104:19' },
  stroke: { '#d5dde5': 'VariableID:104:15', '#7a8690': 'VariableID:104:16', '#004278': 'VariableID:104:3', '#b0003a': 'VariableID:104:17' }
};
const TS = {
  '28|700|36|0': 'S:86e14b5e618fb1812c5b4e0931fc56135b313b71,', '24|700|32|0': 'S:271203b87cb77771624459bbd1169dfeb2b80b9c,', '20|700|28|0': 'S:026b524f34db5a0660091e3bc3e8365e4c6749d0,',
  '18|700|24|0': 'S:fedad015a64e7a4a4cfd05b12e22bbdd1f9ee557,', '16|400|24|0': 'S:a0b2bbebf54a832b9d5c09b213a8d7604c5104b8,', '16|600|24|0': 'S:711441f5520cc57f2b2501122781c75cf6fee570,',
  '14|400|20|0': 'S:7977ba6312fa1791e886ddbda5ea398609796aa2,', '14|600|20|0': 'S:4783232f5e1fa327503fb6de111f80ef356dee03,', '12|500|16|0': 'S:1721d822bada32376cb0664cb79b93c47f1f4dae,', '12|600|16|0': 'S:3e875f1911922ce56c670b775fc5eb512dbcd9ea,'
};
/* Only the svgs a call uses are sent */
const usedSvg = x => { const s = new Set(); (function w(a) { if (Array.isArray(a)) { if (typeof a[0] === 'string' && a[0][0] === 'S' && typeof a[4] === 'number' && typeof a[1] === 'number') s.add(a[4]); a.forEach(w); } })(x); return s; };
/* The builder and shared tables travel once, into a temporary hidden text layer; later calls load it */
const PRE = `async function __B(ICON, COMP, C, V, TS) {\n${builder}\nreturn { build, keepSingles, count: () => count };\n}`;
const DATA = { ...common, svg: [], V, TS };
/* Logo path coordinates rounded to 0.01 of its 234-unit view box (well under a pixel) */
const LOGO = common.svg[0].replace(/ d="([^"]+)"/g, (m, d) => ' d="' + d.replace(/-?\d+\.\d+/g, x => String(Math.round(parseFloat(x) * 100) / 100)) + '"');
const BLK = t => { const b = []; for (let i = 0; i < t.length; i += 1000) b.push(H(t.slice(i, i + 1000))); return b; };
const loader = () => `const ICON = ${JSON.stringify(ids.icons)};\nconst COMP = ${JSON.stringify(ids.comps)};\nif (H(JSON.stringify([ICON, COMP])) !== ${JSON.stringify(H(JSON.stringify([ids.icons, ids.comps])))}) return { error: 'id map checksum mismatch' };\nconst ld = async id => { const n = await figma.getNodeByIdAsync(id); if (!n || n.type !== 'TEXT') throw new Error('helper layer missing: ' + id); return n.characters; };\nconst D = JSON.parse(await ld(${JSON.stringify((ids.helper || {}).data)})); D.svg = [await ld(${JSON.stringify((ids.helper || {}).logo)})];\nconst B = await (0, eval)('(' + (await ld(${JSON.stringify((ids.helper || {}).code)})) + ')')(ICON, COMP, D, D.V, D.TS);\nconst build = B.build, keepSingles = B.keepSingles;\n`;
const head = (data, extra = '') => {
  const sv = usedSvg(data); const svg = common.svg.map((x, i) => (sv.has(i) ? x : ''));
  const C = { ...common, svg };
  return `const C = ${JSON.stringify(C)};\nconst V = ${JSON.stringify(V)};\nconst TS = ${JSON.stringify(TS)};\nconst ICON = ${JSON.stringify(ids.icons)};\nconst COMP = ${JSON.stringify(ids.comps)};\n${extra}\n${builder}\n`;
};
/* FNV-1a over a string: every call checks its data against these before changing anything */
const H = str => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };
const HJS = `const H = str => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };`;
const out = (f, s) => { fs.writeFileSync(path.join(OUT, f), s); console.log(f, (s.length / 1024).toFixed(1) + ' KB'); };

/* 1. Icons: add the missing ones to the library frame on Admin – Components, return every icon's id */
const have = process.env.HAVE ? JSON.parse(fs.readFileSync(process.env.HAVE, 'utf8')) : [];
/* Only the path data travels (rounded to 0.1 of the 960-unit grid, invisible at 24 px); the call adds the <svg> wrapper */
const pathOf = svg => { const m = svg.match(/viewBox="([^"]+)"[^>]*>\s*<path d="([^"]+)"\/?>\s*<\/svg>\s*$/); if (!m || m[1] !== '0 -960 960 960') throw new Error('unexpected svg'); return m[2].replace(/-?\d*\.\d+/g, x => { const r = (Math.round(parseFloat(x) * 10) / 10).toString(); return r === '-0' ? '0' : r.replace(/^(-?)0\./, '$1.'); }); };
const missing = Object.fromEntries(Object.entries(icons).filter(([k]) => !have.includes(k)).map(([k, v]) => [k, pathOf(v)]));
const mk = Object.keys(missing), half = Math.ceil(mk.length / 2);
[mk.slice(0, half), mk.slice(half)].forEach((keys, part) => {
const ICONS = Object.fromEntries(keys.map(k => [k, missing[k]]));
out(`01-icons-${part + 1}.js`, `${HJS}\nconst EXP = ${JSON.stringify(Object.fromEntries(keys.map(k => [k, H(missing[k])])))};\nconst ICONS = ${JSON.stringify(ICONS)};
const page = await figma.getNodeByIdAsync('309:2019');
if (!page || page.type !== 'PAGE') return { error: 'components page not found' };
await figma.setCurrentPageAsync(page);
const lib = await figma.getNodeByIdAsync('309:2020');
if (!lib || lib.type !== 'FRAME') return { error: 'icon library frame not found' };
const have = {};
for (const c of lib.children) if (c.type === 'COMPONENT') have[c.name.replace(/^icon\\//, '')] = c.id;
const created = [];
const bad = [];
for (const [k, svg] of Object.entries(ICONS)) {
  if (have[k]) continue;
  if (H(svg) !== EXP[k]) { bad.push(k); continue; }
  const v = figma.createNodeFromSvg('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 -960 960 960"><path d="' + svg + '"/></svg>');
  v.resize(24, 24);
  const c = figma.createComponentFromNode(v);
  c.name = 'icon/' + k; c.fills = []; c.clipsContent = false;
  lib.appendChild(c);
  have[k] = c.id; created.push(c.id);
}
return { createdNodeIds: created, bad, missingFromCall: Object.keys(EXP).filter(k => !(k in ICONS)), icons: have };`);
});

/* 2. Shell components: the top bar, and the sidebar with one variant per active page */
if (Object.keys(ids.icons).length) {
  out('02-comps.js', HJS + '\n' + loader() + `
const COMPS = ${JSON.stringify(comps)};
if (H(JSON.stringify(COMPS)) !== ${JSON.stringify(H(JSON.stringify(comps)))}) return { error: 'data checksum mismatch', parts: Object.fromEntries(Object.entries(COMPS).map(([k, v]) => [k, H(JSON.stringify(v))])), want: ${JSON.stringify(Object.fromEntries(Object.entries(comps).map(([k, v]) => [k, H(JSON.stringify(v))])))} };
const page = await figma.getNodeByIdAsync('309:2019');
if (!page || page.type !== 'PAGE') return { error: 'components page not found' };
await figma.setCurrentPageAsync(page);
for (const n of page.children) if (n.name === 'Admin shell') n.remove();
const right = page.children.reduce((e, n) => Math.max(e, n.x + n.width), 0);
const shell = figma.createAutoLayout('VERTICAL', { name: 'Admin shell', itemSpacing: 64 });
shell.x = right + 200; shell.y = 0;
shell.paddingTop = shell.paddingBottom = shell.paddingLeft = shell.paddingRight = 64;
page.appendChild(shell);
const top = await build(COMPS.topbar, shell);
const topC = figma.createComponentFromNode(top); topC.name = 'Admin / Top bar';
topC.description = 'MyCare Admin top bar: menu button, UTSW MyCare logo, signed-in user.';
const variants = [];
for (const [k, d] of Object.entries(COMPS)) {
  if (!k.startsWith('sidebar:')) continue;
  const f = await build(d, shell);
  const c = figma.createComponentFromNode(f); c.name = 'Active=' + k.slice(8); variants.push(c);
}
const set = figma.combineAsVariants(variants, shell);
set.name = 'Admin / Sidebar';
set.description = 'MyCare Admin navigation. Set Active to the page shown; give the instance the screen height.';
set.layoutMode = 'HORIZONTAL'; set.itemSpacing = 32; set.paddingTop = set.paddingBottom = set.paddingLeft = set.paddingRight = 32;
set.primaryAxisSizingMode = 'AUTO'; set.counterAxisSizingMode = 'AUTO';
const compIds = { topbar: topC.id };
for (const v of set.children) compIds['sidebar:' + v.name.replace('Active=', '')] = v.id;
return { createdNodeIds: [shell.id, topC.id, set.id, ...set.children.map(c => c.id)], comps: compIds, layers: B.count() };`);
}

/* 3. Screens: each replaces the frame with the same name on Admin – Home Screen, in the same place */
if (Object.keys(ids.comps).length) {
  for (const f of fs.readdirSync(PK).filter(f => /^screen-.*-0\.json$/.test(f)).sort()) {
    const ch = rd(f), id = f.replace(/^screen-|-0\.json$/g, '');
    const tree = ch.kids[0];
    out(`03-${id}.js`, HJS + '\n' + loader() + `
const TREE = ${JSON.stringify(tree)};
if (H(JSON.stringify(TREE)) !== ${JSON.stringify(H(JSON.stringify(tree)))}) return { error: 'data checksum mismatch', parts: (TREE[5] || []).map(c => H(JSON.stringify(c))), want: ${JSON.stringify((tree[5] || []).map(c => H(JSON.stringify(c))))} };
const page = await figma.getNodeByIdAsync('159:12451');
if (!page || page.type !== 'PAGE') return { error: 'Home Screen page not found' };
await figma.setCurrentPageAsync(page);
const NAME = ${JSON.stringify(ch.screen)};
const olds = page.children.filter(n => n.name === NAME);
const at = olds[0] ? { x: olds[0].x, y: olds[0].y } : { x: page.children.reduce((e, n) => Math.max(e, n.x + n.width), 0) + 160, y: 0 };
const root = await build(TREE, page);
root.x = at.x; root.y = at.y; root.clipsContent = true;
const hugged = keepSingles();
for (const o of olds) o.remove();
const frames = root.findAllWithCriteria({ types: ['FRAME'] });
return { createdNodeIds: [root.id], removedOld: olds.length, layers: B.count(), frames: frames.length, framesWithoutAutoLayout: frames.filter(f => f.layoutMode === 'NONE').length, hugged, size: [root.width, root.height] };`);
  }
}

/* 0. Helper layers (temporary): builder code, shared tables, logo — each checked against its checksum */
const helperCall = (name, kind, body, check) => out(name, `${HJS}
const EXPH = ${JSON.stringify(check)};
${body}
if (H(TXT) !== EXPH) return { error: 'checksum mismatch', got: H(TXT), len: TXT.length };
const page = await figma.getNodeByIdAsync('309:2019');
if (!page || page.type !== 'PAGE') return { error: 'components page not found' };
await figma.setCurrentPageAsync(page);
for (const n of page.children) if (n.name === '__${kind} (temporary)') n.remove();
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const t = figma.createText();
t.name = '__${kind} (temporary)'; t.characters = TXT; t.visible = false; t.x = -20000; t.y = -20000;
page.appendChild(t);
return { createdNodeIds: [t.id], ok: H(t.characters) === EXPH, len: t.characters.length };`);
helperCall('00a-code.js', 'code', `${PRE}\nconst TXT = __B.toString();`, H(PRE));
helperCall('00b-data.js', 'data', `const OBJ = ${JSON.stringify(DATA)};\nconst TXT = JSON.stringify(OBJ);`, H(JSON.stringify(DATA)));
helperCall('00c-logo.js', 'logo', `const TXT = ${JSON.stringify(LOGO)};\nconst BLK = ${JSON.stringify(BLK(LOGO))};\nif (H(TXT) !== EXPH) { const bad = []; for (let i = 0; i < BLK.length; i++) if (H(TXT.slice(i * 1000, i * 1000 + 1000)) !== BLK[i]) bad.push(i); return { error: 'checksum mismatch', bad, first: bad.length ? TXT.slice(bad[0] * 1000, bad[0] * 1000 + 1000) : '' }; }`, H(LOGO));
