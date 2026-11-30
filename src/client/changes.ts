/**
 * dsh-workspace-explorer — 「本轮改动」分组的数据层(纯函数)
 *
 * 数据来源是平台 `@deepseek-ai/dsh-workspace-changes`:每个顶级 turn 结束时
 * 向 Session 日志追加一条 `workspace/changes` 事件(`data.turn`),摘要留在
 * Host 侧由 `workspaceChanges.summary(sessionId, seq)` 提供,客户端经本插件的
 * `workspaceExplorer.changesSummary` Remote 取回(见 host/remote.ts)。
 *
 * 这里只做两件没有 IO 的事:
 * 1. 从 Session 事件窗口里找**最近一条** `workspace/changes`(取 `seq`);
 * 2. 把摘要映射成面板行(绝对/相对路径、名字、行数、二进制/过大标记)。
 *
 * @module @deepseek-ai/dsh-workspace-explorer/client/changes
 */
import { basename } from './format'
import { normalizeSlashes, relativeWithin } from './mention'

/** Session 事件窗口里的一条 `workspace/changes` 事件(结构子集)。 */
export interface ChangesEventLike {
  readonly type: string
  readonly seq?: number
  readonly data?: unknown
}

/** 事件窗口条目(结构子集;`transient` 是客户端实时帧,不含持久事件)。 */
export interface SessionEventEntryLike {
  readonly type: string
  readonly event?: ChangesEventLike
}

/** 找到的事件公告:事件 seq 与它总结的 turn。 */
export interface ChangesAnnouncement {
  readonly seq: number
  readonly turn: number
}

/** Host 摘要里的一行改动(与 `WorkspaceChangedFile` 同形的结构子集)。 */
export interface ChangedFileLike {
  /** Host 的持久路径;防御性:远程边界之外的数据可能缺失。 */
  readonly path?: string
  readonly display?: string
  readonly added?: number
  readonly deleted?: number
  readonly binary?: boolean
  readonly oversized?: boolean
}

/** Host 摘要(结构子集)。 */
export interface ChangesSummaryLike {
  readonly turn: number
  readonly files: readonly ChangedFileLike[]
  readonly total?: number
  readonly added?: number
  readonly deleted?: number
}

/** 一条面板行:文件路径、相对路径、显示名与行数。 */
export interface ChangedRow {
  /** 行 key(摘要内唯一)。 */
  readonly key: string
  /** 绝对路径(相对路径按面板根解析;根未知时保留原样)。 */
  readonly path: string
  /** 相对面板根的路径;目标不在根内时为 display 或绝对路径。 */
  readonly rel: string
  /** 行上显示的名字。 */
  readonly name: string
  /** Host 给出的展示路径(可能带 `../` / `~`)。 */
  readonly display: string
  readonly added: number
  readonly deleted: number
  readonly binary: boolean
  readonly oversized: boolean
}

/** 读取事件窗口里最近一条 `workspace/changes`;没有则 null。 */
export function latestChangesAnnouncement(entries: readonly SessionEventEntryLike[]): ChangesAnnouncement | null {
  for (let index = entries.length - 1; index >= 0; index--) {
    const entry = entries[index]
    if (entry === undefined || entry.type !== 'event') continue
    const event = entry.event
    if (event === undefined || event.type !== 'workspace/changes') continue
    const seq = event.seq
    if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0) continue
    const turn = readTurn(event.data)
    if (turn === null) continue
    return { seq, turn }
  }
  return null
}

/** 从事件 data 里读 turn(结构子集:只接受正整数)。 */
function readTurn(data: unknown): number | null {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) return null
  const turn = (data as { turn?: unknown }).turn
  return typeof turn === 'number' && Number.isSafeInteger(turn) && turn >= 1 ? turn : null
}

/** 绝对路径判定(POSIX / Windows 盘符 / UNC)。 */
function isAbsolutePath(path: string): boolean {
  return path.startsWith('/') || /^[A-Za-z]:\//u.test(path) || path.startsWith('//')
}

/** 非负整数或 0(摘要里的行数). */
function countOf(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0
}

/**
 * 把 Host 摘要映射成面板行。
 *
 * `path` 是相对工作区(在根内)或绝对路径(Host 明确说"inside it relative,
 * elsewhere absolute");显示名取 basename,`rel` 优先用相对根路径,便于
 * 复用面板既有的插入/选择语义。非法条目(空路径/非字符串)直接跳过。
 *
 * @param summary - Remote 返回的摘要,或 null。
 * @param root - 面板当前根目录;未知传 null。
 * @param limit - 最多输出的行数(默认 500,与 Host `maxFiles` 对齐)。
 */
export function changedRows(summary: ChangesSummaryLike | null | undefined, root: string | null, limit = 500): ChangedRow[] {
  if (summary === null || summary === undefined || !Array.isArray(summary.files)) return []
  const base = root === null ? '' : normalizeSlashes(root).replace(/\/+$/u, '')
  const rows: ChangedRow[] = []
  const seen = new Set<string>()
  for (const file of summary.files) {
    if (rows.length >= Math.max(0, Math.trunc(limit))) break
    if (file === null || typeof file !== 'object') continue
    const raw = typeof file.path === 'string' ? normalizeSlashes(file.path) : ''
    if (raw === '') continue
    const display = typeof file.display === 'string' && file.display !== '' ? file.display : raw
    const absolute = isAbsolutePath(raw) ? raw : base === '' ? raw : `${base}/${raw}`
    const relative = base === '' ? null : relativeWithin(base, absolute)
    const rel = relative !== null && relative !== '' ? relative : display
    const key = `change:${raw}`
    if (seen.has(key)) continue
    seen.add(key)
    rows.push({
      key,
      path: absolute,
      rel,
      name: basename(absolute),
      display,
      added: countOf(file.added),
      deleted: countOf(file.deleted),
      binary: file.binary === true,
      oversized: file.oversized === true,
    })
  }
  return rows
}
