/**
 * `write` 安全硬化回归(L5) —— 先红后绿:
 *
 * 1. 拒绝工作区内的 `.git` 段(大小写、嵌套、反斜杠、根目录指向 `.git` 等价形式);
 * 2. 拒绝含反斜杠的相对路径(Windows 下 `\` 是分隔符,统一拒绝避免跨平台语义差);
 * 3. 封住「检查→写入」TOCTOU:在首次校验之后、原子写入之前,若父目录被换成
 *    指向工作区外的符号链接,或目标被换成符号链接,必须在落盘前拒绝。
 *
 * 这些测试通过 `WriteHooks.beforeWrite`(测试接缝,不进 Remote wire)精确地
 * 把竞态窗口固定在首次校验与最终复核之间。
 */
import { describe, expect, it } from 'vitest'
import { lstat, mkdir, mkdtemp, readFile, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveRel, writeWorkspaceFile } from '../src/host/remote'

async function workspace(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'dshwe-hard-'))
}

async function exists(path: string): Promise<boolean> {
  try {
    await lstat(path)
    return true
  } catch {
    return false
  }
}

describe('L5 · .git write protection', () => {
  it.each([
    '.git/config',
    '.git/hooks/pre-commit',
    'sub/.git/config',
    'src/app/.git/HEAD',
    '.GIT/config',
    '.Git/hooks/pre-commit',
    'sub/.GIT/config',
    '.git\\config',
    'sub\\.git\\hooks\\pre-commit',
    '.git./config',
    '.git /config',
  ])('rejects rel %j and leaves the workspace untouched', async (rel) => {
    const root = await workspace()
    try {
      await expect(writeWorkspaceFile({ root, rel, content: 'pwn' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
      const target = join(root, rel.replace(/\\/gu, '/'))
      expect(await exists(target)).toBe(false)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects a requested root that points into .git', async () => {
    const root = await workspace()
    try {
      await mkdir(join(root, '.git', 'hooks'), { recursive: true })
      await expect(writeWorkspaceFile({ root: join(root, '.git'), rel: 'config', content: 'pwn' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
      await expect(writeWorkspaceFile({ root: join(root, '.git', 'hooks'), rel: 'pre-commit', content: 'pwn' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
      expect(await exists(join(root, '.git', 'config'))).toBe(false)
      expect(await exists(join(root, '.git', 'hooks', 'pre-commit'))).toBe(false)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects a workspace symlink that resolves into .git', async () => {
    const root = await workspace()
    try {
      await mkdir(join(root, '.git', 'hooks'), { recursive: true })
      await writeFile(join(root, '.git', 'config'), 'original')
      await writeFile(join(root, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\n')
      await symlink(join(root, '.git'), join(root, 'alias'))
      await expect(writeWorkspaceFile({ root, rel: 'alias/config', content: 'pwn' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
      await expect(writeWorkspaceFile({ root, rel: 'alias/hooks/pre-commit', content: 'pwn' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
      await expect(writeWorkspaceFile({ root, rel: 'alias/new-file', content: 'pwn' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
      expect(await readFile(join(root, '.git', 'config'), 'utf-8')).toBe('original')
      expect(await readFile(join(root, '.git', 'hooks', 'pre-commit'), 'utf-8')).toBe('#!/bin/sh\n')
      expect(await exists(join(root, '.git', 'new-file'))).toBe(false)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects any rel containing a backslash, on every platform', async () => {
    const root = await workspace()
    try {
      await expect(writeWorkspaceFile({ root, rel: 'src\\main.ts', content: 'x' }, { roots: [root] }))
        .rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
      expect(resolveRel('/ws', 'a\\b')).toEqual({ error: 'bad-rel' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('still writes .github and other dot-directories that are not .git', async () => {
    const root = await workspace()
    try {
      const result = await writeWorkspaceFile({ root, rel: '.github/workflows/ci.yml', content: 'name: CI\n' }, { roots: [root] })
      expect(result.path).toBe(join(root, '.github', 'workflows', 'ci.yml'))
      expect(await readFile(result.path, 'utf-8')).toBe('name: CI\n')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})

describe('L5 · check-to-write TOCTOU', () => {
  it('rejects when a parent directory is swapped for an outside symlink before the atomic write', async () => {
    const root = await workspace()
    const outside = await workspace()
    try {
      await mkdir(join(root, 'sub'))
      await expect(writeWorkspaceFile(
        { root, rel: 'sub/new.txt', content: 'pwn' },
        {
          roots: [root],
          beforeWrite: async () => {
            await rename(join(root, 'sub'), join(root, 'sub-moved'))
            await symlink(outside, join(root, 'sub'))
          },
        },
      )).rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
      // 工作区外不会出现文件,也不会有 writeFileAtomic 的临时文件残留
      expect(await exists(join(outside, 'new.txt'))).toBe(false)
      expect(await exists(join(root, 'sub-moved', 'new.txt'))).toBe(false)
    } finally {
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('rejects when a parent directory is swapped for an outside symlink with an existing target', async () => {
    const root = await workspace()
    const outside = await workspace()
    try {
      await mkdir(join(root, 'sub'))
      await writeFile(join(root, 'sub', 'file.txt'), 'inside')
      await writeFile(join(outside, 'file.txt'), 'outside')
      await expect(writeWorkspaceFile(
        { root, rel: 'sub/file.txt', content: 'pwn' },
        {
          roots: [root],
          beforeWrite: async () => {
            await rename(join(root, 'sub'), join(root, 'sub-moved'))
            await symlink(outside, join(root, 'sub'))
          },
        },
      )).rejects.toMatchObject({ code: 'workspace-explorer/path-escapes-root' })
      expect(await readFile(join(outside, 'file.txt'), 'utf-8')).toBe('outside')
      expect(await readFile(join(root, 'sub-moved', 'file.txt'), 'utf-8')).toBe('inside')
    } finally {
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('rejects when the target is swapped for a symlink before the atomic write', async () => {
    const root = await workspace()
    const outside = await workspace()
    try {
      await writeFile(join(root, 'victim.txt'), 'inside')
      await writeFile(join(outside, 'victim.txt'), 'outside')
      await expect(writeWorkspaceFile(
        { root, rel: 'victim.txt', content: 'pwn' },
        {
          roots: [root],
          beforeWrite: async () => {
            await rm(join(root, 'victim.txt'))
            await symlink(join(outside, 'victim.txt'), join(root, 'victim.txt'))
          },
        },
      )).rejects.toMatchObject({ code: 'workspace-explorer/symlink-target' })
      // 链接指向的工作区外文件未被改写;目标链接也没有被 rename 替换成普通文件
      expect(await readFile(join(outside, 'victim.txt'), 'utf-8')).toBe('outside')
      expect((await lstat(join(root, 'victim.txt'))).isSymbolicLink()).toBe(true)
    } finally {
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('allows a benign swap that stays inside the real workspace', async () => {
    const root = await workspace()
    try {
      await mkdir(join(root, 'a'))
      await mkdir(join(root, 'b'))
      const result = await writeWorkspaceFile(
        { root, rel: 'a/new.txt', content: 'ok' },
        {
          roots: [root],
          beforeWrite: async () => {
            await rename(join(root, 'a'), join(root, 'a-moved'))
            await symlink(join(root, 'b'), join(root, 'a'))
          },
        },
      )
      // 路径仍落在真实工作区内:允许写入,新内容落在被指向的 b 目录
      expect(result.path).toBe(join(root, 'a', 'new.txt'))
      expect(await readFile(join(root, 'b', 'new.txt'), 'utf-8')).toBe('ok')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
