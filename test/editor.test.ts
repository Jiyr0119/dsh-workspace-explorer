import { describe, expect, it } from 'vitest'
import {
  buildSaveRequest, currentEditorRequest, editReadFailureText, isAbsoluteWritePath, openEditor, closeEditor,
  resolveWriteTarget, subscribeEditor,
} from '../src/client/editor'

/**
 * 0.17 编辑对话框的纯逻辑:
 * - 绝对路径 → Host `write` 的 {root, rel}(只允许已知可写根,绝不拼 `..`);
 * - 保存请求必须带 `expectedVersion`(平台新鲜度)与 `expectedSize`(旧 Host 兜底);
 * - 编辑器请求总线(预览头部与行右键菜单共用一个模态)。
 */

describe('isAbsoluteWritePath', () => {
  it('accepts POSIX, Windows drive and UNC paths', () => {
    expect(isAbsoluteWritePath('/ws/a.ts')).toBe(true)
    expect(isAbsoluteWritePath('C:\\ws\\a.ts')).toBe(true)
    expect(isAbsoluteWritePath('\\\\server\\share\\a.ts')).toBe(true)
  })

  it('rejects relative paths and empty strings', () => {
    expect(isAbsoluteWritePath('ws/a.ts')).toBe(false)
    expect(isAbsoluteWritePath('./ws/a.ts')).toBe(false)
    expect(isAbsoluteWritePath('')).toBe(false)
  })
})

describe('resolveWriteTarget', () => {
  it('maps a file under the first matching root', () => {
    expect(resolveWriteTarget('/ws/src/a.ts', ['/ws'])).toEqual({ root: '/ws', rel: 'src/a.ts' })
  })

  it('ignores trailing slashes on the candidate root', () => {
    expect(resolveWriteTarget('/ws/src/a.ts', ['/ws/'])).toEqual({ root: '/ws/', rel: 'src/a.ts' })
  })

  it('falls through to a later candidate when the first does not contain the file', () => {
    expect(resolveWriteTarget('/other/src/a.ts', ['/ws', '/other'])).toEqual({ root: '/other', rel: 'src/a.ts' })
  })

  it('never returns a sibling-prefix match (/wsx is not under /ws)', () => {
    expect(resolveWriteTarget('/wsx/a.ts', ['/ws'])).toBeNull()
  })

  it('refuses a file equal to the root and empty/relative roots', () => {
    expect(resolveWriteTarget('/ws', ['/ws'])).toBeNull()
    expect(resolveWriteTarget('/ws/a.ts', ['', '   ', null, undefined, 'relative/ws'])).toBeNull()
  })

  it('normalises Windows separators before matching', () => {
    expect(resolveWriteTarget('C:\\ws\\src\\a.ts', ['C:\\ws'])).toEqual({ root: 'C:\\ws', rel: 'src/a.ts' })
  })

  it('returns null when no candidate contains the file', () => {
    expect(resolveWriteTarget('/elsewhere/a.ts', ['/ws', '/other'])).toBeNull()
  })
})

describe('buildSaveRequest', () => {
  it('carries expectedVersion and expectedSize so a stale editor cannot overwrite', () => {
    expect(buildSaveRequest({ root: '/ws', rel: 'a.ts', content: 'x', version: '2:3', size: 2, sessionId: 's1' }))
      .toEqual({ root: '/ws', rel: 'a.ts', content: 'x', expectedVersion: '2:3', expectedSize: 2, sessionId: 's1' })
  })

  it('omits unknown freshness fields instead of sending null/empty values', () => {
    expect(buildSaveRequest({ root: '/ws', rel: 'a.ts', content: 'x', version: '', size: null }))
      .toEqual({ root: '/ws', rel: 'a.ts', content: 'x' })
    expect(buildSaveRequest({ root: '/ws', rel: 'a.ts', content: 'x' }))
      .toEqual({ root: '/ws', rel: 'a.ts', content: 'x' })
  })

  it('rejects a negative size and an empty session id', () => {
    expect(buildSaveRequest({ root: '/ws', rel: 'a', content: '', size: -1, sessionId: '' }))
      .toEqual({ root: '/ws', rel: 'a', content: '' })
  })
})

describe('editor request bus', () => {
  it('publishes one request at a time and clears it on close', () => {
    const seen: Array<string | null> = []
    const off = subscribeEditor(() => seen.push(currentEditorRequest()?.absolutePath ?? null))
    expect(currentEditorRequest()).toBeNull()
    openEditor({ sessionId: 's1', absolutePath: '/ws/a.ts', roots: ['/ws'] })
    expect(currentEditorRequest()).toMatchObject({ sessionId: 's1', absolutePath: '/ws/a.ts' })
    openEditor({ sessionId: 's1', absolutePath: '/ws/b.ts', roots: ['/ws'] })
    closeEditor()
    expect(currentEditorRequest()).toBeNull()
    off()
    expect(seen).toEqual(['/ws/a.ts', '/ws/b.ts', null])
  })
})

describe('editReadFailureText', () => {
  const t = (key: string): string => `t:${key}`

  it('explains oversized and binary files instead of showing a raw remote error', () => {
    expect(editReadFailureText(t, { code: 'workspace-file/too-large', error: 'too-large' })).toBe('t:edit.too.large')
    expect(editReadFailureText(t, { code: 'workspace-file/not-text', error: 'not-text' })).toBe('t:binary')
  })

  it('keeps the platform message for every other failure', () => {
    expect(editReadFailureText(t, { code: 'workspace-file/not-found', error: 'gone' })).toBe('t:read.failgone')
  })
})
