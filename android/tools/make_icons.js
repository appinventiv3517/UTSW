/* Renders the launcher icons from the unaltered MyCare app icon (mycare-logo/app-icon.svg).
     node android/tools/make_icons.js      (needs Playwright) */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', '..');
const svg = fs.readFileSync(path.join(root, 'mycare-logo', 'app-icon.svg'), 'utf8');
const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const [d, px] of Object.entries(sizes)) {
    await p.setViewportSize({ width: px, height: px });
    await p.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${px}px;height:${px}px}</style>${svg}`);
    const out = path.join(root, 'android', 'app', 'src', 'main', 'res', `mipmap-${d}`, 'ic_launcher.png');
    await p.screenshot({ path: out, omitBackground: true });
    console.log(d, px, path.relative(root, out));
  }
  await b.close();
})();
