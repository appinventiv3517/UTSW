"""Builds the APK's web assets from the design prototype.

    python3 android/tools/prepare_assets.py

- copies design/guest-v2/guest-flow.html to app/src/main/assets/www/index.html
- swaps the three.js CDN script for a bundled copy (three@0.128.0 = r128, MIT), fetched once from the npm registry
- adds an "app mode" style: only the phone screen, full size, under the real Android status bar
  (the prototype's simulated status bar, home indicator, review panel and notes are hidden)
The prototype itself is not changed.
"""
import io, json, re, sys, tarfile, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "design" / "guest-v2" / "guest-flow.html"
OUT = ROOT / "android" / "app" / "src" / "main" / "assets" / "www"
THREE = "https://registry.npmjs.org/three/-/three-0.128.0.tgz"

APP_CSS = """
<style id="app-mode">
/* Android test build: the phone screen is the whole app */
html,body{margin:0;height:100%;overflow:hidden;background:#F7F8FA;-webkit-tap-highlight-color:transparent}
body>*:not(.page){display:none!important}
.page{max-width:none!important;margin:0!important;padding:0!important;gap:0!important;display:block!important;height:100%}
.page>*:not(.layout){display:none!important}
.layout{display:block!important;height:100%}
.layout>*:not(.stage){display:none!important}
.stage{height:100%}
.stage>*:not(.device){display:none!important}
.device{padding:0!important;border-radius:0!important;box-shadow:none!important;background:none!important;height:100%}
#screen{--status-h:0px;width:100vw!important;max-width:none!important;height:100%!important;border-radius:0!important}
#screen .statusbar,#screen .homebar,#screen .sys-tag{display:none!important}
</style>
"""


def main():
    html = SRC.read_text(encoding="utf-8")
    cdn = re.search(r'<script async src="https://cdnjs\.cloudflare\.com/ajax/libs/three\.js/r128/three\.min\.js"[^>]*>', html)
    if not cdn:
        sys.exit("three.js script tag not found in the prototype")
    tag = cdn.group(0)
    local = re.sub(r'src="[^"]+"', 'src="three.min.js"', tag)
    local = re.sub(r'\s(crossorigin|referrerpolicy)="[^"]*"', "", local)
    html = html.replace(tag, local, 1)
    # The prototype is an HTML fragment (the publisher adds the document shell): give it one, with a phone viewport
    html = ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
            + html + APP_CSS + "\n</html>\n")

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "index.html").write_text(html, encoding="utf-8")

    three = OUT / "three.min.js"
    if not three.exists():
        data = urllib.request.urlopen(THREE, timeout=60).read()
        with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as t:
            (OUT / "three.min.js").write_bytes(t.extractfile("package/build/three.min.js").read())
            (OUT / "three-LICENSE.txt").write_bytes(t.extractfile("package/LICENSE").read())
    print("assets:", ", ".join(f"{p.name} ({p.stat().st_size // 1024} KB)" for p in sorted(OUT.iterdir())))


if __name__ == "__main__":
    main()
