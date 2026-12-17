# Roadmap

> 基线:**v0.21.0** · 目标平台:**DSH 0.3.0-rc.1**(当前运行版本)
> Baseline: **v0.21.0** · Target platform: **DSH 0.3.0-rc.1** (the running release)

本文件只写**已经核过平台能力**的条目:每条都注明了它依赖的 DSH 包/席位,以及可验证的验收条件。
条目按「平台优先 → 与内置互补 → 去重复」排序,不为了加功能而加功能。

This roadmap only lists work grounded in verified platform capabilities. Each item names the DSH
package/seat it relies on and an acceptance check. Ordering: platform-first → complement the
built-ins → remove duplication.

---

## 0. 现状 / Where we are

| 维度 | 状态 |
|---|---|
| 兼容性 | `engines.dsh: ">=0.3.0-rc.1 <0.4.0-0"`,devDeps 与运行时同为 `0.3.0-rc.1`;客户端运行在 React 19.3 |
| 面板形态 | 原生右侧栏 tab(`sidebarRightTabs` + keyed `sidebar.right.pane.tab`),浮层仅作旧组合兜底 |
| 数据通道 | 读/按名搜索走 `ctx.remote.workspaceFiles`;写入/内容搜索走本插件自己的 `ctx.remote.workspaceExplorer` Remote(0.14 已落地,未发版);**零自建 HTTP 路由** |
| 行交互 | 平台 `ctx.contextMenus`(`file` / `directory` 目标)+ keyed `contextMenu.icon` |
| 实时性 | 展开目录与预览订阅 `workspaceFiles.changes`(≤24 条,增量维护,退避重连) |
| 质量 | 340 个单元 / DOM 用例 / 26 个文件;`typecheck`/`build` 全绿;构建可复现;真机 smoke 记录见 CHANGELOG 0.20.0 |

平台侧事实(本机 0.3.0-rc.1 核对):

- `dsh-base` 默认挂载 `typert-registry` / `typert-loader` / `typert-gateway` → **第三方 Host 包可以做一等 Remote**。
- 内置 `ui-sidebar-files` 已提供目录树 + 预览 + 按名搜索;本插件的差异点是**内容搜索、插入内容、编辑、`@` 引用格式、多选批量**。
- 内置语言 id 已含 `ja/es/fr/de/ru/pt`;`ui-shortcuts`、`workspace/changes`、`ui-deliverables`、`sidebar.files.tree`(可复用 Factory,带 `accessory` 局部 slot)、`fileDrag` 均在默认组合里。
- 已适配 0.3.0-rc.1(React 19、`engines.dsh` 0.3 线)→ 下一个适配目标是 0.3 正式版。

---

## 1. 决策原则 / Principles

1. **平台优先**:能用平台的席位/服务就不自建。自建代码必须写清"平台缺什么"。
2. **不复制内置**:内置 `ui-sidebar-files` 的能力不重做;只做它明确不提供的那一层(内容搜索/插入/编辑/批量)。
3. **安全默认拒绝**:写入、任意路径、原生命令这类能力,默认收紧;每次放宽都要有守卫与测试。
4. **可回滚**:每个版本一个主题,一条可回滚的变更边界;破坏性改动先出 `next` dist-tag。
5. **有验证才算完成**:UI 条目必须能在真机走一遍(见 §4),不接受"编译通过即完成"。

---

## 2. 版本线 / Releases

### 0.13 — 平台收尾(Platform finish)· 目标:把已有的原生座位补齐

> 主题:面板已经是原生 tab,但**原生的细节还没享受全**。全是低风险小步改动。
> 进度:第 1–7 项全部落地,随 **v0.13.0** 发布。第 6 项按 ARIA tree 模式实现;逐项 axe 扫描与真机帧率验证仍需浏览器环节(见 §4)。

| # | 工作项 | 依据 | 验收 | 规模 |
|---|---|---|---|---|
| 1 ✅ | **补齐 8 种语言**:`ja/es/fr/de/ru/pt` 与内置 id 对齐 | 内置 locale 已注册这 6 个 id;第三方同名会冲突,必须按内置 id 追加自己的命名空间 | 切换每种语言,面板/tab 标题/菜单无 `key` 泄漏 | S |
| 2 ✅ | **快捷键命令**:`ctx.shortcuts.register` 注册 `open` 命令(默认 `Mod+Shift+E`),命令面板可见、可自定义 | `dsh-client-shortcuts` + `ui-shortcuts` 默认挂载;`ui-sidebar-files` 已用同款 API | 键位可改、冲突提示正确、从命令面板能打开 tab | S |
| 3 ✅ | **tab 标题图标 + guide 图标**:注册 `sidebar.right.pane.tab.title`(keyed)与 `guide[].icon` | 现在 tab chip 只有文字,guide 走平台占位方块 | 侧栏 chip 与引导页显示文件夹图标 | S |
| 4 ✅ | **状态保活**:`keepMounted: true`,展开状态/根目录/搜索词按 Session 持久化 | `SidebarRightTabDefinition.keepMounted`;持久化可用 `localStorage`(与 `ui-sidebar-right` 同款做法) | 切 tab / 折叠侧栏 / 切会话回来,展开状态与筛选仍在 | M |
| 5 ✅ | **行内省略号菜单**:行尾按钮调用 `ctx.contextMenus.open(target, point)` | 复用同一份菜单贡献(未使用平台 `contextMenu.button` Factory,因为它需要通过 slot factory 渲染;键盘路径由 Shift+F10 承担) | 行尾按钮与右键菜单动作一致、无重复项 | S |
| 6 ✅ | **无障碍:ARIA tree + 键盘导航**:树语义(`role=tree/treeitem`、`aria-expanded/level`)、↑↓←→/Home/End、焦点可见、行内不再嵌套可聚焦按钮(改 `role=menuitem`/独立热区) | 现状:行是 `div role=button` 且内含 `<button>`,属嵌套交互 | axe 无严重项;纯键盘可完成"展开→预览→插入→关闭" | M |
| 7 ✅ | **大树性能**:虚拟滚动或分批渲染;`dirs` 改为按需子树 store,避免整层重渲染;搜索防抖与竞态收敛 | 材质:单目录 400 上限、全树 5000 条目;上万文件仓库会卡 | 4 万文件仓库展开/滚动 60fps,搜索输入无掉帧 | M |

### 0.14 — Host 去自研路由(Host as a first-class Remote)· 目标:删掉最后两条 `/dsh-we/api/*`

> 主题:现在 `write` 与 `content search` 仍走自建 HTTP 路由,只能靠 Origin/CSRF 门禁兜底。
> 把它们做成 **Typert Remote 方法**,由平台网关负责 Peer、授权、参数校验与取消。
> 进度:**0.14.0 已发布**(第 1–4 项),**0.14.1** 补了输入严格校验与内容搜索 `maxFiles` 真实生效;
> 第 5 项(远程 Host)仍**未验证 / needs a remote host**。Spike 结论见
> [`docs/native-package.md`](./docs/native-package.md)。

| # | 工作项 | 依据 | 验收 | 规模 |
|---|---|---|---|---|
| 1 ✅ | **Spike**:第三方包的 Typert 产线是否可用 | 生成器已发布但只支持 DSH 单仓布局(`tsconfig.host.json` + `packages/`);网关有文档化的 SRC 反射回退;客户端命名空间在 `dsh-api-remotes` 里静态挂载、第三方需自己 `$mount` | Host 走 SRC(方法内显式校验),Client 手写 strict-descriptor contribution + `ctx.remote.$mount`;结论与证据见 `docs/native-package.md` | M |
| 2 ✅ | `workspaceExplorer.write(request)` | 平台无写入 API(明确"不提供修改操作") | 保存走 Remote;原子替换、越界/符号链接/8MB/冲突全部保留稳定错误码 | M |
| 3 ✅ | `workspaceExplorer.contentSearch(request)` 改 `dsh-util-ripgrep` | `@deepseek-ai/dsh-util-ripgrep` 提供打包 ripgrep;原先是 `node:fs` 逐行扫描 | 有界、可取消(终止 rg)、噪声目录跳过、隐藏文件可搜;结果形状不变 | M |
| 4 ✅ | **删除全部 `/dsh-we/api/*` 与请求门禁/白名单** | 删除后不再有绕过 Peer 的入口 | 路由表为空;`createRoutes`/`guardRequest`/`staysInsideRoot` 等随之下线;`test/routes.test.ts` 改为 `test/remote.test.ts` 契约/安全测试 | M |
| 5 ⏳ | **跨 Host 可用性**:验证在 Remote(远程 workspace)场景下仍可用 · **未验证 / needs a remote host** | Remote session 是平台一等场景 | 远程 Host 上列举/读/写/搜索全部正常(**尚未验证,需要一台远程 Host 真机**) | S |

**收益**:攻击面归零、权限与审计统一、天然支持远程 Host;行数减少(约 −300 行自建守卫生成器)。

### 0.15 — 与内置互补(Compose, don't duplicate)· 目标:少维护一棵树,多做交付物联动

| # | 工作项 | 依据 | 验收 | 规模 |
|---|---|---|---|---|
| 1 ⛔ | **复用 `sidebar.files.tree` Factory** 渲染自己的列表,用局部 `accessory` slot 放"插入引用/预览" | 该 Factory 是 root 作用域、公开可复用,`FileTreeInput` 覆盖 root/entries/expanded/onOpen/rowTriggerProps | 行外观/焦点/右键与内置树一致;删除自绘行渲染(~200 行) | M |
| 2 ✅ | **交付物联动**:插入的引用渲染成可点击文件卡片 | `dsh-deliverable-file-references` + `ui-deliverables` 默认挂载 | 发送后引用可点开侧栏预览,不再是纯文本 | M |
| 3 ✅ | **C3 真附件**:拖拽图片/PDF 走 `fileDrag` 变成真附件,文本仍插 `@引用` | `dsh-client-ui-file-drag` 提供 `prepare()`/`read`;输入框附件席位不变 | 拖入图片得到附件而非路径;拖回源图不产生重复附件 | M |
| 4 ✅ | **"本轮改动"分组**:面板里显示 `workspace/changes` 的改动文件 | `dsh-workspace-changes` 在 Session 内提供摘要与逐文件对比 | 一轮对话后改动文件出现在面板顶部,可一键插入引用 | S |

### 0.16 — Agent 侧能力(有明确重复劳动才做)

> 原则:agent 已有 `read`/`glob`/`grep`,**不为了"有工具"而加工具**。
> 进度:第 1、3 项已落地(未发版);第 2 项(只读 `workspace_outline`)经平台核对后判定
> **NOT DOING**,决策记录见本节末。

| # | 工作项 | 依据 | 验收 | 规模 |
|---|---|---|---|---|
| 1 ✅ | **`/files` 斜杠命令**:`ctx.commandUi` 客户端贡献项打开「工作区文件」tab | `dsh-client-ui-commands` 的 `/` source 在候选合成时自动合并 contributions(无需额外菜单行);`available` 只有 boolean,可用性判据放在 action,与快捷键 `workspace.explorer.open` 共用右侧栏会话面判据,拒绝原因经 `SessionInput.notify` 本地化 | 8 语言标签/说明;无会话面时拒绝并给出本地化原因;命令面缺失不抛错;与快捷键命令 id 不冲突 | S |
| 2 ⛔ | 只读工具 `workspace_outline`(目录结构 + 文件摘要) | 前置条件「`glob` + `read` 组合成本明显更高」未成立(无实测数据) | **NOT DOING**,理由与重开条件见下 | S |
| 3 ✅ | **编辑结果"可回看"**:保存后显示 `+N −M` 并可用 `Diff` 开关看 unified diff | 0.15 编辑模式的延伸;纯函数(LCS + 上下文/hunk),无新增依赖 | 头部与成功提示同计数;diff 有上下文/`+`/`-`/等宽/截断提示;用例覆盖 CRLF、尾换行、空文件、无改动 | M |

#### `workspace_outline` 决策记录 / Decision record:**NOT DOING**

**平台已经给 agent 什么**(本机 DSH 0.2.2-rc.5,`app.asar` 内源码核对 / platform sources read):

- `@deepseek-ai/dsh-tool-fs`:`read`(UTF-8 文本、`offset`/`limit` 分段,默认 2000 行/次)+
  `write` / `edit` / `apply_patch`。`read` 只接受**普通文件**——`src/read-target.ts`
  `resolveRegularReadTarget()` 对非文件返回 `FS_NOT_REGULAR_FILE`,所以目录结构只能走发现类工具。
- `@deepseek-ai/dsh-tool-fs-search`:`glob`(打包 ripgrep `--files`,一次调用扫全树,
  内联上限 100 条,超出分页/溢出文件)与 `grep`(`rg --json`,按文件分组、行级预览,
  内联上限 250 匹配,`include` 收窄到单个 glob)。两者都是**一次调用扫全树**,
  不要求按目录逐层展开。
- 组合能力:一次 `glob` 拿到全树路径,一次 `grep`(例如 `^(export |class |def |func |function )`
  加 `include`)拿到跨文件定义行,需要细节时再用 `read` 读 2000 行窗口。
  「目录结构 + 定位定义」两类动作平台工具已经覆盖。

**`workspace_outline` 会多出什么**:一次调用返回「目录树 + 每文件符号/行数摘要」的结构化结果,
省去 agent 自己拼 glob/grep 输出。代价是**重复** glob(路径)与 grep(定义行)的扫描,
而「摘要」需要语言感知的解析/启发式——平台包没有符号解析器,自建等于新增维护面与误报来源;
模型对 glob/grep 的现有输出格式也已稳定适配。

**为什么 NOT DOING**:前置条件是「需先证明 `glob` + `read` 组合成本明显更高」。
本次没有任何实测数据支撑这个重复劳动(没有会话日志/计时能证明 outline 能省下可观的
调用轮次或 token);在插件与本仓规模上,一次 `glob` + 一次带 `include` 的 `grep`
已能建立目录全貌并定位定义。按「不为了有工具而加工具」原则**不实现**,本次也不新增任何 agent 工具。

**重开条件 / Revisit when**(任一成立即按上述形状重开):

- 同一会话内为建立目录全貌连续发生 ≥3 次 `read`(即 glob/grep 的结果不足以定位);
- 或实测 `glob` + `grep` 的轮次/延迟/token 可测量地高于一次结构化摘要调用;
- 或平台补上符号解析能力(那样 outline 只是聚合平台结果,不再自建解析)。

---

### 0.17 — 预览与编辑对齐平台(Preview & edit follow the platform)

> 主题:预览是"平台已经做得更好"的典型,编辑是"平台明确不做"的典型。前者删、后者留。

| # | 工作项 | 依据 | 验收 | 规模 |
|---|---|---|---|---|
| 1 ✅ | **删除自绘预览** | 平台文档预览覆盖 markdown/HTML/图片/PDF/Office/Excel、增量分页、`:line` 跳行(`dsh-client-ui-sidebar-documentpreview`) | 行激活/Enter/P/`:line` 全走 `openResource`;`peekLines` 与 `<pre>`/翻页器删除 | M |
| 2 ✅ | **编辑保留为模态** | 平台无写入 API(workspaceFiles 只有 read/readBytes/stat/list/search/changes;`fileActions.save` 只导出字节) | `role=dialog` + 焦点陷阱 + Escape;保存带 `expectedVersion`+`expectedSize`;冲突给本地化错误;保存后 `+N −M` + unified diff | M |
| 3 ✅ | **预览头部动作** | 公开 list slot `sidebar.right.tab.document.actions`(owner `{absolutePath}` + 会话标准值) | 「插入内容」/「编辑」出现在平台预览头部;文档预览未挂载时右键仍可编辑 | S |
| 4 ✅ | **整读语义对齐** | `WorkspaceFileText` 的 1-based `offset`/`lines`/`eof`/`version` | 只按 offset 分页、版本漂移拒绝、恢复 `bytes` 隐含的尾换行/BOM | S |
| 5 ✅ | **DOM 集成闸门** | 13 个文件全是单元/接线测试,没人渲染过 UI | jsdom + RTL 38 例(树角色/键盘/预览地址/菜单/模态/命令/改动分组/渲染预算/搜索);用 3 个变异证明会失败 | M |

**上游请求**:`sidebar.files.tree` 的扩展需求已整理为可直接提交的文档 [`docs/upstream-requests/0001-sidebar-files-tree-reuse.md`](./docs/upstream-requests/0001-sidebar-files-tree-reuse.md)。

### 0.21 — 展示元数据 + 最近打开(Display metadata & recent files)

> 主题:插件管理器里的展示缺口(图标 / 标题 / 描述 / 详情页)与「刚看过的文件」这条最短路径。
> 进度:**0.21.0 本轮交付**,四项全部落地(未 npm publish)。

| # | 工作项 | 依据 | 验收 | 规模 |
|---|---|---|---|---|
| 1 ✅ | **统一展示元数据**:包根 `icon.svg`、`locale/en.json` / `locale/zh.json`(`meta.title` / `description` / `detail`)、`docs/DETAIL*.md` + 单图 `docs/preview.svg` | `host-plugin.md` / `plugin-details.md` / `artwork.md` 的展示清单 | 插件管理器不再回退 npm 包名/默认图形;`./icon`、`./locale/*.json` 可导出,`files` 含 `icon.svg` / `locale` / `docs` | S |
| 2 ✅ | **「最近打开」分组**:打开预览或插入引用后进入树顶分组(MRU ≤8),按 Session 持久化,可清空、键盘可达 | README backlog「最近文件」;现有 `panel-state` 的 localStorage 模式可复用 | 重开面板/刷新后仍在;与普通行共享预览/菜单/拖拽;↑↓/→/← 可进入与收起 | M |
| 3 ✅ | **加载失败可恢复**:本地化失败原因 + 行内「重试」 | 现有错误态只显示原始错误串 | 失败目录原地重载恢复,不必切工作区 | S |
| 4 ✅ | **空态 / 搜索态打磨**:空目录提示、按名搜索进度、无结果清除搜索、Esc 清空、`aria-label` | 现有空态只有「无工作区」与无命中两处 | 空目录不再空白;搜索不再先闪「没有匹配」;DOM 用例覆盖 | S |

**验证**:`npm test` 340 例全绿(含最近文件单测 12 例、DOM 用例 10 例、展示元数据守卫 9 例),`typecheck`/`build` 全绿。

## 3. 明确不做 / Non-goals

- ❌ 重写内置文件树或内置预览(平台已提供,重复实现只会漂移)。
- ❌ 运行时依赖 `@deepseek-ai/dsh-client-ui-primitives`(第三方包不应依赖浏览器模块表里的 UI 库;需要图标就自绘)。
- ❌ 自建编辑器/终端/浏览器 tab(对应平台包已存在)。
- ❌ 在客户端直接 `node:fs`/原生命令(所有 Host 能力走 Remote 或已有路由并带门禁)。

---

## 4. 持续工程 / Ongoing engineering

| 类别 | 事项 | 说明 |
|---|---|---|
| **上游 API 扩展** | `sidebar.files.tree` 若要被第三方复用,需补:行拖拽(payload 回调)、选择事件(`onOpen/onToggle` 带 event)、扁平 `:line` 行、`role=treeitem`/`aria-level`、渲染上限 | 0.15 第 1 项因此阻塞;已记录到 `docs/native-package.md` |
| **DSH 升级节奏** | 每个 rc 发布后 24h 内跑一遍 | ①读 `docs/upgrade-guide` 与本次相关的条目;②核三件套:`engines.dsh` / `dsh.client.inject` 行名 / 槽位与 keyed key;③真机跑 smoke;④必要时发 `next` 预发布 |
| **真机/端到端** | ✅ DOM 集成闸门已落地(0.17):jsdom + RTL 38 例渲染真实组件;仍缺**真实浏览器**的布局/拖拽/平台预览渲染与截图对比 | 浏览器段仍需一次人工/Playwright 冒烟;DOM 段已进 CI |
| **端到端缺口** | 0.13 / 0.14 均无浏览器 e2e | 两版只有单元用例 + `typecheck`/`build`,面板交互与保存流程尚未真机验证(未验证 / not yet verified) |
| **CI 加固** | actions 升 v5(Node 20 告警);加 Node 24(DSH 要求 ≥24.9);加 `npm pack` 内容校验;加 DSH 兼容矩阵(rc 前一个版本 + 当前) | 现在只跑 install/test/typecheck/build |
| **构建卫生** | 处理 tsdown 弃用告警(`external`/`noExternal` → `deps.neverBundle`/`alwaysBundle`);保持产物可复现 | 已在 0.12.0 修掉 class map 顺序与清空 `lib/types` 两个坑 |
| **历史产物** | `dynamic/`(零构建粘贴版)冻结并从 `files` 移除,或彻底删除 | 它停在 0.2.0 实现,已不能代表插件行为 |
| **发布流程** | 版本/CHANGELOG 半自动(脚本生成 Release notes);rc 用 `next` dist-tag,正式用 `latest`;市场条目(`dsh-market` / `docs/awesome-submission.yml`)同步 | 现在靠 GitHub Release 触发,手工写 notes |
| **文档** | 截图随 UI 更新(现在是旧浮层截图);补"与内置文件树的区别"一节 | README 仍有旧形态描述残留 |

---

## 4.5 已发布版本 / Release history

| 版本 | 主题 | 关键内容 |
|---|---|---|
| **0.12.0** | rc.5 适配 + 原生 tab | 清单/依赖对齐、macOS 拖拽区、原生右侧栏 tab、平台右键菜单、实时刷新、`@` 搜索改 ripgrep |
| **0.21.0** | 展示元数据 + 最近打开 | icon / locale / DETAIL / preview 展示元数据;「最近打开」分组(按会话持久化);加载失败重试;空态与搜索态打磨 |
| **0.13.0** | 平台收尾 | 8 种语言、快捷键命令、tab/引导页图标、按会话状态保活、ARIA tree + 键盘导航、行内省略号、大仓库渲染预算 |
| **0.14.0** | Host 一等 Remote | `workspaceExplorer.write` / `contentSearch` 走 Typert Remote;删除全部 `/dsh-we/api/*` 与自建门禁;内容搜索改打包 ripgrep |
| **0.17.0** | 预览交给平台 | 删除自绘预览与 `peekLines`,行激活走平台文档预览;编辑保留为模态(版本冲突 + diff 回看);预览头部动作;DOM 集成闸门(38 例)与漏翻守卫 |
| **0.16.0** | Agent 侧 | `/files` 客户端命令;保存后 `+N −M` 与 unified diff 回看;`workspace_outline` 决策为**不做**(有记录) |
| **0.15.0** | 与内置互补 | 「本轮改动」分组、引用文本规范化(可点击文件卡片)、拖拽真附件;`sidebar.files.tree` 复用因上游缺 API 延后 |
| **0.14.1** | Remote 加固 | 方法内严格输入校验(类型/边界/体积)、内容搜索 `maxFiles` 真正终止扫描、`truncated` 语义如实 |

> 发布方式:打 `vX.Y.Z` tag → GitHub Release → `publish.yml`(install → test → typecheck → 版本校验 → build → npm trusted publishing)。
> 版本号目前由人工更新 `package.json` 与 `CHANGELOG`(自动化见 §4)。

## 5. 里程碑与判定 / Milestones

| 版本 | 主题 | 判定标准(Definition of Done) |
|---|---|---|
| 0.13 ✅ | 平台收尾 | 8 语言、快捷键、tab 图标、状态保活、a11y AA、大树 60fps;真机 smoke 录制 |
| 0.14 ✅ | Host Remote 化 | 零自定义 HTTP 路由;身份/授权/取消由网关负责;远程 Host **验证待做**(需一台远程 Host) |
| 0.15 ✅ | 内置互补(第 1 项因上游 API 缺口延后) | 复用内置树 Factory;交付物联动;真附件;改动文件分组 |
| 0.16 | Agent 侧 | `/files` 与「编辑结果可回看」落地;`workspace_outline` 判定 **NOT DOING**(无实测重复劳动;重开条件见 §0.16) |

节奏建议:**0.13 先行**(全是低风险体验收益),`0.14` 的 spike 与 `0.13` 并行做;`0.15` 依赖 `0.14` 的通道稳定后再动,避免同时改数据层与渲染层。

---

## 6. 风险登记 / Risks

| 风险 | 影响 | 缓解 |
|---|---|---|
| typert 生成器不在公开包内 | 0.14 可能只能走 SRC 回退(校验较弱) | 先 spike;回退时对参数做服务端显式校验并加契约测试 |
| 平台内置树持续演进 | 0.15 的"复用 Factory"可能被上游重构 | Factory 是公开可复用席位,跟踪其 README;不复用行渲染时先保留自绘兜底 |
| 无真机验证 | 修复可能只对构建有效 | §4 的 e2e 与截图回归作为质量闸门,先于 0.14 落地 |
| DSH 0.3 破坏性变更 | 一次性大迁移 | 每次 rc 的升级核对 + 兼容矩阵 + 破坏性改动用 `next` 预发布 |
