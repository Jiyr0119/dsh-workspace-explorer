# dsh-workspace-explorer

[English](README.md) | **中文**

<!-- badges:start -->
[![License](https://img.shields.io/github/license/Jiyr0119/dsh-workspace-explorer)](LICENSE)
[![CI](https://github.com/Jiyr0119/dsh-workspace-explorer/actions/workflows/ci.yml/badge.svg)](https://github.com/Jiyr0119/dsh-workspace-explorer/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@jiyr0119/dsh-workspace-explorer)](https://www.npmjs.com/package/@jiyr0119/dsh-workspace-explorer)
[![npm downloads](https://img.shields.io/npm/dt/@jiyr0119/dsh-workspace-explorer)](https://www.npmjs.com/package/@jiyr0119/dsh-workspace-explorer)
![DSH](https://img.shields.io/badge/DSH-0.4.0--rc.x-4c8dff)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)
<!-- badges:end -->

界面标签为**「文件检索」**(包名沿用原来的 workspace-explorer)。


<p align="center">
  ⭐ 顺手留颗 Star,作者能高兴一整天 &nbsp;·&nbsp; <a href="https://github.com/Jiyr0119/dsh-workspace-explorer">行,给你一颗 Star</a>
</p>

> 给 DeepSeek Harness Web UI 的**文件检索**面板:从右侧栏引导页、⌘/Ctrl+Shift+E 或 `/files` 打开为**原生右侧栏 tab**——浏览当前工作区目录树,点击文件用平台原生预览打开,用行尾按钮 / 拖拽 / 多选 / 右键菜单插入规范的 `@路径` 引用或文件内容,按文件名与内容搜索并高亮片段,查看「最近打开」分组,并在保存前做版本冲突检测与内联 diff。目录读取走平台 `workspaceFiles` 通道;只有点「保存」才会写入;插件不联网。

灵感来自 VS Code / Cursor 的项目目录树,弥补 DSH 添加工作台后没有目录视图的空白。

## 🖥 演示 Demo

![dsh-workspace-explorer 演示](https://raw.githubusercontent.com/Jiyr0119/dsh-workspace-explorer/main/demo/preview.gif)

*演示 GIF(录制于 v0.5.1,历史素材)。此后界面已迁到平台能力:预览是 DSH 原生文档预览,编辑是带版本冲突检测与内联 diff 的模态。*

## 真实运行面板

![真实运行面板:v0.21.2 的「文件检索」标签停靠在 DSH 右侧栏](https://raw.githubusercontent.com/Jiyr0119/dsh-workspace-explorer/main/assets/screenshots/live-panel-dsh-0.3.0-rc.3-v0.21.2.png)

*真实运行实拍(非夹具):DSH **0.3.0-rc.3** Web 在隔离 profile 中运行(1280×800 深色、中文界面),右侧栏停靠本插件 v0.21.2 的「文件检索」标签;图上标注了包名与版本。*

<details>
<summary><b>历史截图</b> Historical screenshots</summary>

*早期版本的历史夹具图(中文界面):文件页 —— 停靠在 DSH 原生右侧栏 tab 里的工作区目录树。*

![文件页](https://raw.githubusercontent.com/Jiyr0119/dsh-workspace-explorer/main/assets/screenshots/panel.png)

*搜索:文件名匹配 + 内容命中,带高亮片段与 `:line` 行号。*

![文件名与内容搜索](https://raw.githubusercontent.com/Jiyr0119/dsh-workspace-explorer/main/assets/screenshots/search.png)

*「本轮改动」:本轮改过的每个文件与 `+N −M`。*

![本轮改动分组](https://raw.githubusercontent.com/Jiyr0119/dsh-workspace-explorer/main/assets/screenshots/changes.png)

*保存后的编辑模态:`+8 −1` 与 unified diff。*

![编辑模态与 unified diff](https://raw.githubusercontent.com/Jiyr0119/dsh-workspace-explorer/main/assets/screenshots/edit.png)

*ARIA tree:键盘 roving 焦点环与平台右键菜单。*

![目录树与键盘焦点](https://raw.githubusercontent.com/Jiyr0119/dsh-workspace-explorer/main/assets/screenshots/tree.png)

*设置页:噪声目录、文件大小、引用格式与宽度,保存在 Profile 里。*

![设置页](https://raw.githubusercontent.com/Jiyr0119/dsh-workspace-explorer/main/assets/screenshots/settings.png)

*以上为历史截图,由 [`tools/screenshot/`](tools/screenshot/) 用真实组件 + 固定夹具渲染(`npm run screenshots`),不是手绘 mock;平台自己的文档预览未被仿制。当前真实运行面板见上方「真实运行面板」;展示顺序由 `screenshots.json` 声明。*

</details>

## 功能特性

- 📂 **会话头部入口** — 会话头部有一个「文件检索」胶囊按钮(功能名 + 文件夹图标,与原生「会话日志」按钮同款),点开即打开本插件标签页；`/files` 与 ⌘/Ctrl+Shift+E 同理,旧版 DSH 自动回退为浮层面板
- 🗂 **原生右侧栏 tab** — 从右侧栏引导页选「文件检索」、按 ⌘/Ctrl+Shift+E、或输入 `/files` 打开本插件的一等 tab(`ctx.sidebarRight.openTab`):可停靠、浮出、全屏、分栏,布局按会话持久化,并继承平台的揭示发光、`aria-current`、焦点管理与窄屏布局(旧组合自动退回浮层);会话头部入口默认关闭,可在设置里打开
- 🗂 **顶部 Tab 栏** — tab 内点「文件 / 设置」切换页面;设置页实时调节行为(隐藏噪声目录、显示大小、引用格式、面板宽度),并同步进 DSH 设置 → 工作区资源管理器
- 🗂 **懒加载展开** — 目录按需加载,自动隐藏 `node_modules` / `.git` / `dist` / `__pycache__` 等噪声目录
- 🎨 **文件类型图标** — 按扩展名着色的实心文档徽标(TS / JS / Python / JSON / Markdown / 图片 / 配置 / 脚本等),目录为琥珀色文件夹、展开态高亮
- 🌍 **8 种语言** — 中文、英文 + DSH 内置的日/西/法/德/俄/葡,并有语言一致性测试保证不漏词成键名
- ⌨️ **快捷键命令** — `workspace.explorer.open`(⌘/Ctrl+Shift+E)打开工作区文件 tab,可自定义、可在命令面板搜索
- 💾 **记住浏览位置** — 根目录 / 展开项 / 搜索词 / 当前 tab 按会话持久化,切 tab、折叠右侧栏、刷新后都能回到原处(原生 tab 加 `keepMounted`)
- ♿ **真正的 ARIA tree** — `tree`/`treeitem` 语义 + roving tabindex + 完整方向键导航(↑↓ / → / ← / Home / End);行内插入按钮与命中行号改为鼠标操作,键盘等价路径是 P 键与右键菜单
- 🚀 **大仓库不卡** — 单次最多渲染 800 行并支持「显示更多」,行样式用 `content-visibility` 跳过视口外渲染
- ⌨️ **`/files` 命令** — 从 `/` 菜单直接打开面板,不会把命令当消息发出去(action 型命令)
- 🔍 **保存后可回看** — 编辑保存后显示 `+N −M`,并可切换 unified diff(3 行上下文 + hunk 头 + 上限),当场核对改了什么
- 🧾 **「本轮改动」分组** — 面板顶部列出本轮改动的文件(平台 `workspace/changes`),每行都能像普通行一样插入引用与预览
- 📎 **拖拽真附件** — 图片/PDF 拖进输入框会变成真实附件(16 MB 上限);文本文件仍插入 `@` 引用
- 🔗 **引用即卡片** — 插入的 `@` 引用采用平台 tokenizer 的规范形式,发送后渲染为可点击的文件卡片,打开同一个原生预览
- 🎯 **跳到搜索命中** — 点内容命中的 `:line` 行号胶囊,在 DSH 原生右侧栏预览中打开该文件并定位到该行(`openResource(address, { params: { line } })`)
- 🖱 **平台右键菜单** — 行右键不再是自绘菜单,而是注册进 DSH 共享的 `file` / `directory` 菜单(插入引用 / 插入内容 / 跳到该行 / 复制路径);定位、焦点、Escape、方向键、Shift+F10、点外部关闭与失败提示都由平台负责,同一套动作也会出现在其它插件的文件菜单里
- 🔄 **实时刷新** — 已展开目录跟随 `workspaceFiles.changes`,外部改动无需点刷新即可出现
- 🕘 **「最近打开」分组** — 打开预览或插入引用过的文件会进入树顶「最近打开」分组(最新在前,最多 8 个);按会话持久化,切 tab、折叠右侧栏或刷新后仍在,可一键清空;最近行与普通文件行共享预览、右键菜单、拖拽与插入动作,键盘 ↑↓ / → / ← 可进入和收起
- 🩹 **加载失败可重试** — 目录加载失败时给出本地化原因(平台文件通道不可用时有明确说明),并提供行内「重试」原地重载该目录
- 🔎 **空态与搜索态** — 空目录显示「此文件夹为空」而不是一片空白;按名搜索进行中显示进度,不再先闪「没有匹配」;无结果时提供「清除搜索」,搜索框支持 Esc 清空;搜索框与工作区下拉都有可读的无障碍标签
- 🛡 **走平台原生文件访问** — 目录列表、分页读取、二进制识别与按名搜索都走官方 `workspaceFiles` Remote(绑定会话、感知沙箱)
- 🔌 **Host 是一等 Remote** — 保存与内容搜索是本插件自己的 `workspaceExplorer` Remote 命名空间方法,而不是手写 `/dsh-we/api/*` HTTP 路由;对端身份、授权、参数传递与取消由平台 Gateway 负责,插件不再需要 HTTP 载体
- 🖱 **点击预览,按需插入** — 点击文件行打开平台文档预览;行尾按钮 / 拖拽 / 多选插入 / 右键菜单会把规范的 `@路径` 引用追加到输入框
- 🖱 **拖拽插入** — 文件拖到输入框内任意位置在光标处插入(带全屏虚线提示),拖到其他位置则追加到末尾;**目录也可拖拽**,松开即插入 `@目录/` 引用
- 🖱 **多选批量插入** — Shift / ⌘ 点击多选,一键把所选行批量插入为 `@` 引用
- 🌓 **跟随主题** — 全部使用 DSH 的 `--dsw-alias-*` 设计 token,浅色/深色自动适配;原生弹窗外观(16px 圆角、lv3 阴影)
- 🔍 **文件名 + 内容搜索** — 文件名走平台搜索,内容命中来自内置 ripgrep,带 `:line` 行号与高亮片段
- 👁 **平台原生预览** — 点击文件行或右键「在右侧栏打开预览」会把文件交给 DSH 自带的文档预览(markdown / HTML / PDF / Office / Excel、增量分页、`:line` 跳行);**图片预览由 DSH 原生预览承担**,常见图片扩展名 png / jpg / jpeg / gif / webp / bmp / ico / svg 都走这条原生链路;插件不再自绘查看器,也不自行渲染图片
- ✏️ **带冲突检测的编辑** — 可访问的模态(从行右键或预览头部打开)以 `expectedVersion` + `expectedSize` 保存,文件被外部修改时拒绝覆盖,保存后显示 `+N −M` 与 unified diff
## 快速开始

### 安装与使用

**方式一 · 原生安装(`dsh plugin add` / 商店)— 推荐**
一条命令装好完整插件,无需构建、无需改任何配置。npm 包同时提供原生 Host 半区(`lib/index.js`:`workspaceExplorer` Typert Remote 服务:写入 / 内容搜索 + 工作区根白名单)和浏览器 bundle(`lib/client.js`,由 `package.json` 的 `dsh.client` 与 `dsh.bundle.patch` 声明);Host 不再注册任何自建 HTTP 路由。

```bash
dsh plugin --profile web add -w @jiyr0119/dsh-workspace-explorer@latest
```

(或在 DSH 市场点击安装按钮)。安装后打开右侧栏,在引导页选**「文件检索」**(或按 ⌘/Ctrl+Shift+E、输入 `/files`);必要时重启或硬刷新 Web UI。这是零配置、免构建的路径。

**方式二 · 旧动态粘贴(已弃用,仅源码保留)**
旧的*动态 Cordis 插件*(`dynamic/host.js` + `dynamic/client.js`)已**弃用**,且**不再随 npm 包发布**(`files` 已移除 `dynamic/`)。它**不是本包的 Host 入口**:`main` 是 `lib/index.js`(`workspaceExplorer` Typert Remote 服务),浏览器半区由 `lib/client.js` 提供,两者都由方式一安装。旧文件只留在 git 里作旧环境的历史参考——新安装不要使用;它们依赖旧的 `harness.handle` / `host.call` 桥,不受当前安全硬化覆盖。

如确需复现旧零构建环境,文件仍在源码仓库里可见:

1. 在 DSH Web UI 中让 Agent 执行 `cordis_define`(或使用动态插件面板),`idPrefix` 填 `wsex`
2. 将 [`dynamic/host.js`](./dynamic/host.js) 全文粘贴到 **Host 代码**
3. 将 [`dynamic/client.js`](./dynamic/client.js) 全文粘贴到 **Client 代码**
4. `cordis_run` 激活,首次出现 Run 卡时点击授权
5. 点击会话头部**「文件检索」胶囊**(名称 + 文件夹图标)→ 展开目录 → 点击文件,或拖进输入框,然后发送

> ℹ️ **pnpm 提示**:现代 pnpm(9/10)会拒绝在 workspace root 直接 add(`ERR_PNPM_ADDING_TO_ROOT`),故命令带 `-w`。另一种做法:在 `~/.dsh/profiles/web/.npmrc` 写入 `ignore-workspace-root-check=true`。

> ⚠️ **常见误解**:收录本身不会自动安装任何东西 —— 用户仍需点安装。方式一安装后即出现完整 UI(原生 bundle,v0.4.0+ 已验证 `dsh plugin add` 干净安装、无启动报错)。

详细步骤见 [`docs/install.md`](./docs/install.md);后续线路见 [`ROADMAP.md`](./ROADMAP.md)。

### 使用

1. 从右侧栏引导页选**「文件检索」**、按 ⌘/Ctrl+Shift+E、或输入 `/files`,面板会停靠为右侧栏原生 tab(设置里的「在会话头部显示入口」可重新加回会话头部胶囊)
2. 展开目录浏览文件
3. 点击文件用平台原生预览打开,或拖进聊天输入框 / 用行尾按钮 / 右键菜单插入 `@` 引用或文件内容后发送
4. 用面板顶部的「设置」Tab(或 DSH 设置 → 工作区资源管理器)调整面板行为

#### 可选搭配:用 DrawEdit 编辑 `.drawio`

Workspace Explorer 不内置 `.drawio` 图形编辑器,但会把文件交给 DSH 的文件类型注册表,让已安装的格式专用插件接管。推荐搭配 [DrawEdit](https://github.com/zhang-guo-wen/dsh-drawioedit)(包名 `@guowenzhang/dsh-drawioedit`):在同一个 Web profile 中同时安装本插件与 DrawEdit 即可协作,双方都不需要对彼此增加硬依赖。

- **交给原生注册表 / DrawEdit** — 右键 `.drawio` 选 **「在右侧栏打开预览」**,或直接点击文件行,都会把文件交给 DSH 文件类型注册表 / 原生预览;安装了 DrawEdit 后,`.drawio` 会打开 DrawEdit 画布,编辑后可写回原文件。
- **Workspace Explorer 自带的文本编辑** — 右键 **「编辑文件」**,或预览头部的 **「编辑」**,打开的是本插件自带的文本编辑对话框(带版本冲突检测与内联 diff),不会加载 DrawEdit 画布;想直接改 `.drawio` 的 XML 文本时可以用它。
- **未安装 DrawEdit 时** — `.drawio` 仍按平台默认方式预览 / 处理,不报错,也不强制依赖 DrawEdit。

## 目录结构

```
dsh-workspace-explorer/
├── README.md             # 文档 — English(默认)
├── README.zh.md          # 文档 — 中文
├── LICENSE               # MIT
├── CHANGELOG.md          # 变更记录
├── package.json          # 清单:dsh.bundle.patch + dsh.client + engines.dsh
├── icon.svg              # 插件管理器 / 详情页图标
├── locale/               # 展示元数据:中/英标题、描述与详情文档
├── demo/
│   ├── index.html        # 交互式模拟预览(GitHub Pages)
│   └── preview.gif       # 演示动图(README)
├── .github/
│   └── workflows/
│       └── pages.yml     # 部署 demo/ 到 GitHub Pages(手动;预览已隐藏)
├── docs/
│   ├── install.md        # 安装指南
│   ├── DETAIL.md / DETAIL.zh.md # 插件管理器详情页(单图)
│   ├── preview.svg       # 640×300 详情页配图
│   ├── native-package.md # 原生 DSH 包路线与 Remote 架构记录
│   └── publish.md        # 发布流程(GitHub + npm)
├── src/
│   ├── index.ts          # 原生 Host 半区:Config + workspaceExplorer Remote 服务
│   ├── host/
│   │   ├── remote.ts     # write / contentSearch / changesSummary + 路径守卫
│   │   └── search.ts     # 有界、可取消的 ripgrep 内容搜索
│   └── client/
│       ├── index.tsx     # 原生 Client 半区:tab + 目录树 + 搜索 + 拖拽 + 设置
│       ├── editor.tsx    # 带冲突检测与内联 diff 的编辑模态
│       ├── platform.ts   # 平台 Remote 面(workspaceFiles / workspaceExplorer)
│       ├── changes.ts    # 「本轮改动」行
│       ├── recent.ts     # 按 Session 的「最近打开」(MRU)
│       ├── panel-state.ts# 按 Session 的根目录 / 展开 / 搜索词 / tab 快照
│       ├── slots.ts      # 崩溃安全槽位注册
│       └── panel.module.css
├── assets/screenshots/   # 真实组件截图(由 tools/screenshot/ 渲染)
├── screenshots.json      # 市场展示顺序(相对路径,前两张=市场图)
├── tools/
│   ├── screenshot/       # 确定性截图 harness(加载真实 lib/client.js)
│   ├── smoke/            # 真 Chrome 冒烟门禁
│   └── repro/            # 产物逐字节可复现校验
├── test/                 # Vitest node + jsdom 测试
├── dynamic/              # 已弃用的旧动态粘贴半区(不发布、非 Host 入口)
├── index.js              # 已弃用的旧辅助入口(不被 main 加载、不发布)
└── lib/                  # 构建产物(lib/index.js + lib/client.js + lib/types)
```

## 实现要点

| 能力 | 机制 |
|---|---|
| 目录列表、分页读取、按名搜索、实时刷新 | 平台 `ctx.remote.workspaceFiles`(0.4:显式 `{ path, hostId? }`;本机或远程执行主机、感知沙箱) |
| 远程执行主机 | 从已打开的 Session 绑定读取 `workingDirectoryHost` 投影;预览/插入地址带 `?host=`;编辑与本地内容搜索仅限本机 |
| 保存 + 内容搜索 | 本插件自己的 `ctx.remote.workspaceExplorer` Remote 命名空间(`write` / `contentSearch` / `changesSummary`) |
| 面板外壳 | 原生右侧栏 tab(`sidebarRight.openTab`);旧版 DSH 回退为 `shell.overlay` 浮层 |
| 会话头部入口(可选) | `conversation.session.header.utilities` 槽位,默认关闭(`headerEntry` 设置) |
| 行内动作 | 平台共享 `file` / `directory` 右键菜单 + 行尾插入按钮 / 拖拽 / 多选 |
| 预览 | 平台原生文档预览(`sidebarRight.openResource`) |
| 「本轮改动」 | 平台 `workspace/changes` 事件 + `workspaceExplorer.changesSummary` |
| 写入输入框 | `conversation.input.dock` → `inputActions.setDraft` |
| 拖拽插入 | HTML5 DnD;输入框内走原生光标插入,其他位置追加 |
| 设置 | Host `Config`(`.volatile()` schema)+ DSH settings 域 `configForms`;缺失时内存回退 |
| 主题适配 | `--dsw-alias-*` CSS 变量(浅/深色自动);信息性文本满足 AA 对比度 |

## 安全边界

Remote 面按 **owner** 调用方(本机用户 / 已配对的 owner 设备)设计;平台 Gateway 仍负责 Peer 身份、授权与取消,其余由插件自己校验:

- **写入根** — 只允许已登记工作区(DSH 0.4 起为各工作区默认环境的主目录,经 `ctx.workspaceRegistry.environments.mainDirectory` 读取)、部署 workspace 根,以及 wire `sessionId` 对应 Session 的 cwd;请求根必须词法落在允许根之下,**并且**允许根与请求根都经 `realpath` 解析,包含性以允许根的真实路径为锚点。
- **远程执行主机(DSH 0.4)** — 读取、按名搜索、实时刷新与预览跟随 Session 的 `workingDirectoryHost`,六个 `workspaceFiles` RPC 传入 `{ path, hostId }`(文件资源地址带 `?host=`)。本插件自己的 Host `write` / `contentSearch` 与本地 turn recorder 仍只作用于本机:远程预览隐藏**编辑**,远程会话不跑本地内容搜索并给出明确说明,避免搜错机器,本地「本轮改动」分组也保持隐藏。
- **写入目标** — `rel` 只按 `/` 切段;`..`、`.`、空段与任何 `\` 一律拒绝;`.git` 段(大小写不敏感、嵌套、尾随点/空格别名)与指向 `.git` 的 root 一律拒绝;拒绝符号链接目标;并在原子替换前**紧邻落盘再复核**父目录与目标的 `realpath` / `lstat`,父目录被换成工作区外符号链接时拒绝。内容上限 8 MiB,支持 `expectedSize` / `expectedVersion` 冲突检测与原子替换。
- **内容搜索** — 同一套真实根包含性;打包 ripgrep 使用 `--no-config`、固定字符串,调用方上限只能收紧服务端上限,并有 15 秒超时与输出上限。
- **`sessionId` 来自 wire。** 平台 `RemoteInvocation` 只暴露连接级 `peer` 与 `principal`,没有调用方聊天 Session 身份(Peer 按已认证浏览器/配对设备建立,同一 Peer 可浏览多个 Session;平台自己的 `workspaceFiles` 也从 wire 接收 `sessionId`)。非 owner 调用方携带 `sessionId` 会被拒绝(`workspace-explorer/session-not-bound`);owner 调用方仍可指定 Session —— 在 owner-only 边界内可接受。若未来 DSH 允许非 owner 访问本插件,需先由平台提供会话绑定再依赖 `sessionId`。
- **旧入口** — `index.js` 与 `dynamic/*` 已弃用,不被 `main` 加载,也不随 npm 包发布。`npm run repro` / `npm run smoke` 分别门禁可复现产物与真实浏览器 UI;发布使用 `npm ci`(提交的锁文件)与 `--provenance`。

## 版本

当前版本 **v0.21.8**:Host 半区使用**零自建路由**形态——面板是原生右侧栏 tab,文件读取与按名搜索走 `ctx.remote.workspaceFiles`,实时刷新走 `workspaceFiles.changes`,保存与内容搜索走本插件自己的 `ctx.remote.workspaceExplorer` Remote 方法,行内动作注册进 DSH 共享的 `file` / `directory` 右键菜单,面板设置写入 DSH settings 域。v0.21.0 补齐统一展示元数据(图标、中英 locale 元数据、单图详情页),新增「最近打开」分组、目录加载失败重试与更清晰的空态/搜索态;v0.21.1 让槽位注册崩溃安全;v0.21.2 硬化写入路径(拒绝 `.git`、TOCTOU 复核)、发布改为 `npm ci` + `--provenance`、从 npm 包移除旧 `dynamic/` 半区、信息性文本满足 AA 对比度,并补齐 tab/设置页 ARIA。v0.21.8 适配 DSH **0.4.0-rc.1**:`engines.dsh` 为 `>=0.4.0-rc.1 <0.5.0-0`,`@deepseek-ai/cordis` 为 `~4.3.0`,平台 devDependencies 钉在 `0.4.0-rc.1`;Host 工作区根目录改由 `workspaceRegistry.environments.mainDirectory(defaultEnvironmentId)` 读取,六个 `workspaceFiles` RPC 改为 `(sessionId, { path, hostId? }, ...)` 并从已打开的 Session 绑定读取 `workingDirectoryHost` 的 `hostId`,Cordis 关联服务键改用 `remote:<namespace>`,`inputTriggers` 来自 `@deepseek-ai/dsh-client-input-trigger`。平台 devDependencies 自 v0.21.8 起跟随 DSH 0.4.0-rc.x;v0.21.8 已针对 DSH 0.4.0-rc.1 验证。
变更记录见 [CHANGELOG.md](./CHANGELOG.md)。

## Roadmap

聚焦两条与产品真正相关的主线:**读路径**(把模型指向代码)与**写路径**(编辑文件)。其余事项全部挪到 Backlog 搁置,不再与产品功能平级。

**已完成 ✅**

- [x] v0.1 核心:右侧文件树、点击/拖拽插入引用、DSH 原生观感
- [x] 搜索过滤;内联预览(前 60 行);小文件(≤32KB)内容插入
- [x] 国际化(zh/en,跟随 DSH 界面语言)
- [x] 演示页中英切换、GitHub Pages 预览、演示 GIF、市场截图素材
- [x] npm 源码包 + `dsh.bundle` 契约 + awesome 列表([#1158](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/1158))

**主线 M1 — 读路径体验 ✅(v0.5.0)**

- [x] **多目标引用**:目录拖拽(插入限层数的紧凑目录树文本)+ 多选批量插入文件引用(Shift / Cmd)——同一能力,一个里程碑
- [x] **大文件分页全量预览**(上一页 / 下一页、懒加载),取代 60 行 / 200KB 上限,而不是一次性渲染整份内容

**主线 M2 — 写路径(单独的产品决策)✅(v0.6.0)**

- [x] **可点击的预览图标**:文件名前的 👁 按钮打开预览面板
- [x] **面板内文件编辑**:textarea 编辑态 + 保存/放弃/取消、外部修改检测;从这里起插件不再是只读工具,属于刻意的重新定位
- [x] **Host 写入**(0.14:`workspaceExplorer.write` Remote 方法),带原子保存与基于大小/版本的变更检测
- [x] **分屏预览面板**:340px 面板滑入,文件树保持可见

**已完成 ✅ — v0.12.0(原生 tab + 平台菜单)**

- [x] **面板设置持久化** — Host 导出 `Config`(`.volatile()` schema)+ 客户端 `configForms` 绑定;五项设置写入 Profile(`cordis.patch.yml`),重启后保留
- [x] **宿主侧内容搜索** — 0.14 起走 `workspaceExplorer.contentSearch` Remote(平台打包 ripgrep);面板过滤同时匹配文件内容(文件名命中 + `文件 :行号` 内容命中,命中片段高亮)
- [x] **复制路径 / 在文件管理器中显示** — 由 DSH 共享的 `file` / `directory` 右键菜单(`ui-open-in-app`)提供,本插件在其上追加「插入引用 / 插入内容 / 跳到该行」
- [x] **打开文件 → 右侧栏预览** — 行右键菜单在右侧栏打开原生文件预览(`dsh-resource://file/session/<sessionId>/<path>` → `sidebarRight.openResource`)
- [x] **崩溃隔离(插件自保护)** — 客户端 `apply` 整体 try/catch + 四个挂载点渲染错误边界;插件内部异常不再可能让 DSH web boot 失败

**已完成 ✅ — v0.21.0(展示元数据 + 最近打开)**

- [x] **统一展示元数据** — 包根 `icon.svg`、`locale/en.json` + `locale/zh.json`(`meta.title` / `meta.description` / `meta.detail`)、`docs/DETAIL.md` + `docs/DETAIL.zh.md` 与无文字配图 `docs/preview.svg`;导出与打包完整
- [x] **「最近打开」分组** — 按会话持久化的树顶折叠分组(最新在前,最多 8 个),支持键盘导航与一键清空
- [x] **加载失败可重试** — 本地化原因 + 行内重试
- [x] **空态与搜索态打磨** — 空目录提示、按名搜索进度、清除搜索、Esc 清空与无障碍标签

**已完成 ✅ — v0.21.2(硬化 + 市场物料)**

- [x] **写入硬化** — 拒绝 `.git/**` 写入(大小写/反斜杠/尾随点别名);拒绝反斜杠相对路径;原子替换前再次复核父目录与目标
- [x] **可复现发布** — 提交锁文件 + CI/发布 `npm ci`、`--provenance`,peer 冲突靠修依赖声明解决
- [x] **旧入口清理** — `dynamic/` 从 `files` 移除;`index.js` / `dynamic/*` 标记 deprecated(非 Host 入口)
- [x] **无障碍与市场** — 信息性文本 AA 对比度、tab/设置页 ARIA、行内键盘插入、`screenshots.json`、README/awesome 文案更新

**搁置 Backlog**(出现真实需求再做)

- 收藏夹(固定文件);最近打开已在 v0.21.0 交付
- 面板可拖动并记住位置
- 虚拟滚动(超大目录);浅/深色主题回归检查;Playwright e2e

**依赖上游的杂务**

- Remote 命名空间所需的严格生成式 Typert descriptor(上游生成器只支持 DSH monorepo 布局)——见 [`docs/native-package.md`](./docs/native-package.md)
- 接入 dsh-genie 固化安装;CI(lint + e2e + 自动发布)

<!-- family:start -->
## DSH 插件系列

同一作者（@jiyr0119）的其余插件（GitHub · npm）：

- [任务舱 · Mission Deck](https://github.com/Jiyr0119/dsh-mission-deck) · [npm](https://www.npmjs.com/package/@jiyr0119/dsh-mission-deck) — 会话级任务卡：冻结验收、记录证据、stale 校验、关闭校验
- [Git 审阅 · Git Review](https://github.com/Jiyr0119/dsh-git-review) · [npm](https://www.npmjs.com/package/@jiyr0119/dsh-git-review) — 右侧栏逐文件 diff、按 hunk 暂存提交
- [本地服务控制台 · Service Console](https://github.com/Jiyr0119/dsh-service-console) · [npm](https://www.npmjs.com/package/@jiyr0119/dsh-service-console) — 发现本地端口与服务，安全查看/停止/重启
- [写入前审阅闸门 · Write Gate](https://github.com/Jiyr0119/dsh-write-gate) · [npm](https://www.npmjs.com/package/@jiyr0119/dsh-write-gate) — write / edit / apply_patch 执行前人工放行或拒绝
- [插件起步模板 · Plugin Starter](https://github.com/Jiyr0119/dsh-plugin-starter) · [npm](https://www.npmjs.com/package/@jiyr0119/dsh-plugin-starter) — 原生插件 Host/Client 脚手架与构建测试模板
<!-- family:end -->

## License

[MIT](./LICENSE)
