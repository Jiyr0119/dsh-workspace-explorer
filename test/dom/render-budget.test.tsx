// @vitest-environment jsdom
/**
 * 单次渲染预算(真实 `Panel`,假平台列举返回 900 个文件)。
 *
 * 回归点:超过 800 行时只建 800 个 DOM 节点,「显示更多」把上限加回去;
 * roving tabindex 只落在真正渲染出来的行上。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { createHarness, withListing, EN, ROOT } from './harness'
import type { DomHarness } from './harness'

const TOTAL = 900
let h: DomHarness

beforeEach(() => {
  h = createHarness()
  withListing(h, ROOT, Array.from({ length: TOTAL }, (_, index) => ({
    name: `file-${String(index).padStart(3, '0')}.ts`,
    type: 'file' as const,
    size: 1,
  })))
})

describe('render budget', () => {
  // 800 行 × jsdom 的真实 DOM 构建约 5.2s(本机实测),超过项目默认 5s;
  // 只给这两个重用例显式放宽,不把整个 DOM 项目放宽(D4)。
  it('caps the tree at 800 rows and raises the cap from the "show more" button', { timeout: 15000 }, async () => {
    h.mountPanel()
    await screen.findByText('file-000.ts')

    expect(screen.getAllByRole('treeitem')).toHaveLength(800)
    // 只有真正渲染出来的行里才有一个 tab stop
    expect(screen.getAllByRole('treeitem').filter((row) => row.tabIndex === 0)).toHaveLength(1)

    const more = screen.getByRole('button', { name: EN('render.more') })
    fireEvent.click(more)

    await waitFor(() => expect(screen.getAllByRole('treeitem')).toHaveLength(TOTAL))
    // 全部渲染后按钮消失
    expect(screen.queryByRole('button', { name: EN('render.more') })).not.toBeInTheDocument()
  })

  it('does not render a "show more" button when every row fits', async () => {
    h = createHarness()
    withListing(h, ROOT, Array.from({ length: 10 }, (_, index) => ({
      name: `small-${index}.ts`,
      type: 'file' as const,
    })))
    h.mountPanel()
    await screen.findByText('small-0.ts')
    expect(screen.getAllByRole('treeitem')).toHaveLength(10)
    expect(screen.queryByRole('button', { name: EN('render.more') })).not.toBeInTheDocument()
  })

  it('keeps keyboard End on the last rendered row, not on an unrendered one', { timeout: 15000 }, async () => {
    h.mountPanel()
    await screen.findByText('file-000.ts')
    const tree = screen.getByRole('tree', { name: 'File Search' })
    fireEvent.keyDown(tree, { key: 'End' })
    // 渲染上限内的最后一行是 file-799.ts(而不是 file-899.ts)
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'file-799.ts')
    expect(document.activeElement).toBeInTheDocument()
  })
})
