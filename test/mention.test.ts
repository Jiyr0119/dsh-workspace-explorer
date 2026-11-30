/**
 * 0.15 项 2/3 的纯逻辑测试:
 * - `@` 提及语法必须与平台 `user-text-rules.ts` 的 token 规则一致(否则发送后
 *   的引用不会变成可点击文件卡片);
 * - 拖拽分类:图片/PDF → 真附件,文本/目录 → `@引用`,附件通道缺失时退化。
 */
import { describe, expect, it } from 'vitest'
import {
  attachMediaType, dragPayloadFor, isAttachableName, mentionFor, mentionToken, normalizeSlashes,
  preferRelativePath, relativeWithin,
} from '../src/client/mention'

const relativeContext = { root: '/ws', cwd: '/ws', refStyle: 'relative' as const }
const absoluteContext = { root: '/ws', cwd: '/ws', refStyle: 'absolute' as const }
const otherRoot = { root: '/other', cwd: '/ws', refStyle: 'relative' as const }

describe('mentionToken (platform @ grammar)', () => {
  it('writes a bare token for whitespace-free paths', () => {
    expect(mentionToken('src/a.ts')).toBe('@src/a.ts')
    expect(mentionToken('/abs/b.ts')).toBe('@/abs/b.ts')
  })

  it('quotes paths carrying whitespace, keeping the directory slash inside the quotes', () => {
    expect(mentionToken('docs/my notes.md')).toBe('@"docs/my notes.md"')
    expect(mentionToken('docs/my folder/')).toBe('@"docs/my folder/"')
  })

  it('falls back to a best-effort token when the grammar cannot express the path', () => {
    expect(mentionToken('a\tb.ts')).toBe('@a\tb.ts')
    expect(mentionToken('a "b" c.ts')).toBe('@a "b" c.ts')
  })
})

describe('mentionFor (relative vs absolute)', () => {
  it('uses the relative path only when the panel root is the session workspace', () => {
    expect(mentionFor(relativeContext, { path: '/ws/src/a.ts', rel: 'src/a.ts', kind: 'file' })).toBe('@src/a.ts')
    expect(mentionFor(absoluteContext, { path: '/ws/src/a.ts', rel: 'src/a.ts', kind: 'file' })).toBe('@/ws/src/a.ts')
    expect(mentionFor(otherRoot, { path: '/other/src/a.ts', rel: 'src/a.ts', kind: 'file' })).toBe('@/other/src/a.ts')
  })

  it('derives the relative path from the absolute path when rel is omitted', () => {
    expect(mentionFor(relativeContext, { path: '/ws/src/a.ts', kind: 'file' })).toBe('@src/a.ts')
  })

  it('keeps a trailing slash for directories and rejects paths outside the root as relative', () => {
    expect(mentionFor(relativeContext, { path: '/ws/docs', rel: 'docs', kind: 'directory' })).toBe('@docs/')
    expect(mentionFor(relativeContext, { path: '/etc/hosts', kind: 'file' })).toBe('@/etc/hosts')
  })

  it('quotes relative and absolute paths that contain spaces', () => {
    expect(mentionFor(relativeContext, { path: '/ws/my notes.md', rel: 'my notes.md', kind: 'file' })).toBe('@"my notes.md"')
    expect(mentionFor(relativeContext, { path: '/ws/my folder', rel: 'my folder', kind: 'directory' })).toBe('@"my folder/"')
    expect(mentionFor(absoluteContext, { path: '/ws/my notes.md', rel: 'my notes.md', kind: 'file' })).toBe('@"/ws/my notes.md"')
  })

  it('never appends a line suffix (line numbers are not part of the token)', () => {
    expect(mentionFor(relativeContext, { path: '/ws/src/a.ts', rel: 'src/a.ts', kind: 'file' })).not.toMatch(/:\d+$/)
  })
})

/**
 * 平台 `user-text-rules.ts` 的 token 规则(逐字复刻):
 * `(?<!\S)(@"[^"\n]+"|@[^\s]+)`;命中后 quoted 去引号,靠结尾 `/` 区分目录。
 * 这里用它反证 mention.ts 的输出确实能被平台解析成"一条完整引用"。
 */
const PLATFORM_TOKEN = /(?<!\S)(@"[^"\n]+"|@[^\s]+)/gu
function platformPaths(text: string): Array<{ path: string; directory: boolean }> {
  const found: Array<{ path: string; directory: boolean }> = []
  for (const match of text.matchAll(PLATFORM_TOKEN)) {
    const token = match[0]
    const raw = token.startsWith('@"') ? token : token.replace(/[.,;:!?，。；：！？]+$/u, '')
    if (raw.length <= 1) continue
    const path = raw.slice(1).replace(/^"|"$/gu, '')
    found.push({ path, directory: path.endsWith('/') })
  }
  return found
}

describe('platform grammar compatibility (dsh-client-ui-reference token rule)', () => {
  it('parses our plain relative and absolute mentions as whole paths', () => {
    expect(platformPaths('先看 @src/a.ts 和 @/abs/b.ts')).toEqual([
      { path: 'src/a.ts', directory: false },
      { path: '/abs/b.ts', directory: false },
    ])
  })

  it('parses quoted paths with spaces back to the original path', () => {
    expect(platformPaths(mentionFor(relativeContext, { path: '/ws/my notes.md', rel: 'my notes.md', kind: 'file' })))
      .toEqual([{ path: 'my notes.md', directory: false }])
    expect(platformPaths(mentionFor(relativeContext, { path: '/ws/my folder', rel: 'my folder', kind: 'directory' })))
      .toEqual([{ path: 'my folder/', directory: true }])
  })

  it('keeps one mention per inserted line (bridge joins with newlines)', () => {
    const first = mentionFor(relativeContext, { path: '/ws/a.ts', rel: 'a.ts', kind: 'file' })
    const second = mentionFor(relativeContext, { path: '/ws/b c.ts', rel: 'b c.ts', kind: 'file' })
    expect(platformPaths(`${first}\n${second}`)).toEqual([
      { path: 'a.ts', directory: false },
      { path: 'b c.ts', directory: false },
    ])
  })
})

describe('path helpers', () => {
  it('normalizes backslashes and leading ./ segments', () => {
    expect(normalizeSlashes('.\\src\\a.ts')).toBe('src/a.ts')
    expect(normalizeSlashes('././a/b')).toBe('a/b')
  })

  it('computes a relative path only inside the root', () => {
    expect(relativeWithin('/ws', '/ws/a/b.ts')).toBe('a/b.ts')
    expect(relativeWithin('/ws/', '/ws/a.ts')).toBe('a.ts')
    expect(relativeWithin('/ws', '/wsx/a.ts')).toBeNull()
    expect(relativeWithin('/ws', '/ws')).toBe('')
  })

  it('marks the panel root as relative only when it equals the session cwd', () => {
    expect(preferRelativePath(relativeContext, { path: '/ws/a.ts', kind: 'file' })).toBe(true)
    expect(preferRelativePath({ root: '/ws/', cwd: '/ws', refStyle: 'relative' }, { path: '/ws/a.ts', kind: 'file' })).toBe(true)
    expect(preferRelativePath(otherRoot, { path: '/other/a.ts', kind: 'file' })).toBe(false)
    expect(preferRelativePath(absoluteContext, { path: '/ws/a.ts', kind: 'file' })).toBe(false)
    expect(preferRelativePath({ root: null, cwd: '/ws', refStyle: 'relative' }, { path: '/ws/a.ts', kind: 'file' })).toBe(false)
  })
})

describe('drag classification (item 3)', () => {
  it('maps images and PDFs to attachment MIME types', () => {
    expect(attachMediaType('a.PNG')).toBe('image/png')
    expect(attachMediaType('a.jpeg')).toBe('image/jpeg')
    expect(attachMediaType('a.webp')).toBe('image/webp')
    expect(attachMediaType('a.gif')).toBe('image/gif')
    expect(attachMediaType('a.pdf')).toBe('application/pdf')
    expect(isAttachableName('a.pdf')).toBe(true)
  })

  it('keeps text, code, markdown and dotfiles on the reference path', () => {
    for (const name of ['a.ts', 'a.md', 'a.txt', 'Makefile', '.env', 'a.pdf.bak']) {
      expect(attachMediaType(name), name).toBeUndefined()
      expect(isAttachableName(name), name).toBe(false)
    }
  })

  it('decides attach only when the attachment channel is available', () => {
    const image = { name: 'shot.png', type: 'file' as const, path: '/ws/shot.png', rel: 'shot.png' }
    expect(dragPayloadFor(image, relativeContext, { canAttach: true })).toEqual({ kind: 'attach', mediaType: 'image/png' })
    expect(dragPayloadFor(image, relativeContext, { canAttach: false }))
      .toEqual({ kind: 'reference', text: '@shot.png' })
  })

  it('keeps directories and text files as references', () => {
    expect(dragPayloadFor({ name: 'src', type: 'directory', path: '/ws/src', rel: 'src' }, relativeContext, { canAttach: true }))
      .toEqual({ kind: 'reference', text: '@src/' })
    expect(dragPayloadFor({ name: 'a.ts', type: 'file', path: '/ws/a.ts', rel: 'a.ts' }, relativeContext, { canAttach: true }))
      .toEqual({ kind: 'reference', text: '@a.ts' })
  })
})
