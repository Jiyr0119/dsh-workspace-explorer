# dsh-workspace-explorer

**[English](README.md)** | [中文](README.zh.md)

**File Search** (the right sidebar tab label; the package keeps its original name).

[![License](https://img.shields.io/github/license/Jiyr0119/dsh-workspace-explorer)](LICENSE)
[![npm](https://img.shields.io/npm/v/@jiyr0119/dsh-workspace-explorer)](https://www.npmjs.com/package/@jiyr0119/dsh-workspace-explorer)
[![npm downloads](https://img.shields.io/npm/dt/@jiyr0119/dsh-workspace-explorer)](https://www.npmjs.com/package/@jiyr0119/dsh-workspace-explorer)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)
[![GitHub stars](https://img.shields.io/github/stars/Jiyr0119/dsh-workspace-explorer)](https://github.com/Jiyr0119/dsh-workspace-explorer/stargazers)
[![Last commit](https://img.shields.io/github/last-commit/Jiyr0119/dsh-workspace-explorer)](https://github.com/Jiyr0119/dsh-workspace-explorer)

<p align="center">
  ⭐ If you find this useful, give it a Star — it makes the author's day &nbsp;·&nbsp; <a href="https://github.com/Jiyr0119/dsh-workspace-explorer">★ Give a Star</a>
</p>

> A workspace file explorer for the DeepSeek Harness Web UI: a **“File search” capsule button in the session header** (feature name + folder icon, beside the Session log button) opens the explorer as a **native right sidebar tab** — browse the current workspace's tree, search names and contents, and send canonical `@path` references to the model.

Inspired by the VS Code / Cursor project tree, filling the gap of a missing directory view in DSH after workspaces are added.

## 🖥 Demo

![dsh-workspace-explorer demo](demo/preview.gif)

*Demo GIF (recorded at v0.5.1). The UI has since moved onto the platform: preview is DSH's native document preview, editing is a modal with version-conflict detection and an inline diff.*

<details>
<summary><b>Screenshots</b> · 截图</summary>

*Files tab: the workspace tree docked in DSH's native right sidebar tab.*

![Files tab](assets/screenshots/panel.png)

*ARIA tree with roving keyboard focus and the platform context menu.*

![File tree with keyboard focus](assets/screenshots/tree.png)

*Search: file-name matches plus content hits with highlighted snippets and `:line` chips.*

![Name and content search](assets/screenshots/search.png)

*“Changes this turn”: every file the current turn touched, with `+N −M`.*

![Changes this turn group](assets/screenshots/changes.png)

*The editor modal after saving: `+8 −1` and the unified diff.*

![Editor modal with unified diff](assets/screenshots/edit.png)

*Settings: noise dirs, file sizes, reference format and width, persisted in the Profile.*

![Settings tab](assets/screenshots/settings.png)

*All screenshots are rendered from the real components with deterministic fixtures by [`tools/screenshot/`](tools/screenshot/) (`npm run screenshots`) — no hand-drawn mock-ups. The platform's own document preview is intentionally not mocked.*

</details>

## Features

- 📂 **Session-header entry** — a **“File search” capsule button** (feature name + folder icon, same style as the native **Session log** button) sits in the session header and opens the explorer tab; `/files` and ⌘/Ctrl+Shift+E do the same, and older DSH builds fall back to the floating panel
- 🗂 **Top tab bar** — switch between Files and Settings; the Settings page tunes behavior live (hide noise dirs, show sizes, reference format, panel width) and mirrors into DSH Settings → Workspace Explorer
- 🗂 **Lazy-loading tree** — directories load on demand; noise dirs (`node_modules`, `.git`, `dist`, `__pycache__`, …) are hidden automatically
- 🎨 **File-type icons** — filled, color-coded document badges per extension (TS / JS / Python / JSON / Markdown / image / config / shell, …); amber folders that brighten when expanded
- 🖱 **Click to preview, insert on demand** — clicking a file row opens the platform's document preview; append an `@path` reference with the row-end button, a drag, a multi-select insert or the context menu
- 🖱 **Drag & drop** — drop a file into the composer to insert at the caret (fullscreen dashed hint); dropping elsewhere appends to the end. **Folders are draggable too** — dropping a directory inserts an `@dir/` reference
- 🖱 **Multi-select & batch insert** — Shift / ⌘ click to select multiple rows, then insert all of them at once as `@` references
- 🌓 **Theme-aware** — built entirely on DSH's `--dsw-alias-*` design tokens; adapts to light/dark with a native tab/dialog look
- 🔍 **Name + content search** — file-name matches from the platform search, content hits from packaged ripgrep with `:line` chips and highlighted snippets
- 👁 **Platform-native preview** — clicking a row opens DSH's own document preview (markdown, HTML, images, PDF, Office, Excel, incremental paging, `:line` jump); the plugin no longer renders its own viewer
- ✏️ **Editing with conflict detection** — an accessible modal (opened from the row menu or the preview header) saves with `expectedVersion` + `expectedSize`, refuses to overwrite a file changed outside, and shows `+N −M` plus a unified diff after saving
- 🗂 **Native right sidebar tab** — the explorer docks as a first-class DSH right sidebar tab (docked / floating / full-screen / split, per-session layout persistence, reveal flash) instead of a floating overlay; open it from the right sidebar guide page, the ⌘/Ctrl+Shift+E shortcut, or `/files` (the header entry is opt-in)
- 🖱 **Platform context menu** — row actions (insert reference / insert content / open at line / copy path) are contributed to DSH's shared `file` and `directory` menus, so they also appear in file menus opened by other plugins, with the platform's focus, keyboard and dismissal behaviour
- 🔄 **Live refresh** — expanded directories follow `workspaceFiles.changes`, so external edits show up without pressing refresh
- 🌍 **Eight languages** — zh, en and the six DSH built-in locales (ja, es, fr, de, ru, pt), with a parity test so no locale falls back to a raw key
- ⌨️ **Shortcut command** — `workspace.explorer.open` (⌘/Ctrl+Shift+E) opens the explorer tab; customizable and searchable from DSH's command surface
- 💾 **Remembers where you were** — per-session root, expanded folders, search text and active tab persist across tab switches, sidebar collapse and reloads (`keepMounted`)
- ♿ **ARIA tree** — real `tree`/`treeitem` semantics with roving tabindex and full arrow-key navigation (↑↓ / → / ← / Home / End); the in-row insert button and the hit-line chip are mouse affordances only, with keyboard equivalents on P and the context menu
- 🚀 **Built for big repos** — 800-row render budget with "show more", plus `content-visibility` so off-screen rows cost nothing
- ⌨️ **`/files` command** — open the explorer from the `/` menu without submitting a message (action command via `ctx.commandUi`)
- 🔍 **Review what you saved** — after an edit, a compact `+N −M` and a unified-diff toggle (3 context lines, hunk headers, capped) let you check the change in place
- 🧾 **Changes this turn** — a group above the tree lists the files changed in the current turn (platform `workspace/changes`), each row insertable/previewable like any other
- 📎 **Real attachments on drag** — dragging an image/PDF into the composer attaches the real file (16 MB cap); text files still insert a reference
- 🔗 **Clickable references** — inserted `@` mentions use the platform tokenizer's canonical form, so after sending they render as file cards that open the native preview
- 🎯 **Jump to a search hit** — click the `:line` chip of a content hit to open the file at that line in DSH's native right sidebar preview (`openResource(address, { params: { line } })`)
- 🕘 **Recent files** — files you open in the preview or insert as a reference are remembered per session (newest first, max 8) in a collapsible **Recent files** group above the tree, so you can reopen or re-insert them after switching tabs, collapsing the sidebar or reloading; the group has a one-click clear action
- 🩹 **Recoverable load errors** — when a directory fails to load, the panel shows a localized reason (including an explicit message when the platform workspace file channel is unavailable) and an inline **Retry** that reloads just that directory
- 🔎 **Clear empty and search states** — an empty folder says so instead of rendering a blank tree; name search shows progress instead of flashing "no matches"; a no-result search offers **Clear search**, and the search box resets with Escape; the search box and workspace selector both have accessible labels
- 🛡 **Platform-native file access** — directory listing, paged reads, binary detection and name search go through the official `workspaceFiles` Remote (Session-bound, sandbox-aware)
- 🔌 **Host is a first-class Remote** — saving and content search are methods of this plugin's own `workspaceExplorer` Remote namespace instead of hand-rolled `/dsh-we/api/*` HTTP routes; the platform Gateway owns peer identity, authorization, argument plumbing and cancellation, and the plugin no longer needs the HTTP carrier at all
## Quick Start

### Installation & usage

**Way 1 · Native install via `dsh plugin add` / storefront (recommended)**
One command installs the full plugin — no build step, no config changes. The npm package ships a native host half (`lib/index.js`: the `workspaceExplorer` Typert Remote service) **and** a browser bundle (`lib/client.js`, declared by `dsh.client` + `dsh.bundle.patch` in `package.json`).

```bash
dsh plugin --profile web add -w @jiyr0119/dsh-workspace-explorer@latest
```

(or click the install button in the DSH market). After install, open the right sidebar and pick **“File Search”** on its guide page (or press ⌘/Ctrl+Shift+E, or type `/files`); restart or hard-refresh the web UI if needed. This is the zero-config, no-build path.

**Way 2 · npm source package (manual paste)**
`npm install @jiyr0119/dsh-workspace-explorer` — the package ships `dynamic/host.js` / `dynamic/client.js` for the manual paste flow below, with semver releases.

**Way 3 · Dynamic plugin paste (zero-build fallback)**
A *dynamic Cordis plugin*: no build step, no config changes — useful for quick experimentation or environments without the storefront.

1. In the DSH web UI, have an agent run `cordis_define` (or use the dynamic plugin panel) with `idPrefix` `wsex`.
2. Paste the whole [`dynamic/host.js`](./dynamic/host.js) into **Host code**.
3. Paste the whole [`dynamic/client.js`](./dynamic/client.js) into **Client code**.
4. `cordis_run` to activate; authorize on the Run card when it first appears.
5. Open **File Search** from the right sidebar guide page, ⌘/Ctrl+Shift+E, or `/files` → expand directories → click a file, or drag it into the composer, then send.

> ℹ️ **pnpm note**: modern pnpm (9/10) refuses to add a dependency at the workspace root (`ERR_PNPM_ADDING_TO_ROOT`), hence the `-w` flag above. Alternative: create `~/.dsh/profiles/web/.npmrc` containing `ignore-workspace-root-check=true`.

> ⚠️ **Common misconception**: a listing alone never auto-installs anything — users still click install. With Way 1 the full UI now appears after install (native bundle, v0.4.0+ verified with a clean `dsh plugin add` — no boot errors).

See [`docs/install.md`](./docs/install.md) for details, and [`ROADMAP.md`](./ROADMAP.md) for where the plugin is going next (platform finish → host as a first-class Remote → compose with the built-ins).

### Usage

1. Open **File Search** from the right sidebar guide page, with ⌘/Ctrl+Shift+E, or by typing `/files`; it docks as a tab in the right sidebar. (Settings → Show header entry re-adds a session-header pill if you prefer a visible button.)
2. Expand directories to browse files.
3. Click a file, or drag it into the composer, then send.
4. Use the **Settings** tab at the top of the panel (or DSH Settings → Workspace Explorer) to adjust panel behavior.
5. Right-click any row for the shared DSH file menu: insert reference, insert content, copy path, and — for content-search hits — jump to that line in the native preview.

## Project Structure

```
dsh-workspace-explorer/
├── README.md             # Docs — English (default)
├── README.zh.md          # Docs — 中文
├── LICENSE               # MIT
├── CHANGELOG.md          # Release notes
├── package.json          # Manifest: dsh.bundle.patch + dsh.client + engines.dsh
├── icon.svg              # Plugin Manager / bundle details icon
├── locale/               # Display metadata: en/zh title, description and detail document
├── demo/
│   ├── index.html        # Interactive mock preview (GitHub Pages)
│   └── preview.gif       # Demo animation (README)
├── .github/
│   └── workflows/
│       └── pages.yml     # Deploy demo/ to GitHub Pages (manual; preview hidden)
├── docs/
│   ├── install.md        # Install guide
│   ├── native-package.md # 0.14 spike evidence + Remote architecture
│   └── publish.md        # Publishing workflow (GitHub + npm)
├── src/
│   ├── index.ts          # Native host half: Config + workspaceExplorer Remote service
│   ├── host/             # Remote methods (write / contentSearch) + ripgrep search
│   └── client/
│       └── index.tsx     # Native client half: popup + tree + icons + drag & drop
├── dynamic/
│   ├── host.js           # Dynamic paste host half: fs listing + ws-tree.* RPC
│   └── client.js         # Dynamic paste client half: popup + tree + icons
└── lib/                  # Built artifacts (lib/index.js + lib/client.js)
```

## Implementation Notes

| Capability | Mechanism |
|---|---|
| Directory listing | Host `fs.resolve` / `fs.listDir` |
| Host→Client RPC | `harness.handle('ws-tree.list' / 'ws-tree.peek')` ↔ `host.call(...)` |
| Popup | `shell.overlay` slot (`useWorkspaces` / `useSessions`), position measured between session header & composer |
| Header entry (opt-in) | `conversation.session.header.utilities` slot, off by default (`headerEntry` setting) |
| Composer write | `conversation.input.dock` → `inputActions.setDraft` |
| Drag & drop | HTML5 DnD; native caret insert in the textarea, append elsewhere |
| Theming | `--dsw-alias-*` CSS variables (light/dark) |

## Version

Current version **v0.21.0**: the host half uses DSH's **zero-HTTP-route** shape (the panel is a native right sidebar tab, listing/reads/name search go through `ctx.remote.workspaceFiles`, live refresh uses `workspaceFiles.changes`, saving and content search are the plugin's own `ctx.remote.workspaceExplorer` Remote methods, row actions are contributed to DSH's shared `file` / `directory` context menus, and panel settings live in the DSH settings domain). v0.21.0 adds the unified display metadata (icon, en/zh locale metadata, one-image detail page), the **Recent files** group, recoverable directory-load errors and clearer empty/search states.
See [CHANGELOG.md](./CHANGELOG.md) for release notes.

## Roadmap

Focused on the two lines that actually matter to the product: the **read path** (pointing the model at code) and the **write path** (editing files). Everything else is parked in the backlog below instead of being listed as a peer track.

**Done ✅**

- [x] v0.1 core: right-side file tree, click / drag-to-composer references, native DSH look
- [x] Search & filter; inline preview (first 60 lines); content insertion for small files (≤ 32 KB)
- [x] i18n (zh/en via the DSH locale service, follows the DSH UI language)
- [x] Demo language toggle, GitHub Pages preview, demo GIF, storefront screenshots
- [x] npm source package + `dsh.bundle` contract + awesome-dsh-plugin listing ([#1158](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/1158))

**Milestone M1 — read-path UX ✅ (v0.5.0)**

- [x] **Multi-target references**: drag a directory in (inserts a depth-limited compact tree listing) + multi-select / batch-insert file references (Shift / Cmd) — one capability, one milestone
- [x] **Paginated full preview** for large files (prev / next page, lazy loading) instead of the 60-line / 200 KB cap — not rendering the whole file at once

**Milestone M2 — write path ✅ (v0.6.0)**

- [x] **Split view preview panel**: left-side 340px panel slides in, file tree stays visible on the right
- [x] **Clickable preview icon**: 👁 button before each file name opens the preview panel
- [x] **In-panel file editing**: textarea mode with save/discard/cancel; change detection (warns when file modified externally)
- [x] **Host write** (0.14: `workspaceExplorer.write` Remote method) with atomic save and size/version-based change detection

**Delivered ✅ — v0.12.0 (native tab + platform menus)**

- [x] **Persisted panel settings** — Host `Config` (`.volatile()` schema) + client `configForms` binding; all five settings are written to the profile (`cordis.patch.yml`) and survive restarts
- [x] **Host-side content search** (0.14: `workspaceExplorer.contentSearch` Remote method over packaged ripgrep); the panel filter matches file contents too (file name hits + `file :line` content hits with highlighted snippets)
- [x] **Copy path / reveal** — provided by DSH's shared `file` / `directory` context menus (`ui-open-in-app`); this plugin contributes insert-reference / insert-content / open-at-line on top
- [x] **Open file → sidebar preview** — row context menu opens the native file preview in the right sidebar (`dsh-resource://file/session/<sessionId>/<path>` → `sidebarRight.openResource`)
- [x] **Crash isolation (plugin self-protection)** — client `apply` fully wrapped in try/catch + render error boundaries on all mount points; a plugin-internal exception can no longer fail DSH's web boot

**Delivered ✅ — v0.21.0 (display metadata + recent files)**

- [x] **Unified display metadata** — package-root `icon.svg`, `locale/en.json` + `locale/zh.json` (`meta.title` / `meta.description` / `meta.detail`), `docs/DETAIL.md` + `docs/DETAIL.zh.md` and a text-free `docs/preview.svg`; all exported/packaged for Plugin Manager
- [x] **Recent files** — per-session collapsible group above the tree (MRU, max 8) with keyboard navigation and a clear action
- [x] **Recoverable load errors** — localized reason + inline retry per directory
- [x] **Empty / search state polish** — empty-folder message, name-search progress, clear-search action, Escape-to-reset and accessible labels

**Parked backlog** (do when real demand shows up)

- Favorites (pinned files); recent files shipped in v0.21.0
- Draggable / resizable panel that remembers position
- Virtual scrolling (huge dirs); light/dark theme regression checks; Playwright e2e

**Upstream-dependent chores**

- Strict generated Typert descriptors for the Remote namespace (the upstream generator only supports the DSH monorepo layout) — see [`docs/native-package.md`](./docs/native-package.md)
- dsh-genie hardened install; CI (lint + e2e + automated release)

## License

[MIT](./LICENSE)
