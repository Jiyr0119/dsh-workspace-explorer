/**
 * dsh-workspace-explorer — 面板 UI 状态持久化
 *
 * 原生 tab 会随会话切换、侧栏折叠、页面刷新而重新挂载;不持久化的话用户每次
 * 回来都丢掉「上次看到哪、展开了哪些目录、在搜什么」。这里按 Session 存一份
 * 最小快照(localStorage),读写都做严格校验:外部篡改或旧版本残留一律丢弃,
 * 绝不把坏数据喂给面板。
 *
 * 纯函数 + 可注入 storage,便于在 node 环境单测。
 */

/** 面板 tab 页。 */
export type PanelTab = 'files' | 'settings'

/** 一份面板 UI 状态快照。 */
export interface PanelStateSnapshot {
  /** 上次浏览的工作区根目录;null 表示跟随会话 cwd。 */
  root: string | null
  /** 已展开的相对路径(相对 root)。 */
  expanded: string[]
  /** 搜索框内容。 */
  filter: string
  /** 上次停留的 tab 页。 */
  tab: PanelTab
}

/** 快照键前缀(带版本,方便以后迁移)。 */
export const PANEL_STATE_KEY_PREFIX = 'dsh.workspace-explorer.v1.'

/** 搜索词上限:超长视为脏数据。 */
const MAX_FILTER_LENGTH = 400
/** 展开项上限:超长视为脏数据。 */
const MAX_EXPANDED = 400
/** 单个相对路径长度上限。 */
const MAX_REL_LENGTH = 1024

/** 该 Session 的快照键。 */
export function panelStateKey(sessionId: string): string {
  return `${PANEL_STATE_KEY_PREFIX}${sessionId}`
}

/**
 * 校验持久化的根目录:只接受 `null`(跟随会话 cwd)或**绝对路径**。
 * 相对路径/空串/怪值一律视为脏数据(否则被篡改的键会把面板指向任意目录)。
 * @returns 规范化后的值;非法时为 undefined。
 */
export function normalizeStoredRoot(value: unknown): string | null | undefined {
  if (value === null) return null
  if (typeof value !== 'string') return undefined
  const candidate = value.trim()
  if (candidate === '' || candidate.length > MAX_REL_LENGTH * 4) return undefined
  const absolute = candidate.startsWith('/') || /^[A-Za-z]:[\\/]/.test(candidate) || candidate.startsWith('\\\\')
  return absolute ? candidate : undefined
}

/** 判断一个相对路径是否可以安全恢复(不接受空段、`.`、`..` 与绝对路径)。 */
export function isRestorableRel(value: unknown): value is string {
  if (typeof value !== 'string' || value === '' || value.length > MAX_REL_LENGTH) return false
  if (value.startsWith('/') || value.includes('\\')) return false
  return value.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..')
}

/**
 * 把任意值收紧为合法快照。
 * @param raw - 来自存储的未知值。
 * @returns 合法快照,或 null(整体不可用时调用方应忽略)。
 */
export function parsePanelState(raw: unknown): PanelStateSnapshot | null {
  if (typeof raw !== 'object' || raw === null) return null
  const value = raw as Record<string, unknown>
  const root = normalizeStoredRoot(value.root)
  if (root === undefined) return null
  const filter = typeof value.filter === 'string' && value.filter.length <= MAX_FILTER_LENGTH ? value.filter : ''
  const tab: PanelTab = value.tab === 'settings' ? 'settings' : 'files'
  const expandedRaw = Array.isArray(value.expanded) ? value.expanded : []
  const seen = new Set<string>()
  const expanded: string[] = []
  for (const candidate of expandedRaw) {
    if (!isRestorableRel(candidate) || seen.has(candidate)) continue
    seen.add(candidate)
    expanded.push(candidate)
    if (expanded.length >= MAX_EXPANDED) break
  }
  return { root, expanded, filter, tab }
}

/** 可注入的存储面(localStorage 的同步子集)。 */
export interface PanelStateStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem?(key: string): void
}

/** 默认存储:浏览器 localStorage;不可用(隐私模式 / node)时为 null。 */
function defaultStorage(): PanelStateStorage | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

/**
 * 读取该 Session 的面板状态。
 * @returns 合法快照;没有、损坏或不可读时为 null。
 */
export function loadPanelState(
  sessionId: string | undefined,
  storage: PanelStateStorage | null = defaultStorage(),
): PanelStateSnapshot | null {
  if (sessionId === undefined || sessionId === '' || storage === null) return null
  try {
    const raw = storage.getItem(panelStateKey(sessionId))
    if (raw === null) return null
    return parsePanelState(JSON.parse(raw) as unknown)
  } catch {
    return null
  }
}

/**
 * 保存该 Session 的面板状态(整体覆盖)。
 * @returns 是否写入成功;存储不可用或抛错时为 false(不影响面板继续工作)。
 */
export function savePanelState(
  sessionId: string | undefined,
  state: PanelStateSnapshot,
  storage: PanelStateStorage | null = defaultStorage(),
): boolean {
  if (sessionId === undefined || sessionId === '' || storage === null) return false
  const parsed = parsePanelState(state)
  if (parsed === null) return false
  try {
    storage.setItem(panelStateKey(sessionId), JSON.stringify(parsed))
    return true
  } catch {
    return false
  }
}
