import { describe, expect, it } from 'vitest'
import { apply } from '../src/client/index'
import { currentFileDragFace, setFileDragFace } from '../src/client/platform'
import type { FileDragFace } from '../src/client/platform'

/**
 * P2 接线测试:用假的 Cordis Context 驱动客户端 `apply()`,断言
 * - 原生右侧栏 tab 类型/正文/图标的注册形状;
 * - 平台右键菜单对 `file` / `directory` 的贡献与动作集合;
 * - 其余挂载点仍然存在。
 *
 * 这里不渲染 React(环境是 node),只验证「注册了什么」这一层契约。
 */

interface Recording {
  definitions: Array<Record<string, unknown>>
  shortcuts: Array<{
    id: string
    label: () => string
    aliases?: string[]
    defaults?: Record<string, { code: string; modifiers: string[] }>
    regions?: string[]
    modals?: string[]
    resolve: (context: { target: Element | null }) => { status: 'handled' | 'blocked'; run?: () => void; reason?: string }
  }>
  contributions: Array<{ id: string; target: string; order: number; resolve: (t: unknown, s: AbortSignal) => unknown }>
  slots: Array<{ name: string; key?: string; id?: string }>
  injected: string[][]
  mounted: unknown[]
}

/** 假客户端 Context:服务全部就绪,记录每次注册。 */
function fakeContext(overrides: Record<string, unknown> = {}): { ctx: never; recorded: Recording } {
  const recorded: Recording = { definitions: [], shortcuts: [], contributions: [], slots: [], injected: [], mounted: [] }
  const slots = {
    inject(name: string, fn: () => unknown): () => void {
      fn()
      return () => {}
    },
    register(options: { name: string; key?: string; id?: string }): () => void {
      recorded.slots.push(options)
      return () => {}
    },
  }
  const services: Record<string, unknown> = {
    slots,
    locale: { register: () => () => {}, bind: () => (key: string) => key },
    sidebarRight: { openResource: () => {}, openTab: () => {} },
    sidebarRightTabs: {
      register(definition: Record<string, unknown>): () => void {
        recorded.definitions.push(definition)
        return () => {}
      },
    },
    shortcuts: {
      register(command: Recording['shortcuts'][number]): () => void {
        recorded.shortcuts.push(command)
        return () => {}
      },
    },
    contextMenus: {
      register(contribution: Recording['contributions'][number]): () => void {
        recorded.contributions.push(contribution)
        return () => {}
      },
      notify: () => {},
    },
    remote: {
      workspaceFiles: {},
      $mount(contribution: unknown): Promise<() => Promise<void>> {
        recorded.mounted.push(contribution)
        return Promise.resolve(async () => {})
      },
    },
    sessions: { list: { getSnapshot: () => ({ byId: {} }), subscribe: () => () => {} }, scope: () => undefined },
    uiSession: { adapter: { current: { getSnapshot: () => ({ key: undefined }), subscribe: () => () => {} } } },
    conversation: { input: { for: () => ({}) } },
    inputTriggers: { registerSource: () => () => {} },
    configForms: undefined,
    workspaces: undefined,
    ...overrides,
  }
  // 真实 Cordis 的子 scope 把服务直接挂在属性上;这里用 Proxy 模拟同一形状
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
  return { ctx: scope as never, recorded }
}

describe('client wiring (P2)', () => {
  it('registers the native right-sidebar tab type as a page type', () => {
    const { ctx, recorded } = fakeContext()
    apply(ctx)
    expect(recorded.injected.some((deps) => deps.includes('sidebarRightTabs'))).toBe(true)
    expect(recorded.definitions).toHaveLength(1)
    const definition = recorded.definitions[0] as {
      id: string; kind: string; priority: string
      title: () => string; patterns?: unknown
      guide: Array<{ id: string; order: number; title: () => string }>
    }
    expect(definition.id).toBe('@jiyr0119/dsh-workspace-explorer')
    expect(definition.kind).toBe('workspace-explorer')
    expect(definition.priority).toBe('extension')
    // 页面类型:不认领资源地址
    expect(definition.patterns).toBeUndefined()
    expect(typeof definition.title()).toBe('string')
    expect(definition.title().length).toBeGreaterThan(0)
    // 折叠侧栏 / 切走再回来不重挂载
    expect((definition as { keepMounted?: boolean }).keepMounted).toBe(true)
    expect(definition.guide[0]?.id).toBe('workspace')
    expect(typeof definition.guide[0]?.order).toBe('number')
    expect(typeof definition.guide[0]?.title()).toBe('string')
  })

  it('registers the tab body and platform menu icons under keyed slots', () => {
    const { ctx, recorded } = fakeContext()
    apply(ctx)
    const body = recorded.slots.find((slot) => slot.name === 'sidebar.right.pane.tab')
    expect(body?.key).toBe('@jiyr0119/dsh-workspace-explorer')
    const iconKeys = recorded.slots.filter((slot) => slot.name === 'contextMenu.icon').map((slot) => slot.key)
    expect(iconKeys).toEqual(expect.arrayContaining(['wsx.ref', 'wsx.content', 'wsx.copy']))
  })

  it('registers the tab chip title and a guide glyph', () => {
    const { ctx, recorded } = fakeContext()
    apply(ctx)
    const title = recorded.slots.find((slot) => slot.name === 'sidebar.right.pane.tab.title')
    expect(title?.key).toBe('@jiyr0119/dsh-workspace-explorer')
    const definition = recorded.definitions[0] as { guide: Array<{ icon?: unknown }> }
    expect(typeof definition.guide[0]?.icon).toBe('function')
  })

  it('registers one localized shortcut command that opens the panel', () => {
    const { ctx, recorded } = fakeContext()
    apply(ctx)
    expect(recorded.shortcuts).toHaveLength(1)
    const command = recorded.shortcuts[0]
    if (command === undefined) throw new Error('missing shortcut')
    expect(command.id).toBe('workspace.explorer.open')
    expect(typeof command.label()).toBe('string')
    expect(command.regions).toEqual(expect.arrayContaining(['page', 'editable', 'terminal']))
    expect(command.defaults?.['web:macos']).toEqual({ code: 'KeyE', modifiers: ['primary', 'shift'] })
    expect(Object.keys(command.defaults ?? {}).length).toBeGreaterThanOrEqual(5)
    const outcome = command.resolve({ target: null })
    expect(outcome.status).toBe('handled')
    expect(typeof outcome.run).toBe('function')
  })

  it('blocks the shortcut with a localized reason when the sidebar has no session surface', () => {
    const { ctx, recorded } = fakeContext({ sidebarRight: { openResource: () => {}, openTab: () => {}, commandTarget: () => undefined } })
    apply(ctx)
    const command = recorded.shortcuts[0]
    if (command === undefined) throw new Error('missing shortcut')
    const outcome = command.resolve({ target: null })
    expect(outcome.status).toBe('blocked')
    expect(typeof outcome.reason).toBe('string')
    expect(outcome.reason).not.toBe('shortcut.noSession')
  })

  it('contributes row actions to both built-in target kinds', async () => {
    const { ctx, recorded } = fakeContext()
    apply(ctx)
    const targets = recorded.contributions.map((contribution) => contribution.target).sort()
    expect(targets).toEqual(['directory', 'file'])
    for (const contribution of recorded.contributions) {
      expect(contribution.id.startsWith('@jiyr0119/dsh-workspace-explorer/')).toBe(true)
      expect(typeof contribution.order).toBe('number')
    }
    const fileContribution = recorded.contributions.find((contribution) => contribution.target === 'file')
    const directoryContribution = recorded.contributions.find((contribution) => contribution.target === 'directory')
    if (fileContribution === undefined || directoryContribution === undefined) throw new Error('missing contribution')
    const signal = new AbortController().signal
    const fileActions = await fileContribution.resolve({ sessionId: 's1', path: '/ws/a.ts', line: 12 }, signal) as Array<{ id: string; label: string; failureLabel?: string }>
    expect(fileActions.map((action) => action.id)).toEqual(expect.arrayContaining(['insert-ref', 'insert-content', 'copy-path']))
    // 标签必须是本地化后的字符串,不能漏成字典键
    for (const action of fileActions) {
      expect(typeof action.label).toBe('string')
      expect(action.label).not.toMatch(/^[\w.]+$/)
      if (action.failureLabel !== undefined) expect(action.failureLabel).not.toMatch(/^[\w.]+$/)
    }
    const directoryActions = await directoryContribution.resolve({ sessionId: 's1', path: '/ws/src' }, signal) as Array<{ id: string }>
    const ids = directoryActions.map((action) => action.id)
    expect(ids).toContain('insert-ref')
    expect(ids).toContain('copy-path')
    // 目录不能"插入内容"
    expect(ids).not.toContain('insert-content')
  })

  it('mounts our own workspaceExplorer Remote contribution and injects its namespace', () => {
    const { ctx, recorded } = fakeContext()
    apply(ctx)
    expect(recorded.injected).toContainEqual(['remote'])
    expect(recorded.injected).toContainEqual(['remote', 'remote.workspaceExplorer'])
    expect(recorded.mounted).toHaveLength(1)
    const contribution = recorded.mounted[0] as { package: string; descriptors: Array<{ namespace: string; method: string }> }
    expect(contribution.package).toBe('@jiyr0119/dsh-workspace-explorer')
    expect(contribution.descriptors.map((descriptor) => `${descriptor.namespace}/${descriptor.method}`))
      .toEqual(['workspaceExplorer/write', 'workspaceExplorer/contentSearch', 'workspaceExplorer/changesSummary'])
  })

  it('wires the platform fileDrag channel for real-attachment drags (0.15 item 3)', () => {
    const fileDrag: FileDragFace = {
      actions: {
        prepare: async () => ({ start: () => false, release: () => {} }),
        reportFailure: () => {},
      },
      read: () => undefined,
    }
    const { ctx, recorded } = fakeContext({ fileDrag })
    apply(ctx)
    expect(recorded.injected).toContainEqual(['fileDrag'])
    expect(currentFileDragFace()).toBe(fileDrag)
    setFileDragFace(null)
    expect(currentFileDragFace()).toBeNull()
  })

  it('keeps the other mount points registered', () => {
    const { ctx, recorded } = fakeContext()
    apply(ctx)
    const names = recorded.slots.map((slot) => slot.name)
    expect(names).toEqual(expect.arrayContaining([
      'conversation.session.header.utilities',
      'sidebar.footer.action',
      'shell.overlay',
      'conversation.input.dock',
      'settings.section',
    ]))
  })

  it('survives a context without the newer services (older compositions)', () => {
    const bare = {
      get(name: string): unknown {
        if (name === 'slots') {
          return { inject: (_n: string, fn: () => unknown) => { fn(); return () => {} }, register: () => () => {} }
        }
        return undefined
      },
      effect: (fn: () => () => void) => fn(),
      inject: (_deps: string[], _callback: (scope: unknown) => unknown) => undefined,
    }
    expect(() => apply(bare as never)).not.toThrow()
  })
})
