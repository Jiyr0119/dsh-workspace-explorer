/**
 * `workspaceExplorer` Remote 服务契约与写入安全测试。
 *
 * 这里覆盖三件事:
 * 1. Host 半区确实是网关 SRC 反射能发现的形状(`typertRemote` 绑定 + 原型上的
 *    direct 方法标记 + 简单标识符参数);
 * 2. 写入的全部安全/一致性检查(根白名单、越界、符号链接、体积、冲突、原子替换);
 * 3. 服务级门禁:内容搜索在根不允许 / 没有子进程服务时给出稳定错误码。
 */
import { describe, expect, it } from 'vitest'
import { mkdtemp, chmod, lstat, mkdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { remoteMethods } from '@deepseek-ai/dsh-typert-protocol'
import {
  CHANGES_MAX_FILES, EXPLORER_NAMESPACE, WRITE_MAX_BYTES, WorkspaceExplorerService, parseChangesSummaryRequest,
  parseContentSearchRequest, parseWriteRequest, sanitizeChangesSummary, versionOf, writeWorkspaceFile,
  type WorkspaceChangesLike, type WorkspaceRegistryLike,
} from '../src/host/remote'

/** 假 Cordis Context:记录 service 注册,并按需同步回调 `ctx.inject`。 */
interface FakeContext {
  readonly ctx: unknown
  readonly provided: Map<string, unknown>
  readonly injected: string[][]
}

function fakeContext(services: Record<string, unknown> = {}): FakeContext {
  const provided = new Map<string, unknown>()
  const injected: string[][] = []
  const scopeFor = (deps: string[]): Record<string, unknown> => {
    const scope: Record<string, unknown> = {
      effect(fn: () => () => void): () => void { return fn() },
      inject: (inner: string[], callback: (child: unknown) => unknown) => {
        injected.push(inner)
        return callback(scopeFor(inner))
      },
    }
    for (const dep of deps) scope[dep] = services[dep]
    return scope
  }
  const ctx = {
    reflect: {
      props: {},
      provide(name: string, value: unknown): () => void {
        provided.set(name, value)
        return () => { provided.delete(name) }
      },
    },
    root: { reflect: { props: {} } },
    inject(deps: string[], callback: (child: unknown) => unknown) {
      injected.push(deps)
      if (deps.every((dep) => services[dep] !== undefined)) callback(scopeFor(deps))
      return () => {}
    },
  }
  return { ctx, provided, injected }
}

/** 建服务并返回实例。 */
function serviceWith(services: Record<string, unknown> = {}): { service: WorkspaceExplorerService; provided: Map<string, unknown> } {
  const fake = fakeContext(services)
  const service = new WorkspaceExplorerService(fake.ctx as never)
  return { service, provided: fake.provided }
}

/** 临时工作区夹具。 */
async function workspace(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'dshwe-remote-'))
}

describe('WorkspaceExplorerService contract (SRC reflection surface)', () => {
  it('registers itself under the workspaceExplorer service key', () => {
    const { provided } = serviceWith()
    const service = provided.get(EXPLORER_NAMESPACE)
    expect(service).toBeInstanceOf(WorkspaceExplorerService)
  })

  it('carries a typertRemote binding the Gateway can validate', () => {
    const { provided } = serviceWith()
    const service = provided.get(EXPLORER_NAMESPACE) as WorkspaceExplorerService
    expect(service.typertRemote.service).toBe(service)
    expect(service.typertRemote.serviceKey).toBe(EXPLORER_NAMESPACE)
    expect(service.typertRemote.namespace).toBe(EXPLORER_NAMESPACE)
  })

  it('marks exactly the three direct Remote methods', () => {
    const { provided } = serviceWith()
    const service = provided.get(EXPLORER_NAMESPACE) as WorkspaceExplorerService
    const markers = remoteMethods(service).map((marker) => `${marker.method}:${marker.invocation.kind}`)
    expect(markers).toEqual(['write:direct', 'contentSearch:direct', 'changesSummary:direct'])
  })

  it('uses simple identifier parameters, the SRC fallback signature limit', () => {
    const { provided } = serviceWith()
    const service = provided.get(EXPLORER_NAMESPACE) as WorkspaceExplorerService
    for (const method of ['write', 'contentSearch', 'changesSummary'] as const) {
      const source = Function.prototype.toString.call(service[method])
      const open = source.indexOf('(')
      const close = source.indexOf(')', open + 1)
      expect(source.slice(open + 1, close).split(',').map((part) => part.trim())).toEqual(['request', 'signal'])
    }
  })
})

describe('parseWriteRequest / parseContentSearchRequest', () => {
  it('rejects non-objects and missing fields with bad-request', () => {
    expect(() => parseWriteRequest(null)).toThrowError(/write requires a request object/)
    expect(() => parseWriteRequest({ rel: 'a' })).toThrowError(/write.root/)
    expect(() => parseWriteRequest({ root: '/ws' })).toThrowError(/write.rel/)
    expect(() => parseWriteRequest({ root: '/ws', rel: 'a' })).toThrowError(/write.content/)
    expect(() => parseContentSearchRequest([])).toThrowError(/contentSearch requires/)
    expect(() => parseContentSearchRequest({ query: 'x' })).toThrowError(/contentSearch.root/)
    expect(() => parseContentSearchRequest({ root: '/ws' })).toThrowError(/contentSearch.query/)
  })

  it('keeps valid optional fields, trims the query and drops unknown fields', () => {
    expect(parseWriteRequest({
      root: '/ws', rel: 'a.txt', content: 'x', expectedSize: 3, expectedVersion: 'v', sessionId: 's1', extra: true,
    })).toEqual({ root: '/ws', rel: 'a.txt', content: 'x', expectedSize: 3, expectedVersion: 'v', sessionId: 's1' })
    expect(parseContentSearchRequest({ root: '/ws', query: ' q ', ignore: ['node_modules'], sessionId: 's' }))
      .toEqual({ root: '/ws', query: 'q', ignore: ['node_modules'], sessionId: 's' })
  })

  it('rejects malformed or hostile write fields with a typed error', () => {
    const codeOf = (fn: () => unknown): string => {
      try { fn() } catch (error) { return (error as { code?: string }).code ?? 'no-code' }
      return 'no-throw'
    }
    expect(codeOf(() => parseWriteRequest({ root: '/ws', rel: 'a\0b', content: 'x' }))).toBe('workspace-explorer/bad-request')
    expect(() => parseWriteRequest({ root: '/ws', rel: 'x'.repeat(4097), content: 'x' })).toThrowError(/at most 4096/)
    expect(() => parseWriteRequest({ root: '/ws', rel: '', content: 'x' })).toThrowError(/write.rel/)
    expect(() => parseWriteRequest({ root: '  ', rel: 'a', content: 'x' })).toThrowError(/write.root/)
    expect(() => parseWriteRequest({ root: '/ws', rel: 'a', content: 'x', expectedSize: Number.NaN })).toThrowError(/write.expectedSize/)
    expect(() => parseWriteRequest({ root: '/ws', rel: 'a', content: 'x', expectedSize: -1 })).toThrowError(/write.expectedSize/)
    expect(() => parseWriteRequest({ root: '/ws', rel: 'a', content: 'x', expectedSize: 1.5 })).toThrowError(/write.expectedSize/)
    expect(() => parseWriteRequest({ root: '/ws', rel: 'a', content: 'x', expectedVersion: 3 })).toThrowError(/write.expectedVersion/)
    expect(codeOf(() => parseWriteRequest({ root: '/ws', rel: 'a', content: 'x'.repeat(WRITE_MAX_BYTES + 1) })))
      .toBe('workspace-explorer/too-large')
  })

  it('rejects blank/oversized queries and invalid search caps', () => {
    expect(() => parseContentSearchRequest({ root: '/ws', query: '   ' })).toThrowError(/contentSearch.query/)
    expect(() => parseContentSearchRequest({ root: '/ws', query: 'x'.repeat(201) })).toThrowError(/at most 200/)
    expect(() => parseContentSearchRequest({ root: '/ws', query: 'q', maxHits: 0 })).toThrowError(/contentSearch.maxHits/)
    expect(() => parseContentSearchRequest({ root: '/ws', query: 'q', maxFiles: Number.POSITIVE_INFINITY })).toThrowError(/contentSearch.maxFiles/)
    expect(() => parseContentSearchRequest({ root: '/ws', query: 'q', ignore: ['ok', 7] })).toThrowError(/contentSearch.ignore/)
    expect(() => parseContentSearchRequest({ root: '/ws', query: 'q', ignore: ['x'.repeat(257)] })).toThrowError(/at most 256/)
    expect(() => parseContentSearchRequest({
      root: '/ws', query: 'q', ignore: Array.from({ length: 101 }, (_value, index) => `d${String(index)}`),
    })).toThrowError(/at most 100 entries/)
  })

  it('clamps caller-supplied search caps to the server bounds', () => {
    expect(parseContentSearchRequest({ root: '/ws', query: 'q', maxHits: 999, maxFiles: 7, maxFileBytes: 9 * 1024 * 1024, maxPerFile: 99 }))
      .toEqual({ root: '/ws', query: 'q', maxHits: 100, maxFiles: 7, maxFileBytes: 1024 * 1024, maxPerFile: 3 })
  })
})

describe('writeWorkspaceFile safety', () => {
  it('writes inside an allowed workspace and reports size + version', async () => {
    const root = await workspace()
    try {
      const result = await writeWorkspaceFile({ root, rel: 'a.txt', content: 'hello' }, { roots: [root] })
      expect(result.path).toBe(join(root, 'a.txt'))
      expect(result.size).toBe(5)
      expect(result.version).toMatch(/^5:/)
      expect(await readFile(result.path, 'utf-8')).toBe('hello')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects a root outside the allowlist', async () => {
    const root = await workspace()
    try {
      await expect(writeWorkspaceFile({ root, rel: 'a.txt', content: 'x' }, { roots: ['/elsewhere'] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/root-not-allowed' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('defaults to deny when the host has no trustworthy root', async () => {
    const root = await workspace()
    try {
      await expect(writeWorkspaceFile({ root, rel: 'a.txt', content: 'x' }, { roots: null }))
        .rejects.toMatchObject({ code: 'workspace-explorer/root-not-allowed' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects traversal in rel and rels that resolve outside the root', async () => {
    const root = await workspace()
    try {
      await expect(writeWorkspaceFile({ root, rel: '../escape.txt', content: 'x' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
      await expect(writeWorkspaceFile({ root, rel: 'a/../../escape.txt', content: 'x' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects a symlinked write target', async () => {
    const root = await workspace()
    try {
      await writeFile(join(root, 'real.txt'), 'real')
      await symlink(join(root, 'real.txt'), join(root, 'link.txt'))
      await expect(writeWorkspaceFile({ root, rel: 'link.txt', content: 'x' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/symlink-target' })
      // 原文件内容不变
      expect(await readFile(join(root, 'real.txt'), 'utf-8')).toBe('real')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects a requested root that is a symlink escaping the allowlist (M5)', async () => {
    const root = await workspace()
    const outside = await workspace()
    try {
      await symlink(outside, join(root, 'link'))
      await expect(writeWorkspaceFile({ root: join(root, 'link'), rel: 'x.txt', content: 'pwn' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/root-not-allowed' })
      // 工作区外不能出现任何写入
      await expect(readFile(join(outside, 'x.txt'), 'utf-8')).rejects.toThrow()
    } finally {
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('rejects a multi-hop root symlink chain that escapes the allowlist (M5)', async () => {
    const root = await workspace()
    const outside = await workspace()
    try {
      await symlink(join(root, 'hop2'), join(root, 'hop1'))
      await symlink(outside, join(root, 'hop2'))
      await expect(writeWorkspaceFile({ root: join(root, 'hop1'), rel: 'x.txt', content: 'pwn' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/root-not-allowed' })
    } finally {
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('still writes through a symlinked root that resolves inside the allowlist', async () => {
    const root = await workspace()
    try {
      await mkdir(join(root, 'real'), { recursive: true })
      await symlink(join(root, 'real'), join(root, 'link'))
      const result = await writeWorkspaceFile({ root: join(root, 'link'), rel: 'x.txt', content: 'ok' }, { roots: [root] })
      expect(result.path).toBe(join(root, 'link', 'x.txt'))
      expect(await readFile(join(root, 'real', 'x.txt'), 'utf-8')).toBe('ok')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects a target behind a symlinked directory inside the root (M5)', async () => {
    const root = await workspace()
    const outside = await workspace()
    try {
      await writeFile(join(outside, 'secret.txt'), 'secret')
      await symlink(outside, join(root, 'linkdir'))
      await expect(writeWorkspaceFile({ root, rel: 'linkdir/secret.txt', content: 'x' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
      expect(await readFile(join(outside, 'secret.txt'), 'utf-8')).toBe('secret')
    } finally {
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('refuses content above the 8MB cap', async () => {
    const root = await workspace()
    try {
      await expect(writeWorkspaceFile({ root, rel: 'big.txt', content: 'x'.repeat(WRITE_MAX_BYTES + 1) }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/too-large', details: { size: WRITE_MAX_BYTES + 1, limit: WRITE_MAX_BYTES } })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('reports a typed conflict when expectedSize no longer matches', async () => {
    const root = await workspace()
    try {
      await writeFile(join(root, 'a.txt'), 'longer content')
      await expect(writeWorkspaceFile({ root, rel: 'a.txt', content: 'new', expectedSize: 1 }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/file-changed', details: { currentSize: 14 } })
      expect(await readFile(join(root, 'a.txt'), 'utf-8')).toBe('longer content')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('reports a typed conflict when expectedVersion no longer matches', async () => {
    const root = await workspace()
    try {
      await writeFile(join(root, 'a.txt'), 'abc')
      await expect(writeWorkspaceFile({ root, rel: 'a.txt', content: 'new', expectedVersion: '0:0' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/file-changed' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('accepts a matching expectedSize and replaces the content atomically', async () => {
    const root = await workspace()
    try {
      await writeFile(join(root, 'a.txt'), 'abc')
      const result = await writeWorkspaceFile({ root, rel: 'a.txt', content: 'abcdef', expectedSize: 3 }, { roots: [root] })
      expect(result.size).toBe(6)
      expect(await readFile(join(root, 'a.txt'), 'utf-8')).toBe('abcdef')
      expect(result.version).toBe(versionOf(await lstat(join(root, 'a.txt'))))
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('accepts the opaque workspace-files version token the client read from the platform', async () => {
    const root = await workspace()
    try {
      await writeFile(join(root, 'a.txt'), 'abc')
      // 平台 `workspaceFiles.read` 返回的 version(BigIntStats 派生,客户端原样透传)。
      const info = await stat(join(root, 'a.txt'), { bigint: true })
      const platformVersion = `${String(info.dev)}:${String(info.ino)}:${String(info.size)}:${String(info.mtimeNs)}:${String(info.ctimeNs)}`
      const result = await writeWorkspaceFile({ root, rel: 'a.txt', content: 'abcdef', expectedVersion: platformVersion }, { roots: [root] })
      expect(result.size).toBe(6)
      expect(await readFile(join(root, 'a.txt'), 'utf-8')).toBe('abcdef')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('preserves an existing file permission mode across the atomic replace', async () => {
    const root = await workspace()
    try {
      await writeFile(join(root, 'a.sh'), '#!/bin/sh\n')
      await chmod(join(root, 'a.sh'), 0o640)
      await writeWorkspaceFile({ root, rel: 'a.sh', content: '#!/bin/sh\necho hi\n' }, { roots: [root] })
      const mode = (await lstat(join(root, 'a.sh'))).mode & 0o777
      expect(mode).toBe(0o640)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})

describe('write edge cases', () => {
  it('accepts content exactly at the cap', async () => {
    const root = await workspace()
    try {
      const content = 'x'.repeat(WRITE_MAX_BYTES)
      const result = await writeWorkspaceFile({ root, rel: 'max.txt', content }, { roots: [root] })
      expect(result.size).toBe(WRITE_MAX_BYTES)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('allows a new file even when expectedSize is supplied (nothing to conflict with)', async () => {
    const root = await workspace()
    try {
      await expect(writeWorkspaceFile({ root, rel: 'new.txt', content: 'x', expectedSize: 99 }, { roots: [root] }))
        .resolves.toMatchObject({ size: 1 })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('does not treat a lookalike prefix as an allowed root', async () => {
    const root = await workspace()
    try {
      await expect(writeWorkspaceFile({ root: `${root}evil`, rel: 'a.txt', content: 'x' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/root-not-allowed' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('refuses to write when the caller already cancelled', async () => {
    const root = await workspace()
    try {
      const controller = new AbortController()
      controller.abort()
      const { service } = serviceWith({ sandboxPolicy: { workspaceRoot: root } })
      await expect(service.write({ root, rel: 'a.txt', content: 'x' }, controller.signal)).rejects.toThrow()
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('versionOf changes with size and mtime', () => {
    expect(versionOf({ size: 3, mtimeMs: 10.9 })).toBe('3:10')
    expect(versionOf({ size: 4, mtimeMs: 10.9 })).not.toBe(versionOf({ size: 3, mtimeMs: 10.9 }))
    expect(versionOf({ size: 3, mtimeMs: 11.1 })).not.toBe(versionOf({ size: 3, mtimeMs: 10.9 }))
  })

  it('treats an empty rel as the root itself (the atomic replace then fails)', async () => {
    const root = await workspace()
    try {
      await expect(writeWorkspaceFile({ root, rel: '', content: 'x' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/write-failed' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})

describe('service-level gating', () => {
  it('derives allowed roots from the workspace default environments, sandbox root and session cwd', async () => {
    const registryRoot = await workspace()
    const sandboxRoot = await workspace()
    const sessionRoot = await workspace()
    const sid = 'session-1'
    try {
      // 0.4:Workspace.path 已移除;目录由默认环境的 mainDirectory 给出。
      const mainDirectoryCalls: string[] = []
      const registry: WorkspaceRegistryLike = {
        list: () => [
          { defaultEnvironmentId: 'env-1' },
          // 单个环境缺失/异常不应把其它工作区的根一起丢掉。
          { defaultEnvironmentId: 'env-missing' },
        ],
        environments: {
          mainDirectory: (id: string): string => {
            mainDirectoryCalls.push(id)
            if (id !== 'env-1') throw new Error('unknown environment')
            return registryRoot
          },
        },
      }
      const { service } = serviceWith({
        workspaceRegistry: registry,
        sandboxPolicy: { workspaceRoot: sandboxRoot },
        sessions: { get: (id: string) => (id === sid ? { header: { cwd: sessionRoot } } : undefined) },
      })
      const signal = new AbortController().signal
      await expect(service.write({ root: registryRoot, rel: 'a.txt', content: 'x' }, signal))
        .resolves.toMatchObject({ size: 1 })
      // 部署 workspace 根与 Session cwd 也是允许根
      await expect(service.write({ root: sandboxRoot, rel: 'a.txt', content: 'x' }, signal))
        .resolves.toMatchObject({ size: 1 })
      await expect(service.write({ root: sessionRoot, rel: 'a.txt', content: 'x', sessionId: sid }, signal))
        .resolves.toMatchObject({ size: 1 })
      // 未在允许列表里的根(即使它在文件系统上存在)一律拒绝
      await expect(service.write({ root: '/etc', rel: 'passwd', content: 'x' }, signal))
        .rejects.toMatchObject({ code: 'workspace-explorer/root-not-allowed' })
      // Session 未提供时,Session cwd 不参与允许列表
      await expect(service.write({ root: sessionRoot, rel: 'b.txt', content: 'x', sessionId: 'other' }, signal))
        .rejects.toMatchObject({ code: 'workspace-explorer/root-not-allowed' })
      // 每次解析允许根都会重新读取默认环境(不缓存目录,环境变更即时生效)。
      expect(mainDirectoryCalls).toEqual(expect.arrayContaining(['env-1', 'env-missing']))
    } finally {
      await rm(registryRoot, { recursive: true, force: true })
      await rm(sandboxRoot, { recursive: true, force: true })
      await rm(sessionRoot, { recursive: true, force: true })
    }
  })

  it('does not treat a removed legacy Workspace.path (or a missing environments store) as an allowed root', async () => {
    const legacyRoot = await workspace()
    try {
      const legacy = {
        list: () => [{ path: legacyRoot }],
        environments: {
          mainDirectory: (): string => { throw new Error('no default environment') },
        },
      } as unknown as WorkspaceRegistryLike
      const first = serviceWith({ workspaceRegistry: legacy }).service
      await expect(first.write({ root: legacyRoot, rel: 'a.txt', content: 'x' }, new AbortController().signal))
        .rejects.toMatchObject({ code: 'workspace-explorer/root-not-allowed' })

      const noEnvironments = {
        list: () => [{ defaultEnvironmentId: 'env-1' }],
      } as unknown as WorkspaceRegistryLike
      const second = serviceWith({ workspaceRegistry: noEnvironments }).service
      await expect(second.write({ root: legacyRoot, rel: 'a.txt', content: 'x' }, new AbortController().signal))
        .rejects.toMatchObject({ code: 'workspace-explorer/root-not-allowed' })
    } finally {
      await rm(legacyRoot, { recursive: true, force: true })
    }
  })

  it('refuses contentSearch outside the allowed roots', async () => {
    const { service } = serviceWith({ sandboxPolicy: { workspaceRoot: '/deployment-root' } })
    await expect(service.contentSearch({ root: '/etc', query: 'x' }, new AbortController().signal))
      .rejects.toMatchObject({ code: 'workspace-explorer/root-not-allowed' })
  })

  it('refuses contentSearch through a root symlink that leaves the workspace (M5)', async () => {
    const root = await workspace()
    const outside = await workspace()
    try {
      await writeFile(join(outside, 'secret.txt'), 'password')
      await symlink(outside, join(root, 'link'))
      const { service } = serviceWith({ sandboxPolicy: { workspaceRoot: root } })
      // 没有 subprocess 时也要先被根复核拦下(不能先报 search-unavailable)
      await expect(service.contentSearch({ root: join(root, 'link'), query: 'password' }, new AbortController().signal))
        .rejects.toMatchObject({ code: 'workspace-explorer/root-not-allowed' })
    } finally {
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('accepts a root symlink that resolves inside the workspace for contentSearch', async () => {
    const root = await workspace()
    try {
      await mkdir(join(root, 'real'), { recursive: true })
      await symlink(join(root, 'real'), join(root, 'link'))
      const { service } = serviceWith({ sandboxPolicy: { workspaceRoot: root } })
      // 根复核通过后才会走到「宿主没有 subprocess」这条门禁,说明软链未被误杀
      await expect(service.contentSearch({ root: join(root, 'link'), query: 'x' }, new AbortController().signal))
        .rejects.toMatchObject({ code: 'workspace-explorer/search-unavailable' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('reports search-unavailable when the host has no subprocess service', async () => {
    const root = await workspace()
    try {
      const { service } = serviceWith({ sandboxPolicy: { workspaceRoot: root } })
      await expect(service.contentSearch({ root, query: 'x' }, new AbortController().signal))
        .rejects.toMatchObject({ code: 'workspace-explorer/search-unavailable' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})

describe('changesSummary (workspace/changes summaries)', () => {
  const signal = new AbortController().signal
  const summary = {
    turn: 4,
    files: [{ path: 'src/a.ts', display: 'src/a.ts', added: 3, deleted: 1 }],
    total: 1,
    added: 3,
    deleted: 1,
  }

  it('validates the request shape strictly', () => {
    expect(parseChangesSummaryRequest({ sessionId: 's1', seq: 7 })).toEqual({ sessionId: 's1', seq: 7 })
    expect(() => parseChangesSummaryRequest(null)).toThrowError(/changesSummary requires/)
    expect(() => parseChangesSummaryRequest({ seq: 7 })).toThrowError(/changesSummary.sessionId/)
    expect(() => parseChangesSummaryRequest({ sessionId: 's1', seq: -1 })).toThrowError(/changesSummary.seq/)
    expect(() => parseChangesSummaryRequest({ sessionId: 's1', seq: 1.5 })).toThrowError(/changesSummary.seq/)
  })

  it('sanitizes summaries: drops malformed rows, clamps counts and caps the list', () => {
    expect(sanitizeChangesSummary(undefined)).toBeNull()
    const files = Array.from({ length: CHANGES_MAX_FILES + 20 }, (_, index) => ({
      path: `f${String(index)}.ts`, display: `f${String(index)}.ts`, added: index, deleted: 0,
    }))
    const clean = sanitizeChangesSummary({ turn: 2, files, total: files.length, added: 9, deleted: 0 })
    expect(clean?.files).toHaveLength(CHANGES_MAX_FILES)
    expect(sanitizeChangesSummary({
      turn: 0,
      files: [
        { path: '', display: 'nope', added: 1, deleted: 1 },
        { path: 'ok.ts', display: '', added: -2, deleted: 1.5, binary: true },
      ],
      total: 0,
      added: 0,
      deleted: 0,
    } as never)).toMatchObject({
      turn: 1,
      total: 1,
      files: [{ path: 'ok.ts', display: 'ok.ts', added: 0, deleted: 0, binary: true }],
    })
  })

  it('serves the summary from the platform workspaceChanges service', async () => {
    const service = serviceWith({
      workspaceChanges: { summary: (sessionId: string, seq: number) => (sessionId === 's1' && seq === 7 ? summary : undefined) } satisfies WorkspaceChangesLike,
    }).service
    await expect(service.changesSummary({ sessionId: 's1', seq: 7 }, signal)).resolves.toEqual(summary)
    await expect(service.changesSummary({ sessionId: 's1', seq: 8 }, signal))
      .rejects.toMatchObject({ code: 'workspace-explorer/changes-unavailable' })
  })

  it('reports a stable failure code when the host does not mount workspace-changes', async () => {
    const service = serviceWith().service
    await expect(service.changesSummary({ sessionId: 's1', seq: 1 }, signal))
      .rejects.toMatchObject({ code: 'workspace-explorer/changes-unavailable' })
  })

  it('marks exactly the three direct Remote methods on the prototype surface', () => {
    const { provided } = serviceWith()
    const service = provided.get(EXPLORER_NAMESPACE) as WorkspaceExplorerService
    expect(remoteMethods(service).map((marker) => marker.method)).toContain('changesSummary')
  })
})

/**
 * M12:平台 `RemoteInvocation` 只有连接级 Peer 与 principal,没有调用方聊天
 * Session 身份;因此非 owner 调用方不能借 wire `sessionId` 扩大根白名单或读
 * 别的会话摘要。owner / 宿主内受信调用保持原有行为(残余:owner 可传任意
 * 已知 Session id,见 README Security notes)。
 */
describe('M12 · sessionId is not trusted for non-owner callers', () => {
  const signal = new AbortController().signal

  /** 构造带指定 `ctx.invocation` 的 Service(字段形状只取本服务读取的子集)。 */
  function serviceForPrincipal(principal: Record<string, unknown>, services: Record<string, unknown> = {}): WorkspaceExplorerService {
    const fake = fakeContext(services)
    const invocation = {
      request: { namespace: EXPLORER_NAMESPACE, method: 'write', args: {} },
      service: EXPLORER_NAMESPACE,
      peer: { id: 'peer-1', principal, signal, interactions: 'answer' as const, ctx: fake.ctx },
      signal,
    }
    ;(fake.ctx as Record<string, unknown>).invocation = invocation
    return new WorkspaceExplorerService(fake.ctx as never)
  }

  it('rejects a non-owner write that carries a wire sessionId', async () => {
    const root = await workspace()
    try {
      const service = serviceForPrincipal({ kind: 'guest' }, { sandboxPolicy: { workspaceRoot: root } })
      await expect(service.write({ root, rel: 'a.txt', content: 'pwn', sessionId: 'other-session' }, signal))
        .rejects.toMatchObject({ code: 'workspace-explorer/session-not-bound', details: { sessionId: 'other-session' } })
      await expect(readFile(join(root, 'a.txt'), 'utf-8')).rejects.toThrow()
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects non-owner contentSearch and changesSummary session scopes', async () => {
    const root = await workspace()
    try {
      const services = {
        sandboxPolicy: { workspaceRoot: root },
        workspaceChanges: { summary: () => ({ turn: 1, files: [], total: 0, added: 0, deleted: 0 }) } satisfies WorkspaceChangesLike,
      }
      const service = serviceForPrincipal({ kind: 'guest' }, services)
      await expect(service.contentSearch({ root, query: 'x', sessionId: 'other-session' }, signal))
        .rejects.toMatchObject({ code: 'workspace-explorer/session-not-bound' })
      await expect(service.changesSummary({ sessionId: 'other-session', seq: 1 }, signal))
        .rejects.toMatchObject({ code: 'workspace-explorer/session-not-bound' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('keeps owner and trusted in-process calls working with a sessionId', async () => {
    const root = await workspace()
    const sessionRoot = await workspace()
    try {
      const services = {
        sandboxPolicy: { workspaceRoot: root },
        sessions: { get: (id: string) => (id === 's1' ? { header: { cwd: sessionRoot } } : undefined) },
      }
      const asOwner = serviceForPrincipal({ kind: 'owner' }, services)
      await expect(asOwner.write({ root: sessionRoot, rel: 'a.txt', content: 'ok', sessionId: 's1' }, signal))
        .resolves.toMatchObject({ size: 2 })
      // 没有 invocation(宿主内受信调用/单测直调)时保持原行为
      const { service } = serviceWith(services)
      await expect(service.write({ root: sessionRoot, rel: 'b.txt', content: 'ok', sessionId: 's1' }, signal))
        .resolves.toMatchObject({ size: 2 })
    } finally {
      await rm(root, { recursive: true, force: true })
      await rm(sessionRoot, { recursive: true, force: true })
    }
  })
})
