import { describe, expect, it, vi } from 'vitest'
import { apply } from '../src/client/index'
import { SlotLedger } from './slot-ledger'
import type { SlotCell, SlotKind } from './slot-ledger'

/**
 * 客户端注册的崩溃安全回归测试（0.21.1）。
 *
 * 背景：0.21.0 及以前，6 处 apply 期直注册（header.utilities / footer.action /
 * shell.overlay×2 / input.dock / settings.section）没有显式 priority、disposer
 * 也不归 ctx.effect 管；keyed sidebar 槽同样省略 priority。第二次 apply（dshmarket
 * 双装载/组合重复行）时平台 SlotCore 对「同 cell 同 priority」直接 throw，抛点
 * 在 apply 栈里 → 整个 apply 中止，设置页/编辑宿主/dock 静默消失。
 *
 * 这里用 `SlotLedger`（复刻 DSH 0.3.0-rc.3 SlotCore 的 single/keyed/list 语义）
 * 驱动真实 `apply()`，锁住四件事：
 * - 每个注册点都显式写 priority；
 * - 平台占用者与插件注册谁先谁后都不抛；
 * - 重复 apply 不产生同 cell 同 priority 的第二条，dispose 真正生效且可再装载；
 * - 单点注册失败（被其它扩展抢了同 id）不中止后续注册。
 */

const PLUGIN_ID = '@jiyr0119/dsh-workspace-explorer'

interface Surface {
  name: string
  kind: SlotKind
  /** 平台已占的另一个 cell（来自 slot-catalog 的真实占用 id/key，只取不相交的邻居）。 */
  platform: SlotCell & { order?: number }
  /** 本插件注册的 cell。 */
  ours: SlotCell
}

const SURFACES: readonly Surface[] = [
  { name: 'sidebar.right.pane.tab', kind: 'keyed', platform: { key: 'platform.document-preview' }, ours: { key: PLUGIN_ID } },
  { name: 'sidebar.right.pane.tab.title', kind: 'keyed', platform: { key: 'platform.document-preview' }, ours: { key: PLUGIN_ID } },
  { name: 'contextMenu.icon', kind: 'keyed', platform: { key: 'reference.addToChat' }, ours: { key: 'wsx.ref' } },
  { name: 'conversation.session.header.utilities', kind: 'list', platform: { id: 'session-panel' }, ours: { id: 'workspace-explorer-drawer' } },
  { name: 'sidebar.footer.action', kind: 'list', platform: { id: 'cordis-panel' }, ours: { id: 'workspace-explorer' } },
  { name: 'shell.overlay', kind: 'list', platform: { id: 'context-menu' }, ours: { id: 'workspace-explorer-panel' } },
  { name: 'sidebar.right.tab.document.actions', kind: 'list', platform: { id: 'open-in-app' }, ours: { id: 'workspace-explorer-document-actions' } },
  { name: 'conversation.input.dock', kind: 'list', platform: { id: 'queue' }, ours: { id: 'workspace-explorer-bridge' } },
  { name: 'settings.section', kind: 'list', platform: { id: 'general', order: 0 }, ours: { id: 'workspace-explorer' } },
]

const ICON_KEYS = ['wsx.ref', 'wsx.content', 'wsx.line', 'wsx.preview', 'wsx.edit', 'wsx.copy'] as const

/** 本插件全部 15 个注册点（W1–W15）。 */
const OUR_CELLS: ReadonlyArray<{ name: string; cell: SlotCell }> = [
  ...SURFACES.filter((surface) => surface.name !== 'contextMenu.icon')
    .map((surface) => ({ name: surface.name, cell: surface.ours })),
  ...ICON_KEYS.map((key) => ({ name: 'contextMenu.icon', cell: { key } })),
  { name: 'shell.overlay', cell: { id: 'workspace-explorer-editor' } },
]

const declareAll = (ledger: SlotLedger, except: readonly string[] = []): void => {
  for (const surface of SURFACES) {
    if (!except.includes(surface.name)) ledger.declare(surface.name, surface.kind)
  }
}

const registerPlatform = (ledger: SlotLedger): void => {
  for (const surface of SURFACES) {
    ledger.register({ name: surface.name, ...surface.platform, priority: 0 }, () => null)
  }
}

const countOurs = (ledger: SlotLedger): number =>
  OUR_CELLS.reduce((total, target) => total + ledger.matching(target.name, target.cell).length, 0)

interface Harness {
  ctx: never
  dispose: () => void
}

/** 最小 Cordis Context 替身：slots 走真实账本替身，sidebar/contextMenus 服务就绪。 */
function createHarness(ledger: SlotLedger): Harness {
  const disposers: Array<() => void> = []
  const services: Record<string, unknown> = {
    slots: ledger.facade(),
    sidebarRight: { openResource: () => {}, openTab: () => {}, commandTarget: () => ({}) },
    sidebarRightTabs: { register: () => () => {} },
    contextMenus: { register: () => () => {}, notify: () => {}, open: () => {} },
  }
  const ctx: Record<string | symbol, unknown> = new Proxy({}, {
    get(_target, key) {
      if (key === 'get') return (name: string) => services[name]
      if (key === 'effect') {
        return (fn: () => (() => void) | void) => {
          const cleanup = fn()
          if (typeof cleanup === 'function') disposers.push(cleanup)
        }
      }
      if (key === 'inject') {
        return (_deps: string[], callback: (scope: unknown) => unknown) => {
          const cleanup = callback(ctx)
          if (typeof cleanup === 'function') disposers.push(cleanup as () => void)
          return cleanup
        }
      }
      return services[String(key)]
    },
  })
  return {
    ctx: ctx as never,
    dispose: () => {
      while (disposers.length > 0) {
        const cleanup = disposers.pop()
        try { cleanup?.() } catch { /* 与真实 fiber 回收一致：重复/顺序释放不再抛 */ }
      }
    },
  }
}

describe('client slot registration (crash safety)', () => {
  it('writes an explicit priority on every one of the 15 registrations', () => {
    const ledger = new SlotLedger()
    declareAll(ledger)
    registerPlatform(ledger)
    const { ctx, dispose } = createHarness(ledger)
    apply(ctx)
    for (const target of OUR_CELLS) {
      const entry = ledger.find(target.name, target.cell)
      const label = `${target.name} ${JSON.stringify(target.cell)}`
      expect(entry, label).toBeDefined()
      // 显式 0：所有 cell 都是本插件命名空间内的唯一值，0 是平台的追加位；
      // 负数保留给「遮蔽平台已有 cell」。undefined 意味着依赖平台缺省值，恢复原 P1。
      expect(entry?.options.priority, label).toBe(0)
    }
    dispose()
  })

  it('keeps plugin and platform registrations when either side registers first', () => {
    for (const platformFirst of [true, false]) {
      const ledger = new SlotLedger()
      declareAll(ledger)
      if (platformFirst) registerPlatform(ledger)
      const { ctx, dispose } = createHarness(ledger)
      expect(() => apply(ctx), `apply with platformFirst=${String(platformFirst)}`).not.toThrow()
      if (!platformFirst) {
        expect(() => registerPlatform(ledger), 'platform registering after the plugin').not.toThrow()
      }
      for (const surface of SURFACES) {
        expect(ledger.matching(surface.name, surface.platform), `${surface.name} platform`).toHaveLength(1)
        expect(ledger.matching(surface.name, surface.ours), `${surface.name} plugin`).toHaveLength(1)
        // 最低 priority 渲染：各自 cell 的渲染者都存在，插件没有把平台条目挤掉。
        expect(ledger.render(surface.name, surface.ours)).toBeDefined()
        expect(ledger.render(surface.name, surface.platform)).toBeDefined()
      }
      dispose()
    }
  })

  it('is idempotent on repeated apply, disposes for real, and can mount again', () => {
    const ledger = new SlotLedger()
    declareAll(ledger)
    const { ctx, dispose } = createHarness(ledger)
    apply(ctx)
    expect(countOurs(ledger)).toBe(OUR_CELLS.length)
    expect(() => apply(ctx)).not.toThrow()
    // 重复 apply 不得产生同 key 同 priority 的第二条。
    expect(countOurs(ledger)).toBe(OUR_CELLS.length)
    for (const target of OUR_CELLS) {
      expect(ledger.matching(target.name, target.cell), `${target.name} ${JSON.stringify(target.cell)}`).toHaveLength(1)
    }
    // 卸载必须真正摘掉全部注册（0.21.0 的 6 处直注册没有 disposer）。
    dispose()
    expect(countOurs(ledger)).toBe(0)
    // dispose 后重新装载应恢复全部注册（服务抖动/二次挂载不能永久丢 UI）。
    const again = createHarness(ledger)
    apply(again.ctx)
    expect(countOurs(ledger)).toBe(OUR_CELLS.length)
    again.dispose()
    expect(countOurs(ledger)).toBe(0)
  })

  it('isolates one failing registration so later surfaces still register', () => {
    const ledger = new SlotLedger()
    declareAll(ledger)
    // 另一个扩展抢了本插件 header 的 id（同 cell 同 priority）：真实 SlotCore 会 throw。
    ledger.register({ name: 'conversation.session.header.utilities', id: 'workspace-explorer-drawer', priority: 0 }, () => null)
    const { ctx, dispose } = createHarness(ledger)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() => apply(ctx)).not.toThrow()
    } finally {
      warn.mockRestore()
    }
    const survivors = OUR_CELLS.filter((target) => target.name !== 'conversation.session.header.utilities')
    for (const target of survivors) {
      expect(ledger.find(target.name, target.cell), `${target.name} ${JSON.stringify(target.cell)}`).toBeDefined()
    }
    // 失败点本身只留痕，不产生半条注册。
    expect(ledger.matching('conversation.session.header.utilities', { id: 'workspace-explorer-drawer' })).toHaveLength(1)
    dispose()
  })

  it('registers a surface whose owner slot is declared after apply, and disposes it', () => {
    const ledger = new SlotLedger()
    declareAll(ledger, ['sidebar.right.tab.document.actions'])
    const { ctx, dispose } = createHarness(ledger)
    expect(() => apply(ctx)).not.toThrow()
    expect(ledger.find('sidebar.right.tab.document.actions')).toBeUndefined()
    // owner 包（ui-sidebar-documentpreview）晚于本插件 apply 的延迟声明路径：
    // 回调里的 register 必须已就地兜住错误，不能被 registry 变成微任务裸抛。
    expect(() => ledger.declare('sidebar.right.tab.document.actions', 'list')).not.toThrow()
    const entry = ledger.find('sidebar.right.tab.document.actions', { id: 'workspace-explorer-document-actions' })
    expect(entry?.options.priority).toBe(0)
    dispose()
    expect(ledger.find('sidebar.right.tab.document.actions', { id: 'workspace-explorer-document-actions' })).toBeUndefined()
  })

  it('the ledger double rejects same-cell/same-priority and renders the lowest priority', () => {
    const ledger = new SlotLedger()
    const first = () => 'first'
    const shadow = () => 'shadow'
    ledger.declare('settings.section', 'list')
    ledger.register({ name: 'settings.section', id: 'x', priority: 0 }, first)
    expect(() => ledger.register({ name: 'settings.section', id: 'x', priority: 0 }, shadow)).toThrow(/already has/)
    expect(() => ledger.register({ name: 'settings.section', id: 'x', priority: -1 }, shadow)).not.toThrow()
    expect(ledger.render('settings.section', { id: 'x' })).toBe(shadow)
    ledger.declare('shell.bottom', 'single')
    ledger.register({ name: 'shell.bottom', priority: 0 }, first)
    expect(() => ledger.register({ name: 'shell.bottom', priority: 0 }, shadow)).toThrow(/already has/)
    ledger.declare('sidebar.right.pane.tab', 'keyed')
    expect(() => ledger.register({ name: 'sidebar.right.pane.tab', priority: 0 }, first)).toThrow(/requires options.key/)
    ledger.register({ name: 'sidebar.right.pane.tab', key: 'a', priority: 0 }, first)
    expect(() => ledger.register({ name: 'sidebar.right.pane.tab', key: 'a', priority: 0 }, shadow)).toThrow(/already has/)
    expect(() => ledger.register({ name: 'sidebar.right.pane.tab', key: 'b', priority: 0 }, shadow)).not.toThrow()
    expect(ledger.render('sidebar.right.pane.tab', { key: 'b' })).toBe(shadow)
  })
})
