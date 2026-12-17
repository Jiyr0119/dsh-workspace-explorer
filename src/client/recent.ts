/**
 * dsh-workspace-explorer — 最近打开的文件(按 Session 持久化)
 *
 * 面板里点击/回车打开预览、或点行尾按钮插入引用后,把该文件记进「最近打开」分组,
 * 下次回到这个 Session 仍能快速重开或插入。这里只做三件没有 IO 的事:
 * 1. 校验并收紧存储里的路径(只收绝对路径、去重、封顶 8 条,坏数据整体丢弃);
 * 2. 记录一条路径(MRU:最新在前,重复的提到最前);
 * 3. 按当前面板根过滤:切换工作区后,别处的历史不显示在树顶。
 *
 * 存储键按 Session 隔离,读写失败一律静默降级(隐私模式 / node 环境不抛错)。
 * 与 `panel-state.ts` 分开存:最近文件是独立生命周期,不随根目录/展开项/搜索词一起覆盖。
 *
 * @module @deepseek-ai/dsh-workspace-explorer/client/recent
 */
import { basename } from './format'
import { normalizeSlashes, relativeWithin } from './mention'
import { normalizeRoot } from './platform'

/** localStorage 键前缀(带版本,方便以后迁移);真实键 = 前缀 + sessionId。 */
export const RECENT_KEY_PREFIX = 'dsh.workspace-explorer.recent.v1.'

/** 最多记住的最近文件数(超过后淘汰最旧的)。 */
export const RECENT_MAX = 8

/** 单条路径长度上限:超长视为脏数据。 */
const MAX_PATH_LENGTH = 4096

/** 一条可展示的最近文件:绝对路径、相对当前根的路径与显示名。 */
export interface RecentEntry {
  readonly path: string
  readonly rel: string
  readonly name: string
}

/** 可注入的存储面(localStorage 的同步子集,便于纯函数单测)。 */
export interface RecentStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem?(key: string): void
}

/** 该 Session 的最近文件存储键。 */
export function recentFilesKey(sessionId: string): string {
  return `${RECENT_KEY_PREFIX}${sessionId}`
}

/** 绝对路径判定(与 `panel-state.ts` 的根目录校验同款)。 */
function isAbsolutePath(value: string): boolean {
  return value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value) || value.startsWith('\\\\')
}

/**
 * 规范化一条候选路径。
 * @returns 规范化后的路径;相对路径、空串、含控制字符或超长时为 null。
 */
function normalizePath(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed === '' || trimmed.length > MAX_PATH_LENGTH) return null
  if (!isAbsolutePath(trimmed)) return null
  // 换行/制表等控制字符可能破坏存储与展示;直接拒绝而不是替换
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null
  return normalizeSlashes(trimmed)
}

/**
 * 把任意值收紧为合法最近文件列表:绝对路径、去重、保序、封顶 {@link RECENT_MAX}。
 * @param raw - 来自存储或调用方的未知值。
 * @returns 合法列表(永不抛错;非数组时为 `[]`)。
 */
export function normalizeRecentPaths(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of raw) {
    const path = normalizePath(item)
    if (path === null || seen.has(path)) continue
    seen.add(path)
    out.push(path)
    if (out.length >= RECENT_MAX) break
  }
  return out
}

/**
 * 记录一次打开/插入:最新在前,重复的提到最前,超出上限淘汰最旧。
 * @param paths - 现有列表(可为任意脏值,内部先规范化)。
 * @param absPath - 新记录的绝对路径;非法时原样返回规范化后的旧列表。
 * @returns 新列表(不修改入参)。
 */
export function recordRecentPath(paths: readonly string[], absPath: string): string[] {
  const current = normalizeRecentPaths(paths)
  const path = normalizePath(absPath)
  if (path === null) return current
  return [path, ...current.filter((item) => item !== path)].slice(0, RECENT_MAX)
}

/**
 * 把持久化的绝对路径映射为当前根下的可展示条目。
 * 不在根内的条目被过滤(切到别的工作区后不展示该根的「最近打开」);
 * 根自身与非法路径跳过。
 * @param root - 面板当前根目录;未知传 null。
 * @param paths - 最近文件绝对路径列表。
 */
export function recentEntries(root: string | null, paths: readonly string[]): RecentEntry[] {
  if (root === null) return []
  const base = normalizeRoot(normalizeSlashes(root))
  if (base === '') return []
  const out: RecentEntry[] = []
  for (const path of normalizeRecentPaths(paths)) {
    const rel = relativeWithin(base, path)
    if (rel === null || rel === '') continue
    out.push({ path, rel, name: basename(path) })
  }
  return out
}

/** 默认存储:浏览器 localStorage;不可用(隐私模式 / node)时为 null。 */
function defaultStorage(): RecentStorage | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

/**
 * 读取该 Session 的最近文件。
 * @returns 合法路径列表;没有、损坏或不可读时为 `[]`。
 */
export function loadRecentFiles(
  sessionId: string | undefined,
  storage: RecentStorage | null = defaultStorage(),
): string[] {
  if (sessionId === undefined || sessionId === '' || storage === null) return []
  try {
    const raw = storage.getItem(recentFilesKey(sessionId))
    if (raw === null) return []
    return normalizeRecentPaths(JSON.parse(raw) as unknown)
  } catch {
    return []
  }
}

/**
 * 保存该 Session 的最近文件(整体覆盖,写入前先规范化)。
 * @returns 是否写入成功;存储不可用或抛错时为 false(不影响面板继续工作)。
 */
export function saveRecentFiles(
  sessionId: string | undefined,
  paths: readonly string[],
  storage: RecentStorage | null = defaultStorage(),
): boolean {
  if (sessionId === undefined || sessionId === '' || storage === null) return false
  try {
    storage.setItem(recentFilesKey(sessionId), JSON.stringify(normalizeRecentPaths(paths)))
    return true
  } catch {
    return false
  }
}
