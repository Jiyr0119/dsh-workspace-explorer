import { afterEach, describe, expect, it } from 'vitest'
import {
  childRel, currentFileDragFace, EXPLORER_CONTRIBUTION, EXPLORER_NAMESPACE, explorerHostFace, isInsideRoot,
  isNotTextCode, joinAbsolute, joinPages, normalizeRoot, NOT_TEXT_CODE, remoteChangesSummary, remoteContentSearch,
  remoteReadBytes, remoteWrite, setExplorerFace, setFileDragFace, toPlatformEntries,
} from '../src/client/platform'
import type { ExplorerFace, ExplorerRemoteLike, FileDragFace } from '../src/client/platform'
import type { WorkspaceFileText } from '@deepseek-ai/dsh-api-workspace-files/types'

describe('normalizeRoot / childRel / isInsideRoot', () => {
  it('strips trailing separators but keeps the root itself', () => {
    expect(normalizeRoot('/a/b/')).toBe('/a/b')
    // D6:文件系统根必须保留为 '/',否则 root='/' 的最近分组与路径拼接全部失效
    expect(normalizeRoot('/')).toBe('/')
    expect(normalizeRoot('///')).toBe('/')
    expect(normalizeRoot('')).toBe('')
    expect(normalizeRoot('/a')).toBe('/a')
  })

  it('joins absolute roots without doubling separators (including the filesystem root)', () => {
    expect(joinAbsolute('/ws/proj', 'src/a.ts')).toBe('/ws/proj/src/a.ts')
    expect(joinAbsolute('/ws/proj/', 'src/a.ts')).toBe('/ws/proj/src/a.ts')
    expect(joinAbsolute('/', 'src/a.ts')).toBe('/src/a.ts')
    expect(joinAbsolute('/', '')).toBe('/')
    expect(joinAbsolute('', 'src/a.ts')).toBe('src/a.ts')
    expect(joinAbsolute('/ws', '/src/a.ts')).toBe('/ws/src/a.ts')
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
    // 文件系统根包含所有绝对路径
    expect(isInsideRoot('/', '/etc')).toBe(true)
    expect(isInsideRoot('/', '/')).toBe(true)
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

describe('joinPages', () => {
  const page = (over: Partial<WorkspaceFileText>): WorkspaceFileText => ({
    absolutePath: '/ws/a.ts', version: 'v1', offset: 1, text: 'l1', lines: 1, eof: true, ...over,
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
})

// ---------------------------------------------------------------------------
// 平台面契约:用假 face 验证调用参数与失败码透传(决定是否回退的关键)
// ---------------------------------------------------------------------------
import {
  locationFor, remoteList, remoteSearchNames, remoteWatch, remoteWholeText, setWorkspaceFilesFace, WHOLE_TEXT_CHANGED_CODE,
} from '../src/client/platform'
import type { WorkspaceFilesFace, WorkspaceTarget } from '../src/client/platform'
import type { WorkspaceByteReadOptions, WorkspaceLocation } from '@deepseek-ai/dsh-api-workspace-files/types'

type ReadArgs = { sessionId: string; location: WorkspaceLocation; range: { offset?: number; limit?: number } }
type ListArgs = { sessionId: string; location: WorkspaceLocation }
type SearchArgs = { sessionId: string; location: WorkspaceLocation; request: { query: string; excludedPaths: readonly string[]; includeHidden: boolean; respectGitignore: boolean } }
type ChangeArgs = { sessionId: string; location: WorkspaceLocation }
type ByteArgs = { sessionId: string; location: WorkspaceLocation; options: WorkspaceByteReadOptions }

/** 本机目标的简写(0.4:本机 Session 省略 hostId)。 */
const local = (sessionId = 's1'): WorkspaceTarget => ({ sessionId })

/** 可编程的假平台面:记录调用参数,按序返回给定结果。 */
function fakeFace(over: Partial<WorkspaceFilesFace> & { reads?: unknown[]; lists?: unknown[]; searches?: unknown[]; bytes?: unknown[] }): {
  face: WorkspaceFilesFace
  readCalls: ReadArgs[]
  listCalls: ListArgs[]
  searchCalls: SearchArgs[]
  changeCalls: ChangeArgs[]
  byteCalls: ByteArgs[]
} {
  const readCalls: ReadArgs[] = []
  const listCalls: ListArgs[] = []
  const searchCalls: SearchArgs[] = []
  const changeCalls: ChangeArgs[] = []
  const byteCalls: ByteArgs[] = []
  const reads = over.reads ?? []
  const lists = over.lists ?? []
  const searches = over.searches ?? []
  const bytes = over.bytes ?? []
  const face: WorkspaceFilesFace = {
    async list(sessionId, location) {
      listCalls.push({ sessionId, location })
      return lists.shift() as never
    },
    async read(sessionId, location, range) {
      readCalls.push({ sessionId, location, range })
      return reads.shift() as never
    },
    async readBytes(sessionId, location, options) {
      byteCalls.push({ sessionId, location, options })
      return bytes.shift() as never
    },
    async stat() {
      return { ok: false, error: { code: 'workspace-file/not-found' } } as never
    },
    async search(sessionId, location, request) {
      searchCalls.push({ sessionId, location, request })
      return searches.shift() as never
    },
    changes(sessionId, location) {
      changeCalls.push({ sessionId, location })
      return (async function* () { /* 无帧 */ })()
    },
  }
  return { face, readCalls, listCalls, searchCalls, changeCalls, byteCalls }
}

const text = (over: Record<string, unknown>): never => ({
  ok: true,
  value: { absolutePath: '/ws/a.ts', version: 'v', offset: 1, text: '', lines: 1, eof: true, ...over },
} as never)

afterEach(() => setWorkspaceFilesFace(null))

describe('remoteWholeText contract (platform paging semantics)', () => {
  it('pages until eof, forwarding only `offset` (the Host owns the page size)', async () => {
    const { face, readCalls } = fakeFace({
      reads: [
        text({ text: 'a', lines: 1, eof: false, offset: 1, version: 'v1', bytes: 3 }),
        text({ text: 'b', lines: 1, eof: true, offset: 2, version: 'v1', bytes: 3 }),
      ],
    })
    setWorkspaceFilesFace(face)
    const result = await remoteWholeText(local(), '/ws/a.ts', 1024)
    expect(result).toEqual({ ok: true, text: 'a\nb', version: 'v1', size: 3 })
    expect(readCalls[0]?.location).toEqual({ path: '/ws/a.ts' })
    expect(readCalls.map((call) => call.range)).toEqual([{ offset: 1 }, { offset: 2 }])
  })

  it('honours `lines` to advance and tolerates empty pages inside the file', async () => {
    const { face, readCalls } = fakeFace({
      reads: [
        text({ text: 'a\n', lines: 2, eof: false, offset: 1 }),
        text({ text: '', lines: 1, eof: true, offset: 3 }),
      ],
    })
    setWorkspaceFilesFace(face)
    const result = await remoteWholeText(local(), '/ws/a.ts', 1024)
    expect(result).toMatchObject({ ok: true, text: 'a\n\n' })
    expect(readCalls.map((call) => call.range.offset)).toEqual([1, 3])
  })

  it('restores the trailing newline that platform pages do not carry', async () => {
    const { face } = fakeFace({ reads: [text({ text: 'a', lines: 1, eof: true, bytes: 2 })] })
    setWorkspaceFilesFace(face)
    expect(await remoteWholeText(local(), '/ws/a.ts', 1024)).toMatchObject({ ok: true, text: 'a\n' })
    // LLM 常见的“文件以换行结尾”在跨页时也要还原:页文本 'a' + 'b' → 'a\nb' + 末尾 '\n'
    const second = fakeFace({
      reads: [
        text({ text: 'a', lines: 1, eof: false, offset: 1, bytes: 4 }),
        text({ text: 'b', lines: 1, eof: true, offset: 2, bytes: 4 }),
      ],
    })
    setWorkspaceFilesFace(second.face)
    expect(await remoteWholeText(local(), '/ws/a.ts', 1024)).toMatchObject({ ok: true, text: 'a\nb\n' })
  })

  it('keeps the text as-is when the file has no trailing newline', async () => {
    const { face } = fakeFace({ reads: [text({ text: 'a', lines: 1, eof: true, bytes: 1 })] })
    setWorkspaceFilesFace(face)
    expect(await remoteWholeText(local(), '/ws/a.ts', 1024)).toMatchObject({ ok: true, text: 'a' })
  })

  it('restores a file that is only a newline', async () => {
    const { face } = fakeFace({ reads: [text({ text: '', lines: 1, eof: true, bytes: 1 })] })
    setWorkspaceFilesFace(face)
    expect(await remoteWholeText(local(), '/ws/a.ts', 1024)).toMatchObject({ ok: true, text: '\n' })
  })

  it('restores a UTF-8 BOM stripped by the platform text decoder', async () => {
    // TextDecoder('utf-8') 默认吞掉 BOM(3 字节);保存时必须还原,否则文件开头被改
    const noNewline = fakeFace({ reads: [text({ text: 'a', lines: 1, eof: true, bytes: 4 })] })
    setWorkspaceFilesFace(noNewline.face)
    expect(await remoteWholeText(local(), '/ws/a.ts', 1024)).toMatchObject({ ok: true, text: '\uFEFFa' })
    const withNewline = fakeFace({ reads: [text({ text: 'a', lines: 1, eof: true, bytes: 5 })] })
    setWorkspaceFilesFace(withNewline.face)
    expect(await remoteWholeText(local(), '/ws/a.ts', 1024)).toMatchObject({ ok: true, text: '\uFEFFa\n' })
  })

  it('refuses when page text and the reported file size disagree', async () => {
    const { face } = fakeFace({ reads: [text({ text: 'a', lines: 1, eof: true, bytes: 99 })] })
    setWorkspaceFilesFace(face)
    const result = await remoteWholeText(local(), '/ws/a.ts', 1024)
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.code).toBe(WHOLE_TEXT_CHANGED_CODE)
  })

  it('refuses instead of returning a partial file when the platform says it is too large', async () => {
    const { face } = fakeFace({ reads: [text({ text: 'partial', lines: 1, eof: false, bytes: 10 * 1024 * 1024 })] })
    setWorkspaceFilesFace(face)
    const result = await remoteWholeText(local(), '/ws/big.ts', 4 * 1024 * 1024)
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.code).toBe('workspace-file/too-large')
  })

  it('refuses rather than loop when a page reports no progress', async () => {
    const { face } = fakeFace({ reads: [text({ text: '', lines: 0, eof: false })] })
    setWorkspaceFilesFace(face)
    const result = await remoteWholeText(local(), '/ws/loop.ts', 4 * 1024 * 1024)
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.code).toBe('workspace-file/too-large')
  })

  it('refuses when the file changes between pages (version drift)', async () => {
    const { face } = fakeFace({
      reads: [
        text({ text: 'a', lines: 1, eof: false, version: 'v1' }),
        text({ text: 'b', lines: 1, eof: true, version: 'v2' }),
      ],
    })
    setWorkspaceFilesFace(face)
    const result = await remoteWholeText(local(), '/ws/a.ts', 1024)
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.code).toBe(WHOLE_TEXT_CHANGED_CODE)
  })

  it('honours an aborted signal', async () => {
    const { face } = fakeFace({ reads: [text({ text: 'x', lines: 1, eof: false })] })
    setWorkspaceFilesFace(face)
    const controller = new AbortController()
    controller.abort()
    const result = await remoteWholeText(local(), '/ws/a.ts', 1024, controller.signal)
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
    const result = await remoteList(local(), '/ws/', 'src', undefined, ['node_modules'])
    expect(listCalls[0]).toEqual({ sessionId: 's1', location: { path: '/ws/src' } })
    if (!result.ok) throw new Error('expected success')
    expect(result.entries.map((entry) => entry.name)).toEqual(['sub', 'a.ts', 'b.ts'])
    expect(result.entries[0]?.path).toBe('/ws/src/sub')
    expect(result.truncated).toBe(true)
  })

  it('reports the platform failure code unchanged', async () => {
    const { face } = fakeFace({ lists: [{ ok: false, error: { code: 'workspace-file/outside-workspace' } }] })
    setWorkspaceFilesFace(face)
    const result = await remoteList(local(), '/other', '')
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.code).toBe('workspace-file/outside-workspace')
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
    const result = await remoteSearchNames(local(), '/ws', 'a', {
      excludedPaths: ['node_modules'],
      includeHidden: false,
      respectGitignore: false,
    })
    expect(searchCalls[0]?.location).toEqual({ path: '/ws' })
    expect(searchCalls[0]?.request).toEqual({
      query: 'a',
      excludedPaths: ['node_modules'],
      includeHidden: false,
      respectGitignore: false,
    })
    if (!result.ok) throw new Error('expected success')
    expect(result.matches).toEqual([{ path: 'src/a.ts', type: 'file' }, { path: 'src', type: 'directory' }])
  })

  it('surfaces a search failure code unchanged', async () => {
    const { face } = fakeFace({ searches: [{ ok: false, error: { code: 'workspace-file/search-failed' } }] })
    setWorkspaceFilesFace(face)
    const result = await remoteSearchNames(local(), '/ws', 'a')
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('unreachable')
    expect(result.code).toBe('workspace-file/search-failed')
  })
})

// ---------------------------------------------------------------------------
// DSH 0.4:六个 RPC 的第二个参数改为 WorkspaceLocation({ path, hostId? })
// ---------------------------------------------------------------------------

describe('workspaceFiles WorkspaceLocation contract (0.4 explicit hostId)', () => {
  const remote = (): WorkspaceTarget => ({ sessionId: 's1', hostId: 'exec-1' })

  it('omits hostId for local Sessions and keeps absolute paths', () => {
    expect(locationFor('/ws/a.ts')).toEqual({ path: '/ws/a.ts' })
    expect(locationFor('/ws/a.ts', '')).toEqual({ path: '/ws/a.ts' })
    expect(locationFor('/ws/a.ts', 'exec-1')).toEqual({ hostId: 'exec-1', path: '/ws/a.ts' })
  })

  it('sends the execution host on list and read', async () => {
    const { face, listCalls, readCalls } = fakeFace({
      lists: [{ ok: true, value: { path: 'src', entries: [], truncated: false } }],
      reads: [text({ text: 'x', lines: 1, eof: true, bytes: 1 })],
    })
    setWorkspaceFilesFace(face)
    expect(await remoteList(remote(), '/remote/ws', 'src')).toMatchObject({ ok: true })
    expect(await remoteWholeText(remote(), '/remote/ws/a.ts', 1024)).toMatchObject({ ok: true, text: 'x' })
    expect(listCalls[0]).toEqual({ sessionId: 's1', location: { hostId: 'exec-1', path: '/remote/ws/src' } })
    expect(readCalls[0]?.location).toEqual({ hostId: 'exec-1', path: '/remote/ws/a.ts' })
  })

  it('sends the execution host on readBytes, search and changes', async () => {
    const data = new Uint8Array([1, 2, 3])
    const { face, byteCalls, searchCalls, changeCalls } = fakeFace({
      bytes: [{ ok: true, value: { absolutePath: '/remote/ws/a.png', version: 'v', bytes: 3, offset: 0, data, eof: true } }],
      searches: [{ ok: true, value: { matches: [], truncated: false, incomplete: false } }],
    })
    setWorkspaceFilesFace(face)
    expect(await remoteReadBytes(remote(), '/remote/ws/a.png', 1024)).toMatchObject({ ok: true, size: 3 })
    expect(await remoteSearchNames(remote(), '/remote/ws', 'q')).toMatchObject({ ok: true })
    const controller = new AbortController()
    const generator = remoteWatch(remote(), '/remote/ws/src', controller.signal)
    await generator.next()
    expect(byteCalls[0]).toEqual({
      sessionId: 's1', location: { hostId: 'exec-1', path: '/remote/ws/a.png' }, options: {},
    })
    expect(searchCalls[0]?.location).toEqual({ hostId: 'exec-1', path: '/remote/ws' })
    expect(changeCalls[0]).toEqual({ sessionId: 's1', location: { hostId: 'exec-1', path: '/remote/ws/src' } })
  })
})

// ---------------------------------------------------------------------------
// `workspaceExplorer` Remote contribution 契约(0.14:写入 / 内容搜索走自己的命名空间)
// ---------------------------------------------------------------------------

describe('EXPLORER_CONTRIBUTION', () => {
  it('owns the workspaceExplorer namespace and both direct endpoints', () => {
    expect(EXPLORER_CONTRIBUTION.package).toBe('@jiyr0119/dsh-workspace-explorer')
    expect(EXPLORER_CONTRIBUTION.descriptors.map((descriptor) => `${descriptor.namespace}/${descriptor.method}`)).toEqual([
      `${EXPLORER_NAMESPACE}/write`,
      `${EXPLORER_NAMESPACE}/contentSearch`,
      `${EXPLORER_NAMESPACE}/changesSummary`,
    ])
    for (const descriptor of EXPLORER_CONTRIBUTION.descriptors) {
      expect(descriptor.invocation.kind).toBe('direct')
      expect(descriptor.service).toBe(EXPLORER_NAMESPACE)
      expect(descriptor.id.startsWith(`${EXPLORER_CONTRIBUTION.package}#`)).toBe(true)
      expect(descriptor.cancellation).toEqual({ parameter: 'signal' })
    }
  })

  it('uses a single `request` wire argument with a strict codec (the $mount requirement)', () => {
    for (const descriptor of EXPLORER_CONTRIBUTION.descriptors) {
      expect(descriptor.parameters).toHaveLength(1)
      const [parameter] = descriptor.parameters
      expect(parameter?.name).toBe('request')
      expect(parameter?.wire).toBe('request')
      expect(parameter?.source).toBe('json')
      expect(parameter?.codec.mode).toBe('strict')
      expect(typeof parameter?.codec.create).toBe('function')
      expect(typeof parameter?.codec.typeSymbol).toBe('string')
      expect(descriptor.result.mode).toBe('strict')
      expect(typeof descriptor.result.create).toBe('function')
    }
  })

  it('exposes real parsers that refuse malformed input', () => {
    const [write, search, changes] = EXPLORER_CONTRIBUTION.descriptors
    const writeRequest = write?.parameters[0]?.codec.create()
    expect(writeRequest?.parse({ root: '/ws', rel: 'a.txt', content: 'x' })).toEqual({ root: '/ws', rel: 'a.txt', content: 'x' })
    // 0.17:expectedVersion 是并发保护的一部分,codec 必须放行
    expect(writeRequest?.parse({ root: '/ws', rel: 'a.txt', content: 'x', expectedSize: 2, expectedVersion: '2:3' }))
      .toEqual({ root: '/ws', rel: 'a.txt', content: 'x', expectedSize: 2, expectedVersion: '2:3' })
    expect(() => writeRequest?.parse({ root: '/ws', rel: 'a.txt', content: 'x', expectedVersion: 2 })).toThrow(/write.request.expectedVersion/)
    expect(() => writeRequest?.parse({ root: '/ws' })).toThrow(/write.request.rel/)
    const searchRequest = search?.parameters[0]?.codec.create()
    expect(searchRequest?.parse({ root: '/ws', query: 'q', ignore: ['node_modules'] }))
      .toEqual({ root: '/ws', query: 'q', ignore: ['node_modules'] })
    expect(() => searchRequest?.parse({ root: '/ws', query: 1 })).toThrow(/contentSearch.request.query/)
    const changesRequest = changes?.parameters[0]?.codec.create()
    expect(changesRequest?.parse({ sessionId: 's1', seq: 4 })).toEqual({ sessionId: 's1', seq: 4 })
    expect(() => changesRequest?.parse({ sessionId: 's1', seq: -1 })).toThrow(/changesSummary.request.seq/)
  })
})

describe('explorer face registry + remote calls', () => {
  const writeFace = (result: unknown): ExplorerFace => ({
    write: async () => result as never,
    contentSearch: async () => ({ ok: true, value: { hits: [], scanned: 0, truncated: false } }),
  })

  afterEach(() => setExplorerFace(null))

  it('reports no-remote before any face is mounted', async () => {
    expect(explorerHostFace()).toBeNull()
    expect(await remoteWrite({ root: '/ws', rel: 'a', content: 'x' })).toMatchObject({ ok: false, code: 'no-remote' })
    expect(await remoteContentSearch({ root: '/ws', query: 'x' })).toMatchObject({ ok: false, code: 'no-remote' })
  })

  it('maps a successful write result', async () => {
    setExplorerFace(writeFace({ ok: true, value: { size: 3, version: '3:1', path: '/ws/a.txt' } }))
    expect(await remoteWrite({ root: '/ws', rel: 'a.txt', content: 'abc' })).toEqual({ ok: true, size: 3, version: '3:1' })
  })

  it('passes a typed Host failure code through (file-changed)', async () => {
    setExplorerFace(writeFace({ ok: false, error: { code: 'workspace-explorer/file-changed', message: 'conflict' } }))
    const result = await remoteWrite({ root: '/ws', rel: 'a.txt', content: 'x' })
    expect(result).toMatchObject({ ok: false, code: 'workspace-explorer/file-changed', error: 'conflict' })
  })

  it('rejects a malformed write response instead of reporting success', async () => {
    setExplorerFace(writeFace({ ok: true, value: { size: 'nope' } }))
    expect(await remoteWrite({ root: '/ws', rel: 'a.txt', content: 'x' })).toMatchObject({ ok: false, code: 'bad-response' })
  })

  it('folds a carrier throw into the failure branch', async () => {
    setExplorerFace({ write: async () => { throw new Error('offline') }, contentSearch: async () => ({ ok: true, value: { hits: [], scanned: 0, truncated: false } }) })
    expect(await remoteWrite({ root: '/ws', rel: 'a.txt', content: 'x' })).toMatchObject({ ok: false, code: 'local-error', error: 'offline' })
  })

  it('maps content search hits and passes failures through', async () => {
    const hit = { rel: 'a.ts', name: 'a.ts', line: 2, text: 'lookup', start: 0, end: 6 }
    setExplorerFace({
      write: async () => ({ ok: false, error: { code: 'x' } }),
      contentSearch: async () => ({ ok: true, value: { hits: [hit], scanned: 4, truncated: true } }),
    })
    expect(await remoteContentSearch({ root: '/ws', query: 'lookup' })).toEqual({ ok: true, hits: [hit], scanned: 4, truncated: true })
    setExplorerFace({
      write: async () => ({ ok: false, error: { code: 'x' } }),
      contentSearch: async () => ({ ok: false, error: { code: 'workspace-explorer/search-failed', message: 'boom' } }),
    })
    expect(await remoteContentSearch({ root: '/ws', query: 'lookup' })).toMatchObject({ ok: false, code: 'workspace-explorer/search-failed' })
  })
})

describe('explorer face edge cases', () => {
  afterEach(() => setExplorerFace(null))

  it('keeps the face registered until it is explicitly cleared', () => {
    const face: ExplorerFace = {
      write: async () => ({ ok: true, value: { size: 0, version: '0:0', path: '/ws/a' } }),
      contentSearch: async () => ({ ok: true, value: { hits: [], scanned: 0, truncated: false } }),
    }
    setExplorerFace(face)
    expect(explorerHostFace()).toBe(face)
    setExplorerFace(null)
    expect(explorerHostFace()).toBeNull()
  })

  it('rejects a malformed contentSearch response instead of reporting empty hits', async () => {
    setExplorerFace({
      write: async () => ({ ok: false, error: { code: 'x' } }),
      contentSearch: async () => ({ ok: true, value: { hits: 'nope' } as never }),
    })
    expect(await remoteContentSearch({ root: '/ws', query: 'q' })).toMatchObject({ ok: false, code: 'bad-response' })
  })

  it('sends the whole request through to the mounted face', async () => {
    const seen: unknown[] = []
    const controller = new AbortController()
    setExplorerFace({
      write: async (request, signal) => {
        seen.push({ request, aborted: signal?.aborted })
        return { ok: true, value: { size: 1, version: '1:0', path: '/ws/a' } }
      },
      contentSearch: async () => ({ ok: true, value: { hits: [], scanned: 0, truncated: false } }),
    })
    await remoteWrite({ root: '/ws', rel: 'a', content: 'x', expectedSize: 2, sessionId: 's1' }, controller.signal)
    expect(seen).toEqual([{ request: { root: '/ws', rel: 'a', content: 'x', expectedSize: 2, sessionId: 's1' }, aborted: false }])
  })
})

describe('ExplorerRemoteLike', () => {
  it('is structurally the slice of ctx.remote the client plugin mounts through', () => {
    const mounted: unknown[] = []
    const remote: ExplorerRemoteLike = {
      async $mount(contribution) {
        mounted.push(contribution)
        return async () => {}
      },
      get workspaceExplorer() { return undefined },
    }
    void remote.$mount(EXPLORER_CONTRIBUTION)
    expect(mounted).toEqual([EXPLORER_CONTRIBUTION])
  })
})


// ---------------------------------------------------------------------------
// 0.15:二进制读(真附件)与改动摘要 Remote
// ---------------------------------------------------------------------------

describe('remoteReadBytes (binary reads for attachment drags)', () => {
  afterEach(() => setWorkspaceFilesFace(null))

  const bytesFace = (result: unknown): WorkspaceFilesFace => ({
    list: async () => ({ ok: true, value: { path: '', entries: [], truncated: false } }),
    read: async () => ({ ok: true, value: { absolutePath: '/ws/a', version: 'v', offset: 1, text: '', lines: 0, eof: true } }),
    readBytes: async () => result as never,
    stat: async () => ({ ok: true, value: { absolutePath: '/ws/a', version: 'v' } }),
    search: async () => ({ ok: true, value: { matches: [], truncated: false, incomplete: false } }),
    changes: async function* () { /* no frames */ },
  })

  it('reports no-remote when the platform face is absent or lacks readBytes', async () => {
    expect(await remoteReadBytes(local(), '/ws/a.png', 1024)).toMatchObject({ ok: false, code: 'no-remote' })
    const legacy: WorkspaceFilesFace = { ...bytesFace(null) }
    delete (legacy as { readBytes?: unknown }).readBytes
    setWorkspaceFilesFace(legacy)
    expect(await remoteReadBytes(local(), '/ws/a.png', 1024)).toMatchObject({ ok: false, code: 'no-binary-face' })
  })

  it('maps a complete byte window and refuses partial or oversized reads', async () => {
    const data = new Uint8Array([1, 2, 3])
    setWorkspaceFilesFace(bytesFace({ ok: true, value: { absolutePath: '/ws/a.png', version: 'v', bytes: 3, offset: 0, data, eof: true } }))
    expect(await remoteReadBytes(local(), '/ws/a.png', 1024)).toMatchObject({ ok: true, size: 3, absolutePath: '/ws/a.png', eof: true })
    setWorkspaceFilesFace(bytesFace({ ok: true, value: { absolutePath: '/ws/a.png', version: 'v', bytes: 3, offset: 0, data, eof: false } }))
    expect(await remoteReadBytes(local(), '/ws/a.png', 1024)).toMatchObject({ ok: false, code: 'workspace-file/too-large' })
    setWorkspaceFilesFace(bytesFace({ ok: true, value: { absolutePath: '/ws/a.png', version: 'v', bytes: 4096, offset: 0, data, eof: true } }))
    expect(await remoteReadBytes(local(), '/ws/a.png', 1024)).toMatchObject({ ok: false, code: 'workspace-file/too-large' })
  })

  it('passes Host failures through with their stable code', async () => {
    setWorkspaceFilesFace(bytesFace({ ok: false, error: { code: 'workspace-file/too-large', message: 'cap' } }))
    expect(await remoteReadBytes(local(), '/ws/a.png', 1024)).toMatchObject({ ok: false, code: 'workspace-file/too-large', error: 'cap' })
  })
})

describe('remoteChangesSummary (item 4)', () => {
  afterEach(() => setExplorerFace(null))

  const summary = { turn: 2, files: [{ path: 'a.ts', display: 'a.ts', added: 1, deleted: 0 }], total: 1, added: 1, deleted: 0 }
  const face = (result: unknown): ExplorerFace => ({
    write: async () => ({ ok: false, error: { code: 'x' } }),
    contentSearch: async () => ({ ok: true, value: { hits: [], scanned: 0, truncated: false } }),
    changesSummary: async () => result as never,
  })

  it('reports no-remote before a face with the method is mounted', async () => {
    expect(await remoteChangesSummary({ sessionId: 's1', seq: 2 })).toMatchObject({ ok: false, code: 'no-remote' })
    setExplorerFace({
      write: async () => ({ ok: false, error: { code: 'x' } }),
      contentSearch: async () => ({ ok: true, value: { hits: [], scanned: 0, truncated: false } }),
    })
    expect(await remoteChangesSummary({ sessionId: 's1', seq: 2 })).toMatchObject({ ok: false, code: 'no-remote' })
  })

  it('maps the summary and folds Host failures', async () => {
    setExplorerFace(face({ ok: true, value: summary }))
    expect(await remoteChangesSummary({ sessionId: 's1', seq: 2 })).toEqual({ ok: true, summary })
    setExplorerFace(face({ ok: false, error: { code: 'workspace-explorer/changes-unavailable', message: 'gone' } }))
    expect(await remoteChangesSummary({ sessionId: 's1', seq: 2 }))
      .toMatchObject({ ok: false, code: 'workspace-explorer/changes-unavailable' })
  })

  it('rejects a malformed payload instead of rendering half a summary', async () => {
    setExplorerFace(face({ ok: true, value: { turn: 1, files: 'nope' } }))
    expect(await remoteChangesSummary({ sessionId: 's1', seq: 2 })).toMatchObject({ ok: false, code: 'bad-response' })
  })
})

describe('fileDrag face registry (item 3)', () => {
  afterEach(() => setFileDragFace(null))

  it('keeps the service face until it is cleared', () => {
    const face: FileDragFace = {
      actions: { prepare: async () => ({ start: () => false, release: () => {} }), reportFailure: () => {} },
      read: () => undefined,
    }
    expect(currentFileDragFace()).toBeNull()
    setFileDragFace(face)
    expect(currentFileDragFace()).toBe(face)
    setFileDragFace(null)
    expect(currentFileDragFace()).toBeNull()
  })
})
