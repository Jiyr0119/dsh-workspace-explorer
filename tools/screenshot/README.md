# Screenshot harness (dev-only)

Renders the README screenshots in `assets/screenshots/` **from the real client
components** — no hand-drawn mock-ups and no edits to `src/`.

The harness boots the built browser bundle (`lib/client.js`) the same way DSH
does: it defines `window.__ModuleLoader__`, resolves the platform modules
(`react`, `react/jsx-runtime`) from globals that `serve.mjs` bundles out of the
installed React 19 packages (React 19 no longer ships UMD files), calls the real
`apply(ctx)` with a fake Cordis context, and then mounts the components that
`apply()` registered:

| registered slot | mounted component |
| --- | --- |
| `sidebar.right.pane.tab` (key = package id) | `TabBody` (the explorer tab body) |
| `conversation.session.header.utilities` | the session-header capsule button |
| `shell.overlay` (id `workspace-explorer-editor`) | `EditorHost` (edit dialog) |

Data is fed through the same Remote faces production uses
(`ctx.remote.workspaceFiles`, `ctx.remote.workspaceExplorer`) from fixed
fixtures in `fixtures.js`: a neutral `/Users/dev/my-app` workspace, a fixed
directory tree, the "auth" name/content search results, one
`workspace/changes` turn, and the `auth.ts` before/after text used by the editor
shot. Nothing is random and no host path or user name is involved.

## Run

```bash
npm run build        # the harness loads lib/client.js
npm run screenshots  # node tools/screenshot/capture.mjs
```

That writes the six PNGs to `assets/screenshots/` (2× device scale):

| file | scene | capture target |
| --- | --- | --- |
| `panel.png` | files tab, tree expanded | right-sidebar column |
| `tree.png` | deeper tree + keyboard focus ring | right-sidebar column |
| `search.png` | name + content search for `auth` | right-sidebar column |
| `changes.png` | "changes this turn" group | right-sidebar column |
| `edit.png` | editor modal after a real save (`+N −M` + diff) | the dialog |
| `settings.png` | settings tab | right-sidebar column |

The editor shot is not staged: `capture.mjs` opens the dialog through the
registered file context-menu action, fills the real `<textarea>`, clicks
"保存" and waits for the diff the component computes.

## Why no browser download

`capture.mjs` launches **the Google Chrome already installed on this machine**
with Playwright's `channel: 'chrome'`, so `playwright install` is never needed
(and never run). Playwright is a devDependency only; `tools/` is not listed in
`package.json#files`, so none of this ships in the npm package.

## Files

- `harness.html` — mock DSH Web UI (session header, chat column, composer,
  right-sidebar tab strip) + the `#panel-host` / `#overlay-host` mounts.
- `chrome.css` — mock chrome and dark `--dsw-alias-*` token values.
- `fixtures.js` — deterministic workspace/tree/search/changes/editor data.
- `harness.js` — module-loader shim, fake Cordis context, real `apply()`,
  React roots, scene readiness flag (`body[data-ready]`).
- `capture.mjs` — Playwright driver: serves the repo, screenshots each scene.
- `serve.mjs` — tiny static file server (no dependency) rooted at the repo.

`?scene=panel|tree|search|changes|settings|edit` selects a fixture state.
