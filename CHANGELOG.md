# Changelog

## 0.21.8 (2026-12-28)

**适配 DSH 0.4.0-rc.1。** 按 0.4 升级指南迁移 Host 工作区环境、Workspace Files 显式 `{ path, hostId? }` 坐标、Cordis `remote:<namespace>` 关联服务键与独立 `inputTriggers` 服务；支持远程执行主机读取，并让本机写入/内容搜索在远程会话里明确降级。

### 兼容 Compatibility

- **平台依赖对齐 0.4.0-rc.1** — 14 个 `@deepseek-ai/dsh-*` devDependencies（含新增的 `@deepseek-ai/dsh-client-input-trigger`）钉到 `0.4.0-rc.1`；`@deepseek-ai/cordis` 的 peer 与 devDep 升到 `~4.3.0`；`package.json` 版本升到 `0.21.8`，`engines.dsh` 改为 `>=0.4.0-rc.1 <0.5.0-0`（只接受 0.4 线），`pnpm-lock.yaml` 重新生成。
- **Host 工作区根目录改读默认环境** — 0.4 的 `Workspace.path` 已移除：`WorkspaceRegistryLike` 改为 `list()` 返回 `{ defaultEnvironmentId }` 且带 `environments.mainDirectory(id)`；`explorerRoots` 对每个工作区调用 `environments.mainDirectory(defaultEnvironmentId)` 收集允许根，单个环境缺失/抛错只跳过该条，不再信任旧的 `Workspace.path`。
- **Workspace Files 六个 RPC 改用显式 `WorkspaceLocation`** — `WorkspaceFilesFace` 与 `platform.ts` 的高层封装（`remoteList` / `remoteWholeText` / `remoteReadBytes` / `remoteSearchNames` / `remoteWatch`）全部改为 `(sessionId, { path, hostId? }, ...)`，绝对路径保持不变；本机 Session 省略 `hostId`，远程执行主机从已打开的 Session 绑定 / `workingDirectoryHost` 投影读取 `hostId` 并随每次调用发送。
- **Cordis 关联服务键与 `inputTriggers`** — 客户端注入键由 `remote.workspaceExplorer` / `remote.workspaceFiles` 改为 `remote:workspaceExplorer` / `remote:workspaceFiles`（属性访问仍为 `ctx.remote.<namespace>`），并断言旧键不再出现；`InputTriggerSource` 类型改为从 `@deepseek-ai/dsh-client-input-trigger/client` 导入，`dsh.client.inject` 同时列出新触发服务包与仍负责菜单的 `dsh-client-ui-input-trigger`。`commandUi` 仍由标准 Web 组合里的 `ui-commands` + `client-commands` 提供（本包只注入服务，不自行定义）；`ui-commands` 的 `CommandContribution` 形状与本包结构子集兼容，无需改动。

### 变更 Changed

- **远程执行主机读取 / 预览** — `fileAddressFor` 按 0.4 `sessionFileAddress` 约定支持 `?host=<hostId>`；行右键目标（`ContextMenuTargetMap['file' | 'directory']`）与 `sidebar.right.tab.document.actions` owner 的 `hostId` 都透传到「插入内容」的 `workspaceFiles.read`、`readBytes` 附件读取与平台预览地址。`follow` 流新增的 `WorkspaceView.path` 仍由 0.4 控制器提供，本插件工作区选择器继续可用。
- **本机能力在远程会话明确降级** — 本插件自己的 Host `write` 与 `contentSearch` 只能访问本机路径：远程预览与远程行菜单隐藏「编辑」入口（`writeRootCandidates` 对远程目标返回空）；远程会话跳过本地内容搜索（不再向 Host 发必然失败/可能搜错机器的请求），搜索区显示本地化说明 `hit.content.remote`，且不把它报成「搜索失败」或「文件名和内容都无匹配」；「本轮改动」摘要来自 Host 本地 turn recorder，远程会话同样隐藏且不取摘要，避免把本地变更挂到主机根下。`@` 触发源按 Session 执行目录 + `hostId` 搜索目标主机。
- **测试替身与夹具迁移** — `WorkspaceRegistryLike` 测试替身改为默认环境 + `mainDirectory`；platform 假 face 改为记录 `location`；DOM harness 的假 `workspaceFiles` 按 `location.path` 工作，并模拟 Session 绑定里的 `workingDirectoryHost` 投影；新增远程执行主机 DOM 用例覆盖列表、搜索、预览地址、内容搜索降级、文档预览动作、右键菜单与 `@` 触发源。
- **文档与文案** — 中英文 README 徽章改 `DSH-0.4.0--rc.x`，同步兼容说明、安全边界（默认环境主目录 / 远程执行主机只读边界）与当前版本段；8 种界面语言新增 `hit.content.remote`；新增清单与文档兼容守卫测试（版本、`engines`、`cordis`、`dsh-*` 版本、`dsh.client.inject`、README/CHANGELOG 声明）。
- **其他 0.4 破坏面核对** — 本插件未使用 `session/search`、`newFilePreview`、`agentLoop.create`、timer 服务、`ctx.on` 布尔 prepend、Chat 正文宽度变量或 `workspace/session-stop` 事件；slots（`sidebar.right.pane.tab`、`sidebar.right.tab.document.actions`、`conversation.input.dock`、`settings.section` 等）与 `sidebarRight.openTab/openResource`、`workspaceRoot`、`workspaceChanges.summary` 契约在 0.4 保持兼容，已由类型检查与 DOM 测试覆盖。

### 测试 Tests

- 新增 `test/dom/remote-host.test.tsx`（4 例）：远程执行主机 Panel 的 list/search/行目标/预览地址/内容搜索降级，远程文档预览动作隐藏编辑并从目标主机读取，远程右键菜单动作与本地对照，`@` 触发源按主机搜索。
- 新增 `test/compat.test.ts`（6 例）：0.21.8 版本、`engines.dsh`、`cordis ~4.3.0`、`dsh-*` 0.4.0-rc.1、`dsh.client.inject` 与 README/CHANGELOG 兼容声明。
- 更新 `test/remote.test.ts`（默认环境主目录根推导、旧 `Workspace.path` 不再授权、单个环境异常隔离）、`test/platform.test.ts`（六个 RPC 的 `location`/`hostId` 契约与旧调用迁移）、`test/wiring.test.ts`（`remote:` 键与旧键缺席）、DOM harness 与相关测试替身。

### 验证 Verification

- 环境：Node 24.22.3 / pnpm 11.28.5。`pnpm install --registry=https://registry.npmmirror.com` 成功（新增 `@deepseek-ai/dsh-client-input-trigger`，14 个 `@deepseek-ai/dsh-*` devDeps 与 `@deepseek-ai/cordis` 均解析到 `0.4.0-rc.1` / `4.3.0`；`pnpm-lock.yaml` 中 193 处 `0.4.0-rc.1`、0 处 `0.3.0-rc.5`）；随后 `pnpm install --frozen-lockfile --registry=...` 返回 `Already up to date`。
- `pnpm typecheck` 通过（`tsc --noEmit` 无错误）。
- `pnpm test`：**39 个测试文件 / 439 例全部通过**（node + jsdom 两个项目；0.21.7 基线 429 例，新增 10 例：`test/dom/remote-host.test.tsx` 4 例 + `test/compat.test.ts` 6 例）。
- `pnpm build` 通过：`lib/index.js` 48.10 kB、`lib/client.js` 295.54 kB，`lib/types/**` 重新生成（`WorkspaceLocation` / `WorkspaceTarget` / `WorkspaceRegistryLike` 的声明同步）。
- `pnpm smoke` 通过：真 Chrome 11/11（`tools/screenshot` harness 已按 0.4 `WorkspaceLocation` 更新，列表/读取/搜索均传 `{ path, hostId? }`）。
- `git diff --check` 退出码 0；`git status --short` 仅包含本次预期改动 + 预先存在且未触碰的 untracked `dsh-swarm-preset/`。
- 静态核对 `@deepseek-ai/dsh-web-app@0.4.0-rc.1` 的 `cordis.patch.yml`：标准 Web 组合已包含 `client-input-trigger`、`ui-input-trigger`，并在 `ui-commands` 之前包含 `client-commands` 行；本包的 `dsh.client.inject` 只补列新触发服务包，不复制组合行。
- **验证边界**：已在隔离的 DSH 0.4.0-rc.1 测试 profile 中完成插件装载验证（`listBundles`/`listPlugins` 显示 `enabled` + `fiberPhase: active`）；真实远程执行主机（SSH/exec host）上的 `workspaceFiles` 授权与预览、以及 `client-commands` 在自定义组合中的装载仍需在真实远程会话/自定义组合中复验。本地 profile/桌面未改动。

## 0.21.7 (2026-12-25)

**适配 DSH 0.3.0-rc.5。** 13 个 `@deepseek-ai/dsh-*` 平台 devDependencies 由 0.3.0-rc.4 对齐到 0.3.0-rc.5；核对 rc.4→rc.5 的实际发布包后确认本插件用到的 API、事件、槽位、客户端注入与 Typert Remote 契约无变化，无功能改动，仅版本、依赖与文档更新。

### 变更 Changed

- **平台依赖对齐 rc.5** — `devDependencies` 中 13 个 `@deepseek-ai/dsh-*` 由 `0.3.0-rc.4` 升到 `0.3.0-rc.5`（保持精确写法），`pnpm-lock.yaml` 重新生成；非 `dsh-*` 依赖（`@deepseek-ai/cordis`、`@deepseek-ai/schemastery`、React、构建工具等）保持不变。用 pnpm 11 清空 `node_modules` 后 `pnpm install --frozen-lockfile`，锁文件内 158 处 rc.5、0 处 rc.4/rc.1；根 `node_modules` 13 个直接依赖与 `.pnpm` 虚拟存储 30 个 dsh 包实例全部解析到 0.3.0-rc.5。
- **engines 复核** — `engines.dsh` 仍为 `>=0.3.0-rc.1 <0.4.0-0`；semver 判定 `0.3.0-rc.5` 满足（`0.3.0-rc.1` / `0.3.0-rc.4` / `0.3.0` 同样满足，`0.4.0-0` 被排除），范围未改。
- **rc.4→rc.5 变更面核对** — 下载 rc.4 与 rc.5 的 46 个发布包（13 个直接依赖 + `dsh.client.inject`、运行时与 SDK 相关的客户端/API/传递依赖）逐文件比对：44 个包仅 `package.json` 版本与依赖钉版变化；`dsh-client-ui-sidebar` 仅 `lib/client.js` 内构建提交哈希变化（`63fc956` → `2166715`），`dsh-client-ui-settings-general` 仅内嵌当前版本字符串 `0.3.0-rc.4` → `0.3.0-rc.5`；全部 `.d.ts` 与 `lib/` 导出、事件、槽位、`dsh-api-workspace-files` / `dsh-api-workspace-controller` 类型、`dsh-typert-protocol` Remote 契约逐字节一致。官方说明中的 pwsh 参数兼容改动落在 `dsh-tool-pwsh`（本插件未使用），后台状态显示不在本插件注入/调用面；无需源码适配。
- **README 当前版本同步** — 中英文 README 的 Version / 版本 段由 v0.21.2 更新为 v0.21.7，并注明自 v0.21.5 起平台 devDependencies 跟随 DSH 0.3.0-rc.x、v0.21.7 针对 rc.5 验证。

### 测试 Tests

- 全量 `pnpm test`：425 例 / 37 个文件通过（node + jsdom 两个项目；与 0.21.6 基线一致，无新增/删除用例）。
- `pnpm typecheck`、`pnpm build`、`pnpm repro`（16 个 `lib/` 文件跨 checkout 路径逐字节一致、无绝对路径泄漏）、`pnpm smoke`（真 Chrome 11/11）全部通过。

### 验证 Verification

- 安装：`pnpm install`（pnpm 11.29.1）后 `node_modules` 实际解析到 0.3.0-rc.5；随后 `rm -rf node_modules && pnpm install --frozen-lockfile` 复验通过。
- `pnpm build` 后 `lib/` 16 个 tracked 文件与修改前逐字节一致（源码未变，无需提交产物 diff）；`pnpm test` 425/425、`pnpm typecheck`、`pnpm repro`、`pnpm smoke` 11/11 全绿。

## 0.21.6 (2026-12-24)

**修复两个用户反馈 issue：浮层关闭按钮误触、图片文件无法预览；README 推荐用 DrawEdit 编辑 `.drawio`。**

### 修复 Fixed

- **浮层关闭按钮远离窗口关闭按钮（#1）** — 浮层形态的关闭按钮移到头部最左侧（图标/标题之前），刷新按钮仍在右侧，远离窗口右上角的原生 ✕；原生右侧栏 tab 形态仍由平台负责关闭，不渲染插件自己的关闭按钮，Esc 关闭行为不变。新增 DOM 回归测试断言按钮顺序、浮层顶部偏移与关闭动作。
- **图片文件统一走 DSH 原生预览（#1）** — 点击 png / jpg / jpeg / gif / webp / bmp / ico / svg 文件行均交给 `sidebarRight.openResource` 原生预览，不再出现旧版「二进制文件，仅支持插入引用」提示；补齐 `bmp` 图片图标并新增 DOM 回归测试覆盖 8 种格式与 bmp 徽标。图片渲染由 DSH 原生文档预览承担，插件不自绘查看器。
- **README 推荐 DrawEdit 编辑 `.drawio`（#2）** — 中英文 README 的「使用 / Usage」新增可选搭配小节，推荐 `@guowenzhang/dsh-drawioedit`（[DrawEdit](https://github.com/zhang-guo-wen/dsh-drawioedit)）：右键「在右侧栏打开预览」/ 点击文件行把 `.drawio` 交给 DSH 文件类型注册表，安装 DrawEdit 后打开画布并写回原文件；右键「编辑文件」/ 预览头部「编辑」使用插件自带的文本编辑，不加载 DrawEdit 画布；双方无硬依赖。README 同时列出图片预览支持的常见扩展名。

### 测试 Tests

- 新增 `test/dom/issue1-close-button.test.tsx`、`test/dom/issue1-image-preview.test.tsx`、`test/issue2-docs.test.ts`（3 个文件 / 6 例）；全量 425 例 / 37 个文件通过。

### 验证 Verification

- `npm test`:425 例全绿；`npm run typecheck`、`npm run build`、`npm run repro`（16 个 `lib/` 文件跨 checkout 路径逐字节一致）、`npm run smoke`（真 Chrome 11/11）全部通过；`lib/client.js` 已重建。

## 0.21.5 (2026-12-22)

**适配 DSH 0.3.0-rc.4（适配最新 RC）。** 平台 devDependencies 升到 DSH 0.3.0-rc.4；419 项测试、类型检查全部通过。

## 0.21.4 (2026-12-22)

**0.21.4 = UI 规范统一（无功能变更）。** 设置页 switch 点击目标 20→24px 并对齐滑块；详情页恢复单图文档契约（系列外链保留在 README）。

## [v0.21.3] - 2026-12-18 — P0 热修:热更新后面板样式不再丢失 / hotfix: CSS survives hot reload

### 修复 Fixed

- **热更新后注入跳过导致整页无样式** — 样式注入代码此前只在 `document.querySelector('style[data-plugin-css=…]') === null` 时创建并追加 `<style>`;热更新后同 `tagId` 的旧标签仍在,新 JS 直接跳过注入,新类名没有对应规则 → 面板 h2 默认巨大、控件重叠、左侧被裁切。现在先按同 tagId 查找已有 `<style>`:存在就更新 `textContent`(内容相同不重复写),不存在才创建并 `appendChild`;`dataset.plugin` / `dataset.pluginCss` 保留 / **Injection now updates in place** — an existing `<style data-plugin-css=…>` is reused and its `textContent` replaced only when the CSS differs; a tag is created only when none exists.
- **CSS Modules 类名改为跨版本稳定** — `dsh-css-modules-inline` 的 pattern 从 `[content-hash]_[local]` 改为 `[hash]_[local]`(与兄弟仓一致;类本身已有 `dshwe-` 前缀),同一 CSS 文件只改内容时类名不再变化(0.21.1 `xZ1KNq_dshwe-title` → 0.21.2 `GCKdeG_dshwe-title` → 0.21.3 起固定为按仓库相对路径派生的 `WKhQka_dshwe-title`),热更新时旧 DOM 的类名继续能命中规则。交予 lightningcss 的 `filename` 本就是仓库相对路径,`npm run repro` 仍跨 checkout 路径逐字节一致 / **Class names are stable across versions** — the CSS Modules pattern is now `[hash]_[local]` (derived from the repo-relative file path), so changing CSS content no longer renames every class; the reproducible-build check stays green.
- **可复现构建说明同步** — `tools/repro/check.mjs` 与 `tools/repro/README.md` 更新为当前「仓库相对路径 + `[hash]_[local]`」的事实,不再声称使用 `[content-hash]`。

### 测试 Tests

- 新增 `test/css-hotfix.test.ts`(8 例,先红后绿):在「页面已有旧 style 标签」的模拟文档里分别执行构建插件 `load()` 生成的代码与 `lib/client.js` 里的注入片段,断言旧 `textContent` 被替换为新 CSS、`<style>` 数量仍为 1、`dataset.plugin` / `dataset.pluginCss` 保留、内容相同时不重复写;另对同一 CSS 文件名改内容前后各做一次 lightningcss transform,断言类名不变且与构建产物 `client.js` 的 class map 一致,并静态断言 pattern 为 `[hash]_[local]` 且不含 `content-hash`。修复前 6 例失败(2 例创建分支通过)。

### 验证 Verification

- `npm test`:419 例 / 34 个文件全绿(0.21.2 为 411 例 / 33 个文件;新增 8 例)。
- `npm run typecheck`、`npm run build`、`npm run repro`(16 个 `lib/` 文件跨 checkout 路径逐字节一致、无绝对路径泄漏)、`npm run smoke`(真 Chrome 11/11)全绿;`lib/` 已重建(面板类名 `WKhQka_dshwe-*`,注入块为「存在即更新」)。

## [v0.21.2] - 2026-12-18 — 写入硬化、可复现发布与 AA 收口 / write hardening, reproducible releases, AA polish

### 安全 Security

- **`write` 拒绝 `.git/**`** — `rel` 与目标绝对路径中任何 `.git` 等价段都拒绝:大小写不敏感(`.GIT` / `.Git`)、嵌套(`sub/.git/config`)、Windows 尾随点/空格别名(`.git.` / `.git `),以及把 `root` 指到 `.git` 再写 `config` 的绕过路径;`.github/**` 等正常点目录不受影响 / **`.git/**` writes are refused** — any `.git` segment on `rel` or the resolved target (case-insensitive, nested, trailing dot/space aliases, or a root pointing into `.git`) is rejected with `path-escapes-root`.
- **相对路径拒绝反斜杠** — `resolveRel` 统一拒绝含 `\` 的 `rel`(Windows 下 `\` 是分隔符,`.git\config` 不能再绕过 `.git` 保护),跨平台语义一致 / **Backslashes in `rel` are rejected** on every platform for consistent cross-platform semantics.
- **封住检查→写入 TOCTOU** — 首次 `realpath` 包含性 / 符号链接校验之后、`writeFileAtomic` 之前新增 `checkWriteTarget`:父目录(或尚不存在父目录的最近已存在祖先)与目标的 `realpath` 必须仍在允许根的真实路径内,目标仍不得是符号链接;父目录被换成外部符号链接时以 `path-escapes-root` / `symlink-target` 拒绝,不落盘。新增 `WriteHooks.beforeWrite` 测试接缝把竞态窗口固定下来 / **Check-to-write TOCTOU narrowed** — immediately before the atomic replace, the parent directory and target are re-validated by `realpath`/`lstat`; a parent swapped for an outside symlink is rejected before any write. Node's `fs` lacks `openat`/directory-fd APIs, so the residual window after the final re-check is documented.
- **非 owner 不再信任 wire `sessionId`** — 平台 `RemoteInvocation` 只暴露连接级 `peer` 与 `principal`,没有调用方聊天 Session 身份(同一 Peer 可浏览多个 Session;平台自己的 `workspaceFiles` 也从 wire 取 `sessionId`)。非 owner 调用方携带 `sessionId` 访问 `write` / `contentSearch` / `changesSummary` 一律以 `workspace-explorer/session-not-bound` 拒绝;owner 行为不变。完整残余说明写入 README「Security notes」/ **Non-owner callers cannot use a wire `sessionId`** (`session-not-bound`); owner-only residual documented (upstream has no requester-session binding).
- **旧 `dynamic/` 半区退出发布包** — `index.js` 与 `dynamic/host.js|client.js` 标注 `DEPRECATED`(明确非 Host 入口、不被 `main` 加载);`package.json#files` 移除 `dynamic`,旧文件仍留在 git 供旧环境参考 / legacy `dynamic/` removed from `files`; `index.js` and `dynamic/*` marked deprecated non-Host entries.

### 修复 Fixed

- **11–12px 信息性文本达到 AA 对比度** — 面板 14 处 `label-caption` / `label-dimmed` 信息文本(大小、提示行、设置说明、diff 注记、搜索命中行号、模态元信息、清空按钮等)统一改用 `label-secondary`(浅色约 5.8:1);`label-dimmed` 只留在装饰性 chevron / 空态图标 / **AA contrast**: informational text now uses `label-secondary`; `label-dimmed` only on decorative glyphs.
- **Tab 与设置页 ARIA(W1/W2)** — tablist 补 `id` / `aria-controls` / `aria-labelledby` 与 `tabpanel`、roving `tabindex`、←/→/Home/End 键盘切换;设置页两个 `<select>` 由 `<label htmlFor>` 命名并关联说明文字 / tabs/tabpanels are properly associated with roving focus + arrow keys; settings selects have accessible names.
- **标题、浮层语义与焦点归还(W7)** — 面板标题改为 `<h2>`(重置 margin 保持视觉);浮层 `role="region"` + `aria-label`;会话头部入口补 `aria-expanded` / `aria-controls`;关闭浮层后把焦点还给打开它的元素 / heading, region label, expanded state and focus restore.
- **无平台右键菜单时的键盘插入(W6)** — 文件行支持 `I` 或 `Shift+Enter` 直接插入引用(目录仍按 Enter 展开);提示行在 8 种语言中补充该快捷键 / row-level `I` / `Shift+Enter` insert fallback.
- **市场物料与描述 0.21.x 化** — README / README.zh 更新为原生右侧栏 File Search 的实际形态(入口、平台预览、编辑、最近打开、安全边界、真实目录结构),图片改 `raw.githubusercontent.com` 绝对地址并补 CI badge;新增 `screenshots.json`(6 张真实组件截图,前两张 `panel.png` / `search.png` 为市场图;不随 npm `files` 发布,与 starter / write-gate 约定一致);awesome 草稿描述与截图列表同步,移除不存在的 `insert.png` 坏链 / README + awesome copy and `screenshots.json`; broken `insert.png` link removed.
- **README：加入真实运行面板截图** — 中英文 README 新增「真实运行面板 / Live panel」小节,引用 DSH 0.3.0-rc.3 隔离 profile 实拍(1280×800 深色、中文界面、v0.21.2),旧 6 张组件渲染图改标为历史截图;`screenshots.json` 与 awesome 草稿同步登记新图。

### 构建与发布 Build & release

- **可复现发布(M11)** — `publish.yml` 去掉 `rm -rf node_modules package-lock.json && npm install --legacy-peer-deps`,改为保留 lockfile 的 `npm ci`;`ci.yml` 同步;发布命令加 `--provenance` / publish and CI now run `npm ci` against the committed lockfile; publish uses `--provenance`.
- **修 peer 冲突而非忽略** — `@testing-library/jest-dom` 从 `^8.0.0` 降到 `^7.0.1`(其 peer 声明 `vitest >= 0.32`,兼容本仓 vitest 4;`@testing-library/jest-dom/vitest` 用法不变),重新生成并提交 `package-lock.json`(含 npm 正常解析出的 peer 包)。`npm ci` 在干净树验证通过 / peer conflict fixed by dependency declaration; lockfile regenerated and `npm ci` verified.

### 测试 Tests

- 新增 `test/write-hardening.test.ts`(19 例):`.git` 大小写/嵌套/反斜杠/尾随点别名/root 指向 `.git`/工作区软链解析进 `.git` 拒绝、正常 `.github` 可写、父目录被换成外部软链(新建与已存在目标)、目标被换成软链、良性工作区内软链切换允许;先红(17 失败)后绿。
- `test/remote.test.ts` +3 例:M12 非 owner 携带 `sessionId` 被拒、owner / 受信调用保持原行为。
- 新增 `test/dom/aria-panel.test.tsx`(3 例):heading、tab/tabpanel 关联、方向键/Home、设置页 select 命名、无平台菜单时 `I` / `Shift+Enter` 插入。
- 新增 `test/market.test.ts`(6 例):`screenshots.json` 真实存在且与 awesome 一致、`files` 不含 `dynamic` / `screenshots.json`、旧入口 deprecated 标记、README 描述与 raw 图片地址、无坏链。
- `test/a11y-css.test.ts` +2 例:信息文本 token 守卫与 `label-dimmed` 仅装饰图标。

### 验证 Verification

- `npm test`:411 例 / 33 个文件全绿(0.21.1 为 378 例 / 30 个文件;node + jsdom 两个项目)。
- `npm run typecheck`、`npm run build`、`npm run repro`(16 个 `lib/` 文件跨 checkout 路径逐字节一致、无绝对路径泄漏)、`npm run smoke`(真 Chrome 11/11)全绿;`lib/` 已重建。
- 干净安装:`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci` 成功(本机 Node 22.21.1 对 jsdom 的 engine 警告不影响安装/测试;CI 的 Node 22 取最新 22.x)。

## [v0.21.1] - 2026-12-17 — 崩溃安全:slot 注册不再中止 apply / crash-safe slot registration

### 修复 Fixed

- **二次装载不再让整个 apply 中止** — 6 处 apply 期直注册(`conversation.session.header.utilities` / `sidebar.footer.action` / `shell.overlay`×2 / `conversation.input.dock` / `settings.section`)改走统一的 `registerSlot()`:显式 `priority: 0`、`ctx.effect` 管理 inject disposer、单点注册失败只在 `cb` 内留痕(绝不 rethrow)。此前 dshmarket 双装载或组合重复行时,平台 SlotCore 对同一 cell 同 priority 的重复注册会同步 throw,第一个 throw 就冒到 apply 外壳被吞掉,其后的编辑宿主/设置页/dock 桥全部静默消失 / **A second mount no longer aborts the whole apply**: the six apply-time slot registrations now go through `registerSlot()` — explicit priority, effect-managed disposer, and per-registration failure containment that never rethrows (the delayed `slots.inject` path turns rethrows into an uncatchable `queueMicrotask` crash).
- **keyed 右侧栏槽补幂等与显式 priority** — `sidebar.right.pane.tab` / `.title`(key 为包名)现在由 `registerSlot()` 登记:重复 apply 不再产生同 key 同 priority 的第二条,dispose 真正执行且卸载后可重新挂载;`contextMenu.icon`(×6)、`sidebar.right.tab.document.actions` 同步收口 / the keyed tab slots are idempotent on repeated apply and dispose for real; the context-menu icons and document-preview actions use the same wrapper.
- **延迟声明路径不再裸抛** — 注册失败在 `slots.inject` 回调内部就地接住:槽 owner 晚于本插件 apply(如 `sidebar.right.tab.document.actions` 的文档预览)时,不会再被 platform registry 变成 `queueMicrotask` 异常拖垮 web boot / registration failures are contained inside the inject callback, so a slot owner declared after this plugin's `apply` can no longer escalate into an uncatchable boot crash.
- **补全 slot owner 包注入** — `dsh.client.inject` 增加 `@deepseek-ai/dsh-client-ui-settings-general`(`settings.section` 的声明方)与 `@deepseek-ai/dsh-client-ui-sidebar-documentpreview`(`sidebar.right.tab.document.actions` 的声明方),让这些槽在本插件 apply 前已声明,注册走同步路径 / two owner packages added to `dsh.client.inject` so those slots are declared before this plugin applies.

### 测试 Tests

- 新增 `test/slot-ledger.ts`:复刻 DSH 0.3.0-rc.3 SlotCore 的 single/keyed/list 语义(同 cell 同 priority throw、priority 升序最低者渲染、槽声明晚于 apply 的延迟回调),替换此前「inject 立即执行 + register 只记录」的桩 / a faithful SlotCore double instead of a yes-man stub.
- 新增 `test/client-slots.test.ts`(6 例):15 个注册点显式 priority、平台先/插件先两种注册顺序、重复 apply + dispose + 重新挂载、单点注册失败不中止后续、owner 晚声明后再注册与卸载、账本语义自检 / six regression tests covering priority, both registration orders, repeated apply + dispose + remount, failure isolation, late owner declaration, and ledger fidelity.

### 验证 Verification

- `npm test`:378 例 / 30 个文件全绿(0.21.0 为 372 例 / 29 个文件,只增不减)。
- `npm run typecheck` / `npm run build` / `npm run smoke`:全绿,真 Chrome 冒烟 11/11;`lib/` 已重建(含 `lib/types/client/slots.d.ts`)。

## [v0.21.0] - 2026-12-17 — 展示元数据 + 最近打开 / display metadata + recent files

### 新增 Added

- **统一展示元数据** — 包根新增 `icon.svg`(36×36 文件夹 + 文件树线稿)、`locale/en.json` / `locale/zh.json`(`meta.title` / `meta.description` / `meta.detail`)与 `docs/DETAIL.md` / `docs/DETAIL.zh.md` + 无文字配图 `docs/preview.svg`;`package.json` 增加 `./icon`、`./locale/*.json` 导出,并把 `icon.svg`、`locale` 加入 `files`。插件管理器里的标题/描述/图标/详情页不再回退成 npm 包名与默认图形 / **Display metadata**: a package-root icon, en/zh locale metadata with a single-image detail document, exported through `./icon` and `./locale/*.json`.
- **「最近打开」分组** — 点击文件打开平台预览、或在行尾按钮插入引用后,该文件进入树顶「最近打开」分组(MRU,最多 8 个);按 Session 持久化到 localStorage,切 tab / 折叠侧栏 / 刷新后仍在,可一键清空。最近行与普通文件行共享预览、右键菜单、拖拽与插入动作,键盘 ↑↓ / → / ← 可进入和收起分组 / **Recent files**: opened or inserted files are remembered per session (newest first, max 8) in a collapsible group above the tree, reachable by keyboard and clearable.
- **目录加载失败可恢复** — 失败原因以本地化文案展示(已知的「平台文件通道不可用」有专门说明),并提供「重试」按钮原地重载该目录,不必收起目录、切换工作区或重开面板 / **Recoverable directory errors**: a localized reason plus an inline **Retry** that reloads just that directory.
- **空态与搜索态打磨** — 空目录显示「此文件夹为空」;按名搜索进行中显示进度,不再先闪一下「没有匹配」;搜索无结果时提供「清除搜索」按钮,搜索框支持 Esc 清空;工作区下拉与搜索框补上可读的 `aria-label` / **Empty and search states**: an explicit empty-folder message, name-search progress, a clear-search action, Escape to reset the field, and proper labels on the search box and workspace selector.

### 验证 Verification

- `npm test`:340 例 / 26 个文件全绿(node 与 jsdom 两个项目;新增最近文件单测 12 例、DOM 用例 10 例、展示元数据守卫 9 例)。
- `npm run typecheck` / `npm run build`:全绿;`lib/` 已包含新代码(`lib/types/client/recent.d.ts` 等)。
- 元数据自检:`node` 解析两个 locale JSON;`xmllint --noout icon.svg docs/preview.svg` 通过;两个 DETAIL 文件均为单行图片。

## [v0.20.0] - 2026-12-15 — 适配 DSH 0.3.0-rc.1 + React 19 / adapt to DSH 0.3.0-rc.1 and React 19

### 兼容 Compatibility

- **`engines.dsh` 升到 `>=0.3.0-rc.1 <0.4.0-0`** — 旧的 `>=0.2.2-rc.5 <0.3.0-0` 会让 0.3.0-rc.1 的安装直接以 `incompatible-version` 拒绝整个 bundle(与 0.2.2 线不再共用一套安装判据) / **`engines.dsh` now accepts `0.3.0-rc.1`**; the old range made the bundle fail installation with `incompatible-version` on the 0.3 line.
- **React 19 客户端** — Web/Desktop 组合由 React 18.3 换成 React 19.3,`react`/`react-dom`/`@types/react`/`@types/react-dom` 随之升到 19.3,`@deepseek-ai/cordis` 升到 `~4.2.0`,全部 `@deepseek-ai/dsh-*` devDeps 与运行时同为 `0.3.0-rc.1`。按升级指南核对过 `useRef` 必填初值、`JSX` 全局命名空间移除、函数组件 `defaultProps` 移除等 React 19 破坏点,本包没有命中 / **React 19 client** — deps now match the 0.3.0-rc.1 runtime; the React 19 removals the upgrade guide lists (`useRef` argument, global `JSX`, function-component `defaultProps`) were checked and none is used here.
- **`@testing-library/jest-dom` 与本机 vitest 4 的 peer 冲突** — 沿用仓库既有的 `npm install --legacy-peer-deps`;新平台的 `@deepseek-ai/dsh-error` 会被漏装并让 `atomic-write` / `typert-protocol` 的导入在测试里失败,所以把它显式加进 devDeps / the platform peer `@deepseek-ai/dsh-error` is now an explicit devDep, because legacy peer resolution would otherwise leave it out and break imports of `atomic-write` / `typert-protocol` under vitest.

### 调试工具 Dev tooling

- **截图/冒烟 harness 支持 React 19** — React 19 不再发布 UMD 构建,`tools/screenshot/harness.html` 原先从 `node_modules/react/umd/*` 取全局。新增 `tools/screenshot/react-vendor.mjs`,用 rolldown 把 `react`、`react-dom`(含 `client`)与真实的 `react/jsx-runtime` 打包成 `.vendor/react.js`(按安装版本缓存,已 gitignore),`serve.mjs` 起服务前自动生成;harness 优先使用真实 JSX runtime,不再依赖手写的 `createElement` shim / **the harness runs on React 19**: no UMD builds exist any more, so `react-vendor.mjs` bundles the real globals with rolldown and `serve.mjs` builds them before serving.

### 修复 Fixed

- **编辑器保存一律报「文件已被外部修改」** — 编辑器打开时把平台 `workspaceFiles.read` 的 `version` 原样当作 `expectedVersion` 发回,而平台把它定义为 opaque token(`dev:ino:size:mtimeNs:ctimeNs`,由 `dsh-util-file-operations` 生成),本插件 Host 却用 `size:mtimeMs` 比较,于是每次保存都判成冲突、文件永远写不回去。Host 现在同时接受两种 token(自己的 `size:mtimeMs` 与平台的 BigIntStat 格式),并保留「不匹配即拒绝」的冲突检测 / **Every save reported an external modification**: the editor passed the platform's opaque `workspaceFiles.read` version as `expectedVersion`, but the Host compared it with its own `size:mtimeMs` token. The Host now accepts both formats (still refusing real conflicts), verified end-to-end in a live 0.3.0-rc.1 profile.

### 验证 Verification

- `npm test`:309 例 / 22 个文件全绿(React 19 + rc.1 平台包)。
- `npm run typecheck` / `npm run build` / `npm run repro` / `npm run smoke`:全绿,真 Chrome 冒烟 11/11。
- **真机装载**:在隔离的 0.3.0-rc.1 profile 中以 `file:` 安装本包启动 Web,客户端零 console 错误,日志确认 `workspaceExplorer` Remote 挂载、`sidebarRightTabs` 原生 tab 注册、`/files` 命令、`@` 触发源、`configForms` 设置持久化、`fileDrag` 全部就绪;并在真实 UI 里跑通目录列举(平台 `workspaceFiles`)、内容搜索(本包 `contentSearch` Remote)与编辑保存(本包 `write` Remote) / **live install**: booted a throwaway 0.3.0-rc.1 profile with this package installed via `file:`; zero console errors, and the real UI listed the tree, ran a content search through this package's `contentSearch` Remote and saved an edit through its `write` Remote.

> 注意:本版**只支持 0.3.0 线**(0.3.0-rc.1 起)。仍在 0.2.2 线的部署请继续用 0.19.0。
> Note: this release targets the 0.3 line only (0.3.0-rc.1+); 0.2.2 deployments should stay on 0.19.0.

## [v0.19.0] - 2026-12-02 — 可复现构建 + 真浏览器冒烟 / reproducible build + browser smoke

### 修复 Fixed

- **文件夹图标与「载入失败」提示一直没拿到样式** — `C('dshwe-ico dshwe-folder-svg')` 把一个多类名串交给了 `C(k)`,而 `C(k)` 是 `styles[k] ?? k`:整串查不到,原样当成类名输出,于是 `.dshwe-folder-svg` 的暖色和 `.dshwe-ico` 的 `inline-flex` 从未生效。改为 `${C('dshwe-ico')} ${C('dshwe-folder-svg')}`,并在守卫里禁止再传多类名串 / **Folder and error-note styles were never applied** — a multi-class string was passed to `C(k)`, which is `styles[k] ?? k`, so the whole string missed the map and fell through as raw class names. Split into two `C()` calls and added a guard that rejects whitespace inside `C('…')`.

### 构建 Build

- **产物与 checkout 路径无关** — CSS module 作用域名从 `[hash]_[local]` 换成 `[content-hash]_[local]`(`[hash]` 由文件名+构建路径派生),CSS 虚拟模块 id 从绝对路径改成仓库相对路径。于是 CI 构建出的 `lib/client.js` 与本地构建字节一致 —— 0.18.1 发布时发现两边 sha256 不同(`_8LSg3W_` vs `_54xtAa_`),根因就在这里 / **Path-independent artifacts** — scoped CSS names moved to `[content-hash]_[local]` and the CSS virtual module id is now repo-relative, so CI and local builds are byte-identical (0.18.1's published bundle differed from the local build).

### 质量 Quality

- **`npm run repro`** — 在另一个绝对路径下再构建一次,逐文件比对 `lib/` 字节,并断言产物里没有泄漏 checkout 路径;失败写出 `tools/repro/failure.json`。已用「改回绝对路径 + `[hash]`」的方式验证它会失败 / **`npm run repro`** rebuilds from a second absolute path, compares every file under `lib/` byte-for-byte and fails on any leaked checkout path; verified failing against the old path-dependent config.
- **`npm run smoke`** — 用真实 Chrome 跑真实构建产物(复用截图 harness)的 11 项检查:布局链计算样式、树能否滚到最后一行、ARIA tree + roving tabindex、方向键/End、文件名校验搜索、设置页往返、行激活是否交给平台预览、编辑模态 Escape 关闭。**这就 `jsdom` 测不出的那一层**:把 `.dshwe-body` 规则删掉后,单测 308 例全绿,冒烟立刻红在第 3、6 项 / **`npm run smoke`** drives the real bundle in real Chrome through the screenshot harness: computed layout chain, real scroll geometry, ARIA/keyboard, search, settings, platform preview hand-off and the editor dialog. This is the layer jsdom cannot see — deleting the `.dshwe-body` rule keeps all 308 unit tests green while the smoke fails on checks 3 and 6.

### CI

- 新增 `.github/workflows/ci.yml`(push main / PR):install → test → typecheck → build → repro → smoke。
- `publish.yml` 在 `npm publish` 之前增加 **repro** 与 **smoke** 两道闸门,「构建全绿但界面坏掉」不再能发出去 / Publishing is now gated on the reproducible build and the browser smoke.

### 测试 Tests

- 308 个用例 / 22 个文件(`test/css-classes.test.ts` 新增「禁止多类名 `C()`」断言)。
- **修掉一处偶发失败**:编辑模态的焦点断言在 effect flush 前就跑了(约 1/40 次),改成 `waitFor`;
  这个 flake 正好卡住了 0.19.0 的发布流水线一次,值得写进记录 / **De-flaked** the editor focus
  assertion (asserted before the effect flushed, ~1/40 runs) with `waitFor` — it blocked the 0.19.0
  publish run once.

## [v0.18.1] - 2026-12-02 — 修复面板滚不动 / fix the unscrollable file pane

### 修复 Fixed

- **侧栏里文件页滚不动(0.17 起就有的回归)** — 0.17 删除自绘预览时,连带删掉了 `.dshwe-body` 与 `.dshwe-tree-col` 两条 CSS 规则,而组件仍然渲染这两层包裹。少了 `display: flex` / `min-height: 0`,文件树按内容高度撑高、再被面板的 `overflow: hidden` 裁掉,于是侧栏里既没有滚动条也滚不动,长目录只能看到第一屏。已恢复这两条规则,并给 `.dshwe-tree` 补上 `min-height: 0` / **The file pane could not scroll (regression since 0.17)** — deleting the hand-rolled preview also deleted the `.dshwe-body` and `.dshwe-tree-col` rules while both wrappers were still rendered. Without `display: flex` / `min-height: 0` the tree grew to content height and was clipped by the panel's `overflow: hidden`: no scrollbar, no scrolling, only the first screen of a long directory. Both rules are restored and `.dshwe-tree` gains `min-height: 0`.
- **静默样式失效的守卫** — 新增 `test/css-classes.test.ts`:`C(k)` 在缺少规则时会把原始 key 当类名输出、不报错,所以现在扫描 `src/client/index.tsx` 里每个 `C('…')`,断言 `panel.module.css` 都有对应规则,并单独钉住「面板 → body → tree-col → tree」这条高度/滚动链。已用删除这两条规则的方式验证过守卫会失败 / **Guard against silent style loss** — a new `test/css-classes.test.ts` asserts every `C('…')` in the tree view has a rule and pins the panel → body → tree-col → tree height/scroll chain; verified failing when the two rules are removed.

### 测试 Tests

- 307 个用例 / 22 个文件。

## [v0.18.0] - 2026-11-30 — 与内置区分开,并让头部入口默认让位 / distinct name, quieter header

### 变更 Changed

- **界面名称改为「文件检索」** — 与内置的「工作区文件」(`ui-sidebar-files`,⌘P)重名会让右侧栏引导页出现两个同名条目、tab 条也难区分。现在引导页/tab chip/设置页/命令与快捷键文案统一为**「文件检索 / File Search」**,并在引导页条目上声明本插件自己的命令 `workspace.explorer.open`,因此会显示 **⌘⇧E**,与内置的 ⌘P 一眼可分 / **Renamed to "File Search"** — sharing the built-in's "Workspace Files" name made the right-sidebar guide show two identical entries and made the tab strip ambiguous. The guide entry, tab chip, settings page, command and shortcut labels are now **File Search**, and the guide entry declares our own command so it displays **⌘⇧E** next to the built-in's ⌘P.
- **会话头部入口默认关闭** — 新增 `headerEntry` 设置(默认为 `false`):默认不在会话头部占一个胶囊,入口改为右侧栏引导页、⌘⇧E 与 `/files`;需要可见按钮的用户可在设置里打开 / **Header entry is opt-in** — a new `headerEntry` setting (default `false`) removes the session-header pill; the entry points are the right-sidebar guide, ⌘⇧E and `/files`, and anyone who wants a visible button can re-enable it in settings.

### 文档与截图 Docs & screenshots

- 截图按新名称重新生成(主面板/tab chip 都显示「文件检索」);README 双语的入口说明改为「引导页 / ⌘⇧E / `/files`」,并注明头部入口可在设置中打开。

### 测试 Tests

- 304 个用例 / 21 文件(配置字段与无障碍名称的断言随重命名更新)。

## [v0.17.1] - 2026-11-30 — 新截图与可复现的截图工具链 / fresh screenshots

### 文档与工具 Docs & tooling

- **全新截图** — 旧图是 v0.5.1 的分屏预览/弹窗,与现在的原生 tab + 平台预览 + 模态编辑完全不同。新增 `tools/screenshot/`(静态服务 + React UMD + `__ModuleLoader__` 垫片 + 模拟 DSH 深色外壳),用**真实组件**渲染 6 张图:主面板、展开树(含 `:focus-visible`)、搜索(文件名 + 内容命中 + `:line`)、本轮改动、编辑模态(保存后 `+8 −1` 与 unified diff)、设置页。截图用本机 Chrome 通过 Playwright 的 `channel: 'chrome'`,**不下载浏览器**;三次运行 PNG sha256 完全一致(可复现)。同时删除已不存在的 `preview.png`/`insert.png`,README 双语与 `docs/awesome-submission.yml` 的图片引用同步更新 / **Fresh screenshots** — the old assets showed the removed v0.5.1 split-view preview. `tools/screenshot/` (static server + React UMD + a `__ModuleLoader__` shim + a mock DSH dark shell) renders six images from the real components: panel, expanded tree with `:focus-visible`, search (name + content hits with `:line`), changes group, editor modal after a real save (`+8 −1` + unified diff) and settings. Capture drives the installed Chrome through Playwright's `channel: 'chrome'` — no browser download — and three runs produce byte-identical PNGs. Stale `preview.png`/`insert.png` removed and both READMEs plus `docs/awesome-submission.yml` updated.
- **可复现脚本** — `npm run screenshots`(`node tools/screenshot/capture.mjs`),并附 `tools/screenshot/README.md`;`tools/` 不在 npm `files` 白名单内,不会随包发布 / **Reproducible script** — `npm run screenshots`, documented in `tools/screenshot/README.md`; `tools/` is outside the npm `files` whitelist and never ships.
- **CI 说明** — DOM 集成闸门(38 例)属于 `npm test`,现有发布流水线已经会跑,无需改 workflow;截图不在 CI 运行(依赖本机 Chrome)。

## [v0.17.0] - 2026-11-30 — 预览交给平台 / platform-native preview

### 重构 Refactor

- **预览改用平台原生文档预览** — 删除自绘预览(`<pre>` + 翻页器 + 行数/页状态)与 `peekLines` 设置;点击行、Enter/Space/P、命中行 `:line` 全部改为 `ctx.sidebarRight.openResource('dsh-resource://file/…', { params: { line } })`。于是 markdown / HTML / 图片 / PDF / Office / Excel 预览、增量分页、`scrollToLine`+`markLine`、`PathLabel` 头部与查看器切换都由平台提供,插件不再维护一套渲染器 / **Preview is the platform's** — the hand-rolled `<pre>` + pager + `peekLines` setting are gone; row activation, Enter/Space/P and the `:line` chip now call `ctx.sidebarRight.openResource('dsh-resource://file/…', { params: { line } })`, so markdown/HTML/images/PDF/Office/Excel, incremental paging, `scrollToLine`+`markLine`, the `PathLabel` header and the viewer picker all come from the platform.
- **编辑保留为独立模态** — 平台明确不提供写入(workspaceFiles 只有 read/readBytes/stat/list/search/changes),因此编辑仍是本插件的 `workspaceExplorer.write` Remote,但改为 `role="dialog"` + `aria-modal` 的模态:打开时读全文(4 MB 上限)、保存时同时发送 **`expectedVersion` + `expectedSize`**(拒绝覆盖已被外部修改的文件)、保存后显示 `+N −M` 与 unified diff 回看;Escape 关闭并还原焦点。可从行右键「编辑」与预览头部「编辑」两处进入 / **Editing stays ours, as a modal** — the platform has no write path, so editing remains the plugin's `workspaceExplorer.write` Remote behind a `role="dialog"` + `aria-modal` modal: it reads the whole file (4 MB cap), saves with **`expectedVersion` + `expectedSize`** (refusing to overwrite an externally changed file) and shows `+N −M` plus the unified diff; Escape closes and restores focus. Reachable from the row context menu and the preview header.
- **预览头部动作** — 注册 `sidebar.right.tab.document.actions`,在平台预览头部提供「插入内容」与「编辑」两个本地化动作(owner props `{ absolutePath }` + 会话标准值给出 sessionId);平台未挂载文档预览时右键菜单仍可编辑 / **Preview header actions** — a `sidebar.right.tab.document.actions` contribution adds localized Insert content / Edit buttons to the platform preview header; the context menu still offers Edit when the document preview is not mounted.
- **整读语义对齐平台** — `remoteWholeText` 只按 `offset` 分页(不再传人为 `limit`),遵循 `lines`/`eof`/`version`,版本漂移即拒绝,并在拼接时恢复 `bytes` 隐含的尾换行/BOM,避免保存时改写文件首尾。

### 质量 Quality

- **DOM 集成测试闸门** — 新增 jsdom + React Testing Library 的 38 个用例(总计 **304 用例 / 21 文件**),渲染真实组件覆盖:树角色/`aria-level`/roving tabindex、方向键导航、行激活 → 平台预览地址、右键菜单目标形状与省略号、预览头部动作、编辑模态(焦点/保存请求形状/diff/冲突错误)、`/files` 命令、改动分组、800 行渲染预算与「显示更多」、搜索与 `:line` 键盘可达。用三个变异(tabIndex 恒 -1、去掉 `expectedVersion`、目录行标成 file)证明测试会失败。
- **补齐漏翻键** — 闸门发现「本轮改动」分组与附件拖拽提示的 6+1 个文案键从未加入词典(界面显示原始 key);已补齐 8 种语言,并新增**源码扫描守卫**:断言客户端每个 `tr('…')` 都存在于基准词典。

### 测试 Tests

- 304 个用例 / 21 个文件(node 单元 266 + jsdom DOM 38)。

## [v0.16.0] - 2026-11-30 — Agent 侧能力 / agent-facing

### 新功能 Feature

- **`/files` 客户端斜杠命令** — 通过平台 `ctx.commandUi.register` 注册 action 型命令,在 `/` 菜单里可搜、可本地化,裸调用打开「工作区文件」tab(不提交消息);与快捷键命令共用同一个"是否有会话面"判据,不可用时用 `SessionInput.notify` 给出本地化原因,而不是把 `/files` 当成普通消息发出去。命令面未挂载时插件其余部分照常工作 / **`/files` client command** — an action command registered through `ctx.commandUi.register`, searchable and localized, that opens the explorer tab without submitting a message; it shares the shortcut's session-surface check and reports a localized reason instead of letting `/files` fall through as chat text, and the plugin keeps working when the command surface is absent.
- **编辑结果可回看** — 保存后显示紧凑的 `+N −M`(预览头部 + 成功提示),并新增 **Diff 开关**:在预览面板里渲染 unified diff(3 行上下文、hunk 头、`+`/`-` 标记、200 行上限 + 「显示更多」)。算法是纯函数(公共前后缀裁剪 + LCS,4M 单元格预算外退化为整段替换以保证内存有界),CRLF/末尾换行/空文件/新文件/纯无改动/大改写都有单元测试 / **Review what you saved** — a compact `+N −M` in the preview header and success toast, plus a **Diff** toggle that renders a unified diff (3 context lines, hunk headers, 200-line cap with "show more"). The algorithm is pure (common prefix/suffix trim + LCS with a 4M-cell budget that degrades to whole-block replacement to keep memory bounded) and covers CRLF, trailing newline, empty/new/no-change files and large rewrites.

### 决策 / Decision

- **不做 `workspace_outline` 工具** — 平台已给 agent `read`(2000 行窗口、仅普通文件)、`glob`(上限 100)、`grep`(上限 250 命中);outline 只会重复这些扫描并额外引入符号解析器,**没有可测量的重复劳动**。决策记录(含复评条件)写在 `ROADMAP.md` §0.16 与 `docs/native-package.md` / **No `workspace_outline` tool** — the platform already gives the agent `read`, `glob` and `grep` with explicit caps; an outline would duplicate those scans and add a symbol parser with no measured duplication. The decision record and revisit conditions live in `ROADMAP.md` §0.16 and `docs/native-package.md`.

### 测试 Tests

- 245 个用例 / 12 个文件(新增 `diff` 19 例、命令注册接线用例)/ 245 cases across 12 files.

## [v0.15.0] - 2026-11-30 — 与内置互补 / compose with the built-ins

### 新功能 Feature

- **「本轮改动」分组** — 面板顶部新增本轮改动的文件列表,数据来自平台 `@deepseek-ai/dsh-workspace-changes`(`workspace/changes` 事件 + Host 摘要服务),经本插件的 `workspaceExplorer.changesSummary` Remote 取回;行复用普通行,可直接插入引用、预览、右键菜单与拖拽;没有改动、Host 未挂载该服务或事件已释放时整组隐藏 / **"Changes this turn" group** — a collapsible group above the tree lists the files changed in the current turn, fed by the platform `workspace/changes` event and its Host summary through the plugin's `changesSummary` Remote; rows are ordinary rows (insert reference, preview, context menu, drag) and the group hides itself when there is nothing to show.
- **引用文本规范化** — 插入的 `@` 引用改为平台 tokenizer 的**规范形式**(空白路径加引号、目录带尾斜杠、不拼 `:line`),因此发送后会被渲染成可点击的文件卡片并打开同一个原生预览,而不是一段纯文本 / **Canonical mentions** — inserted `@` references now use the platform tokenizer's canonical form (quoted whitespace paths, trailing slash for directories, no `:line`), so after sending they render as clickable file cards that open the same native preview instead of plain text.
- **拖拽真附件** — 把图片/PDF 从面板拖进输入框时,经 `@deepseek-ai/dsh-client-ui-file-drag` 的 `prepare()` 变成**真实附件**(字节取自 `workspaceFiles.readBytes`,16 MB 上限);文本文件仍插入 `@` 引用,拖到输入框外仍是引用 / **Real attachments on drag** — dragging an image/PDF into the composer now attaches the real file via `fileDrag.prepare()` (bytes from `workspaceFiles.readBytes`, 16 MB cap); text files still insert a reference, and drops outside the composer keep the reference behaviour.

### 未完成 / Deferred

- **复用 `sidebar.files.tree` Factory** — 未采用:该 Factory 是只读展示面,缺少行拖拽(payload)、选择事件(`onOpen/onToggle` 无 event)、`:line` 扁平命中行、`role=treeitem`/`aria-level` 与渲染上限等本插件已经依赖的能力。强行采用会回退 0.13 的 ARIA/键盘/选择与 0.15 的拖拽。已记录为上游扩展需求(见 `ROADMAP.md` §4 与 `docs/native-package.md`) / **Not adopted** — the built-in `sidebar.files.tree` factory is a read-only presentation surface: it has no drag payloads, no selection events, no flat `:line` rows, no `role=treeitem`/`aria-level` and no render cap, so adopting it would regress the 0.13 accessibility/keyboard work and the 0.15 drag work. Recorded as an upstream API extension request.

### 说明 Notes

- `changesSummary` 的会话资源作用域与平台 `ui-deliverables` 的摘要路由保持同级(未声明 `@Remote({ resources })`),因为非 owner Peer 的场景还没有远程 Host 可验证;这一点与 0.14 的远程 Host 验证缺口一起记录在 ROADMAP。
- 拖拽附件的 `prepare()` 是 pointerdown 异步预读,极快的拖动会回退成 `@` 引用文本;输入框不接受附件时投放会被平台忽略。

### 测试 Tests

- 223 个用例 / 11 个文件(新增 `changes` 9 例、`mention` 18 例,Remote/平台/接线用例扩展)/ 223 cases across 11 files.

## [v0.14.1] - 2026-11-28

> 只加固 Host 侧入参校验与内容搜索的截断语义:Remote 形状、权限边界、`/dsh-we/api/*` 均无新增入口。版本号未提升。

### 加固 Hardening

- **Remote 入参严格校验** — `workspaceExplorer.write` / `contentSearch` 在碰文件系统或启动子进程之前完整校验请求体:非对象请求、空 / 含 NUL / 超过 4096 字符的路径、非字符串内容、超过 8MB 的写入内容、`expectedSize`(必须是非负整数)、`expectedVersion` / `sessionId`(必须是字符串)、`query`(trim 后非空且 ≤200 字符)、`ignore`(非空字符串数组,单项 ≤256 字符、最多 100 项)、`maxHits` / `maxFiles` / `maxFileBytes` / `maxPerFile`(必须是正整数,并被钳到服务端上限——只能收紧不能放宽)全部以 typed `workspace-explorer/bad-request` 拒绝(体积超限沿用 `workspace-explorer/too-large`);取消「畸形字段静默丢弃」的旧行为 / **Strict Remote input validation** — both `@Remote` methods fully validate their request object before touching the filesystem or spawning ripgrep: non-object requests, empty / NUL-containing / over-4096-char paths, non-string content, writes over 8 MB, non-integer `expectedSize`, non-string `expectedVersion` / `sessionId`, a `query` that is blank after trim or over 200 chars, `ignore` lists (non-empty strings, ≤256 chars each, ≤100 entries) and the four search caps (positive integers clamped to the server bounds — callers may tighten, never widen). Every failure is the typed `workspace-explorer/bad-request` code (`too-large` kept for oversized writes) instead of silently dropping malformed fields.
- **内容搜索的文件数上限真的会停 rg** — `maxFiles` 改由 rg `--json` 的 `begin` 记录流式计数(零命中文件也算),一到上限立即终止子进程,返回 `truncated: true` 与已解析的命中;早停时没有 `--stats` summary,`scanned` 退化为已消费文件数,正常跑完仍报 `stats.searches`;消费方主动终止不再被误判为 `ok:false`;取消与 15 s 超时路径不变 / **The content-search file cap actually stops ripgrep** — `maxFiles` is now counted from rg's `begin` records (files without matches included) and the child is terminated as soon as the cap is reached, returning `truncated: true` plus the hits parsed so far; an early stop has no `--stats` summary, so `scanned` falls back to the consumed-file count, while a completed scan still reports `stats.searches`; consumer-requested termination is no longer misclassified as `ok:false`, and cancellation plus the 15 s timeout path are unchanged.

### 说明 Notes

- **验证边界** — 只有单元用例与构建校验:`npx tsc --noEmit`、`npx vitest run`(183 用例 / 9 文件)、`npm run build`(两次构建 `lib/` 清单哈希一致)全绿;0.13 / 0.14 都**还没有浏览器 e2e**,远程 Host 场景(ROADMAP 0.14 第 5 项)仍 **未验证 / needs a remote host**,因此「真实 Gateway 下的畸形参数拒绝」与「远程 workspace 上的写/搜」尚未真机验证 / **Verification limits** — unit and build checks only: typecheck, 183 tests across 9 files, and two builds with an identical `lib/` manifest hash. Neither 0.13 nor 0.14 has a browser e2e, and the remote-Host item (ROADMAP 0.14 #5) is still **unverified / needs a remote host**, so malformed-argument rejection behind the real Gateway and write/search on a remote workspace remain unverified on a real remote host.

## [v0.14.0] - 2026-11-28 — Host 变一等 Remote

> 兼容性下限提升到 **0.2.2-rc.5**:第三方 Remote 是通过 rc.5 的 `$mount` 严格描述符与网关 SRC 回退验证的。

### 新功能 Feature

- **`workspaceExplorer` Remote 命名空间** — Host 不再注册任何 `/dsh-we/api/*` HTTP 路由:保存与内容搜索变成两个 `@Remote` 方法,由平台 Typert Gateway 负责 Peer 身份、授权、参数传递、取消与传输;插件不再注入 `webServer`,没有 HTTP 载体也能工作 / **The plugin's own `workspaceExplorer` Remote namespace** — saving and content search are two `@Remote` methods dispatched by the platform Typert Gateway (peer identity, authorization, arguments, cancellation and transport), and the plugin no longer injects `webServer`.
- **`write`** — 原子替换(`@deepseek-ai/dsh-atomic-write`,保留原文件权限位)、拒绝工作区外路径、拒绝符号链接目标、8MB 上限、按 `expectedSize`/`expectedVersion` 返回带码的 `workspace-explorer/file-changed` 冲突错误;允许根 = 已登记工作区 ∪ 部署沙箱 workspace 根 ∪ Session cwd(取不到任何根即默认拒绝) / **`write`** — atomic replace that keeps the file's mode, refuses paths outside the workspace and symlink targets, caps at 8 MB, and reports a typed `workspace-explorer/file-changed` conflict when `expectedSize`/`expectedVersion` no longer match; allowed roots are registered workspaces ∪ the deployment sandbox root ∪ the Session cwd, with default-deny when none resolve.
- **`contentSearch`** — 内容搜索改用平台打包 ripgrep(`@deepseek-ai/dsh-util-ripgrep` + `ctx.subprocess`):有界(命中/单文件/单文件大小/扫描数/超时)、可取消(直接终止 rg)、跳过噪声目录、隐藏文件可搜;结果形状(`hits[{rel,name,line,text,start,end}]`、`scanned`、`truncated`)保持不变 / **`contentSearch`** — workspace content search over packaged ripgrep (`dsh-util-ripgrep` + `ctx.subprocess`), bounded and cancellable, skipping noise directories while keeping hidden files, with the existing result shape.

### 移除 Removed

- **全部 `/dsh-we/api/*` 路由与手写门禁** — `createRoutes` / `guardRequest` / `sameOrigin` / `headerValue` / `isLoopbackOrigin` / `isRootAllowed` / `resolveRootPath` / `staysInsideRoot` / `isSymlinkTarget` / `registeredWorkspaceRoots` / 写入上限常量(检查本身保留,迁到 Remote 方法)/ 所有自建 JSON 路由及其 `webServer` 注入 / **All hand-rolled routes and request gates** — the route table, CSRF/Origin/content-type gate, workspace allowlist and realpath/symlink helpers move into the Remote method (their safety checks stay, covered by unit tests); no `webServer` inject remains.
- **客户端旧 HTTP 通道** — `api()`、`list`/`peek`/`tree`/`config` 的旧调用点、`shouldFallbackToLegacy` 回退策略、`fetchAllFiles`/树遍历缓存一并删除;列表/读取/按名搜索只走 `workspaceFiles`,写入/内容搜索只走 `workspaceExplorer`,失败如实展示 / **The client's legacy HTTP channel** — the fetch helper, every `/dsh-we/api/*` call site, the legacy fallback policy and the tree-crawl cache are gone; platform Remotes are the only data channel.
- **Host 死代码** — `listDir` / `readLinesPage` / `pageScanLarge` / `sniffBinary` / `buildTreeNodes` / 行索引缓存 / `/config` 运行期配置写入(设置仍由 `Config` schema + `configForms` 负责)/ **Dead host code** — directory listing, paged scanning, binary sniffing, tree building, the line-offset cache and the runtime `/config` mutation.

### 说明 Notes

- **为什么手写 contribution**:官方 Typert 生成器(`@deepseek-ai/dsh-typert-generator@0.2.2-rc.5`)只分析 DSH 单仓布局(`tsconfig.host.json` + `packages/` 项目引用),独立包无法运行它;因此 Host 走网关的 SRC 反射回退(文档化的降级路径,参数由业务方法显式校验),客户端手写一份与生成产物同形的 strict-descriptor contribution 并在自己的 client 插件里 `ctx.remote.$mount`(平台只在 `dsh-api-remotes` 里静态挂载内置命名空间)。证据与边界见 [`docs/native-package.md`](./docs/native-package.md) / **Why the descriptors are hand-written** — the upstream generator only analyzes the DSH monorepo layout, so the Host relies on the Gateway's documented SRC reflection fallback (each method validates its own input) and the Client mounts a hand-written contribution with the same shape and strict codecs from its own plugin.
- `dsh-host-webserver` devDependency removed; new build-time-only devDependencies: `@deepseek-ai/dsh-typert-protocol`、`@deepseek-ai/dsh-util-ripgrep`、`@deepseek-ai/dsh-atomic-write`、`@deepseek-ai/dsh-subprocess`。它们是 DSH 安装树里的共享包(运行时由 `dsh-app-boot` 的安装优先解析供给 profile 插件),因此构建期外置、不进本包运行时依赖。
- 标准 TS 装饰器(`@Remote`)由构建配置里的 TypeScript 转换插件下放(rolldown/oxc 与 esbuild 都不认 ES 装饰器语法);vitest 用同一份转换,保证测试跑的是真实源码。

### 测试 Tests

- 178 个用例 / 9 个文件:新增 Remote 契约与写入安全(`test/remote.test.ts`,19)、ripgrep 搜索(`test/search.test.ts`,22)、explorer contribution/失败码(`test/platform.test.ts`)、挂载接线(`test/wiring.test.ts`);随自研路由删除的 `test/routes.test.ts` 与 `test/host.test.ts` 一并下线 / 178 cases across 9 files, with new coverage for the Remote contract, write safety, ripgrep search, the hand-written contribution and the mount wiring; the route and legacy-host suites were deleted with the surface they covered.

## [v0.13.0] - 2026-11-28 — 平台收尾

### 新功能 Feature

- **补齐 8 种语言** — 除 zh/en 外新增 `ja` / `es` / `fr` / `de` / `ru` / `pt`,与 DSH 内置语言 id 对齐(第三方包必须复用内置 id,只注册自己的命名空间);词典集中到 `src/client/locales.ts`,并新增 `test/i18n.test.ts` 校验 8 种语言的 key 集合、`{n}`/`{s}`/`{q}` 占位符、非空值与「未漏翻」,缺词时回退链为 en → zh → key / **Eight languages** — adds the six remaining DSH built-in ids with a shared locale module, a parity test (same keys, same placeholders, no untranslated copies) and an en → zh → key fallback chain.
- **快捷键命令** — 通过 `ctx.shortcuts.register` 注册 `workspace.explorer.open`(默认 ⌘/Ctrl+Shift+E),命令标签本地化、别名可搜索、可用性由自己判定(没有会话面时返回本地化的拒绝原因);不占用任何既有默认绑定 / **Shortcut command** — `workspace.explorer.open` (⌘/Ctrl+Shift+E) with a localized label, searchable aliases and its own availability check; verified that no shipped default already uses that binding.
- **tab 标题图标 + 引导页图标** — 注册 keyed `sidebar.right.pane.tab.title`(文件夹图标 + 标题,不再只有纯文字),并给引导页条目补 `guide[].icon`;图标自绘,不引入 `ui-primitives` / **Tab chip and guide icons** — a keyed title slot plus a guide glyph, drawn locally so no runtime dependency on `ui-primitives` is added.

- **面板状态按会话持久化** — 根目录 / 展开项 / 搜索词 / tab 页按 Session 存进 `localStorage`(带版本前缀),并给 tab 类型加 `keepMounted`,折叠侧栏或切换会话回来不再丢浏览位置;读写都做严格校验(拒绝 `..`、绝对路径、超长与脏 JSON),坏数据直接忽略 / **Per-session panel state** — root, expanded dirs, filter and active tab persist per Session, with `keepMounted` on the tab type so collapsing the sidebar or switching back keeps your place; every read/write is validated (no traversal, no absolute paths, no oversized or corrupt JSON).
- **无障碍:真正的 ARIA tree** — 容器 `role="tree"`(可多选)、行 `role="treeitem"` + `aria-level` / `aria-expanded` / `aria-selected` / `aria-current`,roving tabindex,方向键导航(↑↓ 移动、→ 展开/进入、← 收起/回父级、Home/End),焦点有可见描边;树行内的预览按钮与命中行号改为非聚焦的 `span`(等价操作走 P 键 / 右键菜单),消除 treeitem 内嵌套可聚焦控件的 a11y 硬伤;搜索结果(含内容命中行)也进入同一套键盘序列,且**键盘导航集合与渲染预算严格一致**(避免焦点指向未渲染的行);行内提示改为 `role="status"` 实时区域 / **Real ARIA tree** — container/treeitem roles with level/expanded/selected/current, roving tabindex, full arrow-key navigation and a visible focus ring; the in-row preview and hit-line affordances became non-focusable spans (P key / context menu cover the keyboard path), removing nested interactive controls from a treeitem, and the toast is a `role="status"` live region.
- **行内省略号菜单** — 每行右侧的「更多操作」按钮在按钮下方打开平台共享菜单(与右键同一份贡献、同一套动作),行悬停/聚焦时显示 / **Row ellipsis menu** — a per-row "more actions" affordance opens the same shared platform menu as right-click, revealed on hover/focus.
- **大仓库渲染预算** — 单次最多渲染 800 行,超出显示「显示更多」(每次 +800);搜索结果同样受约束;行样式加 `content-visibility: auto` + `contain-intrinsic-size`,让视口外的行跳过渲染工作 / **Large-repository render budget** — at most 800 rows per paint with a "show more" step (search results included), plus `content-visibility: auto` on rows so off-screen rows skip layout/paint.

### 测试 Tests

- 178 个用例 / 10 个文件(新增 12 个面板状态用例、34 个语言一致性用例、4 个接线用例)/ 178 cases across 10 files (12 panel-state, 34 locale-parity, 4 wiring).

## [v0.12.0] - 2026-11-28

P2:面板从浮层迁到**原生右侧栏 tab**,行右键菜单迁到**平台 `ctx.contextMenus`**。

### 新功能 Feature

- **原生右侧栏 tab** — 面板不再占用 `shell.overlay` 浮层,而是通过 `ctx.sidebarRightTabs.register({ id, kind, priority: 'extension', title, guide })` 注册成一等 tab 类型,正文以 keyed slot `sidebar.right.pane.tab`(key = 定义 id)挂载。于是白拿平台的停靠/浮出/全屏/分栏、每会话布局持久化、揭示发光、`aria-current`、焦点管理与窄屏布局;会话头部胶囊改为调用 `ctx.sidebarRight.openTab(kind)`(会自动展开侧栏)。浮层实现保留为旧组合兜底,`nativeTabEnabled` 为真时彻底不渲染 / **Native right-sidebar tab** — the panel registers as a first-class tab type through `ctx.sidebarRightTabs.register(...)` with its body in the keyed `sidebar.right.pane.tab` slot, inheriting docking/floating/fullscreen/split, per-session layout persistence, reveal flash, `aria-current`, focus management and narrow-screen layouts; the header pill now calls `ctx.sidebarRight.openTab(kind)`. The overlay stays as a fallback for older compositions and is not rendered when the native tab is available.
- **平台右键菜单** — 自研 `position:fixed` 下拉菜单整体删除,改为向 `ctx.contextMenus` 注册 `file` / `directory` 两个内置目标类别的贡献(插入引用 / 插入内容 / 跳到该行 / 复制路径),行元素用 `getTriggerProps(target, { onKeyDown })` 绑定。定位、焦点、Escape、方向键、Shift+F10、点外部关闭、失败提示(`failureLabel` + `notify`)全部交给平台;动作图标走 keyed slot `contextMenu.icon`,不引入 `ui-primitives`。因平台菜单本身已经服务内置文件树,同一套动作也会出现在其它插件触发的文件菜单里 / **Platform context menu** — the hand-rolled dropdown is gone; contributions register against the built-in `file` and `directory` target kinds (insert reference / insert content / open at line / copy path) and rows bind with `getTriggerProps`. Positioning, focus, Escape, arrows, Shift+F10, outside-click dismissal and failure feedback are the platform's; icons use the keyed `contextMenu.icon` slot. The same actions now appear in file menus opened by other plugins.

### 移除 Removed

- **`/dsh-we/api/native` 路由与 `@deepseek-ai/dsh-native-command` 依赖** — "在文件管理器中显示"改由 `ui-open-in-app` 走平台 `file`/`directory` 菜单提供,插件不再自行执行原生命令,少一个依赖、少一条可被调用的宿主能力 / **Native-reveal route and dependency removed** — reveal is provided by `ui-open-in-app` through the platform menu.
- **自研右键菜单样式与状态** — `.dshwe-ctx*` 样式、`ctxMenu` 状态、`nativeFm` 探测、5 个不再使用的 i18n 键 / custom menu styles, state, desktop probing and five dead locale keys.

### 说明 Notes

- 原生 tab 需要 `sidebarRightTabs`(DSH 0.2.2+),平台菜单需要 `ui-context-menu`(0.2.2-alpha.3+),两者都在 `engines.dsh: ">=0.2.2-rc.1 <0.3.0-0"` 覆盖范围内,并已加入 `dsh.client.inject`;缺失时降级为浮层 + 浏览器原生菜单。
- 同一份 `Panel` 同时服务 tab 与浮层两种形态,拖拽桥(`useDragBridge`)抽到 `OverlaySurface` 里:**只有对应形态真正挂载时才安装 document 级监听**,不会重复接管同一次投放。
- tab 形态的样式用 `.dshwe-panel.dshwe-panel-tab`(复合选择器)覆盖浮层定位,避免与基础规则的书写顺序纠缠。
- `openTab` 抛错(侧栏服务尚未挂上会话面)时自动降级回浮层,不会出现「点了没反应」。
- 新增 `test/wiring.test.ts`:用假 Cordis Context 驱动客户端 `apply()`,断言 tab 定义/正文/图标注册形状、`file`+`directory` 两类菜单贡献及其动作集合、其余挂载点仍存在,以及缺少新服务时不会抛错。

### 测试 Tests

- 129 个用例 / 8 个文件(新增 5 个 P2 接线用例)/ 129 cases across 8 files (5 new P2 wiring cases).

## [v0.11.0] - 2026-11-28

适配 DSH 0.2.2-rc.5,并把文件访问迁到平台官方工作区文件服务。

### 兼容与适配 Compatibility

- **`dynamic/` 保持旧行为** — 目录里的零构建粘贴版(`dynamic/host.js` + `dynamic/client.js`)仍是 0.2.0 时代的实现,不享受本次的门禁与平台迁移;它只作为「无构建实验」兜底,正式安装请走 npm 包 / **`dynamic/` is unchanged** — the zero-build paste variant stays on the 0.2.0-era implementation; the npm package is the supported path.

- **清单迁移到 `package.json`** — DSH 0.2.2 起 `dsh.plugin.json`、`manifest.json` 与 `package.json` 的 `dsh.plugin` 字段都不再有任何消费者(已全仓检索确认),原来的 `engines.dsh: ">=0.2.0"` 因此从未生效。现改为在 `package.json` 声明 `engines.dsh: ">=0.2.2-rc.1 <0.3.0-0"`(安装兼容性判定优先读它),删除两个历史清单文件 / **Manifest moved into `package.json`** — since DSH 0.2.2 nothing reads `dsh.plugin.json`, `manifest.json` or the `dsh.plugin` field (verified across the whole install), so the old `engines.dsh` never took effect. `engines.dsh: ">=0.2.2-rc.1 <0.3.0-0"` now lives in `package.json`, and both legacy manifests are gone.
- **依赖区间对齐 rc.5** — 原 `^0.2.0-rc.2` 按 semver 预发布规则**无法匹配** `0.2.2-rc.5`(实测 `satisfies` 为 false),`@deepseek-ai/cordis: ~4.0.4` 也不匹配实际的 4.1.0;全部升到 `0.2.2-rc.5` / `~4.1.0`,并移除已下线的 `@deepseek-ai/dsh-invariants` / `dsh-client-ui-slots` 依赖 / **Dependency ranges aligned to rc.5** — `^0.2.0-rc.2` could never resolve `0.2.2-rc.5` (semver prerelease rule; verified), and `~4.0.4` does not match the shipped cordis 4.1.0.
- **`dsh.client.inject` 修正** — `slots` 服务在 rc.5 由 `@deepseek-ai/dsh-client-ui-renderer` 提供(`super(ctx, 'slots')`),`@deepseek-ai/dsh-client-ui-slots` 已不是客户端行;改为声明真实依赖行:renderer / layout / sidebar / settings / sidebar-right / api-workspace-files 等 / **`dsh.client.inject` corrected** — the `slots` service now comes from `dsh-client-ui-renderer`; the inject list names the real client rows.
- **macOS 窗口拖拽区(`0.2.2-rc.1` 破坏性变更)** — rc.5 起只对 `[data-window-drag]` 行内部的控件自动 `no-drag`,覆盖窗口顶带的浮层必须自己声明。面板、弹窗与控件菜单均加 `data-window-drag-exclude`,避免顶部 48px 的点击变成拖动窗口 / **macOS window drag regions** — custom overlays covering the window top band must declare `data-window-drag-exclude`.

### 安全 Security

- **自建路由加请求门禁** — `/dsh-we/api/*` 是裸 `webServer` handler,不经过平台 Peer / `remoteAccess` 授权。现在只接受 `POST` + `content-type: application/json`(+ `Origin` 存在时必须是回环地址),跨站「简单请求」在读取 body 前即被 415 拒绝,封堵 CSRF / **Request gates on the legacy routes** — POST + JSON only, loopback-only Origin when present; cross-site simple requests are refused before the body is read.
- **工作区根白名单** — 根目录参数先做路径折叠(`..`/`.`/重复分隔符)再与宿主 `ctx.workspaceRegistry` 的登记目录比对,`/ws/../etc` 之类不再以字符串前缀通过;登记表存在时所有路径路由只接受工作区内路径,写入上限 8 MB / **Workspace-root allowlist** — the root is normalized before comparison against `ctx.workspaceRegistry`, so traversal prefixes no longer pass; path routes accept registered workspaces (and descendants) only; writes cap at 8 MB.
- **符号链接逃逸复核** — 白名单只比较请求里的字符串根,`<工作区>/link -> /etc` 仍会把读写带到工作区外;所有路径路由在落地前再按 `realpath` 复核(目标不存在时用最近的已存在祖先),写入额外拒绝目标本身是符号链接 / **Symlink containment** — every path route re-checks containment through `realpath` before touching the filesystem, and writes refuse a symlink target.
- **非回环部署不再被误伤** — 请求门禁原先只认回环 `Origin`;`dsh-host-webserver` 允许绑定具体网卡地址(局域网部署),这些页面自身就是非回环 origin。现在同时接受由 `ctx.webServer.getOrigin()` 推出的配置 origin(仍不信任 `Host` 头,防 DNS rebinding)/ **LAN deployments keep working** — the gate also accepts the configured `getOrigin()`, never the raw `Host` header.
- **路由可重复挂载** — 每条路由经 `ctx.effect` 注册并拿到 disposer,插件热重载不再因 `duplicate exact route` 激活失败 / **Routes unregister on reload** — each route registers through `ctx.effect`, so HMR/re-apply no longer trips `duplicate exact route`.

### 新功能 Feature

- **接入平台工作区文件服务** — 目录列举、分页读、二进制判定、按名搜索改为优先走官方 `ctx.remote.workspaceFiles`(`list` / `read` / `search`),根目录由会话工作区决定、受平台沙箱与权限约束、支持取消;旧 JSON 路由仅作为旧版 DSH 的回退(装配性失败才回退,权限/越界/超限等业务拒绝如实展示) / **Uses the platform workspace-files Remote** — `list` / `read` / `search` go through `ctx.remote.workspaceFiles` first (Session-bound, sandbox-aware, cancellable); legacy routes are a fallback for older hosts, and policy refusals are surfaced instead of bypassed.
- **目录与预览实时刷新** — 展开中的目录各自订阅 `workspaceFiles.changes`,失效时防抖重载该层;预览中的文件被外部改动时自动重读当前页(编辑态且已修改时不打扰) / **Live refresh** — expanded directories watch `workspaceFiles.changes`; the open preview reloads its page when the file changes outside (skipped while an edit is dirty).
- **内容命中跳到行** — 搜索结果的 `:line` 徽标可点击,按平台约定 `openResource(address, { params: { line } })` 在右侧栏原生预览中定位到该行 / **Jump to a hit line** — the `:line` chip opens the native sidebar preview at that line via `params.line`.
- **按名搜索改用宿主 ripgrep** — 平台面下文件名/路径搜索走 `workspaceFiles.search`(隐藏项与噪声目录按设置映射为 `includeHidden` / `excludedPaths`),不再递归爬整棵树;`respectGitignore: false` 与目录树保持一致(树会显示被 gitignore 忽略的文件,搜索也必须能找到);宿主 ripgrep 不可用时回退整树列举,避免「搜不到但文件明明在」 / **Name search via host ripgrep** — hidden/noise dirs map to `includeHidden` / `excludedPaths`; `respectGitignore: false` keeps search consistent with the tree, and a missing ripgrep falls back to the tree crawl.
- **编辑失败有反馈** — 全文读取被拒(超限/读不到)时不再「点了编辑没反应」,而是提示无法进入编辑 / **Edit refusal is explained** — a refused whole read now shows a message instead of silently doing nothing.
- **搜索可见性与目录树一致** — 文件名搜索始终排除噪声目录、始终包含隐藏文件(树本身显示点文件、宿主内容搜索也始终跳过噪声目录) / **Search visibility matches the tree** — name search always excludes noise dirs and always includes hidden files.
- **全文读取拒绝半份内容** — `readWholeText` 原先在任何失败时都回退旧通道,而旧 `peek?whole=1` 只在 ≤32KB 返回全文、否则返回**一页**;编辑模式会把一页当成全文写回,导致 32KB–4MB 文件被截断。现在平台失败按码区分:只有装配性失败才回退,且旧通道结果必须 `hasMore !== true` 且行数吻合才接受(顺带修掉了一个既有缺陷)/ **Whole-file reads never accept a partial file** — the legacy fallback is used only for assembly failures, and its result must be provably complete, fixing a silent truncation on save for 32 KB–4 MB files.
- **命名空间服务注入** — 平台面改为 `ctx.inject(['remote', 'remote.workspaceFiles'], ...)`:rc.5 每个 Remote 命名空间是独立 Cordis 服务(由 `dsh-api-remotes` 在父 `remote` 就绪后异步 `$mount`),只注入命名空间会让回调里读 `scope.remote` 直接抛错,只注入父服务又会撞竞态、永不重试;两个名字都注入才既能读到父面、又能等到命名空间挂载(与官方 `ui-sidebar-files` / `api-workspace-files` 的写法一致)/ **Namespace-service injection** — injecting both `remote` and `remote.workspaceFiles` is required: the namespace is an independently mounted Cordis service, and either name alone fails (throw, or a race that never retries).
- **符号链接文件仍可预览** — 平台 `read` 拒绝末端符号链接,`workspace-file/not-regular-file` 归入可回退失败;Host 旧通道落地前有 `realpath` 包含性复核,所以工作区内的链接文件照常预览,指向工作区外的照样被拒 / **Symlinked files stay previewable** — the platform refuses end symlinks, so that code falls back to the legacy route, which re-checks containment through `realpath`.
- **工作区根未知时不用平台面** — 会话 cwd 尚未就绪(`activeCwd === null`)时 `platformScope()` 一律回退旧通道:`search` 没有路径参数,根目录不确定就可能返回「别的工作区」的结果 / **No platform calls while the root is unknown** — avoids `search` answering from the wrong workspace during session warm-up.
- **监听器有界** — 实时刷新最多同时监听 24 个目录,并按绝对路径增量增删(展开/收起不再整批重建);流断开按 250ms/1s/3s 退避重连 3 次 / **Bounded watchers** — at most 24 directory streams, maintained incrementally, with 3 backoff reconnects.

### 测试 Tests

- 新增 `test/platform.test.ts`(条目/分页映射、UTF-8 字节预算、失败分类,以及用假 face 校验分页/整读/搜索的**回退决策**)、`test/security.test.ts`(方法/Origin/content-type/sec-fetch-site 门禁、根路径折叠、白名单边界、realpath 符号链接逃逸)与 `test/routes.test.ts`(**遍历整张路由表**断言每条路由都过门禁,并逐条探测「接受根目录的路由是否真有根门禁」,外加 `apply` 注册/清理/重挂载),共 128 个用例、8 个文件 / 128 cases across 8 files, including whole-table route gate probes and an apply/reload registration test, so a future ungated route or a broken disposer fails the suite.

## [v0.10.0] - 2026-10-12

### 新功能 Feature

- **插件自保护(崩溃隔离)** — 实测发现 DSH web boot 要求所有插件条目激活成功,任一 client 插件在 `apply` 抛错会让**整个前端启动失败**;因此客户端 `apply` 现整体 try/catch(异常只降级本插件并记录 `console.error`),四个挂载点(抽屉/面板/输入桥/设置页)均包渲染错误边界,插件内部异常不再可能拖垮 DSH / **Plugin self-protection (crash isolation)** — we verified that DSH's web boot requires every plugin entry to activate, so any client plugin throwing in `apply` takes down the entire frontend. The client `apply` is now fully wrapped in try/catch (failures degrade only this plugin and log `console.error`), and all four mount points (drawer / panel / input bridge / settings) are wrapped in render error boundaries — an internal exception can no longer bring DSH down.
- **打开文件 → 侧栏原生预览** — 行右键菜单新增「在侧栏预览」:按 DSH `fileAddressFor` 约定构造 `dsh-resource://file/session/<sessionId>/<path>` 地址并调用 `sidebarRight.openResource`,在右侧栏打开原生文件预览(与 chat 的 openFile / reference 的 openReference 落点一致);无活动会话或旧版 DSH 无 `sidebarRight` 服务时隐藏该项 / **Open file → native sidebar preview** — the row context menu gains "Preview in sidebar": it builds the `dsh-resource://file/session/<sessionId>/<path>` address per DSH's `fileAddressFor` convention and calls `sidebarRight.openResource`, opening the native file preview in the right sidebar (the same endpoint as chat's `openFile` / reference's `openReference`). The item is hidden when there is no active session or the host lacks the `sidebarRight` service.
- **复制路径 / 在文件管理器中显示** — 文件与目录行新增右键菜单:「复制路径」写入剪贴板并给出瞬时提示;「在访达/资源管理器中显示」经新路由 `/dsh-we/api/native` 调 `@deepseek-ai/dsh-native-command` 的 `revealNativePath` 在宿主桌面打开;客户端启动时探测 `status`,无桌面环境(如 headless Linux)自动隐藏 reveal 项 / **Copy path / Reveal in file manager** — file and directory rows now have a context menu: "Copy path" writes the absolute path to the clipboard with a transient toast; "Reveal in Finder/Explorer" goes through the new `/dsh-we/api/native` route into `@deepseek-ai/dsh-native-command`'s `revealNativePath` on the Host desktop. The client probes `status` on mount and hides the reveal item on desktop-less hosts (e.g. headless Linux).
- **宿主侧内容搜索** — 新增 `/dsh-we/api/search` 路由与 `searchContent`(大小写不敏感逐行子串匹配):面板搜索框现在同时做**文件名匹配**与**内容匹配**,内容命中行展示「文件名 :行号 + 命中高亮片段」,点击即插入引用;噪声目录永不进入、二进制与 >1MB 文件跳过,受「扫描文件数 / 命中数 / 单文件命中行数」三重上限保护 / **Host-side content search** — new `/dsh-we/api/search` route backed by `searchContent` (case-insensitive per-line substring matching). The panel search box now runs **file-name matching** and **content matching** side by side; content hits render as "file :line + highlighted snippet" rows and a click inserts the reference. Noise dirs are never walked, binary and >1MB files are skipped, and the scan is bounded by file-count / hit-count / per-file-hit caps.
- **面板设置持久化** — Host 入口导出 `Config`(`.volatile()` schema),面板五项设置(隐藏噪声目录 / 显示文件大小 / 路径样式 / 预览行数 / 面板宽度)经 DSH 0.1.7+ settings 域写入当前 Profile(`cordis.patch.yml`),重启后依然生效;客户端经 `configForms` 服务绑定 `workspace-explorer` 命名空间,与设置页共享同一份值 / **Persisted panel settings** — the host entry now exports a `Config` (`.volatile()` schema); all five panel settings (hide noise dirs / show file size / path style / preview lines / panel width) persist into the current profile through the DSH 0.1.7+ settings domain (`cordis.patch.yml`) and survive restarts. The client binds the `workspace-explorer` namespace via the `configForms` service, so the plugin settings page and the Host share one source of truth.
- **旧版自动回退** — 客户端经 `ctx.inject(['configForms'])` 接入;旧版 DSH / 零构建动态版没有该服务时自动退回内存级配置(与 0.9.0 行为一致),核心功能不受影响 / **Graceful fallback on older hosts** — the client opts in via `ctx.inject(['configForms'])`; on older DSH versions / the zero-build dynamic bundle where that service does not exist, it silently falls back to in-memory config (same behavior as 0.9.0) and core features are unaffected.

## [v0.9.0] - 2026-09-30

### 兼容 DSH 0.2.0 Compatibility with DSH 0.2.0

- **目录选择迁移** — 添加工作区改为 `ctx.get('uiWorkspace').pickDirectory()`(DSH 0.2.0 把 `workspaces.pickDirectory` 移到了 workspace 导航服务);仍保留 `workspaces.pickDirectory` 作为 0.1.5 回退 / **Directory picker migration** — "Add workspace" now calls `ctx.get('uiWorkspace').pickDirectory()` (DSH 0.2.0 moved `workspaces.pickDirectory` onto the workspace navigation service); the 0.1.5 `workspaces.pickDirectory` path is kept as a fallback.
- **当前会话读取** — 0.2.0 的 `SessionListState` 已无 `current`,改用 `uiSession.adapter.current` 的 `key` 取 sessionId,并同时订阅 `sessions.list` 与 `adapter.current` 更新输入桥 cwd;`@` 菜单与面板根目录因此不再需要面板先打开 / **Current session lookup** — 0.2.0's `SessionListState` no longer has `current`; the sessionId now comes from `uiSession.adapter.current`'s `key`, and both `sessions.list` and `adapter.current` are subscribed to refresh the input-bridge cwd, so the `@` menu and panel root no longer require the panel to be open first.
- **服务延迟解析** — `workspaces` / `uiWorkspace` 在 `apply()` 时可能尚未创建,改为调用时按需 `ctx.get` 并在就绪时打印诊断行 / **Lazy service resolution** — `workspaces` / `uiWorkspace` may not exist yet when `apply()` runs; they are now resolved via `ctx.get` at call time, with a diagnostic line logged once cordis reports them ready.
- **输入桥 fallback 修复** — 0.1.5 起 `inputFace.actions` 已不存在,回退桥改用 `inputFace.setDraft`,拖拽与 `@` 选择在 dock 未挂载时也能插入 / **Input bridge fallback fix** — `inputFace.actions` has not existed since 0.1.5; the fallback bridge now uses `inputFace.setDraft`, so drag-and-drop and `@` selection still insert when the dock is not mounted.
- **依赖与构建对齐 0.2.0** — `@deepseek-ai/*` devDependencies 升到 `0.2.0-rc.2`、`@deepseek-ai/cordis` 升到 `~4.0.4`;`dsh.client.inject` 改为 0.2.0 的 client 包集合(新增 ui-workspace / ui-session / api-workspace-controller,移除 dsh-client-runtime);tsdown platform seed 同步;`dsh.plugin.json` 新增 `engines.dsh: ">=0.2.0"` / **Dependencies and build aligned to 0.2.0** — `@deepseek-ai/*` devDependencies moved to `0.2.0-rc.2` and `@deepseek-ai/cordis` to `~4.0.4`; `dsh.client.inject` now lists the 0.2.0 client packages (adds ui-workspace / ui-session / api-workspace-controller, drops dsh-client-runtime); the tsdown platform seed matches; `dsh.plugin.json` declares `engines.dsh: ">=0.2.0"`.
- **会话工作区降级** — 0.2.0 没有 `recentWorkspaceId`,面板根目录按「会话 cwd → 第一个工作区」顺序取值 / **Session workspace fallback** — 0.2.0 has no `recentWorkspaceId`; the panel root falls back from the session cwd to the first workspace.

## [v0.6.3] - 2026-08-25

### 改进 Improvement

- **Star 提示精简** — 设置页 Star 好评区域去掉开发者名称,改用 CSS Module 类名替代内联样式,更简洁优雅 / **Streamlined Star prompt** — removed developer name from settings star section, switched from inline styles to CSS Module classes for a cleaner look.

## [v0.6.2] - 2026-08-25

### 新功能 Feature

- **Star 好评提示** — README 和插件设置页新增 GitHub Star 好评入口;徽章栏新增 Star 数量徽章;设置页顶部展示 Star 链接 / **Star prompt** — README and plugin settings page now show a GitHub Star call-to-action; badges include a Star count badge; settings page header displays Star link.

## [v0.6.1] - 2026-08-21

### 修复 Fix

- **`@` 触发源自动发现工作区** — `@` 文件菜单不再依赖面板打开;通过 sessions 服务自动获取当前会话的 cwd 作为工作区根目录 / **`@` trigger auto-discovers workspace** — the `@` file menu no longer requires the panel to be open; the current session's cwd is automatically used as the workspace root via the sessions service.
- **输入桥 fallback** — 当 `DockBridge` 组件未挂载时(会话未激活或 dock 槽位未渲染),通过 `conversation.input` 服务自动设置输入桥,确保拖拽和 `@` 选择能正常插入文本 / **Input bridge fallback** — when the `DockBridge` component is not mounted, the input bridge is automatically set via the `conversation.input` service, ensuring drag-and-drop and `@` selection can insert text.
- **文件引用格式统一** — `@` 菜单选择、拖拽文件/文件夹、面板点击、多选批量插入全部统一为 `@` 前缀 + `refStyle` 设置(相对/绝对路径) + 目录追加 `/`;拖拽文件夹从目录树格式改为 `@dir/` 引用 / **Unified file reference format** — `@` menu selection, drag-and-drop, panel click, and multi-select batch insert all use the same format: `@` prefix + `refStyle` setting (relative/absolute) + trailing `/` for directories; dragging a folder now inserts `@dir/` instead of a directory tree.

## [v0.6.0] - 2026-08-21

### 里程碑 M2 — 写路径 Write path

- **Split view 预览面板** — 预览从底部弹窗改为左侧滑出面板(340px),文件树被推向右侧,弹窗宽度自动撑宽并带平滑过渡动画 / **Split view preview panel** — preview moves from bottom popup to a left-side sliding panel (340px), the file tree is pushed right, and the popup width animates smoothly.
- **文件图标可点击** — 文件行新增👁预览按钮(在文件图标前),点击打开左侧预览面板;当前正在预览的文件行显示蓝色圆点指示器 / **Clickable preview icon** — a 👁 preview button appears before the file icon in each file row; clicking opens the left preview panel; the active file shows a blue dot indicator.
- **文件编辑模式** — 预览面板支持编辑:点击「编辑」按钮进入 textarea 编辑态,支持保存/放弃/取消;保存时检测文件外部修改(对比文件大小) / **File editing mode** — the preview panel supports editing: click "Edit" to enter textarea mode with save/discard/cancel; save detects external file changes (size comparison).
- **Host 写入路由** — 新增 `/dsh-we/api/write` 路由,支持文件写入与 change detection / **Host write route** — new `/dsh-we/api/write` route with file writing and change detection.
- **按钮样式统一** — 所有操作按钮(插入引用/插入内容/保存/放弃/编辑)使用统一样式 / **Unified button styles** — all action buttons (insert reference/insert content/save/discard/edit) use consistent styling.

### 开发体验 Developer experience

- **本地调试文档** — 新增 `docs/local-debugging.md`,完整记录 dev profile 搭建、symlink 链接、快捷脚本使用 / **Local debugging guide** — new `docs/local-debugging.md` documenting dev profile setup, symlink linking, and helper scripts.
- **dev profile 快捷脚本** — `~/.dsh/profiles/dev/add-plugin.sh` 和 `rm-plugin.sh` 支持一键添加/移除本地插件 / **Dev profile helper scripts** — one-click add/remove local plugins.

### 修复 Fix

- **按钮高度统一** — 所有 `dshwe-prevbtn` 按钮统一为 height:28px、padding:0 10px / **Unified button height** — all `dshwe-prevbtn` buttons now use height:28px, padding:0 10px.
- **分页按钮圆角统一** — `dshwe-pager-btn` border-radius 从 7px 改为 8px,与其他按钮一致 / **Unified pager border-radius** — `dshwe-pager-btn` border-radius changed from 7px to 8px.

## [v0.5.2] - 2026-08-19

### 单元测试接入 Unit tests

- 引入 **vitest**:新增 `test/format.test.ts`(12 例)与 `test/host.test.ts`(29 例)共 41 例,覆盖路径安全校验、目录列表、分页读取、二进制嗅探、目录树生成与格式化工具;host 内部函数(`resolveRel`/`listDir`/`readLinesPage`/`pageScanLarge`/`sniffBinary`/`buildTreeNodes`/`cfg`)标注 `@internal` 导出供测试断言,不构成公开 API / **vitest** is now wired in: 41 tests across `test/format.test.ts` (12) and `test/host.test.ts` (29) covering path-safety checks, listing, paging, binary sniffing, tree building and formatting; host internals are exported as `@internal` (not public API) for test assertions.
- `npm test` / `npm run test:watch` 脚本与 `vitest.config.ts` 就位 / `test` and `test:watch` scripts plus `vitest.config.ts` in place.

### Host 安全与性能 Security & performance

- **路径安全校验统一化**:新增 `resolveRel(root, rel)` 作为「工作区根目录 + 相对路径」唯一寻址入口,拒绝空根与含 `''/./..` 危险段的 rel,`/dsh-we/api/list|peek|tree` 全部走该校验,杜绝任意路径读取 / **Unified path safety**: new `resolveRel(root, rel)` is the single root+rel resolver rejecting empty roots and dangerous `''/./..` segments; all three `/dsh-we/api/list|peek|tree` routes route through it, closing arbitrary path reads.
- **大文件翻页提速**:新增行起始字节缓存(`lineIndexCache`,最多保留 64 个文件、缓存上限 200 万行),翻页复用已扫描结果而非每页从头重扫 O(n);文件完全扫描后可返回精确行数 / **Faster large-file paging**: a line-start byte-offset cache (`lineIndexCache`, ≤64 files, ≤2M lines) reuses prior scans instead of re-scanning O(n) per page; exact line counts once a file is fully scanned.
- peek 请求体从 `path` 改为 `root` + `rel`(兼容旧 `path` 字段)/ peek now takes `root` + `rel` (legacy `path` still accepted).

### Client

- 格式化工具抽为纯函数模块 `src/client/format.ts`(`fmtSize`/`basename`/`extOf`/`formatTreeBlock`),面板复用并在浏览器端单测 / formatting helpers extracted to pure `src/client/format.ts`, reused by the panel and unit-tested in Node.
- 原生包与动态粘贴版同步重建(`lib/client.js` 等)/ native bundle and paste-in client rebuilt in sync.

## [v0.5.1] - 2026-08-17

### 入口升级 Entry pill

- **会话头部入口改为「功能名称 + 图标」胶囊**,与 DSH 原生 **Session log 下载按钮**同款样式(描边圆角胶囊、名称在左、文件夹图标在右,高亮主题色):会话头部入口从纯图标按钮升级为「工作区文件 / Workspace Files」胶囊,打开面板时胶囊呈激活态 / The session-header entry is now a **feature-name + icon capsule** matching the native **Session log** download button (bordered pill, label left, folder icon right, business-primary active state): the entry reads "工作区文件 / Workspace Files" and lights up while the panel is open.
- 原生包(`src/client/index.tsx` + `lib/client.js`)与动态粘贴版(`dynamic/client.js`)同步更新;新增 `drawer.label` 词典键(zh/en) / Both the native bundle and the dynamic paste-in client were updated in sync; a new `drawer.label` locale key (zh/en) drives the button text.
- 演示页与 GIF 重录:`demo/index.html` 重构为与当前产品一致的模拟(会话头部胶囊入口 + Tab 栏 + 多选操作条 + 目录拖拽目录树 + 分页预览 + 设置页),`demo/preview.gif` 重新录制展示新入口与 M1 特性 / The interactive demo and GIF were rebuilt: `demo/index.html` now mirrors the current product (header pill entry, tabs, selection bar, folder-drag tree text, paginated preview, settings), and `demo/preview.gif` was re-recorded to show the new entry and the M1 read-path features.

## [v0.5.0] - 2026-08-17

### 里程碑 M1 — 读路径体验 Read-path UX

- **多选批量插入** — Shift 点击扩展选择区间、⌘/Ctrl 点击切换选择,选中后底部操作条一键插入:文件 → `[file: 路径]` 引用,目录 → 目录树文本 / **Multi-select & batch insert** — Shift extends the selection range, ⌘/Ctrl toggles; a bottom action bar batch-inserts files as references and folders as compact tree listings.
- **目录拖拽** — 目录行现在也可拖拽:落点处异步生成**限层数(默认 3 层)的紧凑目录树文本**(`name/` + `├──` 树形,噪声目录过滤、200 条上限),拖入输入框内同样拦截替换为树文本 / **Folder drag & drop** — folders are draggable; on drop the client fetches a depth-limited compact tree listing and inserts it, including drops inside the composer.
- **分页全量预览** — 预览不再截断在 60 行 / 200KB:上一页 / 下一页按行翻页(每页行数跟随「预览行数」设置),显示总行数与当前页;「插入内容」对小文件(≤32KB)改为整文件取回 / **Paginated full preview** — prev/next paging through the whole file (page size follows the "preview lines" setting) replaces the 60-line / 200 KB cap; "insert content" fetches the entire ≤32 KB file.

### Host

- `/dsh-we/api/peek` 支持 `offset` / `limit` / `whole`:小文件(≤4MB)整读、行数精确;大文件块扫描定位行区间(行数未知);二进制前 8KB 嗅探 / peek now takes offset/limit/whole; ≤4 MB files read whole for exact line counts, larger files page-scanned in chunks, binary sniffed on the first 8 KB.
- 新增 `/dsh-we/api/tree`:递归收集目录树节点(深度 ≤6、条目预算 ≤200 默认,噪声目录过滤)/ New `/dsh-we/api/tree` route: recursive tree nodes with depth/entry budgets.
- 动态版同步:新增 `ws-tree.tree` RPC;`ws-tree.peek` 支持 offset/limit/whole(动态备用路径无 offset 读取,>8MB 文件走 tooLarge 优雅降级)/ Dynamic host synced: new `ws-tree.tree` RPC; peek supports paging (the paste-in backup path pages within 8 MB, degrades gracefully beyond).

### 修复 Fix

- **构建顺序修复**:`npm run build` 改为 `tsdown && tsc -p tsconfig.build.json`——此前 tsc 先输出 `lib/types` 再被 tsdown 的 clean 清掉,导致包里 `exports.types` 悬空(TS 用户装包后类型引用报错)/ **Build-order fix**: build now runs `tsdown && tsc -p tsconfig.build.json` — previously tsc emitted `lib/types` and tsdown's clean then wiped it, leaving dangling `exports.types` for TS consumers.
- 动态 host:`fs.readText` 返回 string,去掉多余的 TextDecoder 解码(此前抛 "The list argument must be …")/ Dynamic host no longer TextDecoder-decodes `fs.readText` strings (it previously threw).
- 全链路公开链接统一为小写规范域名 `jiyr0119.github.io`(与 GitHub Pages canonical `html_url` 一致)/ All public links normalized to the lowercase canonical `jiyr0119.github.io`.
- **交互式预览已隐藏**:README 移除在线预览链接与 Pages 徽章,Pages 工作流改为仅手动触发;npm homepage 改指 GitHub 仓库 / **Interactive preview hidden**: the online preview link and the Pages badge were removed from the READMEs, the Pages workflow now runs manually only, and the npm homepage points at the GitHub repo.

## [v0.4.0] - 2026-08-17

### 交互重构 Interaction overhaul (popup + file-tree entry)

- 面板从「details 列抽屉」改为**浮动弹窗**:由会话头部(与 session log 同排)的**文件树图标**打开,带淡入/缩放展开动画 / Panel is now a **floating popup** opened by a **file-tree icon** in the session header (beside the session log), with a fade/scale-in animation.
- **弹窗位置实时测量**:位于会话头部底部与输入框(composer)顶部之间,绝不遮挡输入框;窗口缩放、header/composer 布局变化时自动跟随 / **Live-measured position** between the session header and the composer; follows window & layout changes automatically.
- 移除 `sidebar.footer.action` 侧边栏按钮(以空占位注册顶掉旧版原生包残留按钮),唯一入口为会话头部图标 / The sidebar footer button was removed (placeholder registration supersedes the legacy native bundle's button); the session-header icon is the single entry.
- 不再依赖壳的 `layout.openDetails/closeDetails` 与 details 列,避免抢占壳的「工具调用详情」功能 / No longer drives the shell's details column (`layout.openDetails/closeDetails`), so the shell's tool-details panel stays untouched.

### 修复 Fix

- 保留 v0.3.2 的 `webServer.register` 逐条注册修复与 v0.3.1 的 `cordis.patch.yml` 引号修复(原生安装路径) / Kept the v0.3.2 per-route `webServer.register` fix and the v0.3.1 quoted `cordis.patch.yml` fix (native install path).
- `DockBridge` 对 `useInput` 空值守卫,避免输入桥崩溃 / `DockBridge` guards a missing `useInput` prop.
- 弹窗动画尊重 `prefers-reduced-motion` / Popup animation respects `prefers-reduced-motion`.

## [v0.3.2] - 2026-08-17

### 修复 Fix

- **`webServer.register` 传数组导致路由全部静默失效**:真实 `register()` 只接受单个 route,数组被塞进前缀表(key=undefined),`/dsh-we/api/list|peek|config` 全部未注册 → 浏览器 `fetch().json()` 报 `Unexpected end of JSON input`。改为逐条注册(用真实 WebServer 服务验证:三路由全部注册 + list/config/peek 正常)/ `register()` was called with an array, which silently no-oped (routes never registered → empty responses). Now registered one by one and verified against the real WebServer service.

### 交互 Interaction

- 面板改为**右上角 dock 式侧边面板**(对标 dsh-web-ui 右侧面板):贴顶吸边、左边框 + 左阴影、左下圆角;左边缘 6px 拖把可拖宽(280–640px)/ Panel is now a **top-right docked side panel** (dsh-web-ui style): flush to the top-right corner, left edge + shadow, drag handle to resize (280–640px).

## [v0.3.1] - 2026-08-17

### 修复 Fix

- **`cordis.patch.yml` YAML 语法错误**:`name` 的作用域包名未加引号(`@` 不能作为 YAML 裸标量起始字符),导致 `dsh web` 启动解析补丁时报 `bad indentation of a mapping entry` 崩溃。已加引号并对齐官方格式 / Unquoted `@`-scoped package name in `cordis.patch.yml` broke `dsh web` boot; value is now quoted to match the official bundle patches.

## [v0.3.0] - 2026-08-17

### 交互改造 Interaction overhaul (dsh-better-sidebar style)

- 面板**顶部 Tab 栏**(文件 / 设置),点击顶部切换页面 / Top **tab bar** (Files / Settings) at the top of the panel.
- **设置页**逐项开关/下拉,实时生效:隐藏噪声目录、显示文件大小、引用格式(相对/绝对)、预览行数、面板宽度 / **Settings page** with live toggles & selects: hide noise dirs, show sizes, reference format, preview lines, panel width.
- 设置同步进 DSH 设置壳(`设置 → 工作区文件`)/ Settings also mirrored into the DSH Settings shell (Settings → Workspace Explorer).
- Host 新增 `ws-tree.config` RPC(动态版)与 `/dsh-we/api/config` 路由(原生版):噪声目录 / 预览行数可调 / New `ws-tree.config` RPC (dynamic) and `/dsh-we/api/config` route (native): noise dirs / preview lines tunable.
- **原生包同步新交互**:`src/client/index.tsx` 重写为顶部 Tab + 设置页,`lib/index.js` + `lib/client.js` 重建(56KB)/ Native bundle rebuilt with the new interaction.

## [v0.2.0] - 2026-08-17

### 原生化 Native package

- 重构为**原生单包**(仿 dsh-better-sidebar 模板):Host `src/index.ts`(webServer JSON 路由 `/dsh-we/api/list` + `/peek`)+ 浏览器 bundle `src/client/index.tsx`(`dsh.plugin.json` client.main,`__ModuleLoader__` 格式)
- 构建产物:`lib/index.js`(ESM host)+ `lib/client.js`(CJS browser,42KB)+ `lib/types`
- 动态版保留至 `dynamic/host.js` + `dynamic/client.js`(零构建粘贴路径)
- `dsh plugin --profile web add @jiyr0119/dsh-workspace-explorer@latest` 后浏览器面板可挂载(真实 DSH 挂载验证待完成)

## [v0.1.1] - 2026-08-17

### 新增 Added

- GitHub Pages 交互式预览 `demo/index.html`(面板打开时聊天区自动让位)/ Interactive GitHub Pages preview (`demo/index.html`; the chat area yields to the panel when opened).
- 演示 GIF `demo/preview.gif`,内嵌于两份 README / Demo GIF embedded in both READMEs.
- npm 可发布源码包 `@jiyr0119/dsh-workspace-explorer` / npm-publishable source package.
- 原生 DSH 包路线文档 `docs/native-package.md` / Native-package roadmap doc.
- 市场截图素材 `assets/screenshots/` / Storefront screenshot assets.
- 文件名搜索过滤(平铺结果 + 匹配计数)/ Filename search & filter (flat results + match count).
- 文件预览(前 60 行)与小文件内联插入(≤32KB)/ Inline preview (first 60 lines) + content insertion for small files (≤ 32 KB).
- 国际化:zh/en 词典,面板跟随 DSH 界面语言 / i18n: zh/en dictionaries via the DSH locale service, follows the DSH UI language.
- 预览/插入图标 hover 小手光标;面板顶部锚定限高,不遮挡底部输入框 / Pointer cursor on preview/insert icons; panel top-anchored with bounded height so the composer stays visible.
- 演示页支持中英切换 / Demo page language toggle (zh/en).
- `dsh.bundle` 可安装契约(`cordis.patch.yml` + `index.js`)/ `dsh.bundle` installability contract.

### 变更 Changed

- README 改为英文默认 + 中英切换(`README.md` / `README.zh.md`)/ READMEs restructured: English default with a language switch.
- 仓库迁移至 `~/workspaceforme` 根目录 / Repo moved to `~/workspaceforme`.

## [v0.1.0] - 2025-08-14

首个正式版本 / First official release。

### 功能 Features

- 右侧浮层面板展示工作区目录文件树,顶部可切换/添加工作区
  Right-side panel with the workspace file tree; switch or add workspaces from the top bar.
- 目录懒加载展开,自动隐藏 `node_modules` / `.git` / `dist` 等噪声目录
  Lazy-loading directories; noise dirs (`node_modules`, `.git`, `dist`, …) hidden automatically.
- 按扩展名着色的实心文件类型图标(TS / JS / Python / JSON / Markdown / 图片 / 配置 / 脚本等)
  Filled, color-coded file-type icons per extension (TS / JS / Python / JSON / Markdown / image / config / shell, …).
- 点击或拖拽文件,把 `[file: 路径]` 引用插入聊天输入框(拖入输入框内走原生光标插入)
  Click or drag a file to insert a `[file: path]` reference into the composer (native caret insert when dropped inside the textarea).
- 侧边栏底部「文件」开关按钮
  Sidebar footer "Files" toggle button.
- 视觉对齐 DSH 原生 UI:全部使用 `--dsw-alias-*` 设计 token,浅/深色自适应,24px 圆角 + lv3 阴影 + l3 头部分隔线
  Visuals aligned with DSH native UI: built on `--dsw-alias-*` design tokens, light/dark adaptive, 24px radius + lv3 shadow + l3 header rule.

### 修复与边界 Fixes & Edge Cases

- 根目录列表(`rel=''`)不再误报 `bad-rel`
  Root listings (`rel=''`) no longer trip the `bad-rel` validation.
- RPC 参数全部为纯字符串,规避 `host.call` 对非 JSON 值的拒绝
  RPC args are plain strings, avoiding `host.call` rejection of non-JSON values.
- 拖放:输入框内原生插入(光标精确),其他位置追加;拖拽提示尊重 `prefers-reduced-motion`
  Drag & drop: native caret insert inside the composer, append elsewhere; the drag hint respects `prefers-reduced-motion`.
