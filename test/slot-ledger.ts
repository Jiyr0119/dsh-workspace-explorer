/**
 * 忠实复刻 DSH 0.3.0-rc.3 slot 账本语义的测试替身（仅覆盖本插件用到的
 * `single` / `keyed` / `list` 三种 kind）。
 *
 * 语义出处（app.asar 内
 * `@deepseek-ai/dsh-client-ui-slots/src/client/index.ts` 的 `register()`）：
 * - `priority` 缺省 0；
 * - 同一 cell（single 的 priority / keyed 的 key / list 的 id）**同 priority**
 *   再注册会 throw；不同 priority 不 throw，排序后**最低者渲染**（shadow）；
 * - entries 按 priority 升序稳定排序（list 同 priority 再按 order 升序）；
 * - 槽未在父 entry 的 children 表里声明时 `register()` 直接 throw；`inject()`
 *   则会等声明事件，声明后才跑回调（对应平台 registry 的延迟路径）。
 *
 * 为什么不再用「inject 立即调用 + register 只记录」的桩：见
 * `.dsh-swarm/reports/crash-hazard-sweep.md` §5 —— 那种桩没有 kind/priority/
 * 占用检查，双装载与同 cell 冲突永远不会报红，正是本仓 6 处 P1 没被测试
 * 发现的原因。
 */

export type SlotKind = 'single' | 'keyed' | 'list'

export interface SlotRegistrationLike {
  name: string
  id?: string
  key?: string
  order?: number
  priority?: number
  label?: string | (() => string)
  locale?: string
}

export interface SlotEntryLike {
  options: SlotRegistrationLike
  component: unknown
}

export interface SlotsFacade {
  inject(name: string, callback: () => unknown): () => void
  register(options: SlotRegistrationLike, component: unknown): () => void
}

export interface SlotCell {
  key?: string
  id?: string
}

interface PendingInjection {
  callback: () => unknown
  holder: { cleanup: (() => void) | null }
  cancelled: boolean
}

const priorityOf = (entry: SlotEntryLike): number => entry.options.priority ?? 0

const cellMatches = (options: SlotRegistrationLike, cell: SlotCell): boolean => {
  if (cell.key !== undefined) return options.key === cell.key
  if (cell.id !== undefined) return options.id === cell.id
  return options.key === undefined && options.id === undefined
}

/** 平台/其它扩展的 slot 账本替身。 */
export class SlotLedger {
  private readonly kinds = new Map<string, SlotKind>()
  private readonly entries = new Map<string, SlotEntryLike[]>()
  private readonly pending = new Map<string, PendingInjection[]>()

  /** 模拟 owner 包 apply 时声明槽（父 entry 的 children 表）。 */
  declare(name: string, kind: SlotKind): void {
    if (this.kinds.has(name)) throw new Error(`slot "${name}" is already declared`)
    this.kinds.set(name, kind)
    const waiting = this.pending.get(name) ?? []
    this.pending.delete(name)
    for (const injection of waiting) {
      if (injection.cancelled) continue
      // 不 catch：DSH 的延迟声明路径里回调抛错会变成 queueMicrotask 裸抛（boot 崩），
      // 测试里让它直接冒出来，比静默更接近真实后果。
      const result = injection.callback()
      injection.holder.cleanup = typeof result === 'function' ? (result as () => void) : null
    }
  }

  isDeclared(name: string): boolean {
    return this.kinds.has(name)
  }

  /** 与平台 `SlotCore.register` 同构：同 cell 同 priority throw，最低 priority 排最前。 */
  register(options: SlotRegistrationLike, component: unknown): () => void {
    const kind = this.kinds.get(options.name)
    if (kind === undefined) {
      throw new Error(`slot "${options.name}" is not declared (a parent entry's children table must declare it)`)
    }
    const priority = options.priority ?? 0
    const list = this.entries.get(options.name) ?? []
    const sameRank = (entry: SlotEntryLike): boolean => priorityOf(entry) === priority
    switch (kind) {
      case 'single':
        if (list.some(sameRank)) {
          throw new Error(`single slot "${options.name}" already has a registration at priority ${priority}`)
        }
        break
      case 'keyed':
        if (options.key === undefined) throw new Error(`keyed slot "${options.name}" requires options.key`)
        if (list.some((entry) => entry.options.key === options.key && sameRank(entry))) {
          throw new Error(`keyed slot "${options.name}" already has an entry for key "${options.key}" at priority ${priority}`)
        }
        break
      case 'list':
        if (options.id === undefined) throw new Error(`list slot "${options.name}" requires options.id`)
        if (list.some((entry) => entry.options.id === options.id && sameRank(entry))) {
          throw new Error(`list slot "${options.name}" already has an entry with id "${options.id}" at priority ${priority}`)
        }
        break
    }
    // 与 SlotCore 一致：只有调用方显式传了 priority 才落在条目上（缺省值不物化，
    // 这样「省略 priority」的回归才能被断言到）。
    const entry: SlotEntryLike = {
      options: { ...options, ...(options.priority !== undefined ? { priority } : {}) },
      component,
    }
    list.push(entry)
    // 与 SlotCore 的稳定排序一致：priority 升序；list 同 priority 再按 order 升序。
    list.sort(kind === 'list'
      ? (a, b) => priorityOf(a) - priorityOf(b) || ((a.options.order ?? 0) - (b.options.order ?? 0))
      : (a, b) => priorityOf(a) - priorityOf(b))
    this.entries.set(options.name, list)
    return () => {
      const current = this.entries.get(options.name)
      if (current === undefined) return
      const index = current.indexOf(entry)
      if (index >= 0) current.splice(index, 1)
    }
  }

  /** 槽未声明时延迟回调；已声明时与平台一致同步执行（含「声明晚于 apply」路径）。 */
  inject(name: string, callback: () => unknown): () => void {
    if (this.kinds.has(name)) {
      const holder: { cleanup: (() => void) | null } = { cleanup: null }
      const result = callback()
      holder.cleanup = typeof result === 'function' ? (result as () => void) : null
      return () => {
        const cleanup = holder.cleanup
        holder.cleanup = null
        cleanup?.()
      }
    }
    const injection: PendingInjection = { callback, holder: { cleanup: null }, cancelled: false }
    const waiting = this.pending.get(name) ?? []
    waiting.push(injection)
    this.pending.set(name, waiting)
    return () => {
      injection.cancelled = true
      const current = this.pending.get(name)
      if (current !== undefined) {
        const index = current.indexOf(injection)
        if (index >= 0) current.splice(index, 1)
      }
      const cleanup = injection.holder.cleanup
      injection.holder.cleanup = null
      cleanup?.()
    }
  }

  /** 暴露给插件 `ctx.get('slots')` 的服务门面（同一门面对象，用来复刻服务单例）。 */
  facade(): SlotsFacade {
    return {
      inject: (name, callback) => this.inject(name, callback),
      register: (options, component) => this.register(options, component as never),
    }
  }

  entriesOf(name: string): readonly SlotEntryLike[] {
    return this.entries.get(name) ?? []
  }

  /** 取某个 cell 的**最低 priority** 条目（keyed/list 用 key/id 定位；single 直接返回首条）。 */
  find(name: string, cell: SlotCell = {}): SlotEntryLike | undefined {
    const entries = this.entriesOf(name)
    if (cell.key === undefined && cell.id === undefined) return entries[0]
    return entries.find((entry) => cellMatches(entry.options, cell))
  }

  /** 某个 cell 的全部条目（含不同 priority 的 shadow 条目）。 */
  matching(name: string, cell: SlotCell = {}): SlotEntryLike[] {
    return this.entriesOf(name).filter((entry) => cellMatches(entry.options, cell))
  }

  /** owner 实际渲染的组件：最低 priority 的条目胜出。 */
  render(name: string, cell: SlotCell = {}): unknown {
    return this.find(name, cell)?.component
  }
}
