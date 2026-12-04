/* Cleanup after a rebuild, so frames hold up when Figma measures text differently from the browser.
   Bundled into plugin/code.js by gen-plugin.cjs. Expects COLS: screen name → table column widths (from the export). */
async function tidyScreens(screens, COLS) {
  const E = 1.5, loaded = new Set();
  const lhPx = (lh, fs) => lh.unit === 'PIXELS' ? lh.value : lh.unit === 'PERCENT' ? fs * lh.value / 100 : fs * 1.2;
  const flow = f => f.children.filter(c => c.layoutPositioning !== 'ABSOLUTE' && c.visible);
  const styles = [];
  for (const s of await figma.getLocalTextStylesAsync()) {
    styles.push({ id: s.id, fs: s.fontSize, style: s.fontName.style, family: s.fontName.family, lh: lhPx(s.lineHeight, s.fontSize) });
    await figma.loadFontAsync(s.fontName); loaded.add(s.fontName.family + '|' + s.fontName.style);
  }
  const n = { between: 0, rightAligned: 0, textAuto: 0, styled: 0, tables: 0 };
  for (const s of screens) {
    /* 1. Title left, actions right: Space between instead of a fixed gap. 2. Pushed right by padding: right-aligned */
    for (const f of s.findAllWithCriteria({ types: ['FRAME'] }).filter(f => f.layoutMode === 'HORIZONTAL')) {
      if (f.primaryAxisAlignItems !== 'MIN' || f.layoutSizingHorizontal === 'HUG') continue;
      const k = flow(f); if (!k.length) continue;
      const last = k[k.length - 1];
      if (last.x + last.width < f.width - f.paddingRight - E || k.some(c => c.layoutSizingHorizontal === 'FILL')) continue;
      if (k.length === 2 && f.itemSpacing >= 24 && Math.abs(k[0].x - f.paddingLeft) <= E) { f.primaryAxisAlignItems = 'SPACE_BETWEEN'; f.itemSpacing = 16; n.between++; }
      else if (f.paddingLeft >= 40) { f.primaryAxisAlignItems = 'MAX'; f.paddingLeft = 0; n.rightAligned++; }
    }
    /* 3. Text styles where size, weight and line height (within 1 px) match; 4. auto size */
    for (const t of s.findAllWithCriteria({ types: ['TEXT'] })) {
      if (!t.characters.length) continue;
      for (const f of t.getRangeAllFontNames(0, t.characters.length)) { const k = f.family + '|' + f.style; if (!loaded.has(k)) { await figma.loadFontAsync(f); loaded.add(k); } }
      for (const g of t.getStyledTextSegments(['fontSize', 'fontName', 'lineHeight', 'textStyleId'])) {
        if (g.textStyleId) continue;
        const lh = lhPx(g.lineHeight, g.fontSize);
        const m = styles.find(st => st.fs === g.fontSize && st.family === g.fontName.family && st.style === g.fontName.style && Math.abs(st.lh - lh) <= 1);
        if (m) { await t.setRangeTextStyleIdAsync(g.start, g.end, m.id); n.styled++; }
      }
      const lh = Math.max(...t.getStyledTextSegments(['fontSize', 'lineHeight']).map(g => lhPx(g.lineHeight, g.fontSize)));
      const oneLine = t.height <= lh * 1.4 && !t.characters.includes('\n');
      const inAL = t.parent && 'layoutMode' in t.parent && t.parent.layoutMode !== 'NONE' && t.layoutPositioning !== 'ABSOLUTE';
      const want = oneLine && !(inAL && t.layoutSizingHorizontal === 'FILL') ? 'WIDTH_AND_HEIGHT' : 'HEIGHT';
      if (t.textAutoResize !== want) { t.textAutoResize = want; n.textAuto++; }
    }
    /* 5. Tables: the portal's column widths on header and rows; cells stretch to the row height, text wraps in its cell */
    const W = COLS[s.name];
    if (W) for (const tr of s.findAll(x => x.type === 'FRAME' && x.name === 'tr' && x.layoutMode === 'HORIZONTAL')) {
      const cells = tr.children.filter(c => c.layoutPositioning !== 'ABSOLUTE');
      if (cells.length !== W.length) continue;
      tr.itemSpacing = 0; tr.counterAxisAlignItems = 'MIN';
      cells.forEach((c, i) => {
        c.layoutSizingHorizontal = 'FIXED'; c.resize(W[i], c.height);
        if (c.type === 'FRAME') for (const k of c.children) if (k.type === 'TEXT' && k.layoutPositioning !== 'ABSOLUTE') { k.textAutoResize = 'HEIGHT'; k.layoutSizingHorizontal = 'FILL'; }
      });
      cells.forEach(c => { c.layoutSizingVertical = 'FILL'; });
      n.tables++;
    }
  }
  return n;
}
