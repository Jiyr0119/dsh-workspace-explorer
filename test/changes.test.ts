/**
 * 0.15 项 4 的数据层测试:从 Session 事件窗口找 `workspace/changes` 公告,
 * 并把 Host 摘要映射成面板行(相对/绝对路径、行数、二进制/过大标记)。
 */
import { describe, expect, it } from 'vitest'
import { changedRows, latestChangesAnnouncement } from '../src/client/changes'
import type { ChangesSummaryLike, SessionEventEntryLike } from '../src/client/changes'

const event = (seq: number, turn: number): SessionEventEntryLike => ({
  type: 'event',
  event: { type: 'workspace/changes', seq, data: { turn } },
})

describe('latestChangesAnnouncement', () => {
  it('returns null for an empty or announcement-free window', () => {
    expect(latestChangesAnnouncement([])).toBeNull()
    expect(latestChangesAnnouncement([{ type: 'event', event: { type: 'turn/start', seq: 1, data: { turn: 1 } } }])).toBeNull()
  })

  it('returns the latest announcement, ignoring transient frames', () => {
    const entries: SessionEventEntryLike[] = [
      event(4, 1),
      { type: 'transient', event: { type: 'workspace/changes', seq: 9, data: { turn: 9 } } },
      event(12, 2),
    ]
    expect(latestChangesAnnouncement(entries)).toEqual({ seq: 12, turn: 2 })
  })

  it('skips malformed payloads and sequences', () => {
    const entries: SessionEventEntryLike[] = [
      event(3, 1),
      { type: 'event', event: { type: 'workspace/changes', seq: 7, data: { turn: 0 } } },
      { type: 'event', event: { type: 'workspace/changes', seq: -1, data: { turn: 2 } } },
      { type: 'event', event: { type: 'workspace/changes', seq: 8, data: null } },
    ]
    expect(latestChangesAnnouncement(entries)).toEqual({ seq: 3, turn: 1 })
  })
})

describe('changedRows', () => {
  const summary = (files: ChangesSummaryLike['files']): ChangesSummaryLike => ({
    turn: 3, files, total: files.length, added: 5, deleted: 2,
  })

  it('returns nothing without a summary', () => {
    expect(changedRows(null, '/ws')).toEqual([])
    expect(changedRows(undefined, '/ws')).toEqual([])
    expect(changedRows({ turn: 1, files: [] }, '/ws')).toEqual([])
  })

  it('resolves workspace-relative paths against the panel root', () => {
    const rows = changedRows(summary([{ path: 'src/a.ts', display: 'src/a.ts', added: 3, deleted: 1 }]), '/ws')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      key: 'change:src/a.ts', path: '/ws/src/a.ts', rel: 'src/a.ts', name: 'a.ts',
      display: 'src/a.ts', added: 3, deleted: 1, binary: false, oversized: false,
    })
  })

  it('keeps absolute paths outside the root and labels them with display', () => {
    const rows = changedRows(summary([
      { path: '/elsewhere/b.ts', display: '~/elsewhere/b.ts', added: 1, deleted: 0 },
      { path: '../shared/c.ts', display: '../shared/c.ts', added: 0, deleted: 4 },
    ]), '/ws')
    expect(rows[0]).toMatchObject({ path: '/elsewhere/b.ts', name: 'b.ts', rel: '~/elsewhere/b.ts' })
    // A `../` path is not absolute: it joins the root, then falls back to display.
    expect(rows[1]).toMatchObject({ path: '/ws/../shared/c.ts', rel: '../shared/c.ts', name: 'c.ts' })
  })

  it('clamps counts, keeps binary/oversized flags and drops malformed rows', () => {
    const rows = changedRows(summary([
      { path: 'bin.dat', display: 'bin.dat', binary: true },
      { path: 'big.bin', display: 'big.bin', oversized: true, added: -3 },
      { path: '', display: 'nope' },
      { display: 'no-path' },
    ]), '/ws')
    expect(rows.map((row) => row.path)).toEqual(['/ws/bin.dat', '/ws/big.bin'])
    expect(rows[0]?.binary).toBe(true)
    expect(rows[1]).toMatchObject({ oversized: true, added: 0 })
  })

  it('deduplicates by raw path and honors the limit', () => {
    const files = Array.from({ length: 5 }, (_, index) => ({
      path: `f${String(index)}.ts`, display: `f${String(index)}.ts`, added: index, deleted: 0,
    }))
    files.push({ path: 'f0.ts', display: 'f0.ts', added: 9, deleted: 9 })
    expect(changedRows(summary(files), '/ws', 3)).toHaveLength(3)
    expect(changedRows(summary(files), '/ws')).toHaveLength(5)
  })

  it('keeps paths as-is when the panel root is unknown', () => {
    const rows = changedRows(summary([{ path: 'src/a.ts', display: 'src/a.ts' }]), null)
    expect(rows[0]).toMatchObject({ path: 'src/a.ts', rel: 'src/a.ts', name: 'a.ts' })
  })
})
