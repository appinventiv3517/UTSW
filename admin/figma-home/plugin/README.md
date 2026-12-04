# Home Screen rebuild plugin

Rebuilds every "Home Screen / …" frame in the **UTSW MyCare Admin** Figma file from the current portal, in full auto layout, in one run. It doesn't use MCP calls.

1. Open the file in **Figma desktop**.
2. Go to Plugins → Development → Import plugin from manifest…, and choose this folder's `manifest.json`.
3. Run Plugins → Development → **UTSW MyCare Admin – Home Screen rebuild**.

The plugin rebuilds the Admin shell components (the top bar and the sidebar variants) on Admin – Components. It then replaces each Home Screen frame in place, at the same name and position, adds frames that are new (placed to the right of the others), and removes the temporary helper layers. Last, it tidies every frame: space-between rows, right-aligned actions, auto-sized text, MyCare text styles, and table columns at the portal's widths.

To regenerate it after portal changes, run these from the repo root (`<pack>` is a scratch folder):

    node admin/figma-plugin/tools/export-al.js home   # with OUT=<home-al.json>
    node admin/figma-home/pack.cjs <home-al.json> <pack>
    node admin/figma-home/gen-plugin.cjs <pack> admin/figma-home/ids.json <home-al.json>
