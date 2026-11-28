import { afterEach, describe, expect, it } from 'vitest'
import {
  childRel, isInsideRoot, isNotTextCode, joinPages, normalizeRoot, NOT_TEXT_CODE, pageOf,
  shouldFallbackToLegacy, toPlatformEntries,
} from '../src/client/platform'
import type { WorkspaceFileText } from '@deepseek-ai/dsh-api-workspace-files/types'

describe('normalizeRoot / childRel / isInsideRoot', () => {
  it('strips trailing separators but keeps the root itself', () => {
    expect(normalizeRoot('/a/b/')).toBe('/a/b')
    expect(normalizeRoot('/')).toBe('')
    expect(normalizeRoot('/a')).toBe('/a')
  })

  it('joins a child relative path', () => {
    expect(childRel('', 'x.ts')).toBe('x.ts')
    expect(childRel('src', 'x.ts')).toBe('src/x.ts')
  })

  it('accepts the root itself and its descendants only', () => {
    expect(isInsideRoot('/ws', '/ws')).toBe(true)
    expect(isInsideRoot('/ws/', '/ws/a')).toBe(true)
    expect(isInsideRoot('/ws', '/wsx')).toBe(false)
    expect(isInsideRoot('/ws', '/other/a')).toBe(false)
    expect(isInsideRoot('', '/ws')).toBe(false)
  })
})

describe('toPlatformEntries', () => {
  it('maps a listing to absolute + relative paths, directories first', () => {
    const entries = toPlatformEntries({
      path: 'src',
      truncated: false,
      entries: [
        { name: 'a.ts', type: 'file', size: 12 },
        { name: 'sub', type: 'directory' },
        { name: 'pipe', type: 'other' },
      ],
    }, '/ws/')
    expect(entries).toEqual([
      { name: 'sub', type: 'directory', path: '/ws/src/sub', rel: 'src/sub', size: null },
      { name: 'a.ts', type: 'file', path: '/ws/src/a.ts', rel: 'src/a.ts', size: 12 },
      { name: 'pipe', type: 'file', path: '/ws/src/pipe', rel: 'src/pipe', size: null },
    ])
  })

  it('sorts directories first and hides .DS_Store plus ignored noise dirs', () => {
    const entries = toPlatformEntries({
      path: '',
      truncated: false,
      entries: [
        { name: 'zeta.ts', type: 'file' },
        { name: 'node_modules', type: 'directory' },
        { name: '.DS_Store', type: 'file' },
        { name: 'Alpha.ts', type: 'file' },
        { name: 'src', type: 'directory' },
      ],
    }, '/ws', ['node_modules'])
    expect(entries.map((e) => e.name)).toEqual(['src', 'Alpha.ts', 'zeta.ts'])
    expect(entries.every((e) => !e.name.startsWith('node_modules'))).toBe(true)
  })

  it('keeps a hidden-looking file that is not on the ignore list', () => {
    const entries = toPlatformEntries({ path: '', truncated: false, entries: [{ name: '.env', type: 'file' }] }, '/ws', ['node_modules'])
    expect(entries.map((e) => e.name)).toEqual(['.env'])
  })

  it('reports other entries as files so they stay visible', () => {
    const entries = toPlatformEntries({ path: '', truncated: false, entries: [{ name: 'socket', type: 'other' }] }, '/ws')
    expect(entries[0]?.type).toBe('file')
  })

  it('maps a root listing without a doubled separator', () => {
    const entries = toPlatformEntries({
      path: '',
      truncated: true,
      entries: [{ name: 'README.md', type: 'file' }],
    }, '/ws')
    expect(entries).toEqual([
      { name: 'README.md', type: 'file', path: '/ws/README.md', rel: 'README.md', size: null },
    ])
  })
})

describe('pageOf / joinPages', () => {
  const page = (over: Partial<WorkspaceFileText>): WorkspaceFileText => ({
    absolutePath: '/ws/a.ts', version: 'v1', offset: 1, text: 'l1', lines: 1, eof: true, ...over,
  })

  it('converts the 1-based platform offset into the 0-based panel page', () => {
    const result = pageOf(page({ offset: 31, bytes: 100 }))
    expect(result).toMatchObject({ startLine: 30, size: 100, hasMore: false, binary: false })
  })

  it('reports hasMore when the page is not the last one', () => {
    expect(pageOf(page({ eof: false })).hasMore).toBe(true)
  })

  it('never reports a line count the platform does not provide', () => {
    expect(pageOf(page({})).lineCount).toBeNull()
  })

  it('joins pages and refuses to exceed the byte budget', () => {
    expect(joinPages([page({ text: 'a' }), page({ text: 'b' })], 16)).toBe('a\nb')
    expect(joinPages([page({ text: 'a'.repeat(20) })], 8)).toBeNull()
  })

  it('keeps a genuine blank line but drops a past-EOF page', () => {
    expect(joinPages([page({ text: '', lines: 1 }), page({ text: 'x' })], 16)).toBe('\nx')
    expect(joinPages([page({ text: 'x' }), page({ text: '', lines: 0 })], 16)).toBe('x')
  })

  it('budgets in UTF-8 bytes, not UTF-16 code units', () => {
    // '中文' 是 2 个字符、6 个 UTF-8 字节:8 字节预算内,5 字节预算外
    expect(joinPages([page({ text: '中文' })], 8)).toBe('中文')
    expect(joinPages([page({ text: '中文' })], 5)).toBeNull()
  })
})

describe('failure classification', () => {
  it('recognises the not-text code', () => {
    expect(isNotTextCode(NOT_TEXT_CODE)).toBe(true)
    expect(isNotTextCode('workspace-file/too-large')).toBe(false)
  })

  it('falls back for assembly failures and narrower non-policy refusals, never for policy refusals', () => {
    expect(shouldFallbackToLegacy('no-remote')).toBe(true)
    expect(shouldFallbackToLegacy('workspace-file/unknown-workspace')).toBe(true)
    expect(shouldFallbackToLegacy('workspace-file/outside-workspace')).toBe(true)
    expect(shouldFallbackToLegacy('gateway/lookup-not-found')).toBe(true)
    expect(shouldFallbackToLegacy('workspace-file/not-text')).toBe(false)
    expect(shouldFallbackToLegacy('workspace-file/too-large')).toBe(false)
    // 平台拒绝末端符号链接,但工作区内的链接文件应当仍能预览(Host 旧通道有 realpath 复核)
    expect(shouldFallbackToLegacy('workspace-file/not-regular-file')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// 平台面契约:用假 face 验证调用参数与失败码透传(决定是否回退的关键)
// ---------------------------------------------------------------------------
import { remoteList, remotePage, remoteSearchNames, remoteWholeText, setWorkspaceFilesFace } from '../src/client/platform'
import type { WorkspaceFilesFace } from '../src/client/platform'

type ReadArgs = { sessionId: string; path: string; range: { offset?: number; limit?: number } }
type ListArgs = { sessionId: string; path: string }
type SearchArgs = { sessionId: string; request: { query: string; excludedPaths: readonly string[]; includeHidden: boolean; respectGitignore: boolean } }

/** 可编程的假平台面:记录调用参数,按序返回给定结果。 */
function fakeFace(over: Partial<WorkspaceFilesFace> & { reads?: unknown[]; lists?: unknown[]; searches?: unknown[] }): {
  face: WorkspaceFilesFace
  readCalls: ReadArgs[]
  listCalls: ListArgs[]
  searchCalls: SearchArgs[]
} {
  const readCalls: ReadArgs[] = []
  const listCalls: ListArgs[] = []
  const searchCalls: SearchArgs[] = []
  const reads = over.reads ?? []
  const lists = over.lists ?? []
  const searches = over.searches ?? []
  const face: WorkspaceFilesFace = {
    async list(sessionId, path) {
      listCalls.push({ sessionId, path })
      return lists.shift() as never
    },
    async read(sessionId, path, range) {
      readCalls.push({ sessionId, path, range })
      return reads.shift() as never
    },
    async stat() {
      return { ok: false, error: { code: 'workspace-file/not-found' } } as never
    },
    async search(sessionId, request) {
      searchCalls.push({ sessionId, request })
      return searches.shift() as never
    },
    changes() {
      return (async function* () { /* 无帧 */ })()
    },
  }
  return { face, readCalls, listCalls, searchCalls }
}

const text = (over: Record<string, unknown>): never => ({
  ok: true,
  value: { absolutePath: '/ws/a.ts', version: 'v', offset: 1, text: '', lines: 1, eof: true, ...over },
} as never)

afterEach(() => setWorkspaceFilesFace(null))

describe('remotePage contract', () => {
  it('sends the 1-based offset the Host expects and maps the page back', async () => {
    const { face, readCalls } = fakeFace({ reads: [text({ offset: 61, text: 'line61', lines: 1, eof: false })] })
    setWorkspaceFilesFace(face)
    const page = await remotePage('s1', '/ws/a.ts', 60, 30)
    expect(readCalls[0]).toEqual({ sessionId: 's1', path: '/ws/a.ts', range: { offset: 61, limit: 30 } })
    expect(page).toMatchObject({ ok: true, startLine: 60, content: 'line61', hasMore: true })
  })

  it('passes a not-text failure code through so the panel can show binary', async () => {
    const { face } = fakeFace({ reads: [{ ok: false, error: { code: 'workspace-file/not-text', message: 'nope' } }] })
    setWorkspaceFilesFace(face)
    const page = await remotePage('s1', '/ws/a.bin', 0, 60)
    expect(page.ok).toBe(false)
    if (page.ok) throw new Error('unreachable')
    expect(page.code).toBe(NOT_TEXT_CODE)
  })

  it('reports no-remote when the face is absent', async () => {
    const page = await remotePage('s1', '/ws/a.ts', 0, 60)
    expect(page.ok).toBe(false)
    if (page.ok) throw new Error('unreachable')
    expect(page.code).toBe('no-remote')
  })
})

describe('remoteWholeText contract', () => {
  it('pages until eof and joins the text', async () => {
    const { face, readCalls } = fakeFace({
      reads: [
        text({ text: 'a', lines: 1, eof: false, offset: 1 }),
        text({ text: 'b', lines: 1, eof: true, offset: 2 }),
      ],
    })
    setWorkspaceFilesFace(face)
    const result = await remoteWholeText('s1', '/ws/a.ts', 1024)
    expect(result).toEqual({ ok: true, text: 'a\nb' })
    expect(readCalls.map((call) => call.range.offset)).toEqual([1, 2])
  })

  it('refuses instead of returning a partial file when the platform says it is too large', async () => {
    const { face } = fakeFace({ reads: [text({ text: 'partial', lines: 1, eof: false, bytes: 10 * 1024 * 1024 })] })
    setWorkspaceFilesFace(face)
    const result = await remoteWholeText('s1', '/ws/big.ts', 4 * 1024 * 1024)
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.code).toBe('workspace-file/too-large')
    // 关键:这个失败码不属于「可回退」,调用方不得拿旧通道的一页内容当全文
    expect(shouldFallbackToLegacy(result.code)).toBe(false)
  })

  it('refuses when the page budget runs out before eof', async () => {
    // 每次都报 eof:false 且 lines 很小:64 页后仍未到末尾
    const reads = Array.from({ length: 64 }, () => text({ text: 'x', lines: 1, eof: false }))
    const { face } = fakeFace({ reads })
    setWorkspaceFilesFace(face)
    const result = await remoteWholeText('s1', '/ws/loop.ts', 4 * 1024 * 1024)
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.code).toBe('workspace-file/too-large')
  })

  it('honours an aborted signal', async () => {
    const { face } = fakeFace({ reads: [text({ text: 'x', lines: 1, eof: false })] })
    setWorkspaceFilesFace(face)
    const controller = new AbortController()
    controller.abort()
    const result = await remoteWholeText('s1', '/ws/a.ts', 1024, controller.signal)
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.code).toBe('gateway/cancelled')
  })
})

describe('remoteList contract', () => {
  it('passes absolute paths and maps/sorts/filters the listing', async () => {
    const { face, listCalls } = fakeFace({
      lists: [{
        ok: true,
        value: {
          path: 'src',
          truncated: true,
          entries: [
            { name: 'b.ts', type: 'file', size: 3 },
            { name: 'node_modules', type: 'directory' },
            { name: 'a.ts', type: 'file' },
            { name: 'sub', type: 'directory' },
          ],
        },
      }],
    })
    setWorkspaceFilesFace(face)
    const result = await remoteList('s1', '/ws/', 'src', undefined, ['node_modules'])
    expect(listCalls[0]).toEqual({ sessionId: 's1', path: '/ws/src' })
    if (!result.ok) throw new Error('expected success')
    expect(result.entries.map((entry) => entry.name)).toEqual(['sub', 'a.ts', 'b.ts'])
    expect(result.entries[0]?.path).toBe('/ws/src/sub')
    expect(result.truncated).toBe(true)
  })

  it('reports the platform failure code unchanged', async () => {
    const { face } = fakeFace({ lists: [{ ok: false, error: { code: 'workspace-file/outside-workspace' } }] })
    setWorkspaceFilesFace(face)
    const result = await remoteList('s1', '/other', '')
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.code).toBe('workspace-file/outside-workspace')
    expect(shouldFallbackToLegacy(result.code)).toBe(true)
  })
})

describe('remoteSearchNames contract', () => {
  it('forwards the query and ignore options and maps matches', async () => {
    const { face, searchCalls } = fakeFace({
      searches: [{
        ok: true,
        value: { matches: [{ path: 'src/a.ts', type: 'file' }, { path: 'src', type: 'directory' }], truncated: false, incomplete: false },
      }],
    })
    setWorkspaceFilesFace(face)
    const result = await remoteSearchNames('s1', 'a', {
      excludedPaths: ['node_modules'],
      includeHidden: false,
      respectGitignore: false,
    })
    expect(searchCalls[0]?.request).toEqual({
      query: 'a',
      excludedPaths: ['node_modules'],
      includeHidden: false,
      respectGitignore: false,
    })
    if (!result.ok) throw new Error('expected success')
    expect(result.matches).toEqual([{ path: 'src/a.ts', type: 'file' }, { path: 'src', type: 'directory' }])
  })

  it('surfaces a search failure code so callers can fall back to the tree', async () => {
    const { face } = fakeFace({ searches: [{ ok: false, error: { code: 'workspace-file/search-failed' } }] })
    setWorkspaceFilesFace(face)
    const result = await remoteSearchNames('s1', 'a')
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.code).toBe('workspace-file/search-failed')
  })
})
