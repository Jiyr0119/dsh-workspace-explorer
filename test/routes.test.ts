import { describe, expect, it } from 'vitest'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import plugin, { createRoutes } from '../src/index'
import type { WsHttpRequest, WsHttpResponse, WsRoute } from '../src/index'

/**
 * 路由级门禁测试。
 *
 * 这些用例遍历 `createRoutes()` 的整张表,而不是逐条手写:将来新增一条路由却
 * 忘记调用 `rejectRequest` / `rejectRoot`,这里的「全表断言」会立刻失败。
 */

/** 假宿主 Context:工作区注册表 + webServer.getOrigin。 */
function hostContext(roots: string[], origin = 'http://127.0.0.1:55829'): { get(name: string): unknown } {
  return {
    get(name: string): unknown {
      if (name === 'workspaceRegistry') return { list: () => roots.map((path) => ({ path })) }
      if (name === 'webServer') return { getOrigin: () => origin }
      return undefined
    },
  }
}

/** 构造请求替身;body 以 JSON 字符串送入异步迭代器。 */
function request(
  body: Record<string, unknown>,
  over: { method?: string; headers?: Record<string, string | string[] | undefined> } = {},
): WsHttpRequest {
  const text = JSON.stringify(body)
  return {
    method: over.method ?? 'POST',
    headers: over.headers ?? { 'content-type': 'application/json' },
    async *[Symbol.asyncIterator]() {
      yield text
    },
  }
}

interface CapturedResponse extends WsHttpResponse {
  body: string
  headers: Record<string, string>
}

/** 响应替身:记录状态、头与 body。 */
function response(): CapturedResponse {
  const captured: CapturedResponse = {
    statusCode: 0,
    headers: {},
    body: '',
    writeHead(status: number, headers?: Record<string, string>) {
      captured.statusCode = status
      if (headers !== undefined) Object.assign(captured.headers, headers)
    },
    end(body?: string | Uint8Array) {
      if (typeof body === 'string') captured.body = body
      else if (body !== undefined) captured.body = Buffer.from(body).toString('utf-8')
    },
  }
  return captured
}

/** 调用一条路由并返回捕获的响应。 */
async function call(route: WsRoute, req: WsHttpRequest): Promise<CapturedResponse & { json: Record<string, unknown> }> {
  const res = response()
  await route.handler(req, res)
  let json: Record<string, unknown> = {}
  try {
    json = JSON.parse(res.body) as Record<string, unknown>
  } catch {
    json = {}
  }
  return { ...res, json }
}

const ROOT = '/ws'
const routes = (): WsRoute[] => createRoutes(hostContext([ROOT]))
const byPath = (path: string): WsRoute => {
  const route = routes().find((candidate) => candidate.path === path)
  if (route === undefined) throw new Error(`route ${path} not found`)
  return route
}

/** 需要根目录参数的路径路由(新增此类路由必须同时登记到这里)。 */
const ROOT_ROUTES = ['/dsh-we/api/list', '/dsh-we/api/peek', '/dsh-we/api/tree', '/dsh-we/api/search', '/dsh-we/api/write'] as const

describe('route table', () => {
  it('exposes exactly the expected paths', () => {
    expect(routes().map((route) => route.path).sort()).toEqual([
      '/dsh-we/api/config',
      '/dsh-we/api/list',
      '/dsh-we/api/peek',
      '/dsh-we/api/search',
      '/dsh-we/api/tree',
      '/dsh-we/api/write',
    ])
  })

  it('declares only exact routes', () => {
    for (const route of routes()) expect(route.kind).toBe('exact')
  })
})

describe('every route is gated', () => {
  it('rejects non-POST for every route', async () => {
    for (const route of routes()) {
      const res = await call(route, request({}, { method: 'GET' }))
      expect(res.statusCode, route.path).toBe(405)
      expect(res.json.error).toBe('method-not-allowed')
    }
  })

  it('rejects non-JSON content types for every route', async () => {
    for (const route of routes()) {
      const res = await call(route, request({}, { headers: { 'content-type': 'application/x-www-form-urlencoded' } }))
      expect(res.statusCode, route.path).toBe(415)
      expect(res.json.error).toBe('unsupported-media-type')
    }
  })

  it('rejects a cross-site origin for every route', async () => {
    for (const route of routes()) {
      const res = await call(route, request({}, {
        headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
      }))
      expect(res.statusCode, route.path).toBe(403)
      expect(res.json.error).toBe('origin-not-allowed')
    }
  })

  it('accepts the configured (non-loopback) origin, so LAN deployments keep working', async () => {
    const lan = createRoutes(hostContext([ROOT], 'http://192.0.2.10:3000'))
    const route = lan.find((candidate) => candidate.path === '/dsh-we/api/config')
    if (route === undefined) throw new Error('config route missing')
    const res = await call(route, request({}, {
      headers: { 'content-type': 'application/json', origin: 'http://192.0.2.10:3000' },
    }))
    expect(res.statusCode).toBe(200)
    expect(res.json.ok).toBe(true)
  })

  it('still rejects a foreign origin on that same LAN host', async () => {
    const lan = createRoutes(hostContext([ROOT], 'http://192.0.2.10:3000'))
    const route = lan.find((candidate) => candidate.path === '/dsh-we/api/config')
    if (route === undefined) throw new Error('config route missing')
    const res = await call(route, request({}, {
      headers: { 'content-type': 'application/json', origin: 'http://192.0.2.99:3000' },
    }))
    expect(res.statusCode).toBe(403)
  })
})

describe('root allowlist', () => {
  it('rejects a root outside every registered workspace for each path route', async () => {
    for (const path of ROOT_ROUTES) {
      const res = await call(byPath(path), request({ root: '/etc', path: '/etc', rel: 'passwd' }))
      expect(res.statusCode, path).toBe(403)
      expect(res.json.error).toBe('root-not-allowed')
    }
  })

  it('rejects a traversal root that only looks like a registered workspace', async () => {
    for (const path of ROOT_ROUTES) {
      const res = await call(byPath(path), request({ root: '/ws/../etc', rel: 'passwd' }))
      expect(res.statusCode, path).toBe(403)
    }
  })

  it('allows a registered workspace and serves the listing', async () => {
    const workspace = await mkdtemp(join(tmpdir(), 'dshwe-routes-'))
    try {
      await writeFile(join(workspace, 'a.ts'), 'x')
      const route = createRoutes(hostContext([workspace])).find((candidate) => candidate.path === '/dsh-we/api/list')
      if (route === undefined) throw new Error('list route missing')
      const res = await call(route, request({ root: workspace, rel: '' }))
      expect(res.statusCode).toBe(200)
      expect(res.json.ok).toBe(true)
      expect((res.json.entries as Array<{ name: string }>).map((entry) => entry.name)).toContain('a.ts')
    } finally {
      await rm(workspace, { recursive: true, force: true })
    }
  })

  it('refuses a symlinked directory that leaves the workspace', async () => {
    const workspace = await mkdtemp(join(tmpdir(), 'dshwe-routes-'))
    const outside = await mkdtemp(join(tmpdir(), 'dshwe-out-'))
    try {
      const { symlink } = await import('node:fs/promises')
      await symlink(outside, join(workspace, 'link'))
      const route = createRoutes(hostContext([workspace])).find((candidate) => candidate.path === '/dsh-we/api/list')
      if (route === undefined) throw new Error('list route missing')
      const res = await call(route, request({ root: workspace, rel: 'link' }))
      expect(res.statusCode).toBe(403)
      expect(res.json.error).toBe('path-escapes-root')
    } finally {
      await rm(workspace, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })
})

describe('root-gate coverage', () => {
  it('root gating covers exactly the routes that read a root, discovered by probing', async () => {
    // 不依赖 ROOT_ROUTES 清单:逐条探测,任何「接受根目录却没有根门禁」的新路由都会落到 unguarded
    const gated: string[] = []
    const unguarded: string[] = []
    for (const route of routes()) {
      const res = await call(route, request({ root: '/etc', path: '/etc', rel: 'passwd' }))
      if (res.statusCode === 403 && res.json.error === 'root-not-allowed') gated.push(route.path)
      else unguarded.push(route.path)
    }
    expect(gated.sort()).toEqual([...ROOT_ROUTES].sort())
    expect(unguarded).toEqual(['/dsh-we/api/config'])
  })
})

describe('apply registration', () => {
  /** 假 Context:记录 effect、模拟 webServer.register 的重复注册拒绝。 */
  function fakeContext(): { ctx: never; registered: Map<string, () => void>; disposers: Array<() => void> } {
    const registered = new Map<string, () => void>()
    const disposers: Array<() => void> = []
    const ctx = {
      effect(fn: () => () => void): void {
        disposers.push(fn())
      },
      webServer: {
        register(route: WsRoute): () => void {
          if (registered.has(route.path)) throw new Error(`duplicate exact route ${route.path}`)
          const dispose = (): void => { registered.delete(route.path) }
          registered.set(route.path, dispose)
          return dispose
        },
      },
      get(name: string): unknown {
        if (name === 'workspaceRegistry') return { list: () => [{ path: ROOT }] }
        if (name === 'webServer') return this.webServer
        return undefined
      },
    }
    return { ctx: ctx as never, registered, disposers }
  }

  it('registers every route once and unregisters them on dispose', () => {
    const { ctx, registered, disposers } = fakeContext()
    plugin.apply(ctx, {})
    expect([...registered.keys()].sort()).toEqual(routes().map((route) => route.path).sort())
    expect(disposers.length).toBe(registered.size)
    for (const dispose of disposers) dispose()
    expect(registered.size).toBe(0)
  })

  it('can be applied again after disposal (HMR / patch reload) without duplicate-route errors', () => {
    const { ctx, registered, disposers } = fakeContext()
    plugin.apply(ctx, {})
    for (const dispose of disposers) dispose()
    expect(() => plugin.apply(ctx, {})).not.toThrow()
    expect(registered.size).toBe(routes().length)
  })
})

describe('write route', () => {
  it('rejects a body above the size cap', async () => {
    const workspace = await mkdtemp(join(tmpdir(), 'dshwe-routes-'))
    try {
      const route = createRoutes(hostContext([workspace])).find((candidate) => candidate.path === '/dsh-we/api/write')
      if (route === undefined) throw new Error('write route missing')
      const res = await call(route, request({ root: workspace, rel: 'big.txt', content: 'x'.repeat(8 * 1024 * 1024 + 1) }))
      expect(res.statusCode).toBe(413)
      expect(res.json.error).toBe('too-large')
    } finally {
      await rm(workspace, { recursive: true, force: true })
    }
  })
})

describe('config route', () => {
  it('needs no root and returns the live runtime config', async () => {
    const res = await call(byPath('/dsh-we/api/config'), request({}))
    expect(res.statusCode).toBe(200)
    expect(res.json.ok).toBe(true)
    expect(Array.isArray(res.json.ignore)).toBe(true)
  })
})
