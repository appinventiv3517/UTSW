/* Runs inside use_figma (Plugin API). Expects consts defined before it: C (common tables), V (hex → variable id per
   role), TS (text style key → style id), ICON (icon name → component id), COMP (component key → id).
   build(node, parent) creates one encoded node (see pack.cjs) as native auto layout and returns it. */
const W8 = { 100: 'Thin', 200: 'Extra Light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semi Bold', 700: 'Bold', 800: 'Extra Bold', 900: 'Black' };
const font = (fw, it) => ({ family: 'Inter', style: it ? (fw === 400 ? 'Italic' : W8[fw] + ' Italic') : W8[fw] || 'Regular' });
await Promise.all(C.fonts.map(s => figma.loadFontAsync({ family: 'Inter', style: s })));
const VAR = {};
for (const role of Object.keys(V)) for (const [hx, id] of Object.entries(V[role])) if (!VAR[id]) VAR[id] = await figma.variables.getVariableByIdAsync(id);
const rgb = h => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
const alpha = h => h.length > 7 ? Math.round(parseInt(h.slice(7, 9), 16) / 255 * 1000) / 1000 : 1;
/* A palette color as a paint, bound to the file's color variable when one has exactly this value for this use */
function paint(i, role) {
  const h = C.palette[i], p = { type: 'SOLID', color: rgb(h), opacity: alpha(h) };
  const id = alpha(h) === 1 && V[role] && V[role][h];
  return id && VAR[id] ? figma.variables.setBoundVariableForPaint(p, 'color', VAR[id]) : p;
}
function grad(i) {
  const g = C.grad[i], rad = g.a * Math.PI / 180, sx = Math.sin(rad), sy = -Math.cos(rad), st = [0.5 - sx / 2, 0.5 - sy / 2], L2 = sx * sx + sy * sy || 1;
  return { type: 'GRADIENT_LINEAR', gradientTransform: [[sx / L2, sy / L2, -(st[0] * sx + st[1] * sy) / L2], [-sy / L2, sx / L2, 0.5 - (st[0] * -sy + st[1] * sx) / L2]],
    gradientStops: g.s.map(([p, h]) => ({ position: Math.min(1, Math.max(0, p)), color: { ...rgb(h), a: alpha(h) } })) };
}
const SZ = { x: 'FIXED', h: 'HUG', f: 'FILL' }, AL = { m: 'MIN', c: 'CENTER', x: 'MAX', s: 'SPACE_BETWEEN', b: 'BASELINE' };
const nums = s => s.split(',').map(Number);
const cache = {};
const node = async id => cache[id] || (cache[id] = await figma.getNodeByIdAsync(id));
const holders = {}, singles = [];
let count = 0;

function styleFrame(f, tokens) {
  const fills = [];
  for (const t of tokens) {
    const k = t[0], v = t.slice(1);
    if (k === 'f') fills.push(paint(+v, 'fill'));
    else if (k === 'g') fills.push(grad(+v));
    else if (k === 's') {
      const [ci, w, ...fl] = v.split(':'), ws = nums(w);
      f.strokes = [paint(+ci, 'stroke')];
      f.strokeAlign = fl.includes('o') ? 'OUTSIDE' : 'INSIDE';
      if (ws.length === 1) f.strokeWeight = ws[0];
      else { [f.strokeTopWeight, f.strokeRightWeight, f.strokeBottomWeight, f.strokeLeftWeight] = ws; }
      if (fl.includes('d')) f.dashPattern = [4, 4];
    } else if (k === 'r') { const r = nums(v); if (r.length === 1) f.cornerRadius = r[0]; else [f.topLeftRadius, f.topRightRadius, f.bottomRightRadius, f.bottomLeftRadius] = r; }
    else if (k === 'e') f.effects = C.fx[+v].map(([kd, h, x, y, b, s]) => ({ type: kd === 'i' ? 'INNER_SHADOW' : 'DROP_SHADOW', color: { ...rgb(h), a: alpha(h) }, offset: { x, y }, radius: b, spread: s, visible: true, blendMode: 'NORMAL' }));
    else if (k === 'o') f.opacity = +v;
  }
  f.fills = fills;
  f.clipsContent = tokens.includes('c');
}

async function build(a, parent) {
  count++;
  const kind = a[0][0], name = a[0].slice(1), w = a[1], h = a[2], L = a[3].split('|');
  let n, isAuto = false;
  if (kind === 'T') {
    const [fs, fw, lh, ls, ci, it, td, tc] = C.text[a[4]], flags = a[6] || '';
    n = figma.createText();
    const sid = !a[7] && !it && !td && !tc && TS[`${fs}|${fw}|${lh}|${ls}`];
    if (sid) await n.setTextStyleIdAsync(sid); else { n.fontName = font(fw, it); n.fontSize = fs; if (lh) n.lineHeight = { value: lh, unit: 'PIXELS' }; if (ls) n.letterSpacing = { value: ls, unit: 'PIXELS' }; }
    n.characters = a[5];
    n.fills = [paint(ci, 'text')];
    if (td) n.textDecoration = td === 'U' ? 'UNDERLINE' : 'STRIKETHROUGH';
    if (tc) n.textCase = tc;
    n.textAlignHorizontal = flags.includes('c') ? 'CENTER' : flags.includes('r') ? 'RIGHT' : flags.includes('j') ? 'JUSTIFIED' : 'LEFT';
    if (flags.includes('m')) n.textAlignVertical = 'CENTER'; else if (flags.includes('b')) n.textAlignVertical = 'BOTTOM';
    for (const [s, e, ri] of a[7] || []) {
      if (e <= s) continue;
      const [rfs, rfw, , rls, rci, rit, rtd, rtc] = C.text[ri];
      n.setRangeFontName(s, e, font(rfw, rit)); n.setRangeFontSize(s, e, rfs); n.setRangeFills(s, e, [paint(rci, 'text')]);
      if (rls) n.setRangeLetterSpacing(s, e, { value: rls, unit: 'PIXELS' });
      n.setRangeTextDecoration(s, e, rtd === 'U' ? 'UNDERLINE' : rtd === 'S' ? 'STRIKETHROUGH' : 'NONE');
      if (rtc) n.setRangeTextCase(s, e, rtc);
    }
    n.name = name || a[5].slice(0, 40);
    if (flags.includes('w')) n.textAutoResize = 'WIDTH_AND_HEIGHT';
    else { n.resize(Math.max(1, w), Math.max(1, h)); n.textAutoResize = 'HEIGHT'; if (flags.includes('s')) singles.push([n, lh]); }
  } else if (kind === 'I') {
    const comp = ICON[name] && await node(ICON[name]);
    const s = Math.min(w, h, a[5] || w);
    const inst = comp ? comp.createInstance() : figma.createFrame();
    inst.resize(s, s);
    if (comp) for (const v of inst.findAllWithCriteria({ types: ['VECTOR', 'BOOLEAN_OPERATION'] })) v.fills = [paint(a[4], 'fill')];
    if (Math.abs(w - h) > 0.5 || Math.abs(s - w) > 0.5) {
      n = figma.createAutoLayout('HORIZONTAL', { primaryAxisAlignItems: 'CENTER', counterAxisAlignItems: 'CENTER' });
      n.fills = []; n.resize(w, h); n.primaryAxisSizingMode = 'FIXED'; n.counterAxisSizingMode = 'FIXED';
      n.appendChild(inst); n.name = 'icon/' + name;
    } else { n = inst; n.name = 'icon/' + name; }
  } else if (kind === 'S') {
    n = figma.createNodeFromSvg(C.svg[a[4]]);
    if (n.width > 0) n.rescale(w / n.width);
    n.resize(w, h); n.name = name || 'logo'; n.clipsContent = false;
  } else if (kind === 'C') {
    const [, , , , t, on, ci] = a;
    n = figma.createAutoLayout('HORIZONTAL', { primaryAxisAlignItems: 'CENTER', counterAxisAlignItems: 'CENTER' });
    n.resize(w, h); n.primaryAxisSizingMode = 'FIXED'; n.counterAxisSizingMode = 'FIXED';
    n.name = t === 'r' ? (on ? 'radio/on' : 'radio/off') : (on ? 'checkbox/on' : 'checkbox/off');
    n.fills = [on && t === 'c' ? paint(ci, 'fill') : { type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
    n.strokes = [on ? paint(ci, 'stroke') : { type: 'SOLID', color: { r: 0.5, g: 0.545, b: 0.588 } }];
    n.strokeWeight = on && t === 'r' ? 2 : 1.5; n.strokeAlign = 'INSIDE'; n.cornerRadius = t === 'r' ? w / 2 : 4;
    if (on && t === 'r') { const d = figma.createFrame(); d.name = 'dot'; d.resize(w / 2, h / 2); d.cornerRadius = w / 4; d.fills = [paint(ci, 'fill')]; n.appendChild(d); }
    if (on && t === 'c' && ICON.check) { const ck = (await node(ICON.check)).createInstance(); ck.resize(w * 0.8, h * 0.8); for (const v of ck.findAllWithCriteria({ types: ['VECTOR'] })) v.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }]; n.appendChild(ck); }
  } else if (kind === 'R') {
    const comp = await node(COMP[name]);
    n = comp.createInstance();
    n.resize(w, h);
  } else {
    const tokens = (a[4] || '').split(' ').filter(Boolean);
    const dir = L[0][0];
    n = figma.createFrame();
    n.name = name || 'Frame';
    n.resize(Math.max(0.01, w), Math.max(0.01, h));
    styleFrame(n, tokens);
    /* Every frame is auto layout; an empty box is a fixed-size one */
    n.layoutMode = dir === 'H' ? 'HORIZONTAL' : 'VERTICAL';
    isAuto = dir !== 'N';
    if (isAuto) {
      n.itemSpacing = +L[0].slice(1) || 0;
      const p = L[1] ? nums(L[1]) : [0];
      [n.paddingTop, n.paddingRight, n.paddingBottom, n.paddingLeft] = p.length === 1 ? [p[0], p[0], p[0], p[0]] : p;
      n.primaryAxisAlignItems = AL[L[2][0]] || 'MIN';
      n.counterAxisAlignItems = AL[L[2][1]] || 'MIN';
    }
    n.primaryAxisSizingMode = 'FIXED'; n.counterAxisSizingMode = 'FIXED';
    const hold = tokens.find(t => /^d\d/.test(t)); if (hold) holders[hold.slice(1)] = n.id;
    const ph = tokens.find(t => /^p[\d.]/.test(t));
    for (const c of a[5] || []) {
      const child = await build(c, n);
      if (ph) child.rescale(+ph.slice(1));
    }
    n.resize(Math.max(0.01, w), Math.max(0.01, h));
  }
  if (parent) {
    parent.appendChild(n);
    if (parent.type !== 'PAGE' && parent.layoutMode !== 'NONE') {
      if (L[4] && L[4][0] === '@') { n.layoutPositioning = 'ABSOLUTE'; const [x, y] = nums(L[4].slice(1)); n.x = x; n.y = y; }
      else {
        const canHug = kind === 'T' || (kind === 'F' && isAuto);
        const fix = v => (v === 'HUG' && !canHug ? 'FIXED' : v);
        const sh = fix(SZ[L[3][0]] || 'FIXED'), sv = fix(SZ[L[3][1]] || 'FIXED');
        try { n.layoutSizingHorizontal = sh; } catch (e) { n.layoutSizingHorizontal = 'FIXED'; }
        try { n.layoutSizingVertical = sv; } catch (e) { n.layoutSizingVertical = 'FIXED'; }
        if (kind === 'T' && n.layoutSizingVertical === 'FIXED' && Math.abs(n.height - h) > 0.01) n.resize(n.width, h);
        if (kind === 'R' && sh === 'FIXED' && sv === 'FIXED') n.resize(w, h);
      }
    }
  }
  return n;
}
/* One-line labels stay on one line if Figma's Inter measures a hair wider than the browser's */
function keepSingles() { let k = 0; for (const [t, lh] of singles) if (t.textAutoResize === 'HEIGHT' && lh && t.height > lh * 1.5) { t.textAutoResize = 'WIDTH_AND_HEIGHT'; k++; } return k; }
