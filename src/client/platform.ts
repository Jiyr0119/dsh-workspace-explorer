/**
 * dsh-workspace-explorer — 平台工作区文件服务的客户端工作面
 *
 * DSH 0.2.2 起,宿主提供官方 Remote 命名空间 `workspaceFiles`(见
 * `@deepseek-ai/dsh-api-workspace-files`):以 **Session 身份** 寻址工作区,
 * 根目录由宿主按会话工作区解析,客户端无法指定任意绝对路径根;
 * 同时支持分页读、二进制读、按名/路径搜索,以及目录/文件变化流。
 *
 * 本模块把它包成面板需要的最小面:
 * - 只做结构适配,不 import 任何运行时模块(类型全部 `import type`,构建期擦除);
 * - 所有调用都不抛错:失败以 `{ ok: false, error }` 返回,调用方自行回退;
 * - 纯映射函数(`childRel` / `toPlatformEntries` / `pageOf` / `joinPages`)
 *   单独导出,便于单元测试。
 *
 * 面板仍保留旧的 `/dsh-we/api/*` 路由通道,仅在平台面**不可用**
 * (旧版 DSH / 组合未挂载 workspace-files)时使用。
 *
 * @module @deepseek-ai/dsh-workspace-explorer/client/platform
 */
import type {
  WorkspaceDirectoryListing,
  WorkspaceFileSearchRequest,
  WorkspaceFileSearchResult,
  WorkspaceFileStat,
  WorkspaceFileText,
  WorkspaceFileWatchFrame,
} from '@deepseek-ai/dsh-api-workspace-files/types'

/** Remote 失败的结构子集(`RemoteError` 的公开字段)。 */
export interface RemoteFailureLike {
  readonly code: string
  readonly message?: string
}

/** 生成式 Remote 方法的返回:成功值或结构化失败。 */
export type RemoteResultLike<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: RemoteFailureLike }

/** 平台 `workspaceFiles` 命名空间的结构子集(SessionId 按普通字符串传递)。 */
export interface WorkspaceFilesFace {
  list(sessionId: string, path: string, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceDirectoryListing>>
  read(sessionId: string, path: string, range: { offset?: number; limit?: number }, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileText>>
  stat(sessionId: string, path: string, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileStat>>
  search(sessionId: string, request: WorkspaceFileSearchRequest, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileSearchResult>>
  changes(sessionId: string, path: string, signal?: AbortSignal): AsyncIterable<WorkspaceFileWatchFrame>
}

/** 一行目录条目(与面板内 `WsEntry` 字段一致,可直接赋值)。 */
export interface PlatformEntry {
  name: string
  type: 'directory' | 'file'
  path: string
  rel: string
  size: number | null
}

/** 一页文本读的结果(面板 `PeekResult` 的结构子集)。 */
export interface PlatformPage {
  ok: true
  binary: false
  size: number | null
  lineCount: number | null
  startLine: number
  content: string
  hasMore: boolean
}

/** 平台面不可用 / 调用失败时的统一失败值:码用于分支,信息用于展示。 */
export interface PlatformFailure {
  ok: false
  /** Remote 失败码(`workspace-file/not-text` 等);本地异常时为 `error`。 */
  code: string
  /** 供界面展示的可读信息。 */
  error: string
}

/** 「不是可解码 UTF-8 文本」的失败码:面板据此按二进制处理。 */
export const NOT_TEXT_CODE = 'workspace-file/not-text'

/** 由 Remote 失败构造统一失败值。 */
function failureOf(error: RemoteFailureLike | undefined, fallback: string): PlatformFailure {
  if (error === undefined) return { ok: false, code: fallback, error: fallback }
  const code = typeof error.code === 'string' && error.code !== '' ? error.code : fallback
  const message = typeof error.message === 'string' && error.message !== '' ? error.message : code
  return { ok: false, code, error: message }
}

let face: WorkspaceFilesFace | null = null

/** 注册/注销平台面(`ctx.remote.workspaceFiles`);null 表示回退旧路由。 */
export function setWorkspaceFilesFace(value: WorkspaceFilesFace | null): void {
  face = value
}

/** 当前平台面;null 表示宿主没有官方工作区文件服务。 */
export function workspaceFilesFace(): WorkspaceFilesFace | null {
  return face
}

/** 规范化工作区根:去掉尾部分隔符,保留根自身。 */
export function normalizeRoot(root: string): string {
  return root.replace(/\/+$/, '')
}

/** 拼接相对路径:`''` 根下的子项就是名字本身。 */
export function childRel(dirRel: string, name: string): string {
  return dirRel === '' ? name : `${dirRel}/${name}`
}

/** 判断绝对路径是否位于根目录内(含根自身);用于决定能否交给平台面。 */
export function isInsideRoot(root: string, absPath: string): boolean {
  const base = normalizeRoot(root)
  if (base === '') return false
  switch (absPath) {
    case base:
      return true
    default:
      return absPath.startsWith(`${base}/`)
  }
}

/** 面板的目录排序:目录在前,再按名字的自然顺序(与 Host 旧通道一致)。 */
export function compareEntries(a: Pick<PlatformEntry, 'name' | 'type'>, b: Pick<PlatformEntry, 'name' | 'type'>): number {
  if (a.type !== b.type) return a.type === 'directory' ? -1 : 1
  return a.name.localeCompare(b.name)
}

/** 总是忽略的条目:与 Host 旧通道的 `listDir` 保持一致。 */
const ALWAYS_IGNORED = new Set(['.DS_Store'])

/**
 * 把平台目录列举映射为面板条目。
 *
 * 平台的条目顺序是后端顺序、且不做噪声过滤(它只负责列目录),因此这里补上
 * 面板既有语义:去掉 `.DS_Store` 与调用方给出的忽略名单、目录优先排序。
 * @param listing - 平台返回的直接子项。
 * @param rootAbs - 面板当前根目录(用于拼绝对路径)。
 * @param ignore - 需要隐藏的目录名(对应面板「隐藏噪声目录」设置)。
 */
export function toPlatformEntries(
  listing: WorkspaceDirectoryListing,
  rootAbs: string,
  ignore: readonly string[] = [],
): PlatformEntry[] {
  const base = normalizeRoot(rootAbs)
  const hidden = new Set(ignore)
  const entries: PlatformEntry[] = []
  for (const entry of listing.entries) {
    if (ALWAYS_IGNORED.has(entry.name)) continue
    const isDirectory = entry.type === 'directory'
    if (isDirectory && hidden.has(entry.name)) continue
    const rel = childRel(listing.path, entry.name)
    const size = typeof entry.size === 'number' ? entry.size : null
    entries.push({
      name: entry.name,
      type: isDirectory ? 'directory' : 'file',
      path: base === '' ? rel : `${base}/${rel}`,
      rel,
      size,
    })
  }
  return entries.sort(compareEntries)
}

/** 把平台文本页映射为面板预览结果;`offset` 是 1 起算的行号。 */
export function pageOf(text: WorkspaceFileText): PlatformPage {
  const startLine = Number.isFinite(text.offset) ? Math.max(1, Math.trunc(text.offset)) - 1 : 0
  const size = typeof text.bytes === 'number' ? text.bytes : null
  return {
    ok: true,
    binary: false,
    size,
    lineCount: null,
    startLine,
    content: text.text,
    hasMore: text.eof !== true,
  }
}

/** UTF-8 字节数(浏览器与 Node 都有 TextEncoder)。 */
export function utf8Bytes(text: string): number {
  return typeof TextEncoder === 'undefined' ? text.length : new TextEncoder().encode(text).length
}

/**
 * 多页合并为整文件文本(用于「插入内容」与编辑模式)。
 * 预算按 UTF-8 字节计算;超过预算返回 null,调用方不得把部分内容当成全文。
 */
export function joinPages(pages: readonly WorkspaceFileText[], maxBytes: number): string | null {
  let total = 0
  const lines: string[] = []
  for (const page of pages) {
    total += utf8Bytes(page.text) + 1
    if (total > maxBytes) return null
    // `text === ''` 且 `lines === 1` 是真实的空行,必须保留
    if (page.text !== '' || page.lines > 0) lines.push(page.text)
  }
  return lines.join('\n')
}

/** 失败是否表示「内容不是可解码文本」,面板据此按二进制展示。 */
export function isNotTextCode(code: string): boolean {
  return code === NOT_TEXT_CODE
}

/**
 * 失败是否应回退到旧 `/dsh-we/api/*` 通道。
 *
 * 只回退两类:
 * - 装配性失败(平台面不存在、不认识这个 Session、根目录不在会话工作区);
 * - 平台能力更窄的**非策略性**拒绝:例如 `read` 拒绝末端符号链接,而旧通道
 *   跟随链接(落地前有 `realpath` 包含性复核,不会读到工作区之外)。
 *
 * 权限、越界、非文本、体积等**策略性**拒绝一律不回退——否则等于绕过平台约束,
 * 而且整读路径会拿半份内容当全文。
 */
export function shouldFallbackToLegacy(code: string): boolean {
  return code === 'no-remote'
    || code === 'workspace-file/unknown-workspace'
    || code === 'workspace-file/outside-workspace'
    || code === 'gateway/lookup-not-found'
    // 平台 read 拒绝末端符号链接;旧通道跟随链接,但落地前有 realpath 包含性复核,
    // 因此工作区内的符号链接文件仍能预览,指向工作区外的会被 Host 拒绝。
    || code === 'workspace-file/not-regular-file'
}

/**
 * 列一个目录。
 * @param path 绝对路径或工作区相对路径;平台面按 Session 工作区解析。
 */
export async function remoteList(
  sessionId: string,
  root: string,
  rel: string,
  signal?: AbortSignal,
  ignore: readonly string[] = [],
): Promise<{ ok: true; entries: PlatformEntry[]; truncated: boolean } | PlatformFailure> {
  const current = face
  if (current === null) return { ok: false, code: 'no-remote', error: 'no-remote' }
  const target = rel === '' ? normalizeRoot(root) : `${normalizeRoot(root)}/${rel}`
  try {
    const result = await current.list(sessionId, target, signal)
    if (!result.ok) return failureOf(result.error, 'list-failed')
    return {
      ok: true,
      entries: toPlatformEntries(result.value, root, ignore),
      truncated: result.value.truncated === true,
    }
  } catch (err) {
    const message = String((err as Error)?.message ?? err)
    return { ok: false, code: 'local-error', error: message }
  }
}

/** 读一页文本(`offset` 为面板内的 0 起算行偏移)。 */
export async function remotePage(
  sessionId: string,
  absPath: string,
  offset: number,
  limit: number,
  signal?: AbortSignal,
): Promise<PlatformPage | PlatformFailure> {
  const current = face
  if (current === null) return { ok: false, code: 'no-remote', error: 'no-remote' }
  try {
    const result = await current.read(
      sessionId,
      absPath,
      { offset: Math.max(0, Math.trunc(offset)) + 1, limit: Math.max(1, Math.trunc(limit)) },
      signal,
    )
    if (!result.ok) return failureOf(result.error, 'read-failed')
    return pageOf(result.value)
  } catch (err) {
    const message = String((err as Error)?.message ?? err)
    return { ok: false, code: 'local-error', error: message }
  }
}

/**
 * 读整个文件(逐页),受 `maxBytes` 预算约束。
 *
 * 失败必须带码返回,不能折叠成 null:调用方要靠码区分「平台面不可用 → 可以
 * 走旧通道」与「平台拒绝(超限/非文本/取消)→ 绝不能拿半份内容当全文」。
 * @returns 全文文本,或结构化失败。
 */
export async function remoteWholeText(
  sessionId: string,
  absPath: string,
  maxBytes: number,
  signal?: AbortSignal,
): Promise<{ ok: true; text: string } | PlatformFailure> {
  const current = face
  if (current === null) return { ok: false, code: 'no-remote', error: 'no-remote' }
  const pages: WorkspaceFileText[] = []
  let offset = 1
  for (let guard = 0; guard < 64; guard++) {
    if (signal?.aborted === true) return { ok: false, code: 'gateway/cancelled', error: 'cancelled' }
    let result: RemoteResultLike<WorkspaceFileText>
    try {
      result = await current.read(sessionId, absPath, { offset, limit: 2000 }, signal)
    } catch (err) {
      const message = String((err as Error)?.message ?? err)
      return { ok: false, code: 'local-error', error: message }
    }
    if (!result.ok) return failureOf(result.error, 'read-failed')
    const page = result.value
    pages.push(page)
    // 平台已经告诉我们整文件更大:直接判超限,不读到一半就返回
    if (typeof page.bytes === 'number' && page.bytes > maxBytes) {
      return { ok: false, code: 'workspace-file/too-large', error: 'too-large' }
    }
    if (page.eof === true || page.lines <= 0) break
    offset += Math.max(1, page.lines)
  }
  const last = pages[pages.length - 1]
  if (last === undefined || last.eof !== true) {
    // 页数保护耗尽仍未到 EOF:按超限处理,避免把半份内容当全文
    return { ok: false, code: 'workspace-file/too-large', error: 'too-large' }
  }
  const text = joinPages(pages, maxBytes)
  if (text === null) return { ok: false, code: 'workspace-file/too-large', error: 'too-large' }
  return { ok: true, text }
}

/** 按名称/路径搜索工作区条目(平台面走 ripgrep,支持 .gitignore 与排除规则)。 */
export async function remoteSearchNames(
  sessionId: string,
  query: string,
  options: { excludedPaths?: readonly string[]; includeHidden?: boolean; respectGitignore?: boolean } = {},
  signal?: AbortSignal,
): Promise<{ ok: true; matches: Array<{ path: string; type: 'directory' | 'file' }>; truncated: boolean } | PlatformFailure> {
  const current = face
  if (current === null) return { ok: false, code: 'no-remote', error: 'no-remote' }
  const request: WorkspaceFileSearchRequest = {
    query,
    excludedPaths: options.excludedPaths ?? [],
    includeHidden: options.includeHidden !== false,
    respectGitignore: options.respectGitignore !== false,
  }
  try {
    const result = await current.search(sessionId, request, signal)
    if (!result.ok) return failureOf(result.error, 'search-failed')
    return {
      ok: true,
      matches: result.value.matches.map((match) => ({
        path: match.path,
        type: match.type === 'directory' ? 'directory' as const : 'file' as const,
      })),
      truncated: result.value.truncated === true,
    }
  } catch (err) {
    const message = String((err as Error)?.message ?? err)
    return { ok: false, code: 'local-error', error: message }
  }
}

/**
 * 观察一个目录(或文件)的变化。
 *
 * 一次 `changes()` 只覆盖一条连接代际:连接异常中断时迭代会抛出。这里在
 * signal 未中止时按 250ms / 1s / 3s 退避重连,最多 3 次;正常结束(通常是目标
 * 被删除)不再重连。全部失败后静默结束,调用方仍保留手动刷新能力。
 * @returns `ready` 到达后每次失效产出一个 `change`。
 */
export async function* remoteWatch(
  sessionId: string,
  absPath: string,
  signal: AbortSignal,
): AsyncGenerator<'ready' | 'change', void, void> {
  const backoff = [250, 1000, 3000]
  for (let attempt = 0; ; attempt++) {
    const current = face
    if (current === null || signal.aborted) return
    let handle: AsyncIterable<WorkspaceFileWatchFrame> | null = null
    try {
      handle = current.changes(sessionId, absPath, signal)
    } catch {
      handle = null
    }
    let threw = false
    if (handle !== null) {
      try {
        for await (const frame of handle) {
          if (signal.aborted) return
          yield frame.kind === 'ready' ? 'ready' : 'change'
        }
      } catch {
        threw = true
      }
    } else {
      threw = true
    }
    if (signal.aborted) return
    // 正常结束:目标可能已被删除,重连没有意义
    if (!threw) return
    if (attempt >= backoff.length) return
    await sleepAbortable(backoff[attempt] ?? 3000, signal)
  }
}

/** 可被 AbortSignal 打断的 sleep。 */
function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms)
    function done(): void {
      clearTimeout(timer)
      signal.removeEventListener('abort', done)
      resolve()
    }
    signal.addEventListener('abort', done, { once: true })
  })
}
