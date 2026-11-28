/**
 * 内容搜索(ripgrep)单元测试:
 * rg 参数构造 / --json 解析 / 片段窗口 / 上限与截断 / 失败分类 / 取消。
 *
 * 测试环境没有打包的 rg 二进制(它由 DSH 运行时的 `@vscode/ripgrep` 提供),
 * 所以这里用假的子进程句柄喂 `--json` 文本,覆盖除「真正执行 rg」之外的全部逻辑。
 */
import { describe, expect, it } from 'vitest'
import {
  SEARCH_ALWAYS_IGNORED, buildSearchArgv, parseRgBeginLine, parseRgMatchLine, parseRgSummaryLine, resolveSearchLimits,
  searchContent, snippetFor,
} from '../src/host/search'
import type { RipgrepLauncher } from '../src/host/search'
import type { SubprocessHandle, SubprocessOutcome } from '@deepseek-ai/dsh-subprocess'

/** 一条 rg --json 的 match 记录。 */
function matchRecord(path: string, line: number, text: string): string {
  return JSON.stringify({
    type: 'match',
    data: { path: { text: path }, lines: { text: `${text}\n` }, line_number: line, submatches: [] },
  })
}

/** 一条 rg --json 的 summary 记录。 */
function summaryRecord(searches: number): string {
  return JSON.stringify({ type: 'summary', data: { stats: { searches } } })
}

/** 一条 rg --json 的 begin 记录(每个被搜索文件一条,先于该文件的 match 记录)。 */
function beginRecord(path: string): string {
  return JSON.stringify({ type: 'begin', data: { path: { text: path } } })
}

/** 假 rg 句柄。 */
function fakeHandle(lines: readonly string[], outcome: SubprocessOutcome = { exitCode: 0, signal: null }): SubprocessHandle {
  const stdout = {
    setEncoding(): void {},
    destroy(): void {},
    async *[Symbol.asyncIterator](): AsyncIterator<string> {
      for (const line of lines) yield `${line}\n`
    },
  } as unknown as SubprocessHandle['stdout']
  const collected = {
    stdout: { readFrom: () => ({ text: '', nextOffset: 0, lossy: false }) },
    stderr: { readFrom: () => ({ text: '', nextOffset: 0, lossy: false }) },
  } as unknown as SubprocessHandle['collected']
  return {
    stdin: undefined,
    stdout,
    stderr: undefined,
    control: undefined,
    collected,
    done: Promise.resolve(outcome),
    terminate: () => {},
    waitForExit: () => Promise.resolve(true),
  }
}

/** 记录调用参数的假启动器。 */
function launcherReturning(
  lines: readonly string[],
  outcome?: SubprocessOutcome,
): { launcher: RipgrepLauncher; calls: Array<{ argv: readonly string[] }> } {
  const calls: Array<{ argv: readonly string[] }> = []
  const launcher: RipgrepLauncher = async (_subprocess, spec) => {
    calls.push({ argv: spec.argv })
    return fakeHandle(lines, outcome)
  }
  return { launcher, calls }
}

/** 一个假的 subprocess 服务(launcher 替身不会真正调用它)。 */
const subprocess = { spawn: () => { throw new Error('unused') } } as never

describe('buildSearchArgv / resolveSearchLimits', () => {
  it('keeps rg literal, case-insensitive, hidden and ignore-free like the old scanner', () => {
    const argv = buildSearchArgv('LookupTable', { ignore: ['coverage'] })
    expect(argv).toEqual(expect.arrayContaining([
      '--json', '--stats', '--fixed-strings', '--ignore-case', '--hidden', '--no-ignore', '--no-messages',
      '--sort=path', '--path-separator=/',
    ]))
    expect(argv.slice(-2)).toEqual(['-e', 'LookupTable'])
  })

  it('excludes every always-ignored noise directory plus caller extras', () => {
    const argv = buildSearchArgv('x', { ignore: ['coverage', 'custom'] })
    for (const name of SEARCH_ALWAYS_IGNORED) expect(argv).toContain(`--glob=!${name}`)
    expect(argv).toContain('--glob=!coverage')
    expect(argv).toContain('--glob=!custom')
  })

  it('escapes rg glob metacharacters in caller-provided names', () => {
    const argv = buildSearchArgv('x', { ignore: ['a*b?[c]'] })
    expect(argv).toContain('--glob=!a\\*b\\?\\[c\\]')
  })

  it('passes the configured limits as rg switches', () => {
    const argv = buildSearchArgv('x', { maxPerFile: 7, maxFileBytes: 2048 })
    expect(argv[argv.indexOf('--max-count') + 1]).toBe('7')
    expect(argv[argv.indexOf('--max-filesize') + 1]).toBe('2048')
  })

  it('clamps every limit to at least 1 and applies defaults', () => {
    expect(resolveSearchLimits({ maxHits: 0, maxFiles: -3, maxPerFile: Number.NaN })).toMatchObject({
      maxHits: 1, maxFiles: 1, maxPerFile: 3, maxFileBytes: 1024 * 1024,
    })
    expect(resolveSearchLimits().maxHits).toBe(100)
    expect(resolveSearchLimits().maxFiles).toBe(4000)
    expect(resolveSearchLimits().timeoutMs).toBe(15_000)
  })
})

describe('parseRgMatchLine / parseRgSummaryLine', () => {
  it('extracts path, line number and the de-newlined line text', () => {
    expect(parseRgMatchLine(matchRecord('src/a.ts', 3, 'const lookup = 1'))).toEqual({
      rel: 'src/a.ts', line: 3, text: 'const lookup = 1',
    })
  })

  it('ignores non-match records and malformed JSON', () => {
    expect(parseRgMatchLine(summaryRecord(2))).toBeNull()
    expect(parseRgMatchLine('{"type":"match"')).toBeNull()
    expect(parseRgMatchLine(JSON.stringify({ type: 'match', data: {} }))).toBeNull()
  })

  it('reads the scanned-file count from the summary record', () => {
    expect(parseRgSummaryLine(summaryRecord(42))).toEqual({ scanned: 42 })
    expect(parseRgSummaryLine(matchRecord('a', 1, 'x'))).toBeNull()
    expect(parseRgSummaryLine(JSON.stringify({ type: 'summary', data: { stats: {} } }))).toBeNull()
  })

  it('reads the file path from begin records', () => {
    expect(parseRgBeginLine(beginRecord('src/a.ts'))).toBe('src/a.ts')
    expect(parseRgBeginLine(matchRecord('a', 1, 'x'))).toBeNull()
    expect(parseRgBeginLine(JSON.stringify({ type: 'begin', data: {} }))).toBeNull()
  })
})

describe('snippetFor', () => {
  it('keeps a window before/after the match and offsets relative to it', () => {
    const line = `${'x'.repeat(60)}needle${'y'.repeat(100)}`
    const snippet = snippetFor(line, 'needle')
    expect(snippet).not.toBeNull()
    const value = snippet as NonNullable<typeof snippet>
    expect(value.text.slice(value.start, value.end)).toBe('needle')
    expect(value.text.startsWith('x'.repeat(40))).toBe(true)
    expect(value.start).toBe(40)
    expect(value.end).toBe(46)
  })

  it('is case-insensitive', () => {
    const line = 'NEEDLE' + 'z'.repeat(1000)
    const value = snippetFor(line, 'needle') as NonNullable<ReturnType<typeof snippetFor>>
    expect(value.text.slice(value.start, value.end)).toBe('NEEDLE')
    expect(value.start).toBe(0)
  })

  it('caps the window at 400 chars for a long match', () => {
    const needle = 'n'.repeat(350)
    const line = `${'x'.repeat(100)}${needle}${'y'.repeat(1000)}`
    const value = snippetFor(line, needle) as NonNullable<ReturnType<typeof snippetFor>>
    expect(value.text.length).toBe(400)
    expect(value.end).toBe(390)
  })

  it('returns null when the needle is not on the line', () => {
    expect(snippetFor('nothing here', 'needle')).toBeNull()
  })
})

describe('searchContent extra bounds', () => {
  it('resets the per-file counter when the file changes', async () => {
    const lines = [
      matchRecord('a.txt', 1, 'needle'),
      matchRecord('a.txt', 2, 'needle'),
      matchRecord('b.txt', 1, 'needle'),
      matchRecord('b.txt', 2, 'needle'),
      summaryRecord(2),
    ]
    const { launcher } = launcherReturning(lines)
    const result = await searchContent(subprocess, '/ws', { root: '/ws', query: 'needle' }, { maxPerFile: 2 }, undefined, launcher)
    expect(result.hits).toHaveLength(4)
    expect(result.truncated).toBe(false)
  })

  it('counts hits only when a snippet window could be built', async () => {
    const lines = [
      matchRecord('a.txt', 1, 'no match on this line'), // rg 说命中但窗口找不到(防御性跳过)
      matchRecord('b.txt', 1, 'has needle'),
      summaryRecord(2),
    ]
    const { launcher } = launcherReturning(lines)
    const result = await searchContent(subprocess, '/ws', { root: '/ws', query: 'needle' }, {}, undefined, launcher)
    expect(result.hits.map((hit) => hit.rel)).toEqual(['b.txt'])
  })
})

describe('searchContent', () => {
  it('returns an empty success for an empty/whitespace query without spawning rg', async () => {
    let called = 0
    const launcher: RipgrepLauncher = async () => { called += 1; return fakeHandle([]) }
    expect(await searchContent(subprocess, '/ws', { root: '/ws', query: '   ' }, {}, undefined, launcher))
      .toEqual({ ok: true, hits: [], scanned: 0, truncated: false })
    expect(called).toBe(0)
  })

  it('maps rg matches to hits with rel/name/line and snippet offsets', async () => {
    const lines = [
      matchRecord('src/a.ts', 2, 'export function lookupTable() {}'),
      summaryRecord(1),
    ]
    const { launcher, calls } = launcherReturning(lines)
    const result = await searchContent(subprocess, '/ws', { root: '/ws', query: 'LOOKUPTABLE', ignore: ['coverage'] }, {}, undefined, launcher)
    expect(result.ok).toBe(true)
    expect(result.hits).toEqual([{
      rel: 'src/a.ts',
      name: 'a.ts',
      line: 2,
      text: 'export function lookupTable() {}',
      start: 16,
      end: 27,
    }])
    expect(result.scanned).toBe(1)
    expect(result.truncated).toBe(false)
    expect(calls[0]?.argv).toContain('--glob=!coverage')
  })

  it('caps hits at maxHits, terminates rg and reports truncated', async () => {
    const lines = [
      matchRecord('a.txt', 1, 'needle 1'),
      matchRecord('b.txt', 1, 'needle 2'),
      matchRecord('c.txt', 1, 'needle 3'),
      summaryRecord(3),
    ]
    const { launcher } = launcherReturning(lines)
    const result = await searchContent(subprocess, '/ws', { root: '/ws', query: 'needle' }, { maxHits: 2 }, undefined, launcher)
    expect(result.hits).toHaveLength(2)
    expect(result.truncated).toBe(true)
  })

  it('caps per-file hits independently of rg output', async () => {
    const lines = [
      matchRecord('a.txt', 1, 'needle'),
      matchRecord('a.txt', 2, 'needle'),
      matchRecord('a.txt', 3, 'needle'),
      matchRecord('b.txt', 1, 'needle'),
      summaryRecord(2),
    ]
    const { launcher } = launcherReturning(lines)
    const result = await searchContent(subprocess, '/ws', { root: '/ws', query: 'needle' }, { maxPerFile: 2 }, undefined, launcher)
    expect(result.hits.map((hit) => `${hit.rel}:${hit.line}`)).toEqual(['a.txt:1', 'a.txt:2', 'b.txt:1'])
  })

  it('reports truncated when rg scanned more files than maxFiles', async () => {
    const { launcher } = launcherReturning([matchRecord('a.txt', 1, 'needle'), summaryRecord(9)])
    const result = await searchContent(subprocess, '/ws', { root: '/ws', query: 'needle' }, { maxFiles: 4 }, undefined, launcher)
    expect(result.ok).toBe(true)
    expect(result.scanned).toBe(9)
    expect(result.truncated).toBe(true)
  })

  it('stops rg as soon as maxFiles files have been consumed', async () => {
    let terminated = 0
    const lines = [
      beginRecord('a.txt'), matchRecord('a.txt', 1, 'needle 1'),
      beginRecord('b.txt'), matchRecord('b.txt', 1, 'needle 2'),
      beginRecord('c.txt'), matchRecord('c.txt', 1, 'needle 3'),
      beginRecord('d.txt'), matchRecord('d.txt', 1, 'needle 4'),
      summaryRecord(9),
    ]
    const launcher: RipgrepLauncher = async () => {
      const handle = fakeHandle(lines)
      return { ...handle, terminate: () => { terminated += 1 } }
    }
    const result = await searchContent(subprocess, '/ws', { root: '/ws', query: 'needle' }, { maxFiles: 2 }, undefined, launcher)
    expect(result.ok).toBe(true)
    expect(result.hits.map((hit) => hit.rel)).toEqual(['a.txt', 'b.txt'])
    expect(result.truncated).toBe(true)
    // 早停后没有 summary:scanned 退化为已消费文件数(不再空跑后报告 9)。
    expect(result.scanned).toBe(2)
    expect(terminated).toBeGreaterThan(0)
  })

  it('treats rg exit 2 (partial results) as success with truncated', async () => {
    const { launcher } = launcherReturning([matchRecord('a.txt', 1, 'needle'), summaryRecord(1)], { exitCode: 2, signal: null })
    const result = await searchContent(subprocess, '/ws', { root: '/ws', query: 'needle' }, {}, undefined, launcher)
    expect(result).toMatchObject({ ok: true, truncated: true })
    expect(result.hits).toHaveLength(1)
  })

  it('classifies an abnormal exit as a failure and keeps collected hits', async () => {
    const { launcher } = launcherReturning([matchRecord('a.txt', 1, 'needle')], { exitCode: 3, signal: null })
    const result = await searchContent(subprocess, '/ws', { root: '/ws', query: 'needle' }, {}, undefined, launcher)
    expect(result).toMatchObject({ ok: false, error: 'exit 3' })
    expect(result.hits).toHaveLength(1)
  })

  it('classifies a launcher rejection as a failure', async () => {
    const launcher: RipgrepLauncher = async () => { throw new Error('rg not found') }
    const result = await searchContent(subprocess, '/ws', { root: '/ws', query: 'needle' }, {}, undefined, launcher)
    expect(result).toMatchObject({ ok: false, error: 'rg not found' })
  })

  it('propagates caller cancellation instead of returning a result', async () => {
    const controller = new AbortController()
    controller.abort(new Error('cancelled'))
    const { launcher } = launcherReturning([])
    await expect(searchContent(subprocess, '/ws', { root: '/ws', query: 'needle' }, {}, controller.signal, launcher))
      .rejects.toThrow('cancelled')
  })

  it('passes the root as rg cwd and the query as a literal pattern', async () => {
    const { launcher, calls } = launcherReturning([summaryRecord(0)])
    await searchContent(subprocess, '/tmp/ws', { root: '/tmp/ws', query: '-weird' }, {}, undefined, launcher)
    expect(calls[0]?.argv.slice(-2)).toEqual(['-e', '-weird'])
  })
})
