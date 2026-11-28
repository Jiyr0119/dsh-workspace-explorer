/**
 * dsh-workspace-explorer — Host 半区(原生包)
 *
 * 通过 webServer 注册 /dsh-we/api/* JSON 路由(list/peek/tree/search/config),供浏览器客户端调用。
 * - list : 列一个目录层级(懒加载)
 * - peek : 按行分页读取文本文件(offset/limit),支持「插入完整内容」(whole,≤32KB)
 * - tree : 递归生成目录树节点(限深/限条目),供目录拖拽与多选批量插入
 * - search: 内容搜索(工作区内文本文件逐行匹配,限文件数/命中数/文件大小)
 * - config: 运行期配置(噪声目录 / 最大条目 / 预览行数);面板设置经 Config(volatile)持久化到 Profile
 *
 * 这些路由是平台 Remote 通道之外的**兼容/补充**:
 * - 读路径、按名搜索已优先走 `ctx.remote.workspaceFiles`;此处保留旧版 DSH 回退与
 *   「内容搜索」「写入」这两项平台尚未提供的能力;
 * - 自研路由不经过平台 Peer/授权,因此每条都要过 `guardRequest`(POST + JSON +
 *   回环/配置 origin)、`rejectRoot`(工作区白名单)与 `staysInsideRoot`(realpath 包含性)。
 */
import { lstat, open, readdir, readFile, realpath, stat, writeFile } from 'node:fs/promises'
import type { Dirent } from 'node:fs'
import { basename, dirname, join, normalize as normalizePath, sep } from 'node:path'
import type { Context } from 'cordis'
import z from '@deepseek-ai/schemastery'

/** 请求面(结构子集:URL/method/headers + 异步 body 迭代)。 */
export interface WsHttpRequest {
  url?: string
  method?: string
  headers: Record<string, string | string[] | undefined>
  [Symbol.asyncIterator](): AsyncIterator<string | Uint8Array>
}

/** 响应面(结构子集:status/header/body 写)。 */
export interface WsHttpResponse {
  statusCode: number
  writeHead(status: number, headers?: Record<string, string>): void
  end(body?: string | Uint8Array): void
}

/**
 * 本插件自建路由的请求门禁。
 *
 * 这些路由是 `ctx.webServer.register()` 注册的裸 HTTP handler:不经过平台的
 * Peer 身份、`remoteAccess` 授权与参数校验。为了让它们不被跨站请求利用,
 * 只接受同源 JSON 请求(见 2026-11 审计):
 * - `content-type` 必须是 `application/json`:跨站「简单请求」只能发
 *   text/plain、urlencoded、multipart,此类请求会在读取 body 前被 415 拒绝,
 *   等价于挡住 CSRF;
 * - `origin` 存在时必须是回环地址(Web GUI 默认只绑 127.0.0.1)。
 */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1', '0:0:0:0:0:0:0:1'])

/** 两个 origin 是否指向同一 host:port(忽略大小写与尾斜杠)。 */
export function sameOrigin(a: string, b: string): boolean {
  try {
    const left = new URL(a)
    const right = new URL(b)
    return left.protocol === right.protocol && left.host.toLowerCase() === right.host.toLowerCase()
  } catch {
    return false
  }
}

/** 读取单个 header(数组取第一个)。 */
export function headerValue(req: WsHttpRequest, name: string): string | undefined {
  const raw = req.headers[name] ?? req.headers[name.toLowerCase()]
  if (Array.isArray(raw)) return raw[0]
  return raw
}

/** 判断一个 Origin 的 host 是否为回环地址(不解析端口)。 */
export function isLoopbackOrigin(origin: string): boolean {
  try {
    const url = new URL(origin)
    return LOOPBACK_HOSTS.has(url.hostname.toLowerCase())
  } catch {
    return false
  }
}

/**
 * 校验一次自建路由请求的可信度。
 *
 * 判定顺序:
 * 1. 只接受 POST;
 * 2. `sec-fetch-site: cross-site` 一律拒绝(现代 Chromium 会带,旧客户端没有该头);
 * 3. `Origin` 是可解析的 URL 时,只信任两类:回环地址,或与
 *    `ctx.webServer.getOrigin()` 相同的配置 origin(局域网/自定义绑定的部署);
 *    `null`(Electron 从 `file://` 发起时会出现)与缺失视为「无法证明来源」,
 *    交给下一关。经反向代理/隧道访问、且公网 origin 与绑定 origin 不同的部署
 *    会被这一关拒绝——那类部署应当只暴露 `/api` Remote 通道,而不是本插件的
 *    旧 JSON 路由;
 * 4. `content-type` 必须是 JSON —— 跨站「简单请求」只能发 text/plain、
 *    urlencoded 或 multipart,因此这一关就是 CSRF 的实际拦截点。
 * @returns null 表示放行;否则返回拒绝状态与错误码。
 */
export function guardRequest(req: WsHttpRequest, trustedOrigin?: string | null): { status: number; error: string } | null {
  const method = (req.method ?? 'POST').toUpperCase()
  if (method !== 'POST') return { status: 405, error: 'method-not-allowed' }
  if (headerValue(req, 'sec-fetch-site') === 'cross-site') {
    return { status: 403, error: 'cross-site-not-allowed' }
  }
  const origin = headerValue(req, 'origin')
  if (origin !== undefined && origin !== '' && origin !== 'null' && !isLoopbackOrigin(origin)) {
    // 非回环部署(dsh-host-webserver 允许绑定具体网卡地址)下,页面自身的 origin
    // 就是配置里那个地址:只信任配置推出的 origin,不信任 Host 头(防 DNS rebinding)。
    if (trustedOrigin === undefined || trustedOrigin === null || !sameOrigin(origin, trustedOrigin)) {
      return { status: 403, error: 'origin-not-allowed' }
    }
  }
  const contentType = headerValue(req, 'content-type') ?? ''
  if (!/^application\/json\b/i.test(contentType.trim())) {
    return { status: 415, error: 'unsupported-media-type' }
  }
  return null
}

/** 宿主工作区注册表的结构子集(`ctx.workspaceRegistry`)。 */
interface WorkspaceRegistryLike {
  list(): ReadonlyArray<{ path: string }>
}

/**
 * 当前宿主登记的工作区根目录。
 * @returns 路径列表;宿主没有 workspace 注册表(非标准组合)时为 null。
 */
export function registeredWorkspaceRoots(ctx: { get(name: string): unknown }): string[] | null {
  const registry = ctx.get('workspaceRegistry') as WorkspaceRegistryLike | undefined
  if (registry === undefined || typeof registry.list !== 'function') return null
  try {
    return registry.list().map((workspace) => workspace.path)
  } catch {
    return []
  }
}

/**
 * 把候选根目录解析成可与白名单比较的绝对路径。
 *
 * `..`/`.` 与重复分隔符必须先折叠:否则 `/ws/../etc` 会以字符串前缀通过
 * `/ws` 的白名单,再交给文件系统解析成 `/etc`。
 * @returns 折叠后的绝对路径(文件系统根保留其分隔符);相对路径与空路径返回 null。
 */
export function resolveRootPath(root: string): string | null {
  if (typeof root !== 'string' || root.trim() === '') return null
  const candidate = root.trim()
  const absolute = candidate.startsWith('/') || /^[A-Za-z]:[\\/]/.test(candidate) || candidate.startsWith('\\\\')
  if (!absolute) return null
  const normalized = normalizePath(candidate)
  const trimmed = normalized.replace(/[\\/]+$/, '')
  if (trimmed === '') return sep
  if (/^[A-Za-z]:$/.test(trimmed)) return trimmed + sep
  return trimmed
}

/** `resolved` 是否等于 `base` 或位于其下(根目录自带分隔符)。 */
function isUnder(base: string, resolved: string): boolean {
  if (resolved === base) return true
  return base.endsWith(sep) ? resolved.startsWith(base) : resolved.startsWith(base + sep)
}

/**
 * 请求的根目录是否落在某个已登记工作区之内。
 *
 * 平台没有 workspace 注册表时返回 true(旧组合保持兼容,由调用方记录告警);
 * 有注册表时只允许登记目录及其子目录,避免自建路由被当成任意路径读写器。
 */
export function isRootAllowed(roots: readonly string[] | null, root: string): boolean {
  if (roots === null) return true
  const resolved = resolveRootPath(root)
  if (resolved === null) return false
  return roots.some((candidate) => {
    const base = resolveRootPath(candidate)
    return base !== null && isUnder(base, resolved)
  })
}

/** `resolved` 是否等于 `base` 或位于其下(两者都应已折叠)。 */
export function isUnderBase(base: string, resolved: string): boolean {
  return base !== '' && isUnder(base, resolved)
}

/** 向上找最近的已存在祖先,返回其真实路径;全部缺失返回 null。 */
async function realpathOfNearest(target: string): Promise<string | null> {
  let probe = target
  for (let depth = 0; depth < 64; depth++) {
    try {
      return await realpath(probe)
    } catch {
      const parent = dirname(probe)
      if (parent === probe) return null
      probe = parent
    }
  }
  return null
}

/**
 * 目标路径(真实路径)是否仍在根目录(真实路径)之内。
 *
 * 用于挡住符号链接逃逸:白名单只比较请求里的字符串根,`/ws/link -> /etc` 这种
 * 链接会把后续读写带到工作区之外,所以落地前再按 `realpath` 复核一次;
 * 目标尚不存在(新建文件)时用最近的已存在祖先判定。
 * @returns 通过为 true;根或目标无法解析时为 false(默认拒绝)。
 */
export async function staysInsideRoot(rootAbs: string, targetAbs: string): Promise<boolean> {
  // 根必须真实存在:工作区根是本插件承诺的边界,解析不出来就不放行。
  let realRoot: string
  try {
    realRoot = await realpath(rootAbs)
  } catch {
    return false
  }
  // 目标可以尚不存在(新建文件):用最近的已存在祖先判定符号链接走向。
  const realTarget = await realpathOfNearest(targetAbs)
  if (realTarget === null) return false
  return isUnderBase(realRoot, realTarget)
}

/** 写入前额外检查:目标是符号链接时拒绝(realpath 已解析,这里防替换竞态)。 */
export async function isSymlinkTarget(targetAbs: string): Promise<boolean> {
  try {
    const info = await lstat(targetAbs)
    return info.isSymbolicLink()
  } catch {
    return false
  }
}

/** 一行目录条目。 */
export interface WsEntry {
  name: string
  type: 'directory' | 'file'
  path: string
  rel: string
  size: number | null
}

/** cordis Context 增强:webServer 路由注册面(镜像 @deepseek-ai/dsh-host-webserver 的 WebRoute)。 */
declare module 'cordis' {
  interface Context {
    webServer: {
      register(route: { kind: 'exact' | 'prefix'; path: string; handler: (req: WsHttpRequest, res: WsHttpResponse) => void | Promise<void> }): () => void
    }
  }
}

const DEFAULT_IGNORED = ['.git', 'node_modules', '__pycache__', '.venv', 'venv', '.pytest_cache', '.ruff_cache', '.mypy_cache', 'dist', 'build', '.next', '.nuxt', 'coverage', '.idea', 'target']
// 运行期配置:客户端 POST /dsh-we/api/config 可实时调整(噪声目录 / 最大条目 / 预览行数)
/** @internal 运行期配置(供单元测试调整),不构成公开 API。 */
export const cfg = {
  ignore: [...DEFAULT_IGNORED],
  max: 400,
  peekMaxLines: 60,
}

const WHOLE_MAX_BYTES = 32 * 1024          // 「插入完整内容」上限
const WRITE_MAX_BYTES = 8 * 1024 * 1024    // 单次写入上限(自建路由,防滥用)
const SMALL_FILE_MAX = 4 * 1024 * 1024     // 整读阈值:小于它直接 split 行,行数精确
const PAGE_SCAN_CHUNK = 256 * 1024         // 大文件分页扫描的块大小
const TREE_MAX_DEPTH = 10                  // 目录树最大递归深度(支持深层级搜索)
const TREE_MAX_ENTRIES = 5000              // 目录树默认条目预算(支持大量文件搜索)
const MAX_CACHED_LINES = 2_000_000         // 行偏移缓存上限(超过则退化为无缓存扫描)
const LINE_CACHE_MAX_FILES = 64            // 行偏移缓存最多保留的文件数
const SEARCH_MAX_HITS = 100                // 内容搜索命中上限(超出置 truncated)
const SEARCH_MAX_FILES = 4000              // 内容搜索单次最多扫描文件数
const SEARCH_MAX_FILE_BYTES = 1024 * 1024  // 内容搜索跳过大于 1MB 的文件
const SEARCH_MAX_PER_FILE = 3              // 内容搜索单文件最多返回命中行
const SEARCH_SNIPPET_BEFORE = 40           // 命中行片段:匹配点前保留字符数
const SEARCH_SNIPPET_AFTER = 80            // 命中行片段:匹配点后保留字符数
const SEARCH_SNIPPET_MAX = 400             // 命中行片段总长上限
/** 内容搜索永远跳过的目录名(即使用户在树里关闭了噪声过滤,也不爬 node_modules 等)。 */
const SEARCH_ALWAYS_IGNORED = new Set(DEFAULT_IGNORED)

/** @internal 大文件行起始字节缓存(key=绝对路径),供单元测试断言,不构成公开 API。 */
export const lineIndexCache = new Map<string, { offsets: number[]; scannedBytes: number; size: number }>()

async function readJsonBody(req: WsHttpRequest): Promise<Record<string, unknown>> {
  let raw = ''
  for await (const chunk of req) raw += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf-8')
  try {
    const parsed = JSON.parse(raw) as unknown
    return parsed !== null && typeof parsed === 'object' ? parsed as Record<string, unknown> : {}
  } catch {
    return {}
  }
}

function writeJson(res: WsHttpResponse, value: unknown, status = 200): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' })
  res.end(JSON.stringify(value))
}

/** @internal 把「工作区根目录 + 相对路径」解析为绝对路径,并校验 rel 不含危险段。 */
export function resolveRel(root: string, rel: string): { abs: string } | { error: string } {
  if (root === '') return { error: 'missing-root' }
  if (rel !== '') {
    const segs = rel.split('/')
    if (segs.some((s) => s === '' || s === '.' || s === '..')) return { error: 'bad-rel' }
  }
  return { abs: rel === '' ? root : root.replace(/\/+$/, '') + '/' + rel }
}

/** @internal 列一个目录层级(目录优先、按名排序、噪声目录过滤、400 上限)。 */
export async function listDir(abs: string, baseRel: string): Promise<{ entries: WsEntry[]; truncated: boolean }> {
  const dirents = await readdir(abs, { withFileTypes: true })
  const out: WsEntry[] = []
  for (const d of dirents) {
    if (d.name === '.DS_Store') continue
    if (d.isDirectory() && cfg.ignore.includes(d.name)) continue
    const target = join(abs, d.name)
    let size: number | null = null
    if (d.isFile()) {
      try { size = (await stat(target)).size } catch { /* 忽略 stat 失败 */ }
    }
    out.push({ name: d.name, type: d.isDirectory() ? 'directory' : 'file', path: target, rel: baseRel === '' ? d.name : baseRel + '/' + d.name, size })
  }
  out.sort((a, b) => (a.type !== b.type ? (a.type === 'directory' ? -1 : 1) : a.name.localeCompare(b.name)))
  const truncated = out.length > cfg.max
  return { entries: truncated ? out.slice(0, cfg.max) : out, truncated }
}

/**
 * 按行读取 [offset, offset+limit) 一页内容。
 * 小文件(≤4MB)整读、行数精确;大文件块扫描定位行区间,行数未知(null)。
 */
/** @internal 按行读取一页内容。 */
export async function readLinesPage(abs: string, offset: number, limit: number): Promise<{ content: string; startLine: number; lineCount: number | null; hasMore: boolean }> {
  const info = await stat(abs)
  const size = info.size
  if (size <= SMALL_FILE_MAX) {
    const text = (await readFile(abs)).toString('utf-8')
    const lines = text.split('\n')
    if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
    const page = lines.slice(offset, offset + limit)
    return { content: page.join('\n'), startLine: offset, lineCount: lines.length, hasMore: offset + page.length < lines.length }
  }
  return pageScanLarge(abs, size, offset, limit)
}

/** @internal 大文件分页:增量缓存每行起始字节,翻页复用已扫描结果,避免每页从头重扫 O(n)。 */
export async function pageScanLarge(abs: string, size: number, offset: number, limit: number): Promise<{ content: string; startLine: number; lineCount: number | null; hasMore: boolean }> {
  const target = offset + limit
  const fh = await open(abs, 'r')
  try {
    // 目标行号超过缓存上限:退化为无缓存完整扫描(仍正确,但每页 O(n))
    if (target > MAX_CACHED_LINES) {
      let pos = 0
      let newlines = 0
      let startByte = offset === 0 ? 0 : -1
      let endByte = -1
      while (pos < size && endByte === -1) {
        const want = Math.min(PAGE_SCAN_CHUNK, size - pos)
        const chunk = Buffer.allocUnsafe(want)
        await fh.read(chunk, 0, want, pos)
        let idx = chunk.indexOf(0x0a)
        while (idx !== -1) {
          newlines++
          if (newlines === offset) startByte = pos + idx + 1
          if (newlines === target) { endByte = pos + idx + 1; break }
          idx = chunk.indexOf(0x0a, idx + 1)
        }
        pos += want
      }
      if (startByte === -1) startByte = size
      if (endByte === -1) endByte = size
      const len = endByte - startByte
      const buf = len > 0 ? Buffer.allocUnsafe(len) : Buffer.alloc(0)
      if (len > 0) await fh.read(buf, 0, len, startByte)
      return { content: buf.toString('utf-8').replace(/\n$/, ''), startLine: offset, lineCount: null, hasMore: endByte < size }
    }
    let cached = lineIndexCache.get(abs)
    if (!cached || cached.size !== size) {
      if (lineIndexCache.size >= LINE_CACHE_MAX_FILES) lineIndexCache.clear()
      cached = { offsets: [0], scannedBytes: 0, size }
      lineIndexCache.set(abs, cached)
    }
    while (cached.offsets.length <= target && cached.scannedBytes < size) {
      const pos = cached.scannedBytes
      const want = Math.min(PAGE_SCAN_CHUNK, size - pos)
      const chunk = Buffer.allocUnsafe(want)
      await fh.read(chunk, 0, want, pos)
      let idx = chunk.indexOf(0x0a)
      while (idx !== -1) {
        cached.offsets.push(pos + idx + 1)
        idx = chunk.indexOf(0x0a, idx + 1)
      }
      cached.scannedBytes = pos + want
    }
    const startByte = offset < cached.offsets.length ? cached.offsets[offset] : size
    const endByte = target < cached.offsets.length ? cached.offsets[target] : size
    const len = endByte - startByte
    const buf = len > 0 ? Buffer.allocUnsafe(len) : Buffer.alloc(0)
    if (len > 0) await fh.read(buf, 0, len, startByte)
    const fullyScanned = cached.scannedBytes >= size
    const lastOffset = cached.offsets[cached.offsets.length - 1]
    const lineCount = fullyScanned ? cached.offsets.length - (lastOffset === size ? 1 : 0) : null
    return { content: buf.toString('utf-8').replace(/\n$/, ''), startLine: offset, lineCount, hasMore: endByte < size }
  } finally {
    await fh.close()
  }
}

/** @internal 嗅探是否二进制(NUL 字节),只读前 8KB。 */
export async function sniffBinary(abs: string, size: number): Promise<boolean> {
  const probe = Buffer.alloc(Math.min(8192, size))
  if (probe.length === 0) return false
  const fh = await open(abs, 'r')
  try { await fh.read(probe, 0, probe.length, 0) } finally { await fh.close() }
  return probe.includes(0)
}

/** @internal 递归收集目录树节点(树根相对 rel 从 '' 开始;受深度/条目预算限制)。 */
export async function buildTreeNodes(
  abs: string, rel: string, depth: number, budget: { remaining: number },
  out: Array<{ name: string; type: 'directory' | 'file'; rel: string }>,
): Promise<void> {
  if (depth < 0 || budget.remaining <= 0) return
  const { entries } = await listDir(abs, rel)
  for (const e of entries) {
    if (budget.remaining <= 0) break
    out.push({ name: e.name, type: e.type, rel: e.rel })
    budget.remaining--
    if (e.type === 'directory') await buildTreeNodes(e.path, e.rel, depth - 1, budget, out)
  }
}

/** 内容搜索命中(片段窗口内的行文本;start/end 为匹配区间,相对 text)。 */
export interface SearchHit {
  rel: string
  name: string
  line: number
  text: string
  start: number
  end: number
}

/** 内容搜索结果。 */
export interface SearchResult {
  ok: boolean
  error?: string
  hits: SearchHit[]
  scanned: number
  truncated: boolean
}

/** 内容搜索可调上限(测试用;生产走默认常量)。 */
export interface SearchOptions {
  maxHits?: number
  maxFiles?: number
  maxFileBytes?: number
  maxPerFile?: number
}

/**
 * @internal 工作区内容搜索:逐行子串匹配(大小写不敏感)。
 *
 * 安全与性能边界:
 * - 路径经 resolveRel 约束在 root 内;噪声目录(DEFAULT_IGNORED ∪ cfg.ignore)不进入;
 * - 二进制(sniffBinary)与 >maxFileBytes 的文件跳过;
 * - 受 maxFiles / maxHits / maxPerFile 三重上限约束,超限置 truncated 并立即停止。
 */
export async function searchContent(root: string, query: string, opts: SearchOptions = {}): Promise<SearchResult> {
  const needle = query.trim().toLowerCase()
  if (needle === '') return { ok: true, hits: [], scanned: 0, truncated: false }
  const resolved = resolveRel(root, '')
  if ('error' in resolved) return { ok: false, error: resolved.error, hits: [], scanned: 0, truncated: false }
  const maxHits = Math.max(1, opts.maxHits ?? SEARCH_MAX_HITS)
  const maxFiles = Math.max(1, opts.maxFiles ?? SEARCH_MAX_FILES)
  const maxFileBytes = Math.max(1, opts.maxFileBytes ?? SEARCH_MAX_FILE_BYTES)
  const maxPerFile = Math.max(1, opts.maxPerFile ?? SEARCH_MAX_PER_FILE)

  const hits: SearchHit[] = []
  let scanned = 0
  let truncated = false

  const scanFile = async (abs: string, rel: string, name: string): Promise<void> => {
    if (truncated || hits.length >= maxHits) return
    try {
      const info = await stat(abs)
      if (!info.isFile() || info.size === 0 || info.size > maxFileBytes) return
      if (await sniffBinary(abs, info.size)) return
      const text = (await readFile(abs)).toString('utf-8')
      const lines = text.split('\n')
      const lowerLines = lines.map((l) => l.toLowerCase())
      let perFile = 0
      for (let i = 0; i < lines.length && perFile < maxPerFile; i++) {
        if (hits.length >= maxHits) { truncated = true; break }
        const start = lowerLines[i].indexOf(needle)
        if (start === -1) continue
        const end = start + needle.length
        const winStart = Math.max(0, start - SEARCH_SNIPPET_BEFORE)
        const rawWin = lines[i].slice(winStart, end + SEARCH_SNIPPET_AFTER)
        const snippet = rawWin.length > SEARCH_SNIPPET_MAX ? rawWin.slice(0, SEARCH_SNIPPET_MAX) : rawWin
        hits.push({
          rel, name, line: i + 1, text: snippet,
          start: start - winStart,
          end: Math.min(snippet.length, end - winStart),
        })
        perFile++
      }
    } catch { /* 读取失败的文件跳过(权限 / 竞态删除等) */ }
  }

  const walk = async (abs: string, rel: string): Promise<void> => {
    if (truncated || scanned >= maxFiles) return
    let dirents: Dirent<string>[]
    try { dirents = await readdir(abs, { withFileTypes: true }) } catch { return }
    for (const d of dirents) {
      if (truncated || scanned >= maxFiles) { truncated = true; return }
      const childAbs = join(abs, d.name)
      const childRel = rel === '' ? d.name : `${rel}/${d.name}`
      if (d.isDirectory()) {
        if (SEARCH_ALWAYS_IGNORED.has(d.name) || cfg.ignore.includes(d.name)) continue
        await walk(childAbs, childRel)
      } else if (d.isFile()) {
        scanned++
        await scanFile(childAbs, childRel, d.name)
      }
    }
  }

  await walk(resolved.abs, '')
  // 达到任一上限即视为可能截断(即使恰好无更多命中,也宁可如实提示)
  if (scanned >= maxFiles || hits.length >= maxHits) truncated = true
  return { ok: true, hits, scanned, truncated }
}

/**
 * 插件持久化配置(DSH 0.1.7+ settings 域)。
 *
 * 声明在 Host 入口上后,DSH 会把带 `.volatile()` 的字段投影为「可热编辑」表单:
 * - 持久化到当前 Profile 的组合配置(重启后依然生效);
 * - Web 设置页 / 插件管理器可直接编辑,无需重挂载插件;
 * - 客户端经 `configForms.get('workspace-explorer')` 读写同一份值。
 *
 * 字段集合必须与客户端 WsCfg(面板设置)一一对应,顺序即展示顺序。
 */
export const Config = z.object({
  hideNoise: z.boolean().default(true).volatile(),
  showSize: z.boolean().default(true).volatile(),
  refStyle: z.union(['relative', 'absolute']).default('relative').volatile(),
  peekLines: z.union([30, 60, 120]).default(60).volatile(),
  width: z.union([320, 384, 480]).default(384).volatile(),
})

/** 读取 volatile 配置句柄(或裸值)中的布尔值,失败返回 fallback。 */
function readBool(v: unknown, fallback: boolean): boolean {
  let raw = v
  if (typeof v === 'object' && v !== null && typeof (v as { get?: unknown }).get === 'function') {
    try { raw = (v as { get(): unknown }).get() } catch { raw = undefined }
  }
  return typeof raw === 'boolean' ? raw : fallback
}

/** 读取 volatile 配置句柄(或裸值)中的有限数字,失败返回 fallback。 */
function readNum(v: unknown, fallback: number): number {
  let raw = v
  if (typeof v === 'object' && v !== null && typeof (v as { get?: unknown }).get === 'function') {
    try { raw = (v as { get(): unknown }).get() } catch { raw = undefined }
  }
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback
}

export default {
  inject: ['webServer'],
  Config,
  apply(ctx: Context, config?: Record<string, unknown>) {
    // 从持久化配置读取宿主默认值(客户端就绪后仍会 POST /dsh-we/api/config 覆盖):
    // 重启后在页面连接前,列表/预览行为即与用户设置一致。
    if (config !== undefined && config !== null && typeof config === 'object') {
      cfg.ignore = readBool(config.hideNoise, true) ? [...DEFAULT_IGNORED] : []
      cfg.peekMaxLines = Math.min(500, Math.max(10, Math.floor(readNum(config.peekLines, 60))))
    }
    // 每条路由自带 disposer:插件重载(HMR / 补丁热更)时先摘掉旧路由,
    // 否则重复注册会以 `duplicate exact route` 让插件激活失败。
    for (const route of createRoutes(ctx)) ctx.effect(() => ctx.webServer.register(route))
  },
}

/** 一条自建 JSON 路由。 */
export interface WsRoute {
  kind: 'exact' | 'prefix'
  path: string
  handler: (req: WsHttpRequest, res: WsHttpResponse) => void | Promise<void>
}

/**
 * 构建本插件的全部 `/dsh-we/api/*` 路由。
 *
 * 每条路由都必须先过 `rejectRequest`(方法/Origin/content-type);带路径的路由
 * 还必须过 `rejectRoot`(工作区白名单)与 `staysInsideRoot`(符号链接逃逸)。
 * 拆成独立函数是为了让测试能遍历整张路由表,防止将来新增路由漏掉门禁。
 */
export function createRoutes(ctx: { get(name: string): unknown }): WsRoute[] {
    const trustedOrigin = (): string | null => {
      try {
        const webServer = ctx.get('webServer') as { getOrigin?(): string } | undefined
        return typeof webServer?.getOrigin === 'function' ? webServer.getOrigin() : null
      } catch {
        return null
      }
    }
    let warnedNoRegistry = false
    /** 请求门禁:方法 / Origin / content-type。 */
    const rejectRequest = (req: WsHttpRequest, res: WsHttpResponse): boolean => {
      const bad = guardRequest(req, trustedOrigin())
      if (bad === null) return false
      writeJson(res, { ok: false, error: bad.error }, bad.status)
      return true
    }
    /** 根目录门禁:只允许宿主已登记的工作区(及其子目录)。 */
    const rejectRoot = (res: WsHttpResponse, root: string): boolean => {
      const roots = registeredWorkspaceRoots(ctx)
      if (roots === null && !warnedNoRegistry) {
        warnedNoRegistry = true
        console.warn('[dsh-workspace-explorer] workspaceRegistry unavailable: legacy routes accept any root path')
      }
      if (isRootAllowed(roots, root)) return false
      writeJson(res, { ok: false, error: 'root-not-allowed' }, 403)
      return true
    }
    const routes: WsRoute[] = [
      {
        kind: 'exact',
        path: '/dsh-we/api/config',
        handler: async (req, res) => {
          if (rejectRequest(req, res)) return
          const body = await readJsonBody(req)
          if (Array.isArray(body.ignore)) cfg.ignore = body.ignore.map((s) => String(s)).filter((s) => s !== '')
          if (typeof body.max === 'number' && body.max >= 1 && body.max <= 2000) cfg.max = Math.floor(body.max)
          if (typeof body.peekMaxLines === 'number' && body.peekMaxLines >= 10 && body.peekMaxLines <= 500) cfg.peekMaxLines = Math.floor(body.peekMaxLines)
          return writeJson(res, { ok: true, ignore: cfg.ignore, max: cfg.max, peekMaxLines: cfg.peekMaxLines })
        },
      },
      {
        kind: 'exact',
        path: '/dsh-we/api/list',
        handler: async (req, res) => {
          if (rejectRequest(req, res)) return
          const body = await readJsonBody(req)
          const rel = String(body.rel ?? '')
          const rootArg = String(body.root ?? body.path ?? '')
          if (rejectRoot(res, rootArg)) return
          const resolved = resolveRel(rootArg, rel)
          if ('error' in resolved) return writeJson(res, { ok: false, error: resolved.error })
          const abs = resolved.abs
          if (!await staysInsideRoot(rootArg, abs)) return writeJson(res, { ok: false, error: 'path-escapes-root' }, 403)
          try {
            const { entries, truncated } = await listDir(abs, rel)
            return writeJson(res, { ok: true, path: abs, rel, entries, truncated })
          } catch (err) {
            return writeJson(res, { ok: false, error: err instanceof Error ? err.message : String(err) })
          }
        },
      },
      {
        kind: 'exact',
        path: '/dsh-we/api/peek',
        handler: async (req, res) => {
          if (rejectRequest(req, res)) return
          const body = await readJsonBody(req)
          if (rejectRoot(res, String(body.root ?? ''))) return
          const resolved = resolveRel(String(body.root ?? ''), String(body.rel ?? ''))
          if ('error' in resolved) return writeJson(res, { ok: false, error: resolved.error })
          const path = resolved.abs
          if (!await staysInsideRoot(String(body.root ?? ''), path)) return writeJson(res, { ok: false, error: 'path-escapes-root' }, 403)
          try {
            const info = await stat(path)
            const size = info.size
            const binary = await sniffBinary(path, size)
            if (binary) return writeJson(res, { ok: true, binary: true, size, lineCount: null, startLine: 0, content: '', hasMore: false })
            // whole:小文件(≤32KB)直接返回完整内容,供「插入内容」
            if (body.whole === true && size <= WHOLE_MAX_BYTES) {
              const lines = (await readFile(path)).toString('utf-8').split('\n')
              if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
              return writeJson(res, { ok: true, binary: false, size, lineCount: lines.length, startLine: 0, content: lines.join('\n'), hasMore: false })
            }
            const offset = Math.max(0, Math.floor(Number(body.offset) || 0))
            const limit = Math.min(2000, Math.max(1, Math.floor(Number(body.limit) || cfg.peekMaxLines)))
            const page = await readLinesPage(path, offset, limit)
            return writeJson(res, { ok: true, binary: false, size, ...page })
          } catch (err) {
            return writeJson(res, { ok: false, error: err instanceof Error ? err.message : String(err) })
          }
        },
      },
      {
        kind: 'exact',
        path: '/dsh-we/api/tree',
        handler: async (req, res) => {
          if (rejectRequest(req, res)) return
          const body = await readJsonBody(req)
          if (rejectRoot(res, String(body.root ?? ''))) return
          const resolved = resolveRel(String(body.root ?? ''), String(body.rel ?? ''))
          if ('error' in resolved) return writeJson(res, { ok: false, error: resolved.error })
          const path = resolved.abs
          if (!await staysInsideRoot(String(body.root ?? ''), path)) return writeJson(res, { ok: false, error: 'path-escapes-root' }, 403)
          const depth = Math.min(TREE_MAX_DEPTH, Math.max(1, Math.floor(Number(body.depth) || 3)))
          const maxEntries = Math.min(TREE_MAX_ENTRIES, Math.max(1, Math.floor(Number(body.maxEntries) || 200)))
          try {
            const name = basename(path.replace(/\/+$/, '')) || basename(path)
            const entries: Array<{ name: string; type: 'directory' | 'file'; rel: string }> = []
            const budget = { remaining: maxEntries }
            await buildTreeNodes(path, '', depth, budget, entries)
            return writeJson(res, { ok: true, name, entries, entryCount: entries.length, truncated: budget.remaining <= 0 })
          } catch (err) {
            return writeJson(res, { ok: false, error: err instanceof Error ? err.message : String(err) })
          }
        },
      },
      {
        kind: 'exact',
        path: '/dsh-we/api/search',
        handler: async (req, res) => {
          if (rejectRequest(req, res)) return
          const body = await readJsonBody(req)
          if (rejectRoot(res, String(body.root ?? ''))) return
          const result = await searchContent(String(body.root ?? ''), String(body.q ?? body.query ?? ''))
          return writeJson(res, result)
        },
      },
      {
        kind: 'exact',
        path: '/dsh-we/api/write',
        handler: async (req, res) => {
          if (rejectRequest(req, res)) return
          const body = await readJsonBody(req)
          if (rejectRoot(res, String(body.root ?? ''))) return
          const resolved = resolveRel(String(body.root ?? ''), String(body.rel ?? ''))
          if ('error' in resolved) return writeJson(res, { ok: false, error: resolved.error })
          const abs = resolved.abs
          if (!await staysInsideRoot(String(body.root ?? ''), abs)) return writeJson(res, { ok: false, error: 'path-escapes-root' }, 403)
          if (await isSymlinkTarget(abs)) return writeJson(res, { ok: false, error: 'symlink-target' }, 403)
          const content = typeof body.content === 'string' ? body.content : null
          if (content === null) return writeJson(res, { ok: false, error: 'missing-content' })
          if (Buffer.byteLength(content, 'utf-8') > WRITE_MAX_BYTES) {
            return writeJson(res, { ok: false, error: 'too-large' }, 413)
          }
          try {
            // change detection:对比当前文件大小与客户端传来的 expectedSize
            if (typeof body.expectedSize === 'number') {
              try {
                const info = await stat(abs)
                if (info.size !== body.expectedSize) {
                  return writeJson(res, { ok: false, error: 'file-changed', currentSize: info.size })
                }
              } catch { /* 文件不存在则允许写入(新建) */ }
            }
            await writeFile(abs, content, 'utf-8')
            const info = await stat(abs)
            return writeJson(res, { ok: true, size: info.size })
          } catch (err) {
            return writeJson(res, { ok: false, error: err instanceof Error ? err.message : String(err) })
          }
        },
      },
    ]
    return routes
}
