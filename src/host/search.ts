/**
 * dsh-workspace-explorer — 工作区内容搜索(ripgrep 实现)
 *
 * 0.14 把原先的 `node:fs` 逐行扫描换成平台的 `@deepseek-ai/dsh-util-ripgrep`:
 * - 由宿主 `ctx.subprocess` 提供进程能力,ripgrep 二进制由平台解析(不联网、不用系统 rg);
 * - 有界:命中数 / 单文件命中数 / 单文件大小 / 扫描文件数 / 超时,任一超限置 `truncated`;
 *   扫描文件数一到上限就终止 rg(不再让 rg 空跑),已解析的命中照常返回;
 * - 可取消:调用方的 `AbortSignal` 直接终止子进程;
 * - 行为与旧扫描保持一致:大小写不敏感的子串匹配、隐藏文件可搜、噪声目录永远跳过、
 *   命中行给出片段窗口(`text` + 相对片段的 `start`/`end`)。
 *
 * 本模块不碰 HTTP / Remote:纯函数 + 一个可注入的 ripgrep 启动器,便于单元测试用
 * 假的子进程替身覆盖 JSON 解析与上限逻辑(测试环境没有打包的 rg 二进制)。
 *
 * @module @deepseek-ai/dsh-workspace-explorer/host/search
 */
import { basename } from 'node:path'
import type { SubprocessHandle, SubprocessOutcome, SubprocessRuntime } from '@deepseek-ai/dsh-subprocess'
import { readRipgrepLines, spawnRipgrep } from '@deepseek-ai/dsh-util-ripgrep'

/** 内容搜索命中(片段窗口内的行文本;start/end 为匹配区间,相对 text)。 */
export interface SearchHit {
  rel: string
  name: string
  line: number
  text: string
  start: number
  end: number
}

/** 内容搜索结果(与 0.13 的 `/dsh-we/api/search` 响应形状一致)。 */
export interface ContentSearchResult {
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
  timeoutMs?: number
  /** 额外跳过的目录名(面板「隐藏噪声目录」开关);总是跳过的名单见 SEARCH_ALWAYS_IGNORED。 */
  ignore?: readonly string[]
}

/** 一次搜索的输入。 */
export interface ContentSearchRequest {
  root: string
  query: string
  ignore?: readonly string[]
}

/**
 * 命中上限(超出置 truncated,并终止子进程)。
 * 导出给 Remote 入参校验做上限收窄(请求只能收紧,不能放宽)。
 */
export const SEARCH_MAX_HITS = 100
/** 单次最多扫描的文件数(达到上限即终止 rg,置 truncated)。 */
export const SEARCH_MAX_FILES = 4000
/** 跳过大于 1MB 的文件。 */
export const SEARCH_MAX_FILE_BYTES = 1024 * 1024
/** 单文件最多返回命中行。 */
export const SEARCH_MAX_PER_FILE = 3
/** 搜索进程硬超时:rg 本身很快,超时视为装配/磁盘故障而不是继续拖住一次 UI 搜索。 */
const SEARCH_TIMEOUT_MS = 15_000
/** 命中行片段:匹配点前保留字符数。 */
const SEARCH_SNIPPET_BEFORE = 40
/** 命中行片段:匹配点后保留字符数。 */
const SEARCH_SNIPPET_AFTER = 80
/** 命中行片段总长上限。 */
const SEARCH_SNIPPET_MAX = 400
/** 进程终止宽限(交给 subprocess provider)。 */
const SEARCH_GRACE_MS = 2000
/** stderr 保留上限(失败诊断用)。 */
const SEARCH_STDERR_MAX_BYTES = 32 * 1024

/**
 * 内容搜索永远跳过的目录名。
 *
 * 与目录树/旧搜索一致:即使用户在树里关闭了噪声过滤,也不爬 `node_modules` 等。
 * 注意这里刻意**不**尊重 `.gitignore`:旧搜索是「遍历全部文件」的语义,改成
 * `--no-ignore` 才能保持命中集合不变;平台按名搜索(workspaceFiles.search)各自
 * 尊重 ignore,两者互不影响。
 */
export const SEARCH_ALWAYS_IGNORED: readonly string[] = [
  '.git', 'node_modules', '__pycache__', '.venv', 'venv', '.pytest_cache', '.ruff_cache',
  '.mypy_cache', 'dist', 'build', '.next', '.nuxt', 'coverage', '.idea', 'target',
]

/** 上限缺省值。 */
export interface ResolvedSearchLimits {
  maxHits: number
  maxFiles: number
  maxFileBytes: number
  maxPerFile: number
  timeoutMs: number
}

/** 把可调上限折叠成一次搜索的确定值(每一项至少为 1)。 */
export function resolveSearchLimits(options: SearchOptions = {}): ResolvedSearchLimits {
  const positive = (value: number | undefined, fallback: number): number =>
    Math.max(1, Number.isFinite(value) === true ? Math.floor(value as number) : fallback)
  return {
    maxHits: positive(options.maxHits, SEARCH_MAX_HITS),
    maxFiles: positive(options.maxFiles, SEARCH_MAX_FILES),
    maxFileBytes: positive(options.maxFileBytes, SEARCH_MAX_FILE_BYTES),
    maxPerFile: positive(options.maxPerFile, SEARCH_MAX_PER_FILE),
    timeoutMs: positive(options.timeoutMs, SEARCH_TIMEOUT_MS),
  }
}

/** 把目录名转成 rg 的字面量 glob 排除项(不解释用户名字里的元字符)。 */
export function exclusionGlob(name: string): string {
  const literal = name.replace(/[\\*?[\]{}!]/gu, '\\$&')
  return `--glob=!${literal}`
}

/**
 * 构造一次搜索的 rg 参数(不含可执行文件:util 会补上 packaged rg 与 `--no-config`)。
 * @param query - 非空查询串(调用方已 trim)。
 * @param options - 上限与额外忽略目录。
 * @returns rg 参数数组;`-e` 之后是查询,避免以 `-` 开头的查询被当作开关。
 */
export function buildSearchArgv(query: string, options: SearchOptions = {}): string[] {
  const limits = resolveSearchLimits(options)
  const ignored = new Set([...SEARCH_ALWAYS_IGNORED, ...(options.ignore ?? [])])
  return [
    '--json',
    '--stats',
    '--fixed-strings',
    '--ignore-case',
    '--hidden',
    '--no-ignore',
    '--no-messages',
    '--sort=path',
    '--path-separator=/',
    '--max-filesize', `${String(limits.maxFileBytes)}`,
    '--max-count', `${String(limits.maxPerFile)}`,
    ...[...ignored].filter((name) => name !== '').map((name) => exclusionGlob(name)),
    '-e', query,
  ]
}

/** rg --json 的一条 match 记录(结构子集)。 */
interface RgMatchRecord {
  type: 'match'
  data: {
    path?: { text?: string }
    lines?: { text?: string }
    line_number?: number
  }
}

/** 从一行 rg --json 输出中取出匹配行;非 match 记录返回 null。 */
export function parseRgMatchLine(record: string): { rel: string; line: number; text: string } | null {
  if (!record.includes('"type":"match"')) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(record)
  } catch {
    return null
  }
  if (parsed === null || typeof parsed !== 'object') return null
  const value = parsed as Partial<RgMatchRecord>
  if (value.type !== 'match' || value.data === undefined) return null
  const rel = value.data.path?.text
  const raw = value.data.lines?.text
  const line = value.data.line_number
  if (typeof rel !== 'string' || rel === '' || typeof raw !== 'string' || typeof line !== 'number' || !Number.isFinite(line)) return null
  // rg 的行文本带结尾换行(多行匹配时才有多行内容),这里按单行处理。
  return { rel, line, text: raw.replace(/\r?\n$/u, '') }
}

/** rg --json 的一条 begin 记录(每个被搜索的文件一条,先于该文件的 match 记录)。 */
interface RgBeginRecord {
  type: 'begin'
  data: { path?: { text?: string } }
}

/**
 * 从一行 rg --json 输出中取出 begin 记录的文件路径;非 begin 记录返回 null。
 *
 * `--json` 对每个被搜索的文件都发一条 begin(包括零命中的文件),所以它是
 * 「已扫描文件数」的流式计数器:达到 `maxFiles` 时据此终止 rg。
 */
export function parseRgBeginLine(record: string): string | null {
  if (!record.includes('"type":"begin"')) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(record)
  } catch {
    return null
  }
  if (parsed === null || typeof parsed !== 'object') return null
  const value = parsed as Partial<RgBeginRecord>
  if (value.type !== 'begin' || value.data === undefined) return null
  const rel = value.data.path?.text
  return typeof rel === 'string' && rel !== '' ? rel : null
}

/** 从 rg --json 的 summary 记录里取 stats(结构子集)。 */
export function parseRgSummaryLine(record: string): { scanned: number } | null {
  if (!record.includes('"type":"summary"')) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(record)
  } catch {
    return null
  }
  if (parsed === null || typeof parsed !== 'object') return null
  const value = parsed as { type?: unknown; data?: { stats?: { searches?: unknown } } }
  if (value.type !== 'summary') return null
  const searches = value.data?.stats?.searches
  return typeof searches === 'number' && Number.isFinite(searches) && searches >= 0
    ? { scanned: Math.floor(searches) }
    : null
}

/** 命中行片段窗口:与 0.13 的实现逐字一致(前 40 / 后 80,总长 400)。 */
export function snippetFor(line: string, needle: string): { text: string; start: number; end: number } | null {
  const start = line.toLowerCase().indexOf(needle)
  if (start === -1) return null
  const end = start + needle.length
  const winStart = Math.max(0, start - SEARCH_SNIPPET_BEFORE)
  const rawWin = line.slice(winStart, end + SEARCH_SNIPPET_AFTER)
  const snippet = rawWin.length > SEARCH_SNIPPET_MAX ? rawWin.slice(0, SEARCH_SNIPPET_MAX) : rawWin
  return { text: snippet, start: start - winStart, end: Math.min(snippet.length, end - winStart) }
}

/** 启动一次 ripgrep 的可注入接缝(生产用 util 的 spawnRipgrep;测试用替身)。 */
export type RipgrepLauncher = (
  subprocess: Pick<SubprocessRuntime, 'spawn'>,
  spec: Parameters<typeof spawnRipgrep>[1],
) => Promise<SubprocessHandle>

/**
 * 在一个已有子进程句柄上读取匹配行,按上限提前终止。
 *
 * 文件数上限不再只在事后看 summary:按 rg 的 begin 记录(每个被搜索文件一条)
 * 流式计数,一到 `maxFiles` 就返回 false 让 `readRipgrepLines` 终止子进程;
 * 仍保留「summary.searches 超限也置 truncated」作兜底。
 *
 * @returns 命中、扫描数、是否截断。
 */
async function collectMatches(
  handle: SubprocessHandle,
  needle: string,
  limits: ResolvedSearchLimits,
): Promise<{ hits: SearchHit[]; scanned: number; truncated: boolean; stopped: boolean }> {
  const hits: SearchHit[] = []
  /** 已消费的文件(优先按 begin 记录计数;没有 begin 记录的流退化为按命中路径计数)。 */
  const files = new Set<string>()
  let scanned = 0
  let perFile = 0
  let lastRel = ''
  let stoppedByHits = false
  let stoppedByFiles = false

  /** 记一个已扫描文件;`false` 表示已到 `maxFiles`,消费方应终止 rg。 */
  const consumeFile = (rel: string): boolean => {
    if (files.has(rel)) return true
    if (files.size >= limits.maxFiles) {
      stoppedByFiles = true
      return false
    }
    files.add(rel)
    return true
  }

  let run: Awaited<ReturnType<typeof readRipgrepLines>>
  try {
    run = await readRipgrepLines(handle, '\n', (record) => {
      const summary = parseRgSummaryLine(record)
      if (summary !== null) {
        scanned = summary.scanned
        return true
      }
      const begin = parseRgBeginLine(record)
      if (begin !== null) return consumeFile(begin)
      const match = parseRgMatchLine(record)
      if (match === null) return true
      if (!consumeFile(match.rel)) return false
      if (match.rel !== lastRel) {
        lastRel = match.rel
        perFile = 0
      }
      if (perFile >= limits.maxPerFile) return true
      if (hits.length >= limits.maxHits) {
        stoppedByHits = true
        return false
      }
      const snippet = snippetFor(match.text, needle)
      if (snippet === null) return true
      hits.push({ rel: match.rel, name: basename(match.rel), line: match.line, text: snippet.text, start: snippet.start, end: snippet.end })
      perFile += 1
      if (hits.length >= limits.maxHits) {
        stoppedByHits = true
        return false
      }
      return true
    })
  } catch (error) {
    handle.terminate()
    throw error
  }
  // rg 的 --stats summary 只在正常跑完时出现;提前终止时用已消费文件数当 scanned。
  const observed = scanned > 0 ? scanned : files.size
  const truncated = run.stopped || stoppedByHits || stoppedByFiles || (observed > 0 && observed > limits.maxFiles)
  return { hits, scanned: observed, truncated, stopped: run.stopped }
}

/** 把子进程退出事实翻译成可读诊断。 */
function outcomeFailure(outcome: SubprocessOutcome, stderr: string): string | null {
  if (outcome.signal !== null && outcome.signal !== undefined) return `signal ${String(outcome.signal)}`
  if (outcome.exitCode === 0 || outcome.exitCode === 1) return null
  // exit 2 是 rg 的「部分结果」:仍返回已收集的命中,只是标记 truncated。
  if (outcome.exitCode === 2) return null
  return `exit ${String(outcome.exitCode)}${stderr === '' ? '' : `: ${stderr}`}`
}

/**
 * 在工作区内做内容搜索。
 *
 * @param subprocess - 宿主子进程服务(平台 `ctx.subprocess`)。
 * @param root - 已校验的绝对工作区根目录。
 * @param request - 查询与额外忽略目录。
 * @param options - 上限(测试可调)。
 * @param signal - 调用方取消信号。
 * @param launcher - 可注入的 rg 启动器(默认 `spawnRipgrep`)。
 */
export async function searchContent(
  subprocess: Pick<SubprocessRuntime, 'spawn'>,
  root: string,
  request: ContentSearchRequest,
  options: SearchOptions = {},
  signal?: AbortSignal,
  launcher: RipgrepLauncher = spawnRipgrep,
): Promise<ContentSearchResult> {
  const needle = request.query.trim().toLowerCase()
  if (needle === '') return { ok: true, hits: [], scanned: 0, truncated: false }
  const limits = resolveSearchLimits(options)
  const timeout = new AbortController()
  const timer = setTimeout(() => { timeout.abort(new Error('search-timeout')) }, limits.timeoutMs)
  const combined = signal === undefined ? timeout.signal : AbortSignal.any([signal, timeout.signal])
  try {
    combined.throwIfAborted()
    let handle: SubprocessHandle
    try {
      handle = await launcher(subprocess, {
        argv: buildSearchArgv(request.query.trim(), { ...options, ignore: request.ignore }),
        cwd: root,
        stdio: { stdin: 'ignore', stdout: 'pipe', stderr: { maxBytes: SEARCH_STDERR_MAX_BYTES } },
        graceMs: SEARCH_GRACE_MS,
        signal: combined,
      })
    } catch (error) {
      if (signal?.aborted === true) throw signal.reason ?? error
      if (timeout.signal.aborted) return { ok: false, error: 'search-timeout', hits: [], scanned: 0, truncated: true }
      return { ok: false, error: error instanceof Error ? error.message : String(error), hits: [], scanned: 0, truncated: false }
    }
    let collected = { hits: [] as SearchHit[], scanned: 0, truncated: false, stopped: false }
    try {
      collected = await collectMatches(handle, needle, limits)
    } catch (error) {
      if (signal?.aborted === true) throw signal.reason ?? error
      if (timeout.signal.aborted) return { ok: false, error: 'search-timeout', hits: [], scanned: collected.scanned, truncated: true }
      return { ok: false, error: error instanceof Error ? error.message : String(error), hits: collected.hits, scanned: collected.scanned, truncated: collected.truncated }
    }
    const stderr = handle.collected?.stderr?.readFrom?.(0)?.text?.trim?.() ?? ''
    const run = await Promise.resolve(handle.done)
    // 消费方主动终止(命中/文件数上限)时,退出信号是我们自己 terminate 造成的:
    // 不算失败,否则「有界早停」会变成 ok:false。其它退出照旧分类。
    const failure = collected.stopped ? null : outcomeFailure(run, stderr)
    if (failure !== null) {
      return { ok: false, error: failure, hits: collected.hits, scanned: collected.scanned, truncated: collected.truncated }
    }
    return { ok: true, hits: collected.hits, scanned: collected.scanned, truncated: collected.truncated || run.exitCode === 2 }
  } finally {
    clearTimeout(timer)
  }
}
