# 上游请求:让第三方插件可复用 `sidebar.files.tree`

> 状态:待提交(草稿) · 目标:`@deepseek-ai/dsh-client-ui-sidebar-files` · 验证版本:0.2.2-rc.5(与 0.2.3-alpha.3 同形)
> 提出方:`@jiyr0119/dsh-workspace-explorer`(0.15.0 起评估)

## 背景

`@deepseek-ai/dsh-client-ui-sidebar-files` 通过 root 作用域的 Component Factory `sidebar.files.tree` 暴露了可复用目录树
(`renderFactorySlot('sidebar.files.tree', input, { slots: { accessory }, fallback: null })`,输入类型 `FileTreeInput`:
`root / entries / expanded / directories / highlight / current / currentRef / onToggle / onOpen / canOpen / rowTriggerProps`)。

内置的 `files` 页与 `sidebar.right` 的导航树都用它渲染。第三方插件若想复用同一棵树,可以立刻获得一致的
行外观、焦点/滚动/`aria-current` 行为与平台右键菜单接线;这也是我们(一个第三方文件面板插件)最想复用的东西。

## 阻塞点

我们尝试在 0.15 采用该 Factory,但**采用即回退**已有的功能。缺失的能力如下(rc.5 源码定位):

| 缺少的能力 | 证据 | 我们的依赖 |
|---|---|---|
| **行拖拽**:没有 `draggable` / dragstart / payload 回调 | `FileTree.tsx` 的行是普通 `<button>`,只有 `onClick` | `@引用` 拖拽到 composer;`fileDrag` 真附件拖拽 |
| **选择事件**:`onOpen` / `onToggle` 不接收事件对象 | 同上,回调签名无 `MouseEvent` | Shift / ⌘ 区间多选 + 批量插入 |
| **扁平 `:line` 行**:行只能是「名字 + accessory」 | `levelsOf` 按路径嵌套 | 内容搜索命中行(文件名 + 行号 + 片段) |
| **ARIA tree 模型**:输出 `<ul>/<li>/<button>`,只有 `aria-expanded` / `aria-current` | 同上 | `role=treeitem` / `aria-level` / `aria-multiselectable` + roving tabindex |
| **渲染上限**:无截断/预算钩子 | 同上 | 800 行渲染预算(大仓库不卡) |

## 建议的 API 扩展(任一即可解除阻塞)

1. **行渲染覆盖**:`renderRow?(entry, state) => ReactNode`(或 `rowProps?(entry) => HTMLAttributes`),让调用方注入 `draggable`/拖拽 payload/选择事件;这是最小改动、最大复用面。
2. **事件透传**:`onOpen(entry, event)` / `onToggle(entry, event, expanded)`,至少能区分 shift/meta。
3. **ARIA 语义**:给行加 `role="treeitem"` + `aria-level` + `aria-selected`(受控),并支持 `aria-multiselectable`;这同时满足无障碍要求。
4. **扁平行模式**:允许 `flat?: boolean` 或 `rows?: TreeRow[]` 覆盖,以支持「文件名 + `:line` + 片段」的搜索结果。
5. **渲染预算**:`maxRows?: number` + 截断回调,避免大仓库一次性建 DOM。

## 我们的承诺

上述任一落地后,`dsh-workspace-explorer` 会删除自绘行渲染(约 200 行),并把选择/拖拽/键盘/右键全部接到 Factory 上;
届时第三方面板与内置文件页将共享同一套行行为与无障碍实现。

## 复现方式

```ts
// 在第三方 client 插件里
const tree = renderFactorySlot('sidebar.files.tree', {
  root, entries, expanded, onToggle, onOpen, rowTriggerProps,
}, { slots: { accessory: PreviewButton }, fallback: null })
```
观察:行不可拖拽、`onOpen` 无事件、命中行无法表达 `:line`、树没有 `role=treeitem`。
