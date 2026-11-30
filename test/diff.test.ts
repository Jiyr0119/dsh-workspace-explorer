import { describe, expect, it } from 'vitest'
import {
  DIFF_MAX_LINES,
  countLineChanges,
  formatChangeStat,
  splitLines,
  unifiedDiff,
} from '../src/client/diff'

/**
 * 编辑结果回看的纯逻辑:行切分、增删计数、unified diff 渲染与截断。
 * 这里不碰 React / DOM,只钉算法边界。
 */

describe('splitLines', () => {
  it('keeps a trailing newline from creating a phantom line', () => {
    expect(splitLines('a\nb\n')).toEqual(['a', 'b'])
    expect(splitLines('a\nb')).toEqual(['a', 'b'])
  })

  it('treats CRLF and lone CR as line separators', () => {
    expect(splitLines('a\r\nb\r\n')).toEqual(['a', 'b'])
    expect(splitLines('a\rb')).toEqual(['a', 'b'])
    // 行内容不残留回车,CRLF 与 LF 得到同样的行
    expect(splitLines('a\r\nb')).toEqual(splitLines('a\nb'))
  })

  it('maps empty text to zero lines and a lone newline to one empty line', () => {
    expect(splitLines('')).toEqual([])
    expect(splitLines('\n')).toEqual([''])
    expect(splitLines('a\n\n')).toEqual(['a', ''])
  })
})

describe('countLineChanges', () => {
  it('counts pure insertions and deletions', () => {
    expect(countLineChanges('a\nb\n', 'a\nb\nc\n')).toEqual({ added: 1, deleted: 0 })
    expect(countLineChanges('a\nb\nc\n', 'a\nc\n')).toEqual({ added: 0, deleted: 1 })
  })

  it('counts a replacement as one deletion and one addition', () => {
    expect(countLineChanges('a\nb\nc\n', 'a\nB\nc\n')).toEqual({ added: 1, deleted: 1 })
  })

  it('reports zero changes for identical content (rename-like case)', () => {
    expect(countLineChanges('same\ncontent\n', 'same\ncontent\n')).toEqual({ added: 0, deleted: 0 })
    // 路径变化不在本函数里:内容相同就是 0/0,头部不显示 ± 标记
    expect(formatChangeStat(countLineChanges('x', 'x'))).toBe('')
  })

  it('ignores line-ending style and a trailing-newline-only difference', () => {
    expect(countLineChanges('a\r\nb\r\n', 'a\nb\n')).toEqual({ added: 0, deleted: 0 })
    expect(countLineChanges('a', 'a\n')).toEqual({ added: 0, deleted: 0 })
  })

  it('treats a null previous content as a brand-new file', () => {
    expect(countLineChanges(null, 'one\ntwo\nthree\n')).toEqual({ added: 3, deleted: 0 })
    expect(countLineChanges(null, '')).toEqual({ added: 0, deleted: 0 })
  })

  it('handles an empty file being filled and emptied', () => {
    expect(countLineChanges('', 'a\nb\n')).toEqual({ added: 2, deleted: 0 })
    expect(countLineChanges('a\nb\n', '')).toEqual({ added: 0, deleted: 2 })
  })

  it('counts a large rewrite without blowing the DP budget', () => {
    const before = Array.from({ length: 3000 }, (_, i) => `old-${i}`).join('\n')
    const after = Array.from({ length: 2500 }, (_, i) => `new-${i}`).join('\n')
    expect(countLineChanges(before, after)).toEqual({ added: 2500, deleted: 3000 })
  })
})

describe('unifiedDiff', () => {
  it('marks context, additions and deletions with line numbers', () => {
    const diff = unifiedDiff('a\nb\nc\nd\ne\nf\ng\nh\n', 'a\nb\nc\nD\ne\nf\ng\nh\n')
    expect(diff.added).toBe(1)
    expect(diff.deleted).toBe(1)
    expect(diff.truncated).toBe(false)
    expect(diff.lines[0]?.kind).toBe('@')
    expect(diff.lines[0]?.text).toBe('@@ -1,7 +1,7 @@')
    const changed = diff.lines.filter((line) => line.kind !== ' ' && line.kind !== '@')
    expect(changed.map((line) => `${line.kind}${line.text}`)).toEqual(['-d', '+D'])
    const deletedLine = changed[0]
    expect(deletedLine?.oldLine).toBe(4)
    expect(deletedLine?.newLine).toBeNull()
    const addedLine = changed[1]
    expect(addedLine?.oldLine).toBeNull()
    expect(addedLine?.newLine).toBe(4)
    // 上下文 3 行:改动两侧各 3 行
    expect(diff.lines.filter((line) => line.kind === ' ')).toHaveLength(6)
  })

  it('splits distant changes into separate hunks with their own headers', () => {
    const before = Array.from({ length: 20 }, (_, i) => `line-${i}`).join('\n')
    const after = before.split('\n').map((line, index) => (index === 1 || index === 18 ? `${line}-changed` : line)).join('\n')
    const diff = unifiedDiff(before, after)
    const headers = diff.lines.filter((line) => line.kind === '@').map((line) => line.text)
    expect(headers).toHaveLength(2)
    expect(headers[0]).toBe('@@ -1,5 +1,5 @@')
    expect(headers[1]).toBe('@@ -16,5 +16,5 @@')
  })

  it('renders a new file as additions only with a -0,0 header', () => {
    const diff = unifiedDiff(null, 'first\nsecond\n')
    expect(diff.added).toBe(2)
    expect(diff.deleted).toBe(0)
    expect(diff.lines[0]?.text).toBe('@@ -0,0 +1,2 @@')
    expect(diff.lines.filter((line) => line.kind === '+').map((line) => line.text)).toEqual(['first', 'second'])
  })

  it('caps the rendered lines and reports how many were omitted', () => {
    const before = Array.from({ length: 400 }, (_, i) => `line-${i}`).join('\n')
    const after = Array.from({ length: 400 }, (_, i) => `line-${i}-changed`).join('\n')
    const diff = unifiedDiff(before, after, { maxLines: 10 })
    expect(diff.truncated).toBe(true)
    expect(diff.lines).toHaveLength(10)
    expect(diff.omitted).toBe(diff.totalLines - 10)
    expect(diff.omitted).toBeGreaterThan(0)
    expect(diff.added).toBe(400)
    expect(diff.deleted).toBe(400)
    // 默认上限足够大但不无限:200 行
    const big = unifiedDiff(before, after)
    expect(big.lines.length).toBeLessThanOrEqual(DIFF_MAX_LINES)
  })

  it('returns no lines for identical content', () => {
    const diff = unifiedDiff('same\n', 'same\n')
    expect(diff).toMatchObject({ added: 0, deleted: 0, lines: [], totalLines: 0, omitted: 0, truncated: false })
  })

  it('shares one algorithm: unified counts match the standalone counter', () => {
    const cases: Array<[string | null, string]> = [
      [null, 'new\nfile\n'],
      ['', 'a\n'],
      ['a\nb\n', 'a\nB\nb\n'],
      ['a\r\nb\r\n', 'a\nb\nc\n'],
      ['same\n', 'same\n'],
      ['x\ny\nz\n', 'x\nz\n'],
    ]
    for (const [before, after] of cases) {
      const diff = unifiedDiff(before, after)
      expect({ added: diff.added, deleted: diff.deleted }, `${String(before)} -> ${after}`)
        .toEqual(countLineChanges(before, after))
    }
  })

  it('honours the context option', () => {
    const before = Array.from({ length: 10 }, (_, i) => `line-${i}`).join('\n')
    const after = before.split('\n').map((line, index) => (index === 5 ? `${line}-changed` : line)).join('\n')
    const diff = unifiedDiff(before, after, { context: 1 })
    expect(diff.lines.filter((line) => line.kind === ' ')).toHaveLength(2)
  })
})

describe('formatChangeStat', () => {
  it('renders the compact header label', () => {
    expect(formatChangeStat({ added: 3, deleted: 0 })).toBe('+3')
    expect(formatChangeStat({ added: 0, deleted: 2 })).toBe('\u22122')
    expect(formatChangeStat({ added: 3, deleted: 1 })).toBe('+3 \u22121')
    expect(formatChangeStat({ added: 0, deleted: 0 })).toBe('')
  })

  it('clamps negative/garbage counts instead of rendering them', () => {
    expect(formatChangeStat({ added: -2, deleted: Number.NaN })).toBe('')
    expect(formatChangeStat({ added: 2.9, deleted: -1 })).toBe('+2')
  })
})
