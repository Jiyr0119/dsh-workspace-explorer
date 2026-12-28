/**
 * dsh-workspace-explorer — 平台工作区文件服务的客户端工作面
 *
 * DSH 0.2.2 起,宿主提供官方 Remote 命名空间 `workspaceFiles`(见
 * `@deepseek-ai/dsh-api-workspace-files`):以 **Session 身份** 寻址工作区,
 * 根目录由宿主按会话工作区解析,客户端无法指定任意绝对路径根;
 * 同时支持分页读、二进制读、按名/路径搜索,以及目录/文件变化流。
 * 0.4 起六个 RPC 的第二个参数固定为 `WorkspaceLocation`(`{ path, hostId? }`):
 * 本机省略 `hostId`,远程执行主机由 Session 绑定的 `workingDirectoryHost` 决定并随
 * 每次调用发送;`path` 必须是目标主机上的绝对路径。
 *
 * 本模块把它包成面板需要的最小面:
 * - 只做结构适配,不 import 任何运行时模块(类型全部 `import type`,构建期擦除);
 * - 所有调用都不抛错:失败以 `{ ok: false, error }` 返回,调用方按失败展示;
 * - 纯映射函数(`childRel` / `toPlatformEntries` / `joinPages`)
 *   单独导出,便于单元测试。
 *
 * 0.14 起写入(``write``)与内容搜索(``contentSearch``)也走 Remote:它们是
 * 本插件自己贡献的 ``workspaceExplorer`` 命名空间,由本模块挂载并调用。
 * 平台面**不可用**(旧版 DSH / 组合未挂载对应服务)时不再有任何自建 HTTP
 * 回退通道,调用方按失败展示。
 *
 * @module @deepseek-ai/dsh-workspace-explorer/client/platform
 */
import type {
  WorkspaceByteReadOptions,
  WorkspaceDirectoryListing,
  WorkspaceFileBytes,
  WorkspaceFileRange,
  WorkspaceFileSearchRequest,
  WorkspaceFileSearchResult,
  WorkspaceFileStat,
  WorkspaceFileText,
  WorkspaceFileWatchFrame,
  WorkspaceLocation,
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

/**
 * 一次平台 `workspaceFiles` 调用要寻址的 Session 与可选执行主机。
 *
 * DSH 0.4 起六个 RPC 都接收 `(sessionId, location: { path, hostId? }, ...)`:
 * 本机 Session 省略 `hostId`;远程执行主机必须带上从 Session 绑定读到的
 * `workingDirectoryHost.id`,否则 Host 会把请求当成对本地主机的访问而拒绝。
 */
export interface WorkspaceTarget {
  readonly sessionId: string
  /** 非本机执行主机标识;本机 Session 省略。 */
  readonly hostId?: string
}

/**
 * 把绝对路径与可选执行主机编码成平台的 `WorkspaceLocation`。
 * @param path - 绝对路径(平台要求);`readBytes` 的 `baseFile` 场景除外,本插件始终传绝对路径。
 * @param hostId - 非本机执行主机标识;省略/空串表示本机。
 */
export function locationFor(path: string, hostId?: string): WorkspaceLocation {
  return hostId === undefined || hostId === '' ? { path } : { hostId, path }
}

/** 平台 `workspaceFiles` 命名空间的结构子集(SessionId 按普通字符串传递)。 */
export interface WorkspaceFilesFace {
  list(sessionId: string, location: WorkspaceLocation, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceDirectoryListing>>
  read(sessionId: string, location: WorkspaceLocation, range: WorkspaceFileRange, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileText>>
  /**
   * 二进制读(0.2.2 生成产物里的 `readBytes`):拖拽真附件时取原始字节。
   * 旧组合可能没有该方法,调用方必须 feature-detect。
   */
  readBytes?(sessionId: string, location: WorkspaceLocation, options: WorkspaceByteReadOptions, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileBytes>>
  stat(sessionId: string, location: WorkspaceLocation, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileStat>>
  search(sessionId: string, location: WorkspaceLocation, request: WorkspaceFileSearchRequest, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileSearchResult>>
  changes(sessionId: string, location: WorkspaceLocation, signal?: AbortSignal): AsyncIterable<WorkspaceFileWatchFrame>
}

/** 一次二进制读的结果(面板侧结构子集)。 */
export interface PlatformBytes {
  ok: true
  /** 原始字节(平台可能按页返回;调用方按 `eof` 判定完整性)。 */
  data: Uint8Array
  /** 完整文件的大小(平台报告时)。 */
  size: number | null
  /** 真实绝对路径(符号链接已解析)。 */
  absolutePath: string | null
  /** 是否已读到文件末尾。 */
  eof: boolean
}

/** 一行目录条目(与面板内 `WsEntry` 字段一致,可直接赋值)。 */
export interface PlatformEntry {
  name: string
  type: 'directory' | 'file'
  path: string
  rel: string
  size: number | null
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

/** 注册/注销平台面(`ctx.remote.workspaceFiles`);null 表示平台面不可用。 */
export function setWorkspaceFilesFace(value: WorkspaceFilesFace | null): void {
  face = value
}

/** 当前平台面;null 表示宿主没有官方工作区文件服务。 */
export function workspaceFilesFace(): WorkspaceFilesFace | null {
  return face
}

/**
 * 规范化工作区根:去掉尾部分隔符,保留根自身。
 * 文件系统根 `/` 必须保留,否则 `root === '/'` 会被折叠成空串,最近分组与
 * 平台路径拼接整体失效(D6)。
 */
export function normalizeRoot(root: string): string {
  const trimmed = root.replace(/\/+$/, '')
  return trimmed === '' && root.startsWith('/') ? '/' : trimmed
}

/**
 * 拼接「根 + 相对路径」:文件系统根 `/` 与空根都不会产生重复分隔符。
 * @param root - 绝对根目录(调用方已做过 `normalizeRoot`,或传原始路径)。
 * @param rel - 根内相对路径;空串表示根自身。
 */
export function joinAbsolute(root: string, rel: string): string {
  const toSlash = (path: string): string => path.replace(/\\/g, '/')
  const base = normalizeRoot(toSlash(root))
  const next = toSlash(rel).replace(/^\/+/, '')
  if (next === '') return base
  if (base === '/') return `/${next}`
  if (base === '') return next
  return `${base}/${next}`
}

/** 拼接相对路径:`''` 根下的子项就是名字本身。 */
export function childRel(dirRel: string, name: string): string {
  return dirRel === '' ? name : `${dirRel}/${name}`
}

/** 判断绝对路径是否位于根目录内(含根自身);用于决定能否交给平台面。 */
export function isInsideRoot(root: string, absPath: string): boolean {
  const base = normalizeRoot(root)
  if (base === '') return false
  // 文件系统根包含所有绝对路径(避免把 `//x` 当成唯一子路径)。
  if (base === '/') return absPath.startsWith('/')
  switch (absPath) {
    case base:
      return true
    default:
      return absPath.startsWith(`${base}/`)
  }
}

/** 面板的目录排序:目录在前,再按名字的自然顺序。 */
export function compareEntries(a: Pick<PlatformEntry, 'name' | 'type'>, b: Pick<PlatformEntry, 'name' | 'type'>): number {
  if (a.type !== b.type) return a.type === 'directory' ? -1 : 1
  return a.name.localeCompare(b.name)
}

/** 总是忽略的条目:与目录树的噪声过滤保持一致。 */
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
      path: joinAbsolute(base, rel),
      rel,
      size,
    })
  }
  return entries.sort(compareEntries)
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
 * 列一个目录。
 * @param target - Session 与可选执行主机。
 * @param root - 面板当前根目录(绝对路径)。
 * @param rel - 根内相对路径;空串表示根自身。
 */
export async function remoteList(
  target: WorkspaceTarget,
  root: string,
  rel: string,
  signal?: AbortSignal,
  ignore: readonly string[] = [],
): Promise<{ ok: true; entries: PlatformEntry[]; truncated: boolean } | PlatformFailure> {
  const current = face
  if (current === null) return { ok: false, code: 'no-remote', error: 'no-remote' }
  const absPath = joinAbsolute(root, rel)
  try {
    const result = await current.list(target.sessionId, locationFor(absPath, target.hostId), signal)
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

/** 整文件文本读的客户端成功值。 */
export interface WholeTextResult {
  ok: true
  /** 全文文本(页与页之间用 `\n` 连接;文件本身以换行结尾时保留这个终止符)。 */
  text: string
  /** 平台新鲜度标记(同一文件所有页必须一致;空串表示平台未提供)。 */
  version: string
  /** 完整文件字节数(平台报告时);`null` 表示未知。 */
  size: number | null
}

/** 跨页读时文件版本发生变化(读到的不是同一份内容)。 */
export const WHOLE_TEXT_CHANGED_CODE = 'workspace-file/changed'

/**
 * 读整个文件(逐页),受 `maxBytes` 预算约束。
 *
 * 平台分页语义(DSH 0.2.2,`WorkspaceFileText`):`offset` 是 1 起算的行号,
 * `limit` 省略时由 Host 用配置的 `maxLines` 当页大小(请求更大的 `limit` 会被
 * 拒绝),`lines` 是本页行数、`eof` 表示本页是否包含最后一行。因此这里**不再
 * 传人为的 `limit`**,只按 `offset` 前进,并如实使用 `lines` / `eof` / `version`。
 *
 * 精确性:页的 `text` 只把行用 `\n` 连起来、**不带末尾终止符**,而 `bytes` 是
 * 完整文件大小。因此「全文 UTF-8 字节数比 `bytes` 少 1」恰好表示文件以换行
 * 结尾(CRLF 的 `\r` 属于行内容,不受影响);编辑保存必须还原这一字节,否则
 * 保存一次就会静默改掉文件末尾。大小信息缺失时保持平台返回的文本不变。
 *
 * 失败必须带码返回,不能折叠成 null:调用方要靠码区分「平台面不可用」与
 * 「平台拒绝(超限/非文本/取消)」——后者绝不能拿半份内容当全文。
 * @returns 全文文本 + 版本/大小,或结构化失败。
 */
export async function remoteWholeText(
  target: WorkspaceTarget,
  absPath: string,
  maxBytes: number,
  signal?: AbortSignal,
): Promise<WholeTextResult | PlatformFailure> {
  const current = face
  if (current === null) return { ok: false, code: 'no-remote', error: 'no-remote' }
  const pages: WorkspaceFileText[] = []
  let offset = 1
  let version = ''
  let size: number | null = null
  for (;;) {
    if (signal?.aborted === true) return { ok: false, code: 'gateway/cancelled', error: 'cancelled' }
    let result: RemoteResultLike<WorkspaceFileText>
    try {
      // 不传 limit:让 Host 用它的 maxLines(更大的 limit 会被拒绝,更小的会白读更多页)
      result = await current.read(target.sessionId, locationFor(absPath, target.hostId), { offset }, signal)
    } catch (err) {
      const message = String((err as Error)?.message ?? err)
      return { ok: false, code: 'local-error', error: message }
    }
    if (!result.ok) return failureOf(result.error, 'read-failed')
    const page = result.value
    if (typeof page.version === 'string' && page.version !== '') {
      if (version === '') version = page.version
      else if (version !== page.version) {
        // 页与页之间文件被改写:拼出来的不是任何一份完整内容,必须拒绝
        return { ok: false, code: WHOLE_TEXT_CHANGED_CODE, error: 'file changed while reading' }
      }
    }
    if (typeof page.bytes === 'number') size = page.bytes
    pages.push(page)
    // 平台已经告诉我们整文件更大:直接判超限,不读到一半就返回
    if (typeof page.bytes === 'number' && page.bytes > maxBytes) {
      return { ok: false, code: 'workspace-file/too-large', error: 'too-large' }
    }
    // 每页至少一行、每行至少让全文预算增长 1 字节:页数超过预算就不可能还在预算内
    if (pages.length > maxBytes + 1) {
      return { ok: false, code: 'workspace-file/too-large', error: 'too-large' }
    }
    if (page.eof === true) break
    // 未到 EOF 但本页没有行:无法按 offset 前进(平台异常/空页),不能当全文
    if (!(page.lines > 0)) return { ok: false, code: 'workspace-file/too-large', error: 'too-large' }
    offset += Math.max(1, page.lines)
  }
  const joined = joinPages(pages, maxBytes)
  if (joined === null) return { ok: false, code: 'workspace-file/too-large', error: 'too-large' }
  // 还原文件末尾的换行终止符(平台页文本不携带它;`bytes` 是完整文件大小)
  const text = size === null ? joined : exactTextFor(joined, size, maxBytes)
  if (text === null) {
    return { ok: false, code: WHOLE_TEXT_CHANGED_CODE, error: 'page text does not match the file size' }
  }
  return { ok: true, text, version, size }
}

/**
 * 用平台报告的完整文件大小还原被解码层丢掉的字节。
 *
 * 平台的 `TextDecoder('utf-8')` 默认会吞掉文件开头的 UTF-8 BOM(3 字节),页文本
 * 也不携带末尾终止符(1 字节)。因此 `bytes - utf8(joined)` 只可能是 0/1
 * (无 BOM)或 3/4(有 BOM);编辑保存必须把这两种字节都还回去,否则保存一次
 * 就静默改掉文件开头/结尾。其它差值说明读到的是半份内容,不能当全文。
 * @param joined - 各页文本按 `\n` 连接后的结果。
 * @param size - 平台报告的完整文件字节数。
 * @param maxBytes - 全文预算。
 * @returns 还原后的全文;大小与文本不一致(平台语义之外)时为 null。
 */
function exactTextFor(joined: string, size: number, maxBytes: number): string | null {
  const bytes = utf8Bytes(joined)
  const delta = size - bytes
  const withBom = (text: string): string | null =>
    utf8Bytes(text) <= maxBytes ? text : null
  if (delta === 0) return joined
  if (delta === 1) return withBom(`${joined}\n`)
  if (delta === 3) return withBom(`\uFEFF${joined}`)
  if (delta === 4) return withBom(`\uFEFF${joined}\n`)
  return null
}

/**
 * 读一个文件的原始字节(拖拽真附件用)。
 *
 * 只读一次完整文件(平台按自身 `maxFileBytes` 上限拒绝超限);返回前要求
 * `eof` 为真,否则按超限处理——绝不把半份字节当附件。
 * 平台面不可用 / 该组合没有 `readBytes` 时返回 `no-remote`,调用方退回
 * `@引用` 文本(0.14 行为)。
 */
export async function remoteReadBytes(
  target: WorkspaceTarget,
  absPath: string,
  maxBytes: number,
  signal?: AbortSignal,
): Promise<PlatformBytes | PlatformFailure> {
  const current = face
  if (current === null) return { ok: false, code: 'no-remote', error: 'no-remote' }
  if (typeof current.readBytes !== 'function') return { ok: false, code: 'no-binary-face', error: 'no-binary-face' }
  try {
    const result = await current.readBytes(target.sessionId, locationFor(absPath, target.hostId), {}, signal)
    if (!result.ok) return failureOf(result.error, 'read-failed')
    const value = result.value
    const size = typeof value.bytes === 'number' ? value.bytes : null
    if (size !== null && size > maxBytes) return { ok: false, code: 'workspace-file/too-large', error: 'too-large' }
    if (value.eof !== true) return { ok: false, code: 'workspace-file/too-large', error: 'too-large' }
    const data = value.data
    if (!(data instanceof Uint8Array)) return { ok: false, code: 'bad-response', error: 'bad-response' }
    if (data.byteLength > maxBytes) return { ok: false, code: 'workspace-file/too-large', error: 'too-large' }
    return {
      ok: true,
      data,
      size,
      absolutePath: typeof value.absolutePath === 'string' && value.absolutePath !== '' ? value.absolutePath : null,
      eof: true,
    }
  } catch (err) {
    return { ok: false, code: 'local-error', error: String((err as Error)?.message ?? err) }
  }
}

/** 按名称/路径搜索工作区条目(平台面走 ripgrep,支持 .gitignore 与排除规则)。 */
export async function remoteSearchNames(
  target: WorkspaceTarget,
  root: string,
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
    const result = await current.search(target.sessionId, locationFor(root, target.hostId), request, signal)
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
  target: WorkspaceTarget,
  absPath: string,
  signal: AbortSignal,
): AsyncGenerator<'ready' | 'change', void, void> {
  const backoff = [250, 1000, 3000]
  for (let attempt = 0; ; attempt++) {
    const current = face
    if (current === null || signal.aborted) return
    let handle: AsyncIterable<WorkspaceFileWatchFrame> | null = null
    try {
      handle = current.changes(target.sessionId, locationFor(absPath, target.hostId), signal)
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

// ---------------------------------------------------------------------------
// `workspaceExplorer` Remote 命名空间:本插件自己的 Host 能力(write / contentSearch)
// ---------------------------------------------------------------------------

/** 本插件贡献的 Remote 命名空间名(与 Host 侧 `EXPLORER_NAMESPACE` 一致)。 */
export const EXPLORER_NAMESPACE = 'workspaceExplorer'

/** 本包名:作为 contribution 的 owner 标识与 invocation id 前缀。 */
const PACKAGE_NAME = '@jiyr0119/dsh-workspace-explorer'

/** Host `write` 的请求形状。 */
export interface ExplorerWriteRequest {
  /** 面板当前根目录(绝对路径)。 */
  root: string
  /** 相对根目录的路径。 */
  rel: string
  /** 完整的新内容。 */
  content: string
  /** 打开文件时的大小;与磁盘不一致时 Host 拒绝保存。 */
  expectedSize?: number
  /** 打开文件时的平台新鲜度标记;与磁盘不一致时 Host 拒绝保存(优先于 expectedSize)。 */
  expectedVersion?: string
  /** 当前 Session id:Host 用它把该 Session 的 cwd 加入允许根目录。 */
  sessionId?: string
}

/** Host `write` 成功时返回的形状。 */
export interface ExplorerWriteResult {
  size: number
  version: string
  path: string
}

/** Host `contentSearch` 的请求形状。 */
export interface ExplorerSearchRequest {
  root: string
  query: string
  /** 额外跳过的目录名(面板「隐藏噪声目录」)。 */
  ignore?: readonly string[]
  /** 当前 Session id。 */
  sessionId?: string
}

/** 内容搜索命中(与 Host `SearchHit` 同形)。 */
export interface SearchHit {
  rel: string
  name: string
  line: number
  text: string
  start: number
  end: number
}

/** 内容搜索的 wire 结果(Remote value)。 */
export interface ExplorerContentSearchPayload {
  hits: SearchHit[]
  scanned: number
  truncated: boolean
}

/** 内容搜索结果(客户端成功值:多一个可判别字段)。 */
export interface ExplorerContentSearchResult extends ExplorerContentSearchPayload {
  ok: true
}

/** `changesSummary` 的请求:Session id + `workspace/changes` 事件的 seq。 */
export interface ExplorerChangesRequest {
  sessionId: string
  /** 事件 seq(正整数/零)。 */
  seq: number
}

/** Host 侧 `workspaceChanges.summary()` 的一行(结构子集,只带客户端需要的字段)。 */
export interface ExplorerChangedFile {
  path: string
  display: string
  added: number
  deleted: number
  binary?: boolean
  oversized?: boolean
}

/** `changesSummary` 的 wire 结果(与 `WorkspaceChangesSummary` 的客户端子集同形)。 */
export interface ExplorerChangesPayload {
  turn: number
  files: ExplorerChangedFile[]
  total: number
  added: number
  deleted: number
}

/** `workspaceExplorer` 命名空间的结构子集(客户端 Remote 面)。 */
export interface ExplorerFace {
  write(request: ExplorerWriteRequest, signal?: AbortSignal): Promise<RemoteResultLike<ExplorerWriteResult>>
  contentSearch(request: ExplorerSearchRequest, signal?: AbortSignal): Promise<RemoteResultLike<ExplorerContentSearchPayload>>
  /** 可能缺失:旧 Host 组合没有这个方法,调用方按 no-remote 处理。 */
  changesSummary?(request: ExplorerChangesRequest, signal?: AbortSignal): Promise<RemoteResultLike<ExplorerChangesPayload>>
}

/** 客户端挂载面:`ctx.remote` 上我们用到的最小形状。 */
export interface ExplorerRemoteLike {
  /** 挂载本包手写的 Host-for-Client contribution。 */
  $mount(contribution: ExplorerContribution): Promise<() => Promise<void>>
  readonly workspaceExplorer?: ExplorerFace
}

/** 一个严格 codec:与生成产物同形(`mode: 'strict'` + `typeSymbol` + `create()` factory)。 */
export interface StrictCodec<Value = unknown> {
  readonly mode: 'strict'
  readonly typeSymbol: string
  readonly create: () => { parse(value: unknown): Value }
  readonly description?: string
}

/** 一个调用参数描述(SRC/生成产物描述符的结构子集)。 */
export interface ExplorerParameter {
  readonly name: string
  readonly wire: string
  readonly source: 'json'
  readonly codec: StrictCodec
  readonly description?: string
}

/** 一个 direct Remote 方法描述符。 */
export interface ExplorerDescriptor {
  readonly id: string
  readonly service: string
  readonly namespace: string
  readonly method: string
  readonly invocation: { readonly kind: 'direct' }
  readonly parameters: readonly ExplorerParameter[]
  readonly cancellation?: { readonly parameter: 'signal' }
  readonly result: StrictCodec
  readonly description?: string
}

/** 挂载到 `ctx.remote.$mount()` 的 contribution。 */
export interface ExplorerContribution {
  readonly package: string
  readonly descriptors: readonly ExplorerDescriptor[]
}

/** 构造一个只做显式断言的严格 codec(SRC 的 Host 侧不校验业务类型,客户端也不解析,
 * 因此这里只保证描述符形状合法并留下可读的校验逻辑)。 */
function strictCodec<Value>(typeSymbol: string, parse: (value: unknown) => Value, description?: string): StrictCodec<Value> {
  return { mode: 'strict', typeSymbol, create: () => ({ parse }), ...description === undefined ? {} : { description } }
}

/** 校验字段是对象。 */
function asRecord(value: unknown, field: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(`${field} must be an object`)
  return value as Record<string, unknown>
}

/** 校验字段是字符串。 */
function asString(value: unknown, field: string): string {
  if (typeof value !== 'string') throw new TypeError(`${field} must be a string`)
  return value
}

/** 校验可选字段是有限数字。 */
function optionalFiniteNumber(value: unknown, field: string): number | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new TypeError(`${field} must be a finite number`)
  return value
}

/** write 请求 codec。 */
const WRITE_REQUEST_CODEC = strictCodec<ExplorerWriteRequest>(
  `${PACKAGE_NAME}#workspaceExplorer/write:request`,
  (value) => {
    const raw = asRecord(value, 'write.request')
    return {
      root: asString(raw.root, 'write.request.root'),
      rel: asString(raw.rel, 'write.request.rel'),
      content: asString(raw.content, 'write.request.content'),
      ...optionalFiniteNumber(raw.expectedSize, 'write.request.expectedSize') === undefined
        ? {}
        : { expectedSize: raw.expectedSize as number },
      ...raw.expectedVersion === undefined
        ? {}
        : { expectedVersion: asString(raw.expectedVersion, 'write.request.expectedVersion') },
      ...raw.sessionId === undefined ? {} : { sessionId: asString(raw.sessionId, 'write.request.sessionId') },
    }
  },
  'the file to save: workspace root, relative path, full content and the freshness probe.',
)

/** write 结果 codec(客户端不解析,仅供 input()/工具投影使用)。 */
const WRITE_RESULT_CODEC = strictCodec<ExplorerWriteResult>(
  `${PACKAGE_NAME}#workspaceExplorer/write:result`,
  (value) => {
    const raw = asRecord(value, 'write.result')
    if (typeof raw.size !== 'number' || !Number.isFinite(raw.size)) throw new TypeError('write.result.size must be a finite number')
    return {
      size: raw.size,
      version: asString(raw.version, 'write.result.version'),
      path: asString(raw.path, 'write.result.path'),
    }
  },
  'size, freshness token and absolute path after the atomic replace.',
)

/** contentSearch 请求 codec。 */
const SEARCH_REQUEST_CODEC = strictCodec<ExplorerSearchRequest>(
  `${PACKAGE_NAME}#workspaceExplorer/contentSearch:request`,
  (value) => {
    const raw = asRecord(value, 'contentSearch.request')
    const ignore = raw.ignore
    if (ignore !== undefined && (!Array.isArray(ignore) || ignore.some((entry) => typeof entry !== 'string'))) {
      throw new TypeError('contentSearch.request.ignore must be a string array')
    }
    return {
      root: asString(raw.root, 'contentSearch.request.root'),
      query: asString(raw.query, 'contentSearch.request.query'),
      ...ignore === undefined ? {} : { ignore: ignore as string[] },
      ...raw.sessionId === undefined ? {} : { sessionId: asString(raw.sessionId, 'contentSearch.request.sessionId') },
    }
  },
  'workspace root, literal query and optional noise directories to skip.',
)

/** contentSearch 结果 codec。 */
const SEARCH_RESULT_CODEC = strictCodec<ExplorerContentSearchPayload>(
  `${PACKAGE_NAME}#workspaceExplorer/contentSearch:result`,
  (value) => {
    const raw = asRecord(value, 'contentSearch.result')
    const hits = Array.isArray(raw.hits) ? raw.hits.map((hit) => {
      const entry = asRecord(hit, 'contentSearch.result.hits[]')
      return {
        rel: asString(entry.rel, 'hit.rel'),
        name: asString(entry.name, 'hit.name'),
        line: Number(entry.line),
        text: asString(entry.text, 'hit.text'),
        start: Number(entry.start),
        end: Number(entry.end),
      }
    }) : []
    return { hits, scanned: Number(raw.scanned ?? 0), truncated: raw.truncated === true }
  },
)

/** changesSummary 请求 codec。 */
const CHANGES_REQUEST_CODEC = strictCodec<ExplorerChangesRequest>(
  `${PACKAGE_NAME}#workspaceExplorer/changesSummary:request`,
  (value) => {
    const raw = asRecord(value, 'changesSummary.request')
    const seq = raw.seq
    if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0) {
      throw new TypeError('changesSummary.request.seq must be a finite non-negative integer')
    }
    return { sessionId: asString(raw.sessionId, 'changesSummary.request.sessionId'), seq }
  },
  'the Session and the workspace/changes event sequence whose summary is requested.',
)

/** changesSummary 结果 codec。 */
const CHANGES_RESULT_CODEC = strictCodec<ExplorerChangesPayload>(
  `${PACKAGE_NAME}#workspaceExplorer/changesSummary:result`,
  (value) => {
    const raw = asRecord(value, 'changesSummary.result')
    const files = Array.isArray(raw.files) ? raw.files.map((file) => {
      const entry = asRecord(file, 'changesSummary.result.files[]')
      return {
        path: asString(entry.path, 'changed.path'),
        display: asString(entry.display, 'changed.display'),
        added: Number(entry.added ?? 0),
        deleted: Number(entry.deleted ?? 0),
        ...entry.binary === true ? { binary: true } : {},
        ...entry.oversized === true ? { oversized: true } : {},
      }
    }) : []
    return {
      turn: Number(raw.turn ?? 0),
      files,
      total: Number(raw.total ?? files.length),
      added: Number(raw.added ?? 0),
      deleted: Number(raw.deleted ?? 0),
    }
  },
)

/**
 * 本包手动维护的 Host-for-Client contribution。
 *
 * 为什么手写而不是生成:官方 `@deepseek-ai/dsh-typert-generator` 只支持 DSH
 * 单仓布局(`tsconfig.host.json` + `packages/`),本仓是独立包,无法运行它。
 * `$mount` 只要求描述符形状(每个输入 codec 必须是 `mode: 'strict'` 且带
 * `create()`),因此这里按生成产物的同一形状手写两个 direct 方法;Host 侧
 * 走网关的 SRC 反射回退,由业务方法自己校验参数(见 `host/remote.ts`)。
 */
export const EXPLORER_CONTRIBUTION: ExplorerContribution = {
  package: PACKAGE_NAME,
  descriptors: [
    {
      id: `${PACKAGE_NAME}#${EXPLORER_NAMESPACE}/write`,
      service: EXPLORER_NAMESPACE,
      namespace: EXPLORER_NAMESPACE,
      method: 'write',
      invocation: { kind: 'direct' },
      parameters: [{ name: 'request', wire: 'request', source: 'json', codec: WRITE_REQUEST_CODEC }],
      cancellation: { parameter: 'signal' },
      result: WRITE_RESULT_CODEC,
      description: 'Save one workspace text file atomically, refusing paths outside the workspace and symlink targets.',
    },
    {
      id: `${PACKAGE_NAME}#${EXPLORER_NAMESPACE}/contentSearch`,
      service: EXPLORER_NAMESPACE,
      namespace: EXPLORER_NAMESPACE,
      method: 'contentSearch',
      invocation: { kind: 'direct' },
      parameters: [{ name: 'request', wire: 'request', source: 'json', codec: SEARCH_REQUEST_CODEC }],
      cancellation: { parameter: 'signal' },
      result: SEARCH_RESULT_CODEC,
      description: 'Search workspace text content with packaged ripgrep: bounded, cancellable, snippet windows.',
    },
    {
      id: `${PACKAGE_NAME}#${EXPLORER_NAMESPACE}/changesSummary`,
      service: EXPLORER_NAMESPACE,
      namespace: EXPLORER_NAMESPACE,
      method: 'changesSummary',
      invocation: { kind: 'direct' },
      parameters: [{ name: 'request', wire: 'request', source: 'json', codec: CHANGES_REQUEST_CODEC }],
      cancellation: { parameter: 'signal' },
      result: CHANGES_RESULT_CODEC,
      description: 'The files one workspace/changes event announced this turn, served while its Session lives.',
    },
  ],
}

let explorerFace: ExplorerFace | null = null

/** 注册/注销本插件的 `workspaceExplorer` 命名空间面(null = Remote 不可用)。 */
export function setExplorerFace(value: ExplorerFace | null): void {
  explorerFace = value
}

/** 当前 `workspaceExplorer` 命名空间面;null 表示本组合里拿不到(旧版 DSH / 挂载失败)。 */
export function explorerHostFace(): ExplorerFace | null {
  return explorerFace
}

/** 把 Remote 失败折叠为统一失败值。 */
function explorerFailure(error: RemoteFailureLike | undefined, fallback: string): PlatformFailure {
  return failureOf(error, fallback)
}

/**
 * 保存一个文件(经 `workspaceExplorer.write`)。
 * @returns 成功时给出新的大小与版本;失败带稳定错误码(`file-changed` 等)。
 */
export async function remoteWrite(
  request: ExplorerWriteRequest,
  signal?: AbortSignal,
): Promise<{ ok: true; size: number; version: string } | PlatformFailure> {
  const face = explorerFace
  if (face === null) return { ok: false, code: 'no-remote', error: 'no-remote' }
  try {
    const result = await face.write(request, signal)
    if (!result.ok) return explorerFailure(result.error, 'write-failed')
    const value = result.value
    const size = typeof value?.size === 'number' && Number.isFinite(value.size) ? value.size : null
    if (size === null) return { ok: false, code: 'bad-response', error: 'bad-response' }
    return { ok: true, size, version: typeof value.version === 'string' ? value.version : '' }
  } catch (err) {
    return { ok: false, code: 'local-error', error: String((err as Error)?.message ?? err) }
  }
}

/**
 * 工作区内容搜索(经 `workspaceExplorer.contentSearch`)。
 * @returns 与 0.13 相同的结果形状,调用方无需区分通道。
 */
export async function remoteContentSearch(
  request: ExplorerSearchRequest,
  signal?: AbortSignal,
): Promise<ExplorerContentSearchResult | PlatformFailure> {
  const face = explorerFace
  if (face === null) return { ok: false, code: 'no-remote', error: 'no-remote' }
  try {
    const result = await face.contentSearch(request, signal)
    if (!result.ok) return explorerFailure(result.error, 'search-failed')
    const value = result.value
    if (value === null || typeof value !== 'object' || !Array.isArray(value.hits)) {
      return { ok: false, code: 'bad-response', error: 'bad-response' }
    }
    return { ok: true, hits: value.hits, scanned: typeof value.scanned === 'number' ? value.scanned : 0, truncated: value.truncated === true }
  } catch (err) {
    return { ok: false, code: 'local-error', error: String((err as Error)?.message ?? err) }
  }
}

/**
 * 读取一条 `workspace/changes` 事件对应的改动摘要(经 `workspaceExplorer.changesSummary`)。
 *
 * 摘要只在其 Session 存活期间可读(Host 侧 `workspaceChanges` 服务);组合里没有
 * `dsh-workspace-changes` 时方法返回 `changes-unavailable`,调用方把「本轮改动」
 * 分组视为空(按设计隐藏,而不是报错)。
 */
export async function remoteChangesSummary(
  request: ExplorerChangesRequest,
  signal?: AbortSignal,
): Promise<{ ok: true; summary: ExplorerChangesPayload } | PlatformFailure> {
  const face = explorerFace
  if (face === null) return { ok: false, code: 'no-remote', error: 'no-remote' }
  if (typeof face.changesSummary !== 'function') return { ok: false, code: 'no-remote', error: 'no-remote' }
  try {
    const result = await face.changesSummary(request, signal)
    if (!result.ok) return explorerFailure(result.error, 'changes-failed')
    const value = result.value
    if (value === null || typeof value !== 'object' || !Array.isArray(value.files)) {
      return { ok: false, code: 'bad-response', error: 'bad-response' }
    }
    return { ok: true, summary: value }
  } catch (err) {
    return { ok: false, code: 'local-error', error: String((err as Error)?.message ?? err) }
  }
}

// ---------------------------------------------------------------------------
// `fileDrag` 服务(平台 `@deepseek-ai/dsh-client-ui-file-drag`)
// ---------------------------------------------------------------------------

/**
 * 一次拖拽准备的来源(结构子集)。
 *
 * 平台从 `@deepseek-ai/dsh-client-ui-primitives` 导出完整类型;本插件按结构
 * 使用,避免把平台包变成运行时 import(客户端 bundle purity 只允许平台单例)。
 */
export interface FileDragSource {
  readonly kind: 'blob' | 'url'
  readonly blob?: Blob
  readonly url?: string
  /** 导出文件名(必须带扩展名,平台据此决定 MIME/后缀)。 */
  readonly name: string
  readonly mediaType: string
}

/** `prepare()` 返回的同步启动/释放句柄(结构子集)。 */
export interface PreparedFileDrag {
  /**
   * 在 `dragstart` 里同步写入 dataTransfer(平台负责 token 与 `DownloadURL`)。
   * @param transfer - 当前拖拽的 DataTransfer。
   * @param source - 拖拽源元素(平台在它上面挂 dragend 清理)。
   * @returns 是否已开始(未准备好的拖拽返回 false)。
   */
  start(transfer: DataTransfer, source: HTMLElement): boolean
  /** 释放本次准备(未 start 的也会被回收)。 */
  release(): void
}

/** `ctx.fileDrag` 的结构子集。 */
export interface FileDragFace {
  readonly actions: {
    prepare(source: FileDragSource, signal: AbortSignal): Promise<PreparedFileDrag>
    reportFailure(): void
  }
  readonly read: (transfer: DataTransfer) => File | undefined
}

let fileDragFace: FileDragFace | null = null

/** 注册/注销 `fileDrag` 服务面(null = 组合未挂载附件通道)。 */
export function setFileDragFace(value: FileDragFace | null): void {
  fileDragFace = value
}

/** 当前 `fileDrag` 面;null 表示拖拽只能退化为 `@引用` 文本(0.14 行为)。 */
export function currentFileDragFace(): FileDragFace | null {
  return fileDragFace
}
