/**
 * 崩溃安全的 slot 注册封装（0.21.1）。
 *
 * 平台语义（DSH 0.3.0-rc.3，`@deepseek-ai/dsh-client-ui-slots` 的 SlotCore +
 * `@deepseek-ai/dsh-client-ui-renderer` 的 registry）：
 * - `register()` 在「同一 cell（single 按 priority / keyed 按 key / list 按 id）
 *   且同一 priority」已有占用者时同步 throw；只有不同 priority 才会 shadow
 *   （最低者渲染）。
 * - `inject(name, cb)` 在槽已声明时同步执行 `cb`；槽声明晚于 apply 时，
 *   `cb` 会被延迟调用，而延迟路径里的异常由 registry 用 `queueMicrotask` 裸抛，
 *   插件自己的 try/catch 接不住 —— 等于 web boot 崩溃。
 *
 * 因此本封装做三件事，且**失败只留痕、绝不 rethrow**：
 * 1. 显式 priority（由调用方传入，禁止依赖平台缺省值）；
 * 2. `cb` 内部就地兜住 register 失败，保证单点失败不中止后续注册、也不会
 *    在延迟声明路径里变成微任务裸抛；
 * 3. `ctx.effect` 管住 inject disposer，卸载/服务抖动时真正摘除注册。
 *
 * 幂等守卫以 `slots` 服务门面对象为 key：同一门面上重复 apply（dshmarket
 * 双装载）直接跳过并 warn。若平台按 fiber 返回不同的门面包装，则退化为
 * 「第二次 register 抛 already has → 被就地接住 + warn」，同样不会产生第二条。
 */
import type { ReactNode } from 'react'

export interface SlotRegistrationOptions {
  name: string
  id?: string
  key?: string
  order?: number
  locale?: string
  label?: string | (() => string)
  /** 显式优先级：注册契约要求写死，不允许依赖平台缺省值。 */
  priority: number
}

export interface SlotsLike {
  inject(name: string, fn: () => unknown): (() => void) | void
  register(options: SlotRegistrationOptions, component: (props: never) => ReactNode): (() => void) | void
}

/** 只有 `effect` 是必需的；旧组合缺该方法时退化为直接注册（由 fiber 兜底回收）。 */
export interface EffectScopeLike {
  effect?(fn: () => () => void): unknown
}

/** 已由本模块注册、尚未 dispose 的 cell；key 是 `slots` 服务门面对象。 */
const ownedCells = new WeakMap<object, Set<string>>()

const cellName = (options: SlotRegistrationOptions): string => {
  if (options.key !== undefined) return `key:${options.key}`
  if (options.id !== undefined) return `id:${options.id}`
  return 'single'
}

const OCCUPIED = /already has/i

const reportFailure = (
  options: SlotRegistrationOptions,
  phase: 'inject' | 'register' | 'effect',
  error: unknown,
): void => {
  const where = `slot "${options.name}" (${cellName(options)})`
  const message = error instanceof Error ? error.message : String(error)
  if (phase === 'register' && OCCUPIED.test(message)) {
    // 同 cell 同 priority 已被占用：双装载或其它扩展抢位。注册未发生（无第二条），
    // 只影响这一个 surface，其余注册继续。
    console.warn(`[dsh-workspace-explorer] ${where} ${phase} skipped: ${message}`)
    return
  }
  console.error(`[dsh-workspace-explorer] ${where} ${phase} failed; other surfaces stay up:`, error)
}

/**
 * 注册一个 slot 并返回真正的 disposer（幂等）。
 *
 * @param scope 用于管理生命周期的 context（通常是传入 `ctx.inject` 回调的那个
 *   scope；apply 顶层注册则直接用插件 ctx）。缺 `effect` 时只做直接注册。
 * @param slots `ctx.get('slots')` 得到的服务门面。
 * @param options 注册选项；`priority` 必须显式给出。
 * @param component slot 组件。
 */
export function registerSlot(
  scope: EffectScopeLike | null | undefined,
  slots: SlotsLike,
  options: SlotRegistrationOptions,
  component: (props: never) => ReactNode,
): () => void {
  const cell = `${options.name}\u0000${cellName(options)}`
  const facade = slots as unknown as object
  let owned = ownedCells.get(facade)
  if (owned === undefined) {
    owned = new Set<string>()
    ownedCells.set(facade, owned)
  }
  if (owned.has(cell)) {
    console.warn(`[dsh-workspace-explorer] slot "${options.name}" (${cellName(options)}) already registered; duplicate apply skipped`)
    return () => {}
  }

  let disposed = false
  let holdsCell = false
  let disposeInjection: (() => void) | null = null

  const unclaim = (): void => {
    holdsCell = false
    owned.delete(cell)
  }

  const dispose = (): void => {
    if (disposed) return
    disposed = true
    if (holdsCell) unclaim()
    try {
      const injection = disposeInjection
      disposeInjection = null
      if (typeof injection === 'function') injection()
    } catch {
      // 槽/fiber 已回收：disposer 不再可用，忽略即可（注册本身已不在账本里）。
    }
  }

  const registerNow = (): (() => void) => {
    try {
      const disposer = slots.register(options, component)
      owned.add(cell)
      holdsCell = true
      return () => {
        unclaim()
        try {
          if (typeof disposer === 'function') disposer()
        } catch {
          // 已随 fiber/slot 回收
        }
      }
    } catch (error) {
      reportFailure(options, 'register', error)
      return () => {}
    }
  }

  const attach = (): void => {
    try {
      const injection = slots.inject(options.name, () => {
        if (disposed || owned.has(cell)) return () => {}
        return registerNow()
      })
      disposeInjection = typeof injection === 'function' ? injection : null
    } catch (error) {
      // inject 本身失败（能力变更/槽状态异常）：只留痕，不拖垮后面的注册。
      reportFailure(options, 'inject', error)
    }
  }

  try {
    if (typeof scope?.effect === 'function') {
      scope.effect(() => {
        attach()
        return dispose
      })
    } else {
      attach()
    }
  } catch (error) {
    reportFailure(options, 'effect', error)
    dispose()
  }
  return dispose
}
