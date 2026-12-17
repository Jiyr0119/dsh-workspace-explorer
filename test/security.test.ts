/**
 * 路径安全(0.14 由 HTTP 路由守卫迁移到 Remote 方法)单元测试:
 * 根目录白名单 / `resolveRel` / realpath 包含性 / 符号链接目标拒绝。
 *
 * 这些检查现在是 `workspaceExplorer.write` 的唯一安全边界(SRC 回退不做业务
 * 校验),所以覆盖必须完整。
 */
import { describe, expect, it } from 'vitest'
import { mkdtemp, mkdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  canonicalPathForCompare, isRootAllowed, isSymlinkTarget, isUnderBase, isUnderRealPath,
  resolveAllowedRealRoot, resolveRel, resolveRootPath, staysInsideRealRoot, staysInsideRoot,
} from '../src/host/remote'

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
})

describe('isRootAllowed', () => {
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

  it('defaults to deny: no roots or an empty allowlist rejects everything', () => {
    expect(isRootAllowed(null, '/ws')).toBe(false)
    expect(isRootAllowed([], '/ws')).toBe(false)
  })

  it('allows the filesystem root when it is an allowed root', () => {
    expect(isRootAllowed(['/'], '/etc')).toBe(true)
    expect(isRootAllowed(['/'], '/')).toBe(true)
  })
})

describe('isUnderBase', () => {
  it('accepts equality and children but not lookalikes', () => {
    expect(isUnderBase('/ws', '/ws')).toBe(true)
    expect(isUnderBase('/ws', '/ws/a')).toBe(true)
    expect(isUnderBase('/ws', '/wsx')).toBe(false)
    expect(isUnderBase('', '/ws')).toBe(false)
  })
})

describe('resolveRel', () => {
  it('rejects a missing root', () => {
    expect(resolveRel('', 'a')).toEqual({ error: 'missing-root' })
  })

  it('rejects dangerous relative path segments', () => {
    expect(resolveRel('/ws', '../x')).toEqual({ error: 'bad-rel' })
    expect(resolveRel('/ws', 'a/../b')).toEqual({ error: 'bad-rel' })
    expect(resolveRel('/ws', 'a//b')).toEqual({ error: 'bad-rel' })
    expect(resolveRel('/ws', 'a/./b')).toEqual({ error: 'bad-rel' })
    expect(resolveRel('/ws', './a')).toEqual({ error: 'bad-rel' })
  })

  it('resolves a normal relative path inside the root', () => {
    expect(resolveRel('/ws', 'a/b.ts')).toEqual({ abs: '/ws/a/b.ts' })
  })

  it('normalizes a trailing slash on the root', () => {
    expect(resolveRel('/ws/', 'a')).toEqual({ abs: '/ws/a' })
  })

  it('returns the root unchanged for an empty rel', () => {
    expect(resolveRel('/ws', '')).toEqual({ abs: '/ws' })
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
})

describe('isSymlinkTarget', () => {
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

/**
 * M5 回归:请求的根本身是符号链接时,旧的「以请求 root 的 realpath 为锚点」
 * 会把 /ws/link -> /tmp/out 判成根内。修复后必须锚定在**允许根**的真实路径上。
 */
describe('root symlink escape (M5)', () => {
  it('rejects a requested root that is a symlink pointing outside the allowlist', async () => {
    const registered = await mkdtemp(join(tmpdir(), 'dshwe-ws-'))
    const outside = await mkdtemp(join(tmpdir(), 'dshwe-out-'))
    try {
      await symlink(outside, join(registered, 'link'))
      expect(await resolveAllowedRealRoot([registered], join(registered, 'link'))).toBeNull()
      // 目标本身也必须在允许根的真实路径内
      expect(await staysInsideRealRoot(await realpath(registered), join(registered, 'link', 'x.txt'))).toBe(false)
    } finally {
      await rm(registered, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('rejects a multi-hop symlink chain that leaves the workspace', async () => {
    const registered = await mkdtemp(join(tmpdir(), 'dshwe-ws-'))
    const outside = await mkdtemp(join(tmpdir(), 'dshwe-out-'))
    try {
      await symlink(join(registered, 'hop2'), join(registered, 'hop1'))
      await symlink(outside, join(registered, 'hop2'))
      expect(await resolveAllowedRealRoot([registered], join(registered, 'hop1'))).toBeNull()
    } finally {
      await rm(registered, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('keeps accepting a root symlink that resolves inside the workspace', async () => {
    const registered = await mkdtemp(join(tmpdir(), 'dshwe-ws-'))
    try {
      await mkdir(join(registered, 'real'), { recursive: true })
      await symlink(join(registered, 'real'), join(registered, 'link'))
      const allowed = await resolveAllowedRealRoot([registered], join(registered, 'link'))
      expect(allowed).not.toBeNull()
      expect(allowed?.realRoot).toBe(await realpath(registered))
      expect(await staysInsideRealRoot(allowed?.realRoot ?? '', join(registered, 'link', 'new.txt'))).toBe(true)
    } finally {
      await rm(registered, { recursive: true, force: true })
    }
  })

  it('normalizes Unicode and can compare case-insensitively on demand', () => {
    const composed = '/ws/caf\u00e9'
    const decomposed = '/ws/cafe\u0301'
    // macOS 的 NFD/NFC 两种写法必须视为同一个路径
    expect(isUnderRealPath(composed, `${decomposed}/a.ts`)).toBe(true)
    // Windows 风格的大小写不敏感开关(显式传入便于跨平台单测)
    expect(isUnderRealPath('/WS/Proj', '/ws/proj/a.ts', true)).toBe(true)
    expect(isUnderRealPath('/WS/Proj', '/ws/proj/a.ts', false)).toBe(false)
    expect(canonicalPathForCompare(decomposed)).toBe(composed)
  })
})
