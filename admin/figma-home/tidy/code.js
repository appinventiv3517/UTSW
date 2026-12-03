/* Tidies the "Home Screen / …" frames on Admin – Home Screen after the rebuild, so they hold up when Figma measures
   text differently from the browser:
   1. Rows with a title on the left and actions on the right use Space between instead of a fixed gap.
   2. Content pushed right by a large left padding is right-aligned instead, so it grows leftwards.
   3. One-line text is auto width (or auto height when it fills its row); paragraphs are auto height.
   4. Text is linked to the file's local text styles where size, weight and line height (within 1 px) match.
   5. Table columns take the portal's widths (header and rows), and cells stretch to the row height.
   Only these frames are touched; run it again any time, it is safe to repeat. */
const E = 1.5;
/* Column widths per screen, from the portal export (home-al.json) */
const COLS = {"Home Screen / Layout – Guest":[180,225.83,103.19,309.52,135.8,117.67],"Home Screen / Layout – Authenticated":[180,196.91,99.2,342.42,135.8,117.67],"Home Screen / Campaigns":[218.39,124.59,119.8,267.77,137.52,203.94],"Home Screen / Campaign – Flu shots are here":[180,245.86,123.61,241.13,163.73,117.67],"Home Screen / Emergency alerts":[236,124.27,110.08,254.39,137.52,209.75],"Home Screen / Emergency alert – Severe weather":[180,243.86,140.03,232.55,157.89,117.67],"Home Screen / Emergency alert – Advisory":[180,232.27,126.8,247.33,167.94,117.67],"Home Screen / Quick links":[234.5,198.14,109.88,131.08,164.83,233.58],"Home Screen / Quick link – Message your doctor":[180,224.05,145.25,241.22,163.81,117.67],"Home Screen / Services and resources":[315.64,98.97,174.25,109.88,162.78,210.48],"Home Screen / Resource card – Directions on campus":[180,224.05,145.25,241.22,163.81,117.67]};
const fontsLoaded = new Set();
async function loadFonts(t) {
  for (const f of t.getRangeAllFontNames(0, t.characters.length)) {
    const k = f.family + '|' + f.style;
    if (!fontsLoaded.has(k)) { await figma.loadFontAsync(f); fontsLoaded.add(k); }
  }
}
const lhPx = (lh, fs) => lh.unit === 'PIXELS' ? lh.value : lh.unit === 'PERCENT' ? fs * lh.value / 100 : fs * 1.2;
const flow = f => f.children.filter(c => c.layoutPositioning !== 'ABSOLUTE' && c.visible);

async function main() {
  const page = await figma.getNodeByIdAsync('159:12451');
  if (!page || page.type !== 'PAGE') throw new Error('Open the "UTSW MyCare Admin" file: the Home Screen page is missing');
  await figma.setCurrentPageAsync(page);
  const screens = page.children.filter(n => n.type === 'FRAME' && n.name.startsWith('Home Screen /'));
  if (!screens.length) throw new Error('No "Home Screen / …" frames found');
  const styles = [];
  for (const s of await figma.getLocalTextStylesAsync()) {
    styles.push({ id: s.id, fs: s.fontSize, style: s.fontName.style, family: s.fontName.family, lh: lhPx(s.lineHeight, s.fontSize) });
    await figma.loadFontAsync(s.fontName); fontsLoaded.add(s.fontName.family + '|' + s.fontName.style);
  }
  const n = { between: 0, rightAligned: 0, textAuto: 0, styled: 0 };
  let i = 0;
  for (const s of screens) {
    figma.notify('Tidying ' + s.name + ' (' + (++i) + ' of ' + screens.length + ')…', { timeout: 1200 });
    const frames = s.findAllWithCriteria({ types: ['FRAME'] }).filter(f => f.layoutMode === 'HORIZONTAL');
    for (const f of frames) {
      if (f.primaryAxisAlignItems !== 'MIN' || f.layoutSizingHorizontal === 'HUG') continue;
      const k = flow(f); if (!k.length) continue;
      const last = k[k.length - 1], innerR = f.width - f.paddingRight;
      const endsRight = last.x + last.width >= innerR - E; /* at the right edge, or already pushed past it */
      if (!endsRight || k.some(c => c.layoutSizingHorizontal === 'FILL')) continue;
      if (k.length === 2 && f.itemSpacing >= 24 && Math.abs(k[0].x - f.paddingLeft) <= E) {
        /* Title left, actions right */
        f.primaryAxisAlignItems = 'SPACE_BETWEEN'; f.itemSpacing = 16; n.between++;
      } else if (f.paddingLeft >= 40) {
        /* Pushed right by padding: right-align instead */
        f.primaryAxisAlignItems = 'MAX'; f.paddingLeft = 0; n.rightAligned++;
      }
    }
    for (const t of s.findAllWithCriteria({ types: ['TEXT'] })) {
      if (!t.characters.length) continue;
      await loadFonts(t);
      const segs = t.getStyledTextSegments(['fontSize', 'fontName', 'lineHeight', 'textStyleId']);
      /* 4. Text styles, per run so bold links keep their weight; fills are kept as they are */
      for (const g of segs) {
        if (g.textStyleId) continue;
        const lh = lhPx(g.lineHeight, g.fontSize);
        const m = styles.find(st => st.fs === g.fontSize && st.family === g.fontName.family && st.style === g.fontName.style && Math.abs(st.lh - lh) <= 1);
        if (m) { await t.setRangeTextStyleIdAsync(g.start, g.end, m.id); n.styled++; }
      }
      /* 3. Resizing */
      const lh = Math.max(...t.getStyledTextSegments(['fontSize', 'lineHeight']).map(g => lhPx(g.lineHeight, g.fontSize)));
      const oneLine = t.height <= lh * 1.4 && !t.characters.includes('\n');
      const inAL = t.parent && 'layoutMode' in t.parent && t.parent.layoutMode !== 'NONE' && t.layoutPositioning !== 'ABSOLUTE';
      const fills = inAL && t.layoutSizingHorizontal === 'FILL';
      const want = oneLine && !fills ? 'WIDTH_AND_HEIGHT' : 'HEIGHT';
      if (t.textAutoResize !== want) { t.textAutoResize = want; n.textAuto++; }
    }
  }
  for (const [name, W] of Object.entries(COLS)) {
    const s = screens.find(c => c.name === name); if (!s) continue;
    for (const tr of s.findAll(x => x.type === 'FRAME' && x.name === 'tr' && x.layoutMode === 'HORIZONTAL')) {
      const cells = tr.children.filter(c => c.layoutPositioning !== 'ABSOLUTE');
      if (cells.length !== W.length) continue;
      tr.itemSpacing = 0; tr.counterAxisAlignItems = 'MIN';
      cells.forEach((c, i) => {
        c.layoutSizingHorizontal = 'FIXED'; c.resize(W[i], c.height);
        if (c.type === 'FRAME') for (const k of c.children) if (k.type === 'TEXT' && k.layoutPositioning !== 'ABSOLUTE') { k.textAutoResize = 'HEIGHT'; k.layoutSizingHorizontal = 'FILL'; }
      });
      cells.forEach(c => { c.layoutSizingVertical = 'FILL'; });
    }
  }
  return 'Tidied ' + screens.length + ' frames: ' + n.between + ' rows set to Space between, ' + n.rightAligned + ' right-aligned, ' + n.textAuto + ' text layers set to auto size, ' + n.styled + ' text runs linked to text styles.';
}
main().then(m => figma.closePlugin(m), e => figma.closePlugin('Tidy failed: ' + (e && e.message || e)));
