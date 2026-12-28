/**
 * dsh-workspace-explorer — Host 半区(一等 Typert Remote 服务)
 *
 * 0.14 起本插件不再注册任何 `/dsh-we/api/*` HTTP 路由:写入与内容搜索是
 * `workspaceExplorer` Remote 命名空间的两个方法,由平台 Gateway 负责
 * Peer 身份、授权、参数校验、取消与传输。
 *
 * - `write`          : 保存面板编辑的文本文件(原子替换、拒绝工作区外路径、
 *                      拒绝符号链接目标、8MB 上限、按 `expectedSize`/`expectedVersion`
 *                      检测外部改动);
 * - `contentSearch`  : 工作区内容搜索(平台打包 ripgrep,有界、可取消)。
 *
 * 关于校验:本包没有构建期 Typert 生成产物(生成器只支持 DSH 单仓
 * `tsconfig.host.json` + `packages/` 布局,见 ROADMAP 0.14 spike),因此网关走
 * **SRC 反射回退**:它只校验参数是 JSON 安全值,不校验业务类型。所以每个方法
 * **自己**做完整的入参校验——这正是原先 `guardRequest`/`rejectRoot`/
 * `staysInsideRoot` 那层守卫的替代品,也是安全边界。0.14.1 起校验是严格的:
 * 字段出现过就必须合法(路径非空/无 NUL/≤4096,查询 trim 后非空且 ≤200,
 * 上限为正整数且只能收紧),否则抛 `workspace-explorer/bad-request`,不再
 * 静默丢弃畸形字段。
 *
 * 路径安全仍然保留原先的三层:
 * 1. 根目录白名单:只允许宿主已登记的工作区、部署 workspace 根、或本次调用的
 *    Session cwd(取不到任何根即默认拒绝);
 * 2. `resolveRel`:拒绝 `..`/`.`/空段;
 * 3. `realpath` 包含性复核 + 符号链接目标拒绝。
 *
 * @module @deepseek-ai/dsh-workspace-explorer/host/remote
 */
import { lstat, realpath, stat } from 'node:fs/promises'
import { dirname, normalize as normalizePath, sep } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import type { SubprocessRuntime } from '@deepseek-ai/dsh-subprocess'
import { Remote, RemoteError, TypertRemoteService, principalOf } from '@deepseek-ai/dsh-typert-protocol'
import {
  SEARCH_MAX_FILE_BYTES, SEARCH_MAX_FILES, SEARCH_MAX_HITS, SEARCH_MAX_PER_FILE,
  searchContent, type ContentSearchResult, type SearchOptions,
} from './search'

/** 单次写入上限:超过即拒绝(原 `WRITE_MAX_BYTES`,防止一次调用把宿主内存/磁盘打满)。 */
export const WRITE_MAX_BYTES = 8 * 1024 * 1024

/** 路径类字段(根目录 / 相对路径)的字符数上限:病态输入在进入 fs 之前就被拒绝。 */
const PATH_MAX_CHARS = 4096

/** 查询串(trim 后)的字符数上限。 */
const QUERY_MAX_CHARS = 200

/** 额外忽略目录名的字符数上限。 */
const EXCLUDED_NAME_MAX_CHARS = 256

/** 额外忽略目录的最大条目数。 */
const EXCLUDED_MAX_ENTRIES = 100

/** Remote 命名空间 / Cordis 服务键。 */
export const EXPLORER_NAMESPACE = 'workspaceExplorer'

/** 本命名空间的失败码(与平台 `RemoteError` 的 details 映射合并声明)。 */
declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** 请求体字段缺失或类型不对(SRC 回退不校验业务类型,由方法自己兜底)。 */
    'workspace-explorer/bad-request': { readonly field?: string }
    /** 根目录不在宿主允许的工作区范围内。 */
    'workspace-explorer/root-not-allowed': { readonly root?: string }
    /** 相对路径含 `..` / `.` / 空段,或拼出的绝对路径越出根目录。 */
    'workspace-explorer/path-escapes-root': { readonly path?: string }
    /** 写入目标本身是符号链接(拒绝写穿到链接指向的文件)。 */
    'workspace-explorer/symlink-target': { readonly path?: string }
    /** 内容超过单次写入上限。 */
    'workspace-explorer/too-large': { readonly size: number; readonly limit: number }
    /** 文件在打开后、保存前被外部改动。 */
    'workspace-explorer/file-changed': { readonly currentSize?: number; readonly currentVersion?: string }
    /** 宿主没有可用的子进程服务,内容搜索不可用。 */
    'workspace-explorer/search-unavailable': {}
    /** 内容搜索无法启动或进程异常退出。 */
    'workspace-explorer/search-failed': { readonly reason?: string }
    /** 原子写入失败(权限 / 磁盘等)。 */
    'workspace-explorer/write-failed': { readonly reason?: string }
    /** 宿主没有挂载 `dsh-workspace-changes`,或该事件对应的摘要已随 Session 释放。 */
    'workspace-explorer/changes-unavailable': { readonly seq?: number }
    /**
     * 非 owner 调用方携带 wire `sessionId` 访问会话作用域能力。
     *
     * 平台 `RemoteInvocation` 只暴露连接级 Peer 与 `principal`,不暴露调用方
     * 当前聊天 Session;因此非 owner 调用方无法被服务端绑定到其声称的会话,
     * 一律拒绝而不是信任入参(M12)。
     */
    'workspace-explorer/session-not-bound': { readonly sessionId?: string }
  }
}

/** 写入请求(客户端 → Host)。 */
export interface WriteRequest {
  /** 面板当前根目录(绝对路径);必须是允许的工作区之一。 */
  root: string
  /** 相对根目录的路径;不得含 `..` / `.` / 空段。 */
  rel: string
  /** 完整的新内容。 */
  content: string
  /** 打开文件时的大小:与磁盘不一致则拒绝保存。 */
  expectedSize?: number
  /** 可选的新鲜度标记(本服务用 `size:mtime` 计算)。 */
  expectedVersion?: string
  /** 当前 Session id:用于把该 Session 的 cwd 加入允许根目录。 */
  sessionId?: string
}

/** 写入成功的结果。 */
export interface WriteResult {
  /** 写入后的字节数。 */
  size: number
  /** 写入后的新鲜度标记(`<size>:<mtimeMs>`)。 */
  version: string
  /** 落地后的绝对路径。 */
  path: string
}

/** 内容搜索请求(客户端 → Host)。 */
export interface ContentSearchRequest {
  /** 面板当前根目录(绝对路径)。 */
  root: string
  /** 查询串(大小写不敏感的子串);trim 后非空、≤ 200 字符。 */
  query: string
  /** 额外跳过的目录名(面板「隐藏噪声目录」开关);最多 100 项、每项 ≤ 256 字符。 */
  ignore?: readonly string[]
  /** 单次最多返回的命中行;只能收紧,超过服务端上限会被钳到 `SEARCH_MAX_HITS`。 */
  maxHits?: number
  /** 单次最多扫描的文件数;达到即终止 rg 并置 `truncated`,上限 `SEARCH_MAX_FILES`。 */
  maxFiles?: number
  /** 跳过大于该字节数的文件;上限 `SEARCH_MAX_FILE_BYTES`。 */
  maxFileBytes?: number
  /** 单文件最多返回的命中行;上限 `SEARCH_MAX_PER_FILE`。 */
  maxPerFile?: number
  /** 当前 Session id:用于把该 Session 的 cwd 加入允许根目录。 */
  sessionId?: string
}

/**
 * 宿主工作区注册表的结构子集(`ctx.workspaceRegistry`,DSH 0.4+)。
 *
 * 0.4 起 `Workspace.path` 不再存在:工作区拥有一个环境,默认环境的主目录才是
 * 它的目录,由 `environments.mainDirectory(workspace.defaultEnvironmentId)` 读出
 * (见升级指南 workspace-environment)。
 */
export interface WorkspaceRegistryLike {
  list(): ReadonlyArray<{ readonly defaultEnvironmentId: string }>
  readonly environments: {
    mainDirectory(id: string): string
  }
}

/** `workspaceChanges.summary()` 里的一行(结构子集,只保留客户端需要的字段)。 */
export interface WorkspaceChangedFileLike {
  readonly path: string
  readonly display: string
  readonly added: number
  readonly deleted: number
  readonly binary?: boolean
  readonly oversized?: boolean
}

/** `workspaceChanges.summary()` 的返回值(结构子集)。 */
export interface WorkspaceChangesSummaryLike {
  readonly turn: number
  readonly files: readonly WorkspaceChangedFileLike[]
  readonly total: number
  readonly added: number
  readonly deleted: number
}

/**
 * 平台 `@deepseek-ai/dsh-workspace-changes` 提供的 Host 服务(`ctx.workspaceChanges`)。
 *
 * 摘要与逐文件对比只在 Session 存活期间可读;本地没有该服务(组合未挂载)时
 * 面板的「本轮改动」分组保持隐藏。
 */
export interface WorkspaceChangesLike {
  summary(sessionId: string, seq: number): WorkspaceChangesSummaryLike | undefined
}

/** 一条改动摘要请求(客户端 → Host)。 */
export interface ChangesSummaryRequest {
  /** 摘要所属 Session。 */
  sessionId: string
  /** `workspace/changes` 事件的 seq(非负安全整数)。 */
  seq: number
}

/** 改动摘要结果(只带客户端渲染需要的字段)。 */
export interface ChangesSummaryResult {
  turn: number
  files: WorkspaceChangedFileLike[]
  total: number
  added: number
  deleted: number
}

/** 沙箱策略的结构子集(`ctx.sandboxPolicy`):部署级 workspace 根。 */
export interface SandboxPolicyLike {
  readonly workspaceRoot: string
}

/** 会话表的结构子集(`ctx.sessions`):取 Session 的 cwd。 */
export interface SessionsLike {
  get(id: string): { readonly header?: { readonly cwd?: string } } | undefined
}

/** 一次写入用到的宿主管线(测试可注入替身)。 */
export interface WriteHooks {
  /** 允许的根目录;`null` 表示宿主没有任何可信根目录 → 默认拒绝。 */
  roots: readonly string[] | null
  /**
   * 测试接缝:在首次校验 / 冲突检测之后、原子写入之前的最终复核之前调用。
   *
   * 只有单元测试会传入它来把「父目录被换成符号链接」的竞态固定在这个窗口;
   * 它不是 Remote wire 字段,也不会从请求里读取。
   */
  beforeWrite?: (abs: string) => void | Promise<void>
}

/** 把路径折叠成可与白名单比较的绝对路径(折叠 `..`/`.`/重复分隔符)。 */
export function resolveRootPath(root: string): string | null {
  if (typeof root !== 'string' || root.trim() === '') return null
  const candidate = root.trim()
  const absolute = candidate.startsWith('/') || /^[A-Za-z]:[\\/]/u.test(candidate) || candidate.startsWith('\\\\')
  if (!absolute) return null
  const normalized = normalizePath(candidate)
  const trimmed = normalized.replace(/[\\/]+$/u, '')
  if (trimmed === '') return sep
  if (/^[A-Za-z]:$/u.test(trimmed)) return trimmed + sep
  return trimmed
}

/** `resolved` 是否等于 `base` 或位于其下(根目录自带分隔符)。 */
function isUnder(base: string, resolved: string): boolean {
  if (resolved === base) return true
  return base.endsWith(sep) ? resolved.startsWith(base) : resolved.startsWith(base + sep)
}

/** `resolved` 是否等于 `base` 或位于其下(两者都应已折叠)。 */
export function isUnderBase(base: string, resolved: string): boolean {
  return base !== '' && isUnder(base, resolved)
}

/**
 * 路径对比用的规范形式:Unicode NFC 归一化(避免同一名字的 NFD/NFC 两种写法
 * 在 macOS 上被当成两条不同路径),Windows 上再折叠大小写。
 *
 * @param path - 已由 `realpath` 解析过的真实路径。
 * @param caseInsensitive - 是否忽略大小写;默认 Windows 忽略、其它平台区分。
 */
export function canonicalPathForCompare(
  path: string,
  caseInsensitive: boolean = process.platform === 'win32',
): string {
  const normalized = path.normalize('NFC')
  return caseInsensitive ? normalized.toLowerCase() : normalized
}

/**
 * 真实路径包含性判定(对比前先做 NFC / 平台大小写归一化)。
 *
 * @param base - 允许根的真实路径。
 * @param resolved - 目标(或请求根)的真实路径。
 * @param caseInsensitive - 是否忽略大小写;默认按平台。
 */
export function isUnderRealPath(
  base: string,
  resolved: string,
  caseInsensitive: boolean = process.platform === 'win32',
): boolean {
  return isUnder(canonicalPathForCompare(base, caseInsensitive), canonicalPathForCompare(resolved, caseInsensitive))
}

/**
 * 请求的根目录是否落在允许列表之内。
 * @param roots - 允许的根目录;`null` 表示宿主无法给出可信根目录。
 * @returns 只有 `roots` 非空且 `root` 位于其中才为 true(默认拒绝)。
 */
export function isRootAllowed(roots: readonly string[] | null, root: string): boolean {
  if (roots === null || roots.length === 0) return false
  const resolved = resolveRootPath(root)
  if (resolved === null) return false
  return roots.some((candidate) => {
    const base = resolveRootPath(candidate)
    return base !== null && isUnder(base, resolved)
  })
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
 */
export async function staysInsideRoot(rootAbs: string, targetAbs: string): Promise<boolean> {
  let realRoot: string
  try {
    realRoot = await realpath(rootAbs)
  } catch {
    return false
  }
  const realTarget = await realpathOfNearest(targetAbs)
  if (realTarget === null) return false
  return isUnderRealPath(realRoot, realTarget)
}

/**
 * 命中的允许根 + 双方真实路径。只有真实路径复核也通过时才会返回。
 */
export interface AllowedRealRoot {
  /** 请求的根(词法规范化后)。 */
  readonly requested: string
  /** 命中的允许根(词法规范化后)。 */
  readonly allowedRoot: string
  /** 允许根的真实路径。 */
  readonly realRoot: string
  /** 请求根的真实路径。 */
  readonly realRequested: string
}

/**
 * 解析请求根命中的允许根,并用 **允许根的真实路径** 做二次包含性判定。
 *
 * 这是符号链接逃逸的修复点:旧实现只做词法白名单比较,然后在
 * `staysInsideRoot(请求 root, 目标)` 里以「请求 root 的真实路径」为锚点,
 * 于是 `registered/link -> /tmp/out` 这种请求根会因为 realRoot 与 realTarget
 * 都变成 `/tmp/out` 而被判为「在根内」。这里改成:
 * 1. 词法上仍要求请求根落在某个允许根之下;
 * 2. 对 **允许根** 与 **请求根** 都取 realpath;
 * 3. 请求根的真实路径必须仍落在允许根的真实路径之下(多重软链由 realpath 解析,
 *    NFC / Windows 大小写归一化后比较)。
 *
 * @param roots - 允许根目录;`null`/空列表默认拒绝。
 * @param root - 请求的根目录(绝对路径)。
 * @returns 命中信息;词法或真实路径任一不满足时返回 `null`。
 */
export async function resolveAllowedRealRoot(
  roots: readonly string[] | null,
  root: string,
): Promise<AllowedRealRoot | null> {
  if (roots === null || roots.length === 0) return null
  const requested = resolveRootPath(root)
  if (requested === null) return null
  for (const candidate of roots) {
    const base = resolveRootPath(candidate)
    if (base === null || !isUnder(base, requested)) continue
    let realBase: string
    let realRequested: string
    try {
      realBase = await realpath(base)
      realRequested = await realpath(requested)
    } catch {
      // 允许根或请求根不存在/不可解析:无法证明包含关系,跳过而不是放行。
      continue
    }
    if (!isUnderRealPath(realBase, realRequested)) continue
    return { requested, allowedRoot: base, realRoot: realBase, realRequested }
  }
  return null
}

/**
 * 目标(真实路径)是否仍在 **允许根的真实路径** 之内。
 *
 * 与 {@link staysInsideRoot} 的区别是锚点来自白名单根的真实路径,而不是请求
 * 根的真实路径——后者本身可能是指向工作区外的符号链接(M5)。
 *
 * @param realRoot - 允许根的 realpath 结果。
 * @param targetAbs - 待写入/搜索的目标绝对路径(可以尚不存在)。
 */
export async function staysInsideRealRoot(realRoot: string, targetAbs: string): Promise<boolean> {
  const realTarget = await realpathOfNearest(targetAbs)
  if (realTarget === null) return false
  return isUnderRealPath(realRoot, realTarget)
}

/** 拒绝符号链接目标(realpath 已解析,这里防「检查后被替换成链接」的竞态)。 */
export async function isSymlinkTarget(targetAbs: string): Promise<boolean> {
  try {
    const info = await lstat(targetAbs)
    return info.isSymbolicLink()
  } catch {
    return false
  }
}

/** `.git` 目录名(比较前折叠大小写与 Windows 的尾随点/空格别名)。 */
const GIT_DIR_NAME = '.git'

/**
 * 单个路径段是否是 `.git` 的等价写法。
 *
 * - 大小写不敏感:`.GIT` / `.Git` 也拒绝(即使在大小写敏感的 POSIX 上,多拒
 *   一个不会误伤正常源码,却能避免「换平台/换文件系统后变成 `.git`」);
 * - Windows 会去掉段尾的点与空格:`.git.` / `.git ` 同样指向 `.git`;
 * - Unicode NFC 归一化,避免分解形式绕过。
 */
function isGitSegment(segment: string): boolean {
  const folded = segment.normalize('NFC').replace(/[. ]+$/u, '').toLowerCase()
  return folded === GIT_DIR_NAME
}

/**
 * 绝对或相对路径是否含任一 `.git` 等价段(同时按 `/` 与 `\` 切分)。
 * @param path - 已解析或待解析的路径字符串。
 * @returns 命中 `.git` 段时为 true。
 */
export function hasGitSegment(path: string): boolean {
  return path.split(/[\\/]+/u).some((segment) => isGitSegment(segment))
}

/** 最终写入前对父目录与目标的复核结果。 */
export type WriteTargetCheck = 'ok' | 'parent-escapes' | 'symlink-target' | 'protected-path'

/**
 * 原子写前的再复核:父目录的 realpath 与目标都必须仍落在允许根的真实路径内。
 *
 * 首次 `staysInsideRealRoot` / `isSymlinkTarget` 与 `writeFileAtomic` 之间存在
 * 一个可被并发替换父目录的窗口;在真正落盘前立刻重查:
 * - 目标当前是符号链接 → `symlink-target`(拒绝写穿 / 拒绝替换链接);
 * - 父目录(或尚不存在的父目录的最近已存在祖先)realpath 越界 → `parent-escapes`;
 * - 目标已存在时其 realpath 也必须仍在根内;
 * - 解析后的真实目标含 `.git` 段(例如工作区里 `alias -> .git` 的符号链接)
 *   → `protected-path`,堵住绕过词法 `.git` 检查的路径。
 *
 * 注意:Node 的 `fs` 没有 `openat`/目录 fd 绑定路径的便携 API,最终复核之后到
 * `writeFileAtomic` 的 `rename` 之间仍是理论上的极窄窗口;这层复核把「检查→写入」
 * 从一次校验收紧到紧邻落盘前的再校验,并把可稳定复现的替换窗口关掉。
 *
 * @param realRoot - 允许根的真实路径(锚点)。
 * @param targetAbs - 待写入的绝对路径。
 */
export async function checkWriteTarget(realRoot: string, targetAbs: string): Promise<WriteTargetCheck> {
  if (await isSymlinkTarget(targetAbs)) return 'symlink-target'
  const realTarget = await realpathOfNearest(targetAbs)
  if (realTarget === null || !isUnderRealPath(realRoot, realTarget)) return 'parent-escapes'
  if (hasGitSegment(realTarget)) return 'protected-path'
  // 空 rel 指向根目录自身:不是写穿父目录(随后 writeFileAtomic 会因目标是目录失败,
  // 保留既有 write-failed 行为),不应被误判为「父目录越界」。
  if (canonicalPathForCompare(realTarget) === canonicalPathForCompare(realRoot)) return 'ok'
  const realParent = await realpathOfNearest(dirname(targetAbs))
  if (realParent === null || !isUnderRealPath(realRoot, realParent)) return 'parent-escapes'
  return 'ok'
}

/**
 * 把「根目录 + 相对路径」解析为绝对路径,并校验 rel 不含危险段。
 * @returns 绝对路径或错误码(与旧实现一致)。
 */
export function resolveRel(root: string, rel: string): { abs: string } | { error: string } {
  if (root === '') return { error: 'missing-root' }
  if (rel !== '') {
    // Windows 下 `\` 是分隔符;旧实现只按 `/` 切段,`.git\config` 会绕过
    // `.git` 保护,因此统一拒绝任何含反斜杠的 rel(跨平台语义一致)。
    if (rel.includes('\\')) return { error: 'bad-rel' }
    const segs = rel.split('/')
    if (segs.some((s) => s === '' || s === '.' || s === '..')) return { error: 'bad-rel' }
    // `.git/**` 可被后续 git 操作当作执行点(config / hooks);拒绝等价大小写、
    // 尾随点/空格与嵌套形式。
    if (segs.some(isGitSegment)) return { error: 'protected-path' }
  }
  return { abs: rel === '' ? root : root.replace(/\/+$/u, '') + '/' + rel }
}

/** 文件的新鲜度标记:大小 + mtime(不解析、只做相等比较)。 */
export function versionOf(info: { size: number; mtimeMs: number }): string {
  return `${String(info.size)}:${String(Math.trunc(info.mtimeMs))}`
}

/**
 * 平台 `workspaceFiles` 的 freshness token —— 客户端把平台读到的 `version`
 * 原样当 `expectedVersion` 发回来时,必须用同一格式才比得中。
 *
 * 平台把它定义成 opaque token(客户端不解析),格式由
 * `@deepseek-ai/dsh-util-file-operations` 的 `versionOf` 生成:
 * `${dev}:${ino}:${size}:${mtimeNs}:${ctimeNs}`(BigIntStats)。这里只做
 * **兼容读取**:本服务自己的 token 仍是 {@link versionOf},新 token 由本服务
 * 自己的写入返回,不依赖平台格式。
 *
 * @param abs - 绝对路径。
 * @returns 平台格式的 token;文件不可 stat 时为 `null`(由调用方按不匹配处理)。
 */
async function platformVersionOf(abs: string): Promise<string | null> {
  try {
    const info = await stat(abs, { bigint: true })
    return `${String(info.dev)}:${String(info.ino)}:${String(info.size)}:${String(info.mtimeNs)}:${String(info.ctimeNs)}`
  } catch {
    return null
  }
}

/**
 * 判断请求里的 `expectedVersion` 是否仍描述磁盘上的这份文件。
 *
 * 两种 token 都接受:本服务的 `size:mtimeMs`,以及客户端从平台读接口带回来的
 * `dev:ino:size:mtimeNs:ctimeNs`。后者是为了让编辑器的冲突检测在 0.3 平台
 * 上仍然生效(平台自 0.3 起把 `version` 定义成 opaque token,0.2 客户端直接
 * 透传)。
 *
 * @param abs - 目标绝对路径。
 * @param previous - 写入前的 stat(文件已存在)。
 * @param expected - 请求携带的 token。
 * @returns 是否匹配。
 */
async function freshnessMatches(
  abs: string,
  previous: { size: number; mtimeMs: number },
  expected: string,
): Promise<boolean> {
  if (versionOf(previous) === expected) return true
  const platform = await platformVersionOf(abs)
  return platform !== null && platform === expected
}

/** 构造 `bad-request` 错误(字段名可选,便于客户端定位)。 */
function badRequest(message: string, field?: string): RemoteError {
  return new RemoteError('workspace-explorer/bad-request', message, field === undefined ? {} : { field })
}

/** 校验请求体是非 null、非数组的对象。 */
function requestRecord(raw: unknown, label: string): Record<string, unknown> {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw badRequest(`${label} requires a request object`)
  }
  return raw as Record<string, unknown>
}

/** 必填路径字段:非空、不含 NUL、长度有界。包含性/符号链接属于安全层,不在这里判断。 */
function requiredPath(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw badRequest(`${field} must be a non-empty string`, field)
  if (value.includes('\0')) throw badRequest(`${field} must not contain NUL`, field)
  if (value.length > PATH_MAX_CHARS) throw badRequest(`${field} must be at most ${String(PATH_MAX_CHARS)} characters`, field)
  return value
}

/** 可选字符串字段:出现过就必须是字符串(不再静默丢弃类型错误)。 */
function optionalStringField(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string') throw badRequest(`${field} must be a string`, field)
  return value
}

/** 可选非负整数字段:出现过就必须是有限非负整数。 */
function optionalCount(value: unknown, field: string): number | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw badRequest(`${field} must be a finite non-negative integer`, field)
  }
  return value
}

/** 可选上限字段:必须是正整数,并按服务端上限收窄(请求只能收紧,不能放宽)。 */
function optionalLimit(value: unknown, field: string, cap: number): number | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw badRequest(`${field} must be a finite positive integer`, field)
  }
  return Math.min(value, cap)
}

/** 额外忽略目录名列表:非空字符串数组,单项长度与条目总数都有界。 */
function optionalExcludedNames(value: unknown, field: string): string[] | undefined {
  if (value === undefined) return undefined
  if (!Array.isArray(value)) throw badRequest(`${field} must be an array of directory names`, field)
  if (value.length > EXCLUDED_MAX_ENTRIES) {
    throw badRequest(`${field} must contain at most ${String(EXCLUDED_MAX_ENTRIES)} entries`, field)
  }
  return value.map((entry, index) => {
    if (typeof entry !== 'string' || entry.trim() === '') throw badRequest(`${field}[${String(index)}] must be a non-empty string`, field)
    if (entry.includes('\0')) throw badRequest(`${field}[${String(index)}] must not contain NUL`, field)
    if (entry.length > EXCLUDED_NAME_MAX_CHARS) {
      throw badRequest(`${field}[${String(index)}] must be at most ${String(EXCLUDED_NAME_MAX_CHARS)} characters`, field)
    }
    return entry
  })
}

/**
 * 校验一次写入请求的字段形状(SRC 回退不做类型校验,这里是唯一兜底)。
 *
 * 在碰文件系统之前拒绝:非对象请求、空/NUL/超长路径、非字符串内容、超 8MB
 * 内容、非法 `expectedSize`/`expectedVersion`/`sessionId`。失败都带
 * `workspace-explorer/bad-request`;体积超限沿用既有 `workspace-explorer/too-large`。
 *
 * @throws RemoteError(`workspace-explorer/bad-request` | `workspace-explorer/too-large`) 字段缺失、类型不对或超出上限。
 */
export function parseWriteRequest(raw: unknown): WriteRequest {
  const value = requestRecord(raw, 'write')
  const root = requiredPath(value.root, 'write.root')
  const rel = requiredPath(value.rel, 'write.rel')
  if (typeof value.content !== 'string') throw badRequest('write.content must be a string', 'write.content')
  const content = value.content
  const size = Buffer.byteLength(content, 'utf-8')
  if (size > WRITE_MAX_BYTES) {
    throw new RemoteError('workspace-explorer/too-large', `content is ${String(size)} bytes; the cap is ${String(WRITE_MAX_BYTES)}`, { size, limit: WRITE_MAX_BYTES })
  }
  const expectedSize = optionalCount(value.expectedSize, 'write.expectedSize')
  const expectedVersion = optionalStringField(value.expectedVersion, 'write.expectedVersion')
  const sessionId = optionalStringField(value.sessionId, 'write.sessionId')
  return {
    root, rel, content,
    ...(expectedSize === undefined ? {} : { expectedSize }),
    ...(expectedVersion === undefined ? {} : { expectedVersion }),
    ...(sessionId === undefined ? {} : { sessionId }),
  }
}

/**
 * 校验一次内容搜索请求的字段形状:非空查询(trim 后 ≤ 200 字符)、有界忽略
 * 目录名、可调上限(只能收紧到服务端上限)。未给出的上限保持默认值。
 *
 * @throws RemoteError(`workspace-explorer/bad-request`) 字段缺失、类型不对或超出上限。
 */
export function parseContentSearchRequest(raw: unknown): ContentSearchRequest {
  const value = requestRecord(raw, 'contentSearch')
  const root = requiredPath(value.root, 'contentSearch.root')
  if (typeof value.query !== 'string') throw badRequest('contentSearch.query must be a string', 'contentSearch.query')
  const query = value.query.trim()
  if (query === '') throw badRequest('contentSearch.query must not be blank', 'contentSearch.query')
  if (query.length > QUERY_MAX_CHARS) {
    throw badRequest(`contentSearch.query must be at most ${String(QUERY_MAX_CHARS)} characters`, 'contentSearch.query')
  }
  const ignore = optionalExcludedNames(value.ignore, 'contentSearch.ignore')
  const maxHits = optionalLimit(value.maxHits, 'contentSearch.maxHits', SEARCH_MAX_HITS)
  const maxFiles = optionalLimit(value.maxFiles, 'contentSearch.maxFiles', SEARCH_MAX_FILES)
  const maxFileBytes = optionalLimit(value.maxFileBytes, 'contentSearch.maxFileBytes', SEARCH_MAX_FILE_BYTES)
  const maxPerFile = optionalLimit(value.maxPerFile, 'contentSearch.maxPerFile', SEARCH_MAX_PER_FILE)
  const sessionId = optionalStringField(value.sessionId, 'contentSearch.sessionId')
  return {
    root, query,
    ...(ignore === undefined ? {} : { ignore }),
    ...(maxHits === undefined ? {} : { maxHits }),
    ...(maxFiles === undefined ? {} : { maxFiles }),
    ...(maxFileBytes === undefined ? {} : { maxFileBytes }),
    ...(maxPerFile === undefined ? {} : { maxPerFile }),
    ...(sessionId === undefined ? {} : { sessionId }),
  }
}

/**
 * 校验一次改动摘要请求:Session id 非空、seq 是非负安全整数。
 *
 * @throws RemoteError(`workspace-explorer/bad-request`) 字段缺失或类型不对。
 */
export function parseChangesSummaryRequest(raw: unknown): ChangesSummaryRequest {
  const value = requestRecord(raw, 'changesSummary')
  const sessionId = requiredPath(value.sessionId, 'changesSummary.sessionId')
  const seq = value.seq
  if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0) {
    throw badRequest('changesSummary.seq must be a finite non-negative integer', 'changesSummary.seq')
  }
  return { sessionId, seq }
}

/** 摘要里单行行数的有界读取(非负安全整数,其余归 0)。 */
function sanitizedCount(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0
}

/** 单次摘要最多返回的文件行数(与平台 `maxFiles` 默认值对齐)。 */
export const CHANGES_MAX_FILES = 500

/** 路径类字段的字符数上限(与远程入口的 PATH_MAX_CHARS 一致)。 */
function sanitizedPath(value: unknown): string | null {
  if (typeof value !== 'string' || value === '' || value.length > PATH_MAX_CHARS || value.includes('\0')) return null
  return value
}

/**
 * 把 Host 摘要裁剪成客户端需要的字段(逐项校验,跳过畸形行,行数有界)。
 *
 * 摘要本身来自可信的 Host 服务,但跨 Remote 传输后的形状仍按“只信自己校验
 * 过的数据”处理:非字符串路径、非数字行数都不会流到界面里。
 */
export function sanitizeChangesSummary(
  summary: WorkspaceChangesSummaryLike | undefined,
  maxFiles = CHANGES_MAX_FILES,
): ChangesSummaryResult | null {
  if (summary === undefined || summary === null || typeof summary !== 'object') return null
  const source = Array.isArray(summary.files) ? summary.files : []
  const files: WorkspaceChangedFileLike[] = []
  const limit = Math.max(0, Math.min(Math.trunc(maxFiles), CHANGES_MAX_FILES))
  for (const file of source) {
    if (files.length >= limit) break
    if (file === null || typeof file !== 'object') continue
    const path = sanitizedPath(file.path)
    if (path === null) continue
    const display = sanitizedPath(file.display) ?? path
    files.push({
      path,
      display,
      added: sanitizedCount(file.added),
      deleted: sanitizedCount(file.deleted),
      ...file.binary === true ? { binary: true } : {},
      ...file.oversized === true ? { oversized: true } : {},
    })
  }
  const turn = sanitizedCount(summary.turn)
  return {
    turn: turn >= 1 ? turn : 1,
    files,
    total: sanitizedCount(summary.total) || files.length,
    added: sanitizedCount(summary.added),
    deleted: sanitizedCount(summary.deleted),
  }
}

/**
 * 写入一个工作区文件(纯函数,便于单元测试)。
 *
 * 顺序:根白名单 → `resolveRel` → realpath 包含性 → 符号链接目标 → 体积上限
 * → 冲突检测 → 原子替换。任何一步失败都抛 `RemoteError`,不落半份内容。
 *
 * @param request - 已通过 {@link parseWriteRequest} 的请求。
 * @param hooks - 允许根目录。
 * @returns 写入后的大小、版本与绝对路径。
 */
export async function writeWorkspaceFile(request: WriteRequest, hooks: WriteHooks): Promise<WriteResult> {
  // 白名单 + realpath 双重复核:请求根本身是符号链接时,必须仍然落在
  // **允许根的真实路径** 之内,否则读写会被带到工作区外(M5)。
  const allowed = await resolveAllowedRealRoot(hooks.roots, request.root)
  if (allowed === null) {
    throw new RemoteError('workspace-explorer/root-not-allowed', `write root is not an allowed workspace: ${request.root}`, { root: request.root })
  }
  // `.git` 保护覆盖请求根(例如 root=/ws/.git)与完整目标路径;不只看 rel,
  // 否则把 root 指到 `.git` 再写 `config` 就绕过了。
  if (hasGitSegment(allowed.requested)) {
    throw new RemoteError('workspace-explorer/path-escapes-root', 'writing inside .git is not allowed', { path: allowed.requested })
  }
  const resolved = resolveRel(allowed.requested, request.rel)
  if ('error' in resolved) {
    throw new RemoteError('workspace-explorer/path-escapes-root', `invalid relative path: ${request.rel}`, { path: request.rel })
  }
  const abs = resolved.abs
  if (hasGitSegment(abs)) {
    throw new RemoteError('workspace-explorer/path-escapes-root', 'writing inside .git is not allowed', { path: abs })
  }
  if (!await staysInsideRealRoot(allowed.realRoot, abs)) {
    throw new RemoteError('workspace-explorer/path-escapes-root', `path escapes its workspace: ${request.rel}`, { path: abs })
  }
  if (await isSymlinkTarget(abs)) {
    throw new RemoteError('workspace-explorer/symlink-target', `refusing to write through a symlink: ${request.rel}`, { path: abs })
  }
  // 词法 `.git` 检查之外再按真实路径查一次:工作区里的符号链接(如 `alias -> .git`)
  // 或解析后的父目录落在 `.git` 内时,同样拒绝。
  const firstCheck = await checkWriteTarget(allowed.realRoot, abs)
  if (firstCheck === 'symlink-target') {
    throw new RemoteError('workspace-explorer/symlink-target', `refusing to write through a symlink: ${request.rel}`, { path: abs })
  }
  if (firstCheck === 'protected-path') {
    throw new RemoteError('workspace-explorer/path-escapes-root', 'writing inside .git is not allowed', { path: abs })
  }
  if (firstCheck === 'parent-escapes') {
    throw new RemoteError('workspace-explorer/path-escapes-root', `parent directory resolved outside the workspace: ${request.rel}`, { path: abs })
  }
  const size = Buffer.byteLength(request.content, 'utf-8')
  if (size > WRITE_MAX_BYTES) {
    throw new RemoteError('workspace-explorer/too-large', `content is ${String(size)} bytes; the cap is ${String(WRITE_MAX_BYTES)}`, { size, limit: WRITE_MAX_BYTES })
  }
  let previous: { size: number; mtimeMs: number; mode: number } | null = null
  try {
    const info = await stat(abs)
    previous = { size: info.size, mtimeMs: info.mtimeMs, mode: info.mode & 0o777 }
  } catch {
    // 文件不存在 → 新建,允许写入。
    previous = null
  }
  if (previous !== null && request.expectedVersion !== undefined && !await freshnessMatches(abs, previous, request.expectedVersion)) {
    throw new RemoteError('workspace-explorer/file-changed', 'file changed on disk since it was opened', {
      currentSize: previous.size,
      currentVersion: versionOf(previous),
    })
  }
  if (previous !== null && request.expectedSize !== undefined && previous.size !== request.expectedSize) {
    throw new RemoteError('workspace-explorer/file-changed', 'file changed on disk since it was opened', {
      currentSize: previous.size,
      currentVersion: versionOf(previous),
    })
  }
  // 首次校验到落盘之间,父目录可能被换成指向工作区外的符号链接;测试接缝
  // 之后再做一次紧邻写入的 realpath / 符号链接复核(封住可复现的 TOCTOU 窗口)。
  await hooks.beforeWrite?.(abs)
  const targetCheck = await checkWriteTarget(allowed.realRoot, abs)
  if (targetCheck === 'symlink-target') {
    throw new RemoteError('workspace-explorer/symlink-target', `refusing to write through a symlink: ${request.rel}`, { path: abs })
  }
  if (targetCheck === 'parent-escapes') {
    throw new RemoteError('workspace-explorer/path-escapes-root', `parent directory resolved outside the workspace: ${request.rel}`, { path: abs })
  }
  if (targetCheck === 'protected-path') {
    throw new RemoteError('workspace-explorer/path-escapes-root', 'writing inside .git is not allowed', { path: abs })
  }
  try {
    // 原子替换:同目录临时文件 + rename,读者只会看到旧内容或完整新内容;符号链接
    // 目标本身已被 rename 替换(且上面已拒绝 symlink 目标)。保留原文件权限位。
    await writeFileAtomic(abs, request.content, { mode: previous?.mode ?? 0o644 })
  } catch (error) {
    throw new RemoteError('workspace-explorer/write-failed', error instanceof Error ? error.message : String(error), {
      reason: error instanceof Error ? error.message : String(error),
    })
  }
  const info = await stat(abs)
  return { size: info.size, version: versionOf(info), path: abs }
}

/** Host 半区的可选服务集合(缺哪个就退化为更窄的能力,而不是让插件挂载失败)。 */
interface ExplorerHostServices {
  registry?: WorkspaceRegistryLike
  sandbox?: SandboxPolicyLike
  sessions?: SessionsLike
  subprocess?: Pick<SubprocessRuntime, 'spawn'>
  changes?: WorkspaceChangesLike
}

/**
 * `workspaceExplorer` Remote 服务。
 *
 * 继承平台的 `TypertRemoteService` 并用 `@Remote` 标记公开方法:网关的 SRC
 * 反射回退据此发现 endpoint(`typertRemote` 绑定 + 原型上的方法标记),
 * 无需构建期生成产物。方法参数必须是简单标识符(SRC 的限制),因此对外形状是
 * `write(request, signal)` / `contentSearch(request, signal)`,wire 字段名 `request`。
 */
export class WorkspaceExplorerService extends TypertRemoteService {
  private readonly services: ExplorerHostServices = {}

  /**
   * @param ctx - 插件入口的 Cordis Context。
   */
  constructor(ctx: Context) {
    super(ctx, EXPLORER_NAMESPACE)
    // 逐个懒注入:缺服务时该能力自然退化,不让整个插件挂载失败。
    ctx.inject(['workspaceRegistry'], (scope) => {
      const registry = (scope as unknown as { workspaceRegistry?: WorkspaceRegistryLike }).workspaceRegistry
      if (registry !== undefined && typeof registry.list === 'function') this.services.registry = registry
    })
    ctx.inject(['sandboxPolicy'], (scope) => {
      const sandbox = (scope as unknown as { sandboxPolicy?: SandboxPolicyLike }).sandboxPolicy
      if (sandbox !== undefined && typeof sandbox.workspaceRoot === 'string') this.services.sandbox = sandbox
    })
    ctx.inject(['sessions'], (scope) => {
      const sessions = (scope as unknown as { sessions?: SessionsLike }).sessions
      if (sessions !== undefined && typeof sessions.get === 'function') this.services.sessions = sessions
    })
    ctx.inject(['subprocess'], (scope) => {
      const subprocess = (scope as unknown as { subprocess?: Pick<SubprocessRuntime, 'spawn'> }).subprocess
      if (subprocess !== undefined && typeof subprocess.spawn === 'function') this.services.subprocess = subprocess
    })
    // `dsh-workspace-changes` 是可选的上游:没挂载时「本轮改动」分组保持隐藏。
    ctx.inject(['workspaceChanges'], (scope) => {
      const changes = (scope as unknown as { workspaceChanges?: WorkspaceChangesLike }).workspaceChanges
      if (changes !== undefined && typeof changes.summary === 'function') this.services.changes = changes
    })
  }

  /**
   * 本次调用允许的根目录:登记工作区 ∪ 部署 workspace 根 ∪ Session cwd。
   * @returns 允许的根目录;一个都取不到时返回 `null`(默认拒绝写入)。
   */
  private explorerRoots(sessionId?: string): readonly string[] | null {
    const roots = new Set<string>()
    const registry = this.services.registry
    if (registry !== undefined) {
      try {
        const environments = registry.environments
        for (const workspace of registry.list()) {
          if (typeof environments?.mainDirectory !== 'function') continue
          // 0.4:目录属于工作区的默认环境,不再由工作区记录直接给出 `path`。
          // 单个环境缺失/异常不应把其它已确认的根一起丢掉。
          try {
            const directory = environments.mainDirectory(workspace.defaultEnvironmentId)
            if (typeof directory === 'string' && directory !== '') roots.add(directory)
          } catch {
            // 环境记录缺失/尚未就绪:跳过这一条,由其它根决定是否允许。
          }
        }
      } catch {
        // 注册表就绪前的瞬时错误:不让它把已确认的其它根一起丢掉。
      }
    }
    const sandboxRoot = this.services.sandbox?.workspaceRoot
    if (typeof sandboxRoot === 'string' && sandboxRoot !== '') roots.add(sandboxRoot)
    if (sessionId !== undefined && sessionId !== '') {
      try {
        const cwd = this.services.sessions?.get(sessionId)?.header?.cwd
        if (typeof cwd === 'string' && cwd !== '') roots.add(cwd)
      } catch {
        // Session 未就绪/已结束:忽略它,由其它根决定是否允许。
      }
    }
    return roots.size === 0 ? null : [...roots]
  }

  /**
   * 非 owner 调用方不得用 wire `sessionId` 扩大根白名单或读取会话摘要。
   *
   * 平台 `RemoteInvocation`(见 `@deepseek-ai/dsh-typert-protocol`)只给出连接级
   * `peer` 与 `principal`,没有「调用方当前聊天 Session」字段;`peer` 按已认证的
   * 浏览器/配对设备建立,同一个 Peer 可以浏览多个 Session。因此服务端无法把
   * wire `sessionId` 与调用方绑定:owner 调用方以 owner 身份本来就可访问其全部
   * Session(残余风险见 README「Security notes」);非 owner 调用方一律 fail-closed。
   *
   * @param invocation - 当前 Remote 调用(`this.ctx.invocation`);非 Remote 调用为 undefined。
   * @param sessionId - 请求携带的 Session id。
   * @throws RemoteError(`workspace-explorer/session-not-bound`) 非 owner 且携带了 sessionId。
   */
  private assertSessionCaller(invocation: Context['invocation'], sessionId: string | undefined): void {
    if (sessionId === undefined || principalOf(invocation) === undefined) return
    throw new RemoteError('workspace-explorer/session-not-bound', 'sessionId is not bound to a non-owner caller', { sessionId })
  }

  /**
   * 保存一个工作区文本文件。
   * @param request - 根目录、相对路径、完整内容与可选的冲突检测字段。
   * @param signal - 调用方的取消信号(写入开始后由原子替换自行完成)。
   * @returns 写入后的大小、版本与绝对路径。
   */
  @Remote
  async write(request: WriteRequest, signal: AbortSignal): Promise<WriteResult> {
    const parsed = parseWriteRequest(request)
    this.assertSessionCaller(this.ctx.invocation, parsed.sessionId)
    signal.throwIfAborted()
    return writeWorkspaceFile(parsed, { roots: this.explorerRoots(parsed.sessionId) })
  }

  /**
   * 在工作区内做内容搜索(平台打包 ripgrep)。
   * @param request - 根目录、查询串与额外忽略目录。
   * @param signal - 取消信号:直接终止 ripgrep 子进程。
   * @returns 命中、扫描文件数与截断标记。
   */
  @Remote
  async contentSearch(request: ContentSearchRequest, signal: AbortSignal): Promise<ContentSearchResult> {
    const parsed = parseContentSearchRequest(request)
    this.assertSessionCaller(this.ctx.invocation, parsed.sessionId)
    const roots = this.explorerRoots(parsed.sessionId)
    // 与写入同一套复核:请求根经 realpath 后必须仍在允许根的真实路径内,
    // 否则 `registered/link -> /tmp/out` 会把 rg 的 cwd 设到工作区外(M5)。
    const allowed = await resolveAllowedRealRoot(roots, parsed.root)
    if (allowed === null) {
      throw new RemoteError('workspace-explorer/root-not-allowed', `search root is not an allowed workspace: ${parsed.root}`, { root: parsed.root })
    }
    const subprocess = this.services.subprocess
    if (subprocess === undefined) {
      throw new RemoteError('workspace-explorer/search-unavailable', 'the host has no subprocess service; content search is unavailable', {})
    }
    // 请求里的上限只能收紧:parse 阶段已钳到服务端上限,这里原样下传。
    const options: SearchOptions = {
      maxHits: parsed.maxHits,
      maxFiles: parsed.maxFiles,
      maxFileBytes: parsed.maxFileBytes,
      maxPerFile: parsed.maxPerFile,
    }
    // cwd 用真实根:既不会把搜索带到软链外面,输出仍是相对真实根的 rel。
    const searchRoot = allowed.realRequested
    const result = await searchContent(subprocess, searchRoot, { root: searchRoot, query: parsed.query, ...(parsed.ignore === undefined ? {} : { ignore: parsed.ignore }) }, options, signal)
    if (!result.ok) {
      throw new RemoteError('workspace-explorer/search-failed', result.error ?? 'content search failed', { reason: result.error })
    }
    return result
  }

  /**
   * 读取一条 `workspace/changes` 事件对应的本轮改动摘要。
   *
   * Host 侧摘要由平台 `workspaceChanges` 服务在 Session 存活期间提供;没有该
   * 服务(组合未挂载 `dsh-workspace-changes`)或事件已被释放时抛
   * `workspace-explorer/changes-unavailable`——客户端把「本轮改动」分组按空
   * 处理并隐藏,不当作错误展示。
   *
   * @param request - Session id 与该事件的 seq。
   * @param signal - 取消信号(纯内存读,通常立即完成)。
   * @returns 裁剪后的摘要:turn、逐文件路径/展示名/行数与总计。
   */
  @Remote
  async changesSummary(request: ChangesSummaryRequest, signal: AbortSignal): Promise<ChangesSummaryResult> {
    const parsed = parseChangesSummaryRequest(request)
    this.assertSessionCaller(this.ctx.invocation, parsed.sessionId)
    signal.throwIfAborted()
    const changes = this.services.changes
    if (changes === undefined) {
      throw new RemoteError('workspace-explorer/changes-unavailable', 'the host does not mount dsh-workspace-changes', { seq: parsed.seq })
    }
    let summary: WorkspaceChangesSummaryLike | undefined
    try {
      summary = changes.summary(parsed.sessionId, parsed.seq)
    } catch (error) {
      throw new RemoteError('workspace-explorer/changes-unavailable', error instanceof Error ? error.message : String(error), { seq: parsed.seq })
    }
    const sanitized = sanitizeChangesSummary(summary)
    if (sanitized === null) {
      throw new RemoteError('workspace-explorer/changes-unavailable', `no change summary is served for seq ${String(parsed.seq)}`, { seq: parsed.seq })
    }
    return sanitized
  }
}
