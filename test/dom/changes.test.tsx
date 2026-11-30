// @vitest-environment jsdom
/**
 * 「本轮改动」分组(真实 `Panel` + 假 Session 事件窗口 + 假 changesSummary Remote)。
 *
 * 覆盖:平台 `workspace/changes` 公告出现时渲染摘要行、可折叠、没有摘要时整组隐藏。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { createHarness, withListing, ROOT } from './harness'
import type { DomHarness } from './harness'

let h: DomHarness

beforeEach(() => {
  h = createHarness()
  withListing(h, ROOT, [{ name: 'src', type: 'directory' }])
  withListing(h, `${ROOT}/src`, [{ name: 'main.ts', type: 'file' }])
})

/** 等「本轮改动」分组头出现。 */
async function findGroupHeader(): Promise<HTMLElement> {
  return waitFor(() => {
    const header = document.querySelector<HTMLElement>('[data-nav-key="group:changes"]')
    if (header === null) throw new Error('changes group not rendered')
    return header
  })
}

describe('changes-this-turn group', () => {
  it('renders the summary rows returned by the changesSummary remote', async () => {
    h.eventSource.entries = [
      { type: 'event', event: { type: 'workspace/changes', seq: 7, data: { turn: 2 } } },
    ]
    h.explorer.changesSummary = async () => ({
      ok: true,
      value: {
        turn: 2,
        files: [
          { path: 'src/one.ts', display: 'src/one.ts', added: 3, deleted: 1 },
          { path: 'src/two.ts', display: 'src/two.ts', added: 1, deleted: 0 },
        ],
        total: 2,
        added: 4,
        deleted: 1,
      },
    })
    h.mountPanel()
    await screen.findByText('src')

    const header = await findGroupHeader()
    expect(header).toHaveAttribute('role', 'treeitem')
    expect(header).toHaveAttribute('aria-expanded', 'true')

    const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-nav-key^="change:"]'))
    expect(rows).toHaveLength(2)
    expect(rows.map((row) => row.dataset.navKey)).toEqual([
      'change:src/one.ts',
      'change:src/two.ts',
    ])
    expect(rows[0]?.textContent).toContain('one.ts')
    expect(rows[1]?.textContent).toContain('two.ts')
    // 改动行是普通行:同一份 rowFor(预览按钮 / 右键菜单 / 大小)仍然存在
    expect(rows[0]?.querySelectorAll('[role="treeitem"]')).toHaveLength(0)
    expect(rows[0]?.getAttribute('aria-level')).toBe('2')
  })

  it('collapses and re-expands from the group header', async () => {
    h.eventSource.entries = [
      { type: 'event', event: { type: 'workspace/changes', seq: 7, data: { turn: 2 } } },
    ]
    h.explorer.changesSummary = async () => ({
      ok: true,
      value: { turn: 2, files: [{ path: 'src/one.ts', display: 'src/one.ts', added: 1, deleted: 0 }] },
    })
    h.mountPanel()
    await screen.findByText('src')
    const header = await findGroupHeader()

    fireEvent.click(header)
    // 收起时分组头从 fragment 里移出,React 会换一个 DOM 节点:重新查询
    await waitFor(() => {
      expect(document.querySelectorAll('[data-nav-key^="change:"]')).toHaveLength(0)
      expect(document.querySelector('[data-nav-key="group:changes"]')).toHaveAttribute('aria-expanded', 'false')
    })

    fireEvent.click(document.querySelector<HTMLElement>('[data-nav-key="group:changes"]')!)
    await waitFor(() => expect(document.querySelectorAll('[data-nav-key^="change:"]')).toHaveLength(1))
  })

  it('hides the whole group when the remote has no files for the announced turn', async () => {
    h.eventSource.entries = [
      { type: 'event', event: { type: 'workspace/changes', seq: 9, data: { turn: 3 } } },
    ]
    h.explorer.changesSummary = async () => ({
      ok: true,
      value: { turn: 3, files: [], total: 0, added: 0, deleted: 0 },
    })
    let summarized = false
    const empty = h.explorer.changesSummary
    h.explorer.changesSummary = async (...args: unknown[]) => {
      summarized = true
      return empty(...args)
    }
    h.mountPanel()
    await screen.findByText('src')
    // 等摘要请求确实发出后再断言「整组隐藏」
    await waitFor(() => expect(summarized).toBe(true))
    expect(document.querySelector('[data-nav-key="group:changes"]')).toBeNull()
    expect(document.querySelectorAll('[data-nav-key^="change:"]')).toHaveLength(0)
  })

  it('does not render the group when the session has no workspace/changes event', async () => {
    h.mountPanel()
    await screen.findByText('src')
    expect(document.querySelector('[data-nav-key="group:changes"]')).toBeNull()
  })
})
