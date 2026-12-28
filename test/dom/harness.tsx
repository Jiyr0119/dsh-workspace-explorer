/**
 * DOM 集成测试的共享夹具。
 *
 * 目标:不 mock 组件,而是用**真实的 Cordis 接线**驱动真实组件。
 * 1. `createHarness()` 用一个假的客户端 Context 调用真实的 `apply()`,这样
 *    `sidebarRightSvc` / `contextMenusSvc` / `readCurrentSessionId` / 各 Remote
 *    面都按生产路径被设置;随后从 slot 注册里取出被注册的真实组件
 *    (`TabBody` / `DocumentActions` / `EditorHost` / `DockBridge`)渲染。
 * 2. 平台 Remote 面是可变假件:用例按需替换 `list` / `read` / `search` /
 *    `contentSearch` / `changesSummary` / `write` 的返回,不触碰产品代码。
 * 3. 记录所有对外调用(openResource / openTab / notify / setDraft / 菜单目标),
 *    断言落在语义层(角色、aria、调用参数),而不是 class 名或快照。
 */
import { createElement } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { render } from '@testing-library/react'
import type { RenderResult } from '@testing-library/react'
import { apply } from '../../src/client/index'
import * as editorModule from '../../src/client/editor'
import * as platformModule from '../../src/client/platform'
import { DICTS } from '../../src/client/locales'

/** 假工作区根(与参考实现无关,仅用于断言资源地址)。 */
export const ROOT = '/ws/proj'
/** 假 Session id。 */
export const SESSION = 's1'

type AnyComponent = ComponentType<any>

/** 与面板 `tr` 同形状的英文取词器(`apply` 的假 locale 缺词时也回退到 en)。 */
export function EN(key: string, vars?: Record<string, string | number>): string {
  let text = DICTS.en[key] ?? DICTS.zh[key] ?? key
  if (vars !== undefined) for (const name in vars) text = text.split(`{${name}}`).join(String(vars[name]))
  return text
}

/** 目录列举的简化条目。 */
export interface ListingEntry {
  name: string
  type: 'file' | 'directory'
  size?: number
}

/** 一条调用记录。 */
export interface DomRecording {
  /** slot 注册(名字 + key/id)。 */
  slots: Array<{ name: string; key?: string; id?: string }>
  /** 已注册的 slot 组件(name::key/id → 组件)。 */
  components: Map<string, AnyComponent>
  /** `sidebarRight.openResource(地址, 选项)`。 */
  opens: Array<{ address: string; options: unknown }>
  /** `sidebarRight.openTab(kind)`。 */
  tabs: string[]
  /** `SessionInput.notify(level, text)`。 */
  notices: Array<{ level: string; text: string }>
  /** composer `inputActions.setDraft(text)`。 */
  drafts: string[]
  /** `contextMenus.open(target, point)`(行尾省略号按钮)。 */
  menuOpens: Array<{ target: unknown; point: { x: number; y: number } }>
  /** 平台 `useContextMenu().getTriggerProps(target, handlers)` 的调用参数。 */
  triggerCalls: Array<{ target: unknown; handlers: { onKeyDown?: (ev: unknown) => void } }>
  /** 平台 trigger 的 onContextMenu 被触发。 */
  contextMenuEvents: unknown[]
  /** 平台 trigger 的 onKeyDown 收到键盘菜单键(Shift+F10 / ContextMenu)。 */
  menuKeyTargets: unknown[]
  /** 右键菜单贡献。 */
  contributions: Array<{ id: string; target: string; order: number; resolve: (target: any, signal: AbortSignal) => unknown }>
  /** `/` 客户端命令贡献。 */
  commands: Array<{ name: string; label?: () => string; description?: () => string; available: (s: { sessionId: string }) => boolean; ui: { kind: string; run: (s: { sessionId: string }) => void } }>
  /** 快捷键命令。 */
  shortcuts: Array<{ id: string; resolve: (context: { target: Element | null }) => unknown }>
  /** 原生右侧栏 tab 类型定义。 */
  definitions: Array<Record<string, unknown>>
  /** `ctx.inject` 的依赖列表。 */
  injected: string[][]
  /** `remote.$mount()` 收到的 contribution。 */
  mounted: unknown[]
  /** `inputTriggers.registerSource()` 收到的 @ 触发源(结构子集)。 */
  triggerSources: Array<{
    trigger: string
    name: string
    candidates: (
      session: { sessionId: string },
      req: { query: string },
    ) => Promise<Array<{ name: string; description?: string }>>
  }>
}

/** 一个 DOM 测试夹具。 */
export interface DomHarness {
  recorded: DomRecording
  /** 假 Context 里的服务对象(用例可改写其中的面)。 */
  services: Record<string, any>
  /** 可变平台 `workspaceFiles` 面。 */
  workspaceFiles: Record<string, any>
  /** 可变本插件 `workspaceExplorer` 面。 */
  explorer: Record<string, any>
  /** Session 事件窗口(「本轮改动」来源)。 */
  eventSource: { entries: unknown[]; getSnapshot(): { entries: unknown[] }; subscribe(fn: () => void): () => void }
  /** 假目录列举:绝对目录路径 → 条目。 */
  listings: Map<string, ListingEntry[]>
  /** Session cwd / 工作区 / 可选执行主机(渲染面板前可改;`sessionHost` 模拟 0.4 远程执行主机)。 */
  state: { sessionCwd: string; workspacePath: string; sessionHost: { id: string; cwd: string } | null }
  /** 从 slot 注册里取真实组件。 */
  component(name: string, keyOrId: string): AnyComponent
  /** 渲染真实的 TabBody(原生右侧栏 tab 正文)。 */
  mountPanel(overrides?: Record<string, unknown>): RenderResult
  /** 渲染真实的 DocumentActions(平台文档预览头部)。 */
  mountDocumentActions(props: { absolutePath?: string; sessionId?: string; hostId?: string }): RenderResult
  /** 渲染真实的 EditorHost(全局编辑对话框宿主)。 */
  mountEditorHost(): RenderResult
  /** 渲染真实的 DockBridge(输入桥)。 */
  mountDockBridge(setDraft: (text: string) => void): RenderResult
}

/** 取 slot 组件的 key。 */
function slotKey(name: string, keyOrId: string | undefined): string {
  return `${name}::${keyOrId ?? ''}`
}

/** 假的平台菜单绑定(`Panel` 的 `useContextMenu` prop)。 */
function menuHook(recorded: DomRecording): () => unknown {
  return () => ({
    getTriggerProps(
      target: unknown,
      handlers: { onKeyDown?: (ev: unknown) => void } = {},
    ): Record<string, unknown> {
      recorded.triggerCalls.push({ target, handlers })
      return {
        // 平台负责 Shift+F10 / 上下文菜单键:这里只记录被点名的目标
        onContextMenu: (): void => { recorded.contextMenuEvents.push(target) },
        onKeyDown: (ev: unknown): void => {
          const key = (ev as { key?: string }).key
          if (key === 'F10' || key === 'ContextMenu') recorded.menuKeyTargets.push(target)
          handlers.onKeyDown?.(ev)
        },
      }
    },
  })
}

/**
 * 建一个夹具:假 Context → 真实 `apply()` → 取出真实组件。
 * @returns 记录、假 Remote 面与渲染助手。
 */
export function createHarness(initial: Partial<DomHarness['state']> = {}): DomHarness {
  const recorded: DomRecording = {
    slots: [], components: new Map(), opens: [], tabs: [], notices: [], drafts: [],
    menuOpens: [], triggerCalls: [], contextMenuEvents: [], menuKeyTargets: [],
    contributions: [], commands: [], shortcuts: [], definitions: [], injected: [], mounted: [], triggerSources: [],
  }
  const state: DomHarness['state'] = { sessionCwd: ROOT, workspacePath: ROOT, sessionHost: null, ...initial }
  /** 绝对目录路径 → 条目(平台 `list` 的假数据)。 */
  const listings = new Map<string, ListingEntry[]>()

  const eventSource: DomHarness['eventSource'] = {
    entries: [],
    getSnapshot(): { entries: unknown[] } { return { entries: eventSource.entries } },
    subscribe(): () => void { return () => {} },
  }

  const workspaceFiles: Record<string, any> = {
    // 0.4:六个 RPC 的第二个参数是 WorkspaceLocation({ path, hostId? });本机测试不带 hostId。
    list: async (_sessionId: string, location: { path: string }): Promise<unknown> => {
      const abs = location.path.replace(/\/+$/u, '')
      const entries = listings.get(abs) ?? []
      const root = (state.sessionHost?.cwd ?? state.sessionCwd).replace(/\/+$/u, '')
      const rel = abs === root ? '' : abs.startsWith(`${root}/`) ? abs.slice(root.length + 1) : abs
      return { ok: true, value: { path: rel, entries, truncated: false } }
    },
    read: async (): Promise<unknown> => ({ ok: false, error: { code: 'workspace-file/not-found', message: 'not found' } }),
    stat: async (): Promise<unknown> => ({ ok: false, error: { code: 'workspace-file/not-found', message: 'not found' } }),
    search: async (): Promise<unknown> => ({ ok: true, value: { matches: [], truncated: false, incomplete: false } }),
    changes: async function* (): AsyncGenerator<never> { /* 静态测试里没有实时帧 */ },
  }

  const explorer: Record<string, any> = {
    write: async (): Promise<unknown> => ({ ok: false, error: { code: 'no-remote', message: 'no-remote' } }),
    contentSearch: async (): Promise<unknown> => ({ ok: true, value: { hits: [], scanned: 0, truncated: false } }),
    changesSummary: async (): Promise<unknown> => ({ ok: true, value: { turn: 0, files: [], total: 0, added: 0, deleted: 0 } }),
  }

  const slots = {
    inject(name: string, fn: () => unknown): () => void {
      recorded.injected.push([name])
      fn()
      return () => {}
    },
    register(options: { name: string; key?: string; id?: string }, component: AnyComponent): () => void {
      recorded.slots.push(options)
      recorded.components.set(slotKey(options.name, options.key ?? options.id), component)
      return () => {}
    },
  }

  const services: Record<string, any> = {
    slots,
    // bind 返回原 key:tr 缺词时回退 en,断言因此稳定为英文
    locale: { register: () => () => {}, bind: () => (key: string) => key },
    sidebarRight: {
      openResource: (address: string, options?: unknown) => { recorded.opens.push({ address, options }) },
      openTab: (kind: string) => { recorded.tabs.push(kind) },
      // 默认「有会话面」;无会话面的用例改写它
      commandTarget: () => ({}),
    },
    sidebarRightTabs: {
      register(definition: Record<string, unknown>): () => void { recorded.definitions.push(definition); return () => {} },
    },
    shortcuts: {
      register(command: DomRecording['shortcuts'][number]): () => void { recorded.shortcuts.push(command); return () => {} },
    },
    contextMenus: {
      register(contribution: DomRecording['contributions'][number]): () => void { recorded.contributions.push(contribution); return () => {} },
      notify: (): void => {},
      open: (target: unknown, point: { x: number; y: number }) => { recorded.menuOpens.push({ target, point }) },
    },
    remote: {
      workspaceFiles,
      workspaceExplorer: explorer,
      $mount: async (contribution: unknown): Promise<() => Promise<void>> => {
        recorded.mounted.push(contribution)
        return async () => {}
      },
    },
    sessions: {
      list: {
        getSnapshot: (): { byId: Record<string, { cwd: string; projectionValues: { workingDirectory: string } }> } => ({
          byId: { [SESSION]: { cwd: state.sessionCwd, projectionValues: { workingDirectory: state.sessionCwd } } },
        }),
        subscribe: (): (() => void) => () => {},
      },
      scope: (id: string): { id: string } => ({ id }),
      binding: (): {
        eventSource: DomHarness['eventSource']
        session: {
          projections: { faceOf: (key: string) => { getSnapshot: () => unknown } }
          getSnapshot: () => { cwd: string }
          workingDirectory: () => string
          executionWorkingDirectory: () => string
        }
      } => ({
        eventSource,
        session: {
          projections: {
            faceOf: (key: string) => ({
              getSnapshot: () => key === 'workingDirectoryHost'
                ? state.sessionHost
                : key === 'workingDirectory'
                  ? state.sessionCwd
                  : undefined,
            }),
          },
          getSnapshot: () => ({ cwd: state.sessionCwd }),
          workingDirectory: () => state.sessionCwd,
          executionWorkingDirectory: () => state.sessionHost?.cwd ?? state.sessionCwd,
        },
      }),
    },
    uiSession: {
      adapter: { current: { getSnapshot: (): { key: string } => ({ key: SESSION }), subscribe: (): (() => void) => () => {} } },
    },
    conversation: {
      input: {
        for: (): { setDraft: (text: string) => void; notify: (level: 'info' | 'error', text: string) => void } => ({
          setDraft: (text: string) => { recorded.drafts.push(text) },
          notify: (level: 'info' | 'error', text: string) => { recorded.notices.push({ level, text }) },
        }),
      },
    },
    commandUi: {
      register(command: DomRecording['commands'][number]): () => void { recorded.commands.push(command); return () => {} },
    },
    inputTriggers: {
      registerSource: (source: DomRecording['triggerSources'][number]): (() => void) => {
        recorded.triggerSources.push(source)
        return () => {}
      },
    },
    // 组合里没有这些服务:走 apply() 的降级路径
    configForms: undefined,
    workspaces: undefined,
    fileDrag: undefined,
  }

  // 真实 Cordis 的子 scope 把服务直接挂在属性上;用 Proxy 模拟同一形状。
  const scope = new Proxy({} as Record<string | symbol, unknown>, {
    get(_target, key) {
      if (key === 'get') return (name: string) => services[name]
      if (key === 'effect') return (fn: () => () => void) => { fn() }
      if (key === 'inject') return (deps: string[], callback: (child: unknown) => unknown) => {
        recorded.injected.push(deps)
        return callback(scope)
      }
      return services[String(key)]
    },
  })

  apply(scope as never)

  const component = (name: string, keyOrId: string): AnyComponent => {
    const found = recorded.components.get(slotKey(name, keyOrId))
    if (found === undefined) throw new Error(`slot component not registered: ${name} / ${keyOrId}`)
    return found
  }

  const mountPanel = (overrides: Record<string, unknown> = {}): RenderResult => render(createElement(
    component('sidebar.right.pane.tab', '@jiyr0119/dsh-workspace-explorer'),
    {
      sessionId: SESSION,
      useSessions: (selector: (s: unknown) => unknown) => selector({ byId: { [SESSION]: { cwd: state.sessionCwd } } }),
      useProjection: (key: string): unknown => (
        key === 'workingDirectoryHost'
          ? state.sessionHost
          : key === 'workingDirectory'
            ? state.sessionCwd
            : undefined
      ),
      useSession: (selector: (s: unknown) => unknown) => selector({ cwd: state.sessionCwd }),
      useWorkspaces: (selector: (s: unknown) => unknown) => selector({
        items: [{ workspaceId: 'w1', path: state.workspacePath, title: 'proj' }],
        state: 'ready',
      }),
      useContextMenu: menuHook(recorded),
      ...overrides,
    },
  ))

  return {
    recorded,
    services,
    workspaceFiles,
    explorer,
    eventSource,
    listings,
    state,
    component,
    mountPanel,
    mountDocumentActions(props) {
      return render(createElement(
        component('sidebar.right.tab.document.actions', 'workspace-explorer-document-actions'),
        props,
      ))
    },
    mountEditorHost() {
      return render(createElement(component('shell.overlay', 'workspace-explorer-editor'), { t: EN }))
    },
    mountDockBridge(setDraft) {
      return render(createElement(component('conversation.input.dock', 'workspace-explorer-bridge'), {
        useInput: (selector: (s: unknown) => unknown) => selector({ draft: '' }),
        inputActions: { setDraft },
      }))
    },
  }
}

/** 注册一个目录的假列举(绝对路径 → 条目)。 */
export function withListing(harness: DomHarness, absolutePath: string, entries: readonly ListingEntry[]): void {
  harness.listings.set(absolutePath.replace(/\/+$/u, ''), [...entries])
}

/** 让假 `read` 返回全文(version / bytes 参与保存的并发保护断言)。 */
export function withFileText(
  harness: DomHarness,
  absolutePath: string,
  text: string,
  options: { version?: string; bytes?: number; eof?: boolean } = {},
): void {
  const version = options.version ?? 'v1'
  const bytes = options.bytes ?? new TextEncoder().encode(`${text}\n`).length
  harness.workspaceFiles.read = async (_sessionId: string, location: { path: string } | string) => {
    const abs = typeof location === 'string' ? location : location.path
    if (abs !== absolutePath) return { ok: false, error: { code: 'workspace-file/not-found', message: 'not found' } }
    return {
      ok: true,
      value: { absolutePath, version, bytes, offset: 1, text, lines: text === '' ? 0 : text.split('\n').length, eof: options.eof ?? true },
    }
  }
}

/** 区域查询助手:按文本找可交互行。 */
export function rowByText(container: HTMLElement, text: string): HTMLElement {
  const node = Array.from(container.querySelectorAll<HTMLElement>('[role="treeitem"]'))
    .find((row) => row.textContent?.includes(text))
  if (node === undefined) throw new Error(`no treeitem containing "${text}"`)
  return node
}
