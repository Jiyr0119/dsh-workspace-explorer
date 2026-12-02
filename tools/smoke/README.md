# Browser smoke test (dev-only)

Runs the **built** client bundle (`lib/client.js`) in real Chrome through the
same harness the screenshots use, then asserts what jsdom cannot see.

Why it exists: unit tests pass in jsdom, which has no layout engine — that is
exactly how 0.17.0 dropped `.dshwe-body` / `.dshwe-tree-col` and the tree
stopped scrolling while all 304 tests stayed green. This gate measures the
computed layout chain and real scroll geometry, so that class of regression
fails before release instead of after.

## Run

```bash
npm run build     # the smoke loads lib/client.js
npm run smoke     # node tools/smoke/smoke.mjs
```

Exit codes: `0` all checks passed, `1` a check failed (writes `failure.png` and
`failure.json` here), `2` the bundle or the browser is missing.

The browser is the locally installed **Google Chrome** (`channel: 'chrome'`,
nothing is downloaded). Override with `SMOKE_CHANNEL=chromium` if you have run
`npx playwright install chromium`.

## What it checks

| check | what would break it |
| --- | --- |
| boots the built bundle through `__ModuleLoader__` | a bundle that no longer calls `apply()` or mounts the tab |
| no console or runtime errors | any exception during boot/render |
| CSS module applied to the panel layout chain | a deleted/renamed rule (`.dshwe-body`, `.dshwe-tree-col`) |
| no unscoped class names in the DOM | `C('a b')` — the raw key falls through `styles[k] ?? k` |
| ARIA tree semantics + roving tabindex | lost `role`/`aria-level`/`aria-expanded` or a second tab stop |
| the tree scrolls to the last row | the panel clipping its content (`overflow: hidden` with no bounded height) |
| arrow / End keyboard navigation | a stale `focusKey` or a broken rAF focus hand-off |
| name + content search | a broken Remote face or filter wiring |
| settings tab round-trip | tab switching / settings registration |
| file activation hands the file to the platform preview | a preview that stops going through `sidebar.right.openResource` |
| editor modal opens and closes with Escape | dialog/focus handling |
