import { describe, expect, it } from 'vitest'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  guardRequest, headerValue, isLoopbackOrigin, isRootAllowed, isSymlinkTarget, registeredWorkspaceRoots,
  resolveRootPath, staysInsideRoot,
} from '../src/index'
import type { WsHttpRequest } from '../src/index'

/** 最小请求替身:门禁只读 method/headers。 */
function request(over: { method?: string; headers?: Record<string, string | string[] | undefined> } = {}): WsHttpRequest {
  return {
    method: over.method ?? 'POST',
    headers: over.headers ?? { 'content-type': 'application/json' },
    async *[Symbol.asyncIterator]() { /* no body */ },
  }
}

describe('headerValue', () => {
  it('reads plain and array header values', () => {
    expect(headerValue(request({ headers: { 'content-type': 'application/json' } }), 'content-type')).toBe('application/json')
    expect(headerValue(request({ headers: { origin: ['http://127.0.0.1:1', 'http://x'] } }), 'origin')).toBe('http://127.0.0.1:1')
    expect(headerValue(request({ headers: {} }), 'origin')).toBeUndefined()
  })
})

describe('isLoopbackOrigin', () => {
  it('accepts loopback origins on any port', () => {
    expect(isLoopbackOrigin('http://127.0.0.1:55829')).toBe(true)
    expect(isLoopbackOrigin('http://localhost:3000')).toBe(true)
    expect(isLoopbackOrigin('http://[::1]:55829')).toBe(true)
  })

  it('rejects remote, file and malformed origins', () => {
    expect(isLoopbackOrigin('https://evil.example')).toBe(false)
    expect(isLoopbackOrigin('null')).toBe(false)
    expect(isLoopbackOrigin('file:///tmp/x.html')).toBe(false)
  })
})

describe('guardRequest', () => {
  it('accepts a same-origin JSON POST', () => {
    expect(guardRequest(request())).toBeNull()
    expect(guardRequest(request({ headers: { 'content-type': 'application/json; charset=utf-8', origin: 'http://127.0.0.1:55829' } }))).toBeNull()
  })

  it('rejects non-POST methods', () => {
    expect(guardRequest(request({ method: 'GET' }))).toEqual({ status: 405, error: 'method-not-allowed' })
  })

  it('rejects a cross-site origin', () => {
    expect(guardRequest(request({ headers: { 'content-type': 'application/json', origin: 'https://evil.example' } })))
      .toEqual({ status: 403, error: 'origin-not-allowed' })
  })

  it('accepts an opaque null origin (Electron file://) only with a JSON body', () => {
    expect(guardRequest(request({ headers: { 'content-type': 'application/json', origin: 'null' } }))).toBeNull()
    expect(guardRequest(request({ headers: { 'content-type': 'text/plain', origin: 'null' } })))
      .toEqual({ status: 415, error: 'unsupported-media-type' })
  })

  it('rejects requests the browser marks as cross-site', () => {
    expect(guardRequest(request({ headers: { 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' } })))
      .toEqual({ status: 403, error: 'cross-site-not-allowed' })
    expect(guardRequest(request({ headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' } }))).toBeNull()
  })

  it('rejects non-JSON content types, which is what stops cross-site simple requests', () => {
    for (const contentType of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x', '']) {
      expect(guardRequest(request({ headers: { 'content-type': contentType } })))
        .toEqual({ status: 415, error: 'unsupported-media-type' })
    }
  })
})

describe('resolveRootPath', () => {
  it('collapses dot segments and duplicate separators', () => {
    expect(resolveRootPath('/ws/')).toBe('/ws')
    expect(resolveRootPath('/ws//sub/./')).toBe('/ws/sub')
    expect(resolveRootPath('/ws/../etc')).toBe('/etc')
  })

  it('keeps a filesystem root as its separator', () => {
    expect(resolveRootPath('/')).toBe('/')
  })

  it('rejects relative, empty and blank roots', () => {
    expect(resolveRootPath('')).toBeNull()
    expect(resolveRootPath('   ')).toBeNull()
    expect(resolveRootPath('relative/dir')).toBeNull()
    expect(resolveRootPath('./ws')).toBeNull()
  })

  it('allows the filesystem root to be a registered workspace', () => {
    expect(isRootAllowed(['/'], '/etc')).toBe(true)
    expect(isRootAllowed(['/'], '/')).toBe(true)
  })
})

describe('registeredWorkspaceRoots / isRootAllowed', () => {
  const ctxWith = (registry: unknown): { get(name: string): unknown } => ({ get: () => registry })

  it('returns null when the host has no workspace registry', () => {
    expect(registeredWorkspaceRoots(ctxWith(undefined))).toBeNull()
  })

  it('lists registered workspace paths', () => {
    expect(registeredWorkspaceRoots(ctxWith({ list: () => [{ path: '/a' }, { path: '/b' }] }))).toEqual(['/a', '/b'])
  })

  it('treats a throwing registry as an empty allowlist', () => {
    expect(registeredWorkspaceRoots(ctxWith({ list: () => { throw new Error('not ready') } }))).toEqual([])
  })

  it('allows any root when no registry exists (legacy hosts)', () => {
    expect(isRootAllowed(null, '/anything')).toBe(true)
  })

  it('allows a registered workspace and its descendants only', () => {
    const roots = ['/ws', '/other/']
    expect(isRootAllowed(roots, '/ws')).toBe(true)
    expect(isRootAllowed(roots, '/ws/')).toBe(true)
    expect(isRootAllowed(roots, '/ws/sub/dir')).toBe(true)
    expect(isRootAllowed(roots, '/other')).toBe(true)
    expect(isRootAllowed(roots, '/wsx')).toBe(false)
    expect(isRootAllowed(roots, '/etc')).toBe(false)
    expect(isRootAllowed(roots, '/ws/../etc')).toBe(false)
  })

  it('rejects an empty root when an allowlist exists', () => {
    expect(isRootAllowed(['/ws'], '')).toBe(false)
  })

  it('rejects every root when the registry reported none', () => {
    expect(isRootAllowed([], '/ws')).toBe(false)
  })
})

describe('staysInsideRoot (realpath containment)', () => {
  it('accepts a path inside the root, including a not-yet-existing file', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dshwe-sec-'))
    try {
      await mkdir(join(root, 'src'), { recursive: true })
      await writeFile(join(root, 'src', 'a.ts'), 'x')
      expect(await staysInsideRoot(root, join(root, 'src', 'a.ts'))).toBe(true)
      expect(await staysInsideRoot(root, join(root, 'src', 'new.ts'))).toBe(true)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects traversal that lands outside the root', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dshwe-sec-'))
    try {
      expect(await staysInsideRoot(root, join(root, '..'))).toBe(false)
      expect(await staysInsideRoot(root, join(root, '..', 'escape.ts'))).toBe(false)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects a symlink that points outside the root', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dshwe-sec-'))
    const outside = await mkdtemp(join(tmpdir(), 'dshwe-out-'))
    try {
      await symlink(outside, join(root, 'link'))
      expect(await staysInsideRoot(root, join(root, 'link'))).toBe(false)
      expect(await staysInsideRoot(root, join(root, 'link', 'file.txt'))).toBe(false)
    } finally {
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('allows a symlink that stays inside the root', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dshwe-sec-'))
    try {
      await mkdir(join(root, 'real'))
      await symlink(join(root, 'real'), join(root, 'link'))
      expect(await staysInsideRoot(root, join(root, 'link'))).toBe(true)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('refuses when the root itself is missing', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dshwe-sec-'))
    try {
      expect(await staysInsideRoot(join(root, 'nope', 'deeper'), join(root, 'nope', 'deeper', 'f'))).toBe(false)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('detects a symlink write target', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dshwe-sec-'))
    try {
      await writeFile(join(root, 'plain.txt'), 'x')
      await symlink(join(root, 'plain.txt'), join(root, 'link.txt'))
      expect(await isSymlinkTarget(join(root, 'link.txt'))).toBe(true)
      expect(await isSymlinkTarget(join(root, 'plain.txt'))).toBe(false)
      expect(await isSymlinkTarget(join(root, 'absent.txt'))).toBe(false)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
