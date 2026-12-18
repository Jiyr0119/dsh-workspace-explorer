# 安装与进阶

## 使用方式速览 / Ways to use

| 方式 | 操作 | 浏览器面板 |
|---|---|---|
| **一、原生安装(推荐)** | `dsh plugin --profile web add -w @jiyr0119/dsh-workspace-explorer@latest` 或市场按钮 | ✅ 完整 UI(原生 bundle,即装即用) |
| **二、旧动态粘贴(已弃用)** | 仅从 GitHub 源码取 `dynamic/host.js` + `dynamic/client.js` 走 `cordis_define` | ⚠️ 旧行为,不再随 npm 包发布,不受当前安全硬化覆盖 |

> **旧动态粘贴不是 Host 入口。** 从 0.21.2 起 `dynamic/` 已从 npm 包 `files` 移除;`index.js` 也不再被 `main` 加载。原生入口是 `lib/index.js`(`workspaceExplorer` Typert Remote 服务)+ `lib/client.js`(浏览器 bundle),只走方式一即可。

> ⚠️ **常见误解**:插件市场收录 ≠ 插件自动出现在用户浏览器。收录 = 用户能浏览条目 + 执行安装命令。**方式一(v0.4.0+)已验证 `dsh plugin add` 干净安装、无启动报错**;注意现代 pnpm 需在命令加 `-w`(或在 profile 的 `.npmrc` 写 `ignore-workspace-root-check=true`)。

## 方式一:原生安装(推荐,即装即用)

npm 包同时提供原生 Host 半区(`lib/index.js`,`workspaceExplorer` Typert Remote 服务:写入 / 内容搜索 + 工作区根白名单)、可选服务与浏览器 bundle(`lib/client.js`,由 `package.json` 的 `dsh.client` 声明),一条命令装好后即可从右侧栏引导页「文件检索」、⌘/Ctrl+Shift+E 或 `/files` 打开(会话头部入口默认关闭,可在设置里打开),无需任何构建或配置:

```bash
dsh plugin --profile web add -w @jiyr0119/dsh-workspace-explorer@latest
```

安装完成后重启或硬刷新 `dsh web`。若 profile 的 `node_modules` 尚未初始化,先 `pnpm install`。

## 旧动态插件(已弃用,仅源码保留)

动态 Cordis 插件在 DSH 进程内定义并运行,不落盘到任何配置文件,进程重启后失效。该形态停在 0.2/0.3 时代,依赖旧的 `harness.handle` / `host.call` 桥与旧权限模型;仅保留在源码仓库供旧环境参考,新安装请用方式一。

### 手动粘贴

1. 在 DSH Web UI 中,让 Agent 执行 `cordis_define`(或使用动态插件面板的「新建插件」入口),`idPrefix` 建议填 `wsex`。
2. 将 [`../dynamic/host.js`](../dynamic/host.js) 全文粘贴到 **Host 代码**。
3. 将 [`../dynamic/client.js`](../dynamic/client.js) 全文粘贴到 **Client 代码**。
4. `cordis_run` 激活;首次出现 Run 卡时点「允许」(单勾仅本次,双勾授权后续版本)。

### 注意事项

- 动态插件代码必须是**纯 JavaScript**,禁止 `import` / `require` / TypeScript / JSX;Client 侧用 `React.createElement`,禁用 JSX。
- `host.call` / `harness.handle` 是动态插件专属的私有 RPC 桥,只允许 JSON 双向传递 —— 参数里不能出现 `undefined` / 函数 / 类实例。

## 方式二:转成原生 DSH 包(发布为正式插件)

若想作为正式包被 `cordis.yml` 一行引用、随部署常驻,需要把动态桥换成正式 Remote 命名空间:

| 动态插件 | 原生 DSH 包 |
|---|---|
| `harness.handle('ws-tree.list')` | Host 服务上用 `@Remote('listWorkspaceTree')` 暴露方法(走 API proxy) |
| `host.call('ws-tree.list', …)` | Client 通过 `ctx.api` / 一个薄客户端服务调用该 Remote 方法 |
| `ctx.get('fs')` | Host 包 `inject: ['fs']` 或 `ctx.get('fs')` |
| `slots.inject` / `useWorkspaces` / `useInput` / `inputActions` | 直接沿用(它们本就是官方客户端服务/槽位) |

参考现成的同类包:`packages/client/ui-directory-picker-browse`(目录浏览器)与 `packages/host/directory-picker-browse`。原生包目录结构大致为:

```
packages/client/ui-workspace-explorer/
├── package.json            # name + dsh.client.inject/platform + peerDeps
├── src/client/index.ts     # apply():slots.inject + locale 注册
├── src/client/ExplorerPanel.tsx
└── src/client/icons.tsx
```

然后在 `cordis.yml`(web 组合)加一行:

```yaml
- id: ui-workspace-explorer
  name: '@your-org/dsh-client-ui-workspace-explorer'
```

## 发布到 GitHub

```bash
cd dsh-workspace-explorer
git init
git add .
git commit -m "init: dsh-workspace-explorer"
git remote add origin https://github.com/<your-org>/dsh-workspace-explorer.git
git push -u origin main
```

建议在仓库描述里带上 `deepseek-harness`、`cordis`、`plugin` 等关键词,方便检索。
