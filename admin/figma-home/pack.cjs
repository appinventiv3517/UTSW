/* Packs the Home Screen auto-layout export into compact chunks for the Figma build calls (use_figma has a ~50 KB
   code limit and no network access, so each call carries its own data).
     node admin/figma-home/pack.cjs <home-al.json> <outDir>
   Output: common.json (palette, text styles, effects, svgs, icons), comp-*.json (top bar, sidebar variants),
   screen-<id>-<n>.json chunks. Node encoding (arrays):
     frame  ["F<name>", w, h, layout, style, children?]     layout "dir gap|pad|pa ca|sh sv|@x,y"
     text   ["T<name>", w, h, layout, textStyle, chars, flags, runs?]
     icon   ["I<glyph>", w, h, layout, color, size]
     svg    ["S<name>", w, h, layout, svgIndex]
     control["C", w, h, layout, kind, on, color]
     instance ["R<component>", w, h, layout]
     deferred frame: style gets " d<k>" and no children; chunk k fills it later */
const fs = require('fs'), path = require('path');
const [, , SRC, OUT] = process.argv;
const D = JSON.parse(fs.readFileSync(SRC, 'utf8'));
fs.mkdirSync(OUT, { recursive: true });

const num = v => { const r = Math.round(v * 100) / 100; return Object.is(r, -0) ? 0 : r; };
const hex = c => '#' + c.slice(0, 3).map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('') + (c[3] != null && c[3] < 0.999 ? Math.round(c[3] * 255).toString(16).padStart(2, '0') : '');
const table = () => { const list = [], idx = new Map(); return { list, add(v) { const k = JSON.stringify(v); if (!idx.has(k)) { idx.set(k, list.length); list.push(v); } return idx.get(k); } }; };
const P = table(), TS = table(), FX = table(), GR = table(), SV = table();
const col = c => P.add(hex(c));

/* Layer names: the element's class or id, not its tag ("div.mod-row" → "mod-row") */
const GLYPHS = Object.keys(D.icons).map(k => k.replace(/-fill$/, '')).sort((a, b) => b.length - a.length);
const pretty = n => {
  if (!n) return '';
  /* "Button – smartphoneHome Screenexpand_more" → "Button – Home Screen": icon glyph names run into button text */
  if (/^(Button|Link) – /.test(n)) {
    let t = n.replace(/^(Button|Link) – /, ''), again = true;
    while (again) {
      again = false;
      for (const g of GLYPHS) {
        if (t.startsWith(g) && (t.length === g.length || /[A-Z0-9]/.test(t[g.length]))) { t = t.slice(g.length); again = true; }
        if (t.length > g.length && t.endsWith(g) && /[A-Za-z0-9)]/.test(t[t.length - g.length - 1])) { t = t.slice(0, -g.length); again = true; }
      }
      /* A glyph name cut short at the name-length limit ("…reportingexpand_") */
      const m = t.match(/([a-z])([a-z]+_[a-z_]*)$/);
      if (m && GLYPHS.some(g => g.startsWith(m[2]))) { t = t.slice(0, -m[2].length); again = true; }
    }
    t = t.trim();
    return n.match(/^(Button|Link)/)[1] + ' – ' + (t || 'icon');
  }
  const m = n.match(/^[a-z0-9-]+([.#].+)$/);
  if (!m) return n;
  return m[1].replace(/^[.#]/, '').split(/[.#]/)[0];
};
const SZ = { FIXED: 'x', HUG: 'h', FILL: 'f' }, AL = { MIN: 'm', CENTER: 'c', MAX: 'x', SPACE_BETWEEN: 's', BASELINE: 'b' };
const lay = n => {
  const pad = n.pad && n.pad.some(v => v) ? (n.pad.every(v => v === n.pad[0]) ? String(num(n.pad[0])) : n.pad.map(num).join(',')) : '';
  let s = n.k === 'F' ? `${n.lay || 'N'}${n.lay && n.gap ? num(n.gap) : ''}|${pad}|${n.lay ? (AL[n.pa] || 'm') + (AL[n.ca] || 'm') : ''}|` : '|||';
  s += (SZ[n.sh] || 'x') + (SZ[n.sv] || 'x');
  if (n.abs) s += `|@${num(n.x || 0)},${num(n.y || 0)}`;
  return s;
};
const style = n => {
  const t = [];
  for (const f of n.fill || []) t.push(f.c ? 'f' + col(f.c) : 'g' + GR.add({ a: f.g.angle, s: f.g.stops.map(x => [num(x.p), hex(x.c)]) }));
  if (n.st) { const w = n.st.w.every(v => v === n.st.w[0]) ? String(num(n.st.w[0])) : n.st.w.map(num).join(','); t.push(`s${col(n.st.c)}:${w}${n.st.out ? ':o' : ''}${n.st.dash ? ':d' : ''}`); }
  if (n.r) t.push('r' + (n.r.every(v => v === n.r[0]) ? num(n.r[0]) : n.r.map(num).join(',')));
  if (n.fx) t.push('e' + FX.add(n.fx.map(e => [e.k === 'INNER_SHADOW' ? 'i' : 'd', hex(e.c), num(e.x), num(e.y), num(e.b), num(e.s || 0)])));
  if (n.o != null) t.push('o' + num(n.o));
  if (n.clip) t.push('c');
  return t.join(' ');
};
const tstyle = s => TS.add([num(s.fs), s.fw, s.lh != null ? num(s.lh) : 0, num(s.ls || 0), col(s.c), s.it ? 1 : 0, s.td || '', s.tc || '']);

function enc(n) {
  const nm = pretty(n.n);
  if (n.k === 'T') {
    const base = n.runs && n.runs[0] ? n.runs[0].st : { fs: n.fs, fw: n.fw, c: n.c, ls: n.ls };
    const ts = tstyle({ ...base, lh: n.lh, fs: base.fs || n.fs });
    const runs = (n.runs || []).length > 1 || (n.runs && n.runs[0] && (n.runs[0].s !== 0 || n.runs[0].e !== n.chars.length)) ? n.runs.map(r => [r.s, r.e, tstyle({ ...r.st, lh: n.lh })]) : null;
    const flags = ({ LEFT: '', CENTER: 'c', RIGHT: 'r', JUSTIFIED: 'j' }[n.al] || '') + (n.auto === 'WH' ? 'w' : '') + (n.single ? 's' : '') + (n.va ? { CENTER: 'm', BOTTOM: 'b' }[n.va] : '');
    const a = ['T' + (nm === n.chars.slice(0, 40) ? '' : nm), num(n.w), num(n.h), lay(n), ts, n.chars, flags];
    if (runs) a.push(runs);
    return a;
  }
  if (n.k === 'I') return ['I' + n.g + (n.f ? '-fill' : ''), num(n.w), num(n.h), lay(n), col(n.c), num(n.fs || n.w)];
  if (n.k === 'S') return ['S' + (nm || 'logo'), num(n.w), num(n.h), lay(n), SV.add(n.svg)];
  if (n.k === 'C') return ['C', num(n.w), num(n.h), lay(n), n.t === 'radio' ? 'r' : 'c', n.on ? 1 : 0, col(n.c)];
  if (n.k === 'R') return ['R' + n.ref, num(n.w), num(n.h), lay(n)];
  const a = ['F' + nm, num(n.w), num(n.h), lay(n), style(n)];
  if (n.phone) { a[4] = (a[4] + ' p' + n.phone.s).trim(); a.push([enc(n.phone.tree)]); }
  else if (n.ch && n.ch.length) a.push(n.ch.map(enc));
  return a;
}

/* ---- Shared parts become components ---- */
const find = (n, re) => { if (re.test(n.n || '')) return n; for (const c of n.ch || []) { const r = find(c, re); if (r) return r; } return null; };
const ACTIVE = { 'home-layout': 'Layout', 'home-campaign': 'Campaigns', 'home-alert': 'Emergency alerts', 'home-quick-link': 'Quick links', 'home-service': 'Services and resources', 'home-announcement': 'Announcements' };
const activeOf = id => Object.entries(ACTIVE).find(([k]) => id.startsWith(k))[1];
const screens = D.flows[0].screens;
const topSrc = find(screens[0].tree, /header\.topbar/);
const sideSrc = {};
for (const s of screens) { const a = activeOf(s.id); if (!sideSrc[a]) sideSrc[a] = JSON.parse(JSON.stringify(find(s.tree, /nav#sidebar/))); }
for (const v of Object.values(sideSrc)) { v.pad = [v.pad[0], v.pad[1], v.pad[0], v.pad[3]]; v.h = 837; }
/* In each screen the shell parts become instance references */
for (const s of screens) {
  const swap = (n) => { (n.ch || []).forEach((c, i) => {
    if (/header\.topbar/.test(c.n || '')) n.ch[i] = { k: 'R', ref: 'topbar', w: c.w, h: c.h, sh: c.sh, sv: c.sv, abs: c.abs };
    else if (/nav#sidebar/.test(c.n || '')) n.ch[i] = { k: 'R', ref: 'sidebar:' + activeOf(s.id), w: c.w, h: c.h, sh: c.sh, sv: c.sv, abs: c.abs };
    else swap(c);
  }); };
  swap(s.tree);
}
const comps = { topbar: enc({ ...topSrc, sh: 'FIXED', sv: 'FIXED' }) };
for (const [a, t] of Object.entries(sideSrc)) comps['sidebar:' + a] = enc({ ...t, sh: 'FIXED', sv: 'FIXED' });

/* ---- Chunking: a screen too big for one call is split; its largest frames are built later into stubs ---- */
const LIMIT = +(process.env.LIMIT || 34000);
const size = x => JSON.stringify(x).length;
const out = {};
for (const s of screens) {
  const root = enc({ ...s.tree, sh: 'FIXED', sv: 'FIXED' });
  root[0] = 'F' + s.name;
  /* Chunk 0 builds the screen; while it's too big, the largest frame's children move to a later chunk (the frame
     stays as an empty holder "d<k>"). Later chunks append their children into that holder, in order. */
  let q = 0;
  const pending = [];
  const detach = holder => { const kids = holder[5]; holder.length = 5; holder[4] = (holder[4] + ' d' + (++q)).trim(); pending.push({ k: q, kids }); };
  const biggest = n => { let best = null; (function walk(x) { const kids = x[5]; if (x[0][0] !== 'F' || !Array.isArray(kids)) return; for (const c of kids) { if (c[0][0] === 'F' && Array.isArray(c[5]) && (!best || size(c) > size(best))) best = c; walk(c); } })(n); return best; };
  while (size(root) > LIMIT) { const b = biggest(root); if (!b) break; detach(b); }
  const list = [{ k: 0, kids: [root] }];
  while (pending.length) {
    const c = pending.shift();
    let group = [];
    for (const kid of c.kids) {
      while (size(kid) > LIMIT) { const b = size(kid[5] || []) > LIMIT * 0.5 && kid[0][0] === 'F' && Array.isArray(kid[5]) ? kid : biggest(kid); if (!b) break; detach(b); }
      if (group.length && size(group) + size(kid) > LIMIT) { list.push({ k: c.k, kids: group }); group = []; }
      group.push(kid);
    }
    if (group.length) list.push({ k: c.k, kids: group });
  }
  out[s.id] = list.map((c, i) => ({ screen: s.name, step: i, into: c.k, kids: c.kids }));
}

/* ---- Fonts and variable/style matching tables ---- */
const W = { 100: 'Thin', 200: 'Extra Light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold', 800: 'Extra Bold', 900: 'Black' };
const fonts = [...new Set(TS.list.map(t => (t[5] ? (t[1] === 400 ? 'Italic' : W[t[1]] + ' Italic') : W[t[1]])))];
const common = { palette: P.list, text: TS.list, fx: FX.list, grad: GR.list, svg: SV.list, fonts, icons: Object.keys(D.icons) };
fs.writeFileSync(path.join(OUT, 'common.json'), JSON.stringify(common));
fs.writeFileSync(path.join(OUT, 'comps.json'), JSON.stringify(comps));
fs.writeFileSync(path.join(OUT, 'icons.json'), JSON.stringify(D.icons));
let total = 0;
for (const [id, list] of Object.entries(out)) list.forEach((c, i) => { const f = path.join(OUT, `screen-${id}-${i}.json`); fs.writeFileSync(f, JSON.stringify(c)); total++; console.log(`${id} #${i} into d${c.into}: ${(size(c) / 1024).toFixed(1)} KB`); });
console.log(`common ${(size(common) / 1024).toFixed(1)} KB (svg ${(size(SV.list) / 1024).toFixed(1)}), comps ${(size(comps) / 1024).toFixed(1)} KB, icons ${(size(D.icons) / 1024).toFixed(1)} KB; ${total} screen chunks`);
