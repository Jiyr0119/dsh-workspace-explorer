// @vitest-environment jsdom
/**
 * 目录树的可访问语义与键盘导航(真实 `Panel`,真实 `apply()` 接线)。
 *
 * 这些断言在旧版(仅单元测试)里完全缺失:ARIA tree 结构、roving tabindex、
 * 方向键导航、行激活走平台预览。任一项回归都会让本文件失败。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { createHarness, rowByText, withListing, ROOT } from './harness'
import type { DomHarness } from './harness'

let h: DomHarness

beforeEach(() => {
  h = createHarness()
  withListing(h, ROOT, [
    { name: 'src', type: 'directory' },
    { name: 'README.md', type: 'file', size: 2048 },
    { name: 'z.ts', type: 'file', size: 12 },
  ])
  withListing(h, `${ROOT}/src`, [
    { name: 'a.ts', type: 'file', size: 10 },
    { name: 'nested', type: 'directory' },
  ])
})

/** 渲染面板并等到根目录列表出现。 */
async function mountTree(): Promise<HTMLElement> {
  h.mountPanel()
  await screen.findByText('src')
  return screen.getByRole('tree', { name: 'Workspace Files' })
}

describe('workspace tree semantics', () => {
  it('renders directories and files as treeitems with aria-level / aria-expanded', async () => {
    await mountTree()
    const rows = screen.getAllByRole('treeitem')
    expect(rows).toHaveLength(3)
    // 目录在前、文件按名排序(平台语义由 Panel 补上)
    expect(rows.map((row) => row.dataset.navKey)).toEqual(['src', 'README.md', 'z.ts'])

    const dir = rowByText(document.body, 'src')
    expect(dir).toHaveAttribute('aria-level', '1')
    // 未展开的目录:aria-expanded=false
    expect(dir).toHaveAttribute('aria-expanded', 'false')

    const file = rowByText(document.body, 'README.md')
    expect(file).toHaveAttribute('aria-level', '1')
    // 文件没有 aria-expanded(不能把文件伪装成可折叠节点)
    expect(file).not.toHaveAttribute('aria-expanded')
    // 文件行显示格式化后的大小
    expect(file.textContent).toContain('2.0 KB')
  })

  it('keeps exactly one tab stop in the tree (roving tabindex)', async () => {
    await mountTree()
    const stops = screen.getAllByRole('treeitem').filter((row) => row.tabIndex === 0)
    expect(stops).toHaveLength(1)
    expect(stops[0]).toHaveAttribute('data-nav-key', 'src')
    // 其余行必须显式 tabindex=-1(而不是缺省)
    for (const row of screen.getAllByRole('treeitem')) {
      if (row === stops[0]) continue
      expect(row.tabIndex).toBe(-1)
    }
  })

  it('navigates with Arrow Up/Down and keeps the single tab stop in sync', async () => {
    const tree = await mountTree()
    fireEvent.keyDown(tree, { key: 'ArrowDown' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'README.md')
    expect(screen.getAllByRole('treeitem').filter((row) => row.tabIndex === 0)).toHaveLength(1)

    fireEvent.keyDown(tree, { key: 'ArrowDown' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'z.ts')

    // 到底后不越界
    fireEvent.keyDown(tree, { key: 'ArrowDown' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'z.ts')

    fireEvent.keyDown(tree, { key: 'ArrowUp' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'README.md')
  })

  it('expands with Arrow Right, then enters the first child; Arrow Left collapses or goes to the parent', async () => {
    const tree = await mountTree()
    const dir = rowByText(document.body, 'src')
    expect(dir).toHaveAttribute('aria-expanded', 'false')

    // → 展开目录
    fireEvent.keyDown(tree, { key: 'ArrowRight' })
    await waitFor(() => expect(rowByText(document.body, 'a.ts')).toBeInTheDocument())
    expect(rowByText(document.body, 'src')).toHaveAttribute('aria-expanded', 'true')

    // 已展开的目录上再按 → 进入第一个子项(目录优先,故是 src/nested)
    fireEvent.keyDown(tree, { key: 'ArrowRight' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'src/nested')

    // ← 回到父目录
    fireEvent.keyDown(tree, { key: 'ArrowLeft' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'src')

    // 展开的目录上按 ← 收起
    await waitFor(() => expect(rowByText(document.body, 'src')).toHaveAttribute('aria-expanded', 'true'))
    fireEvent.keyDown(tree, { key: 'ArrowLeft' })
    await waitFor(() => expect(rowByText(document.body, 'src')).toHaveAttribute('aria-expanded', 'false'))
    expect(screen.getAllByRole('treeitem')).toHaveLength(3)

    // 收起后 ArrowRight 的双击序列仍可重入
    fireEvent.keyDown(tree, { key: 'ArrowRight' })
    await waitFor(() => expect(rowByText(document.body, 'a.ts')).toBeInTheDocument())
  })

  it('supports Home and End', async () => {
    const tree = await mountTree()
    fireEvent.keyDown(tree, { key: 'End' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'z.ts')
    fireEvent.keyDown(tree, { key: 'Home' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'src')
  })

  it('opens files through the platform preview on click and on Enter (canonical resource address)', async () => {
    await mountTree()
    const file = rowByText(document.body, 'README.md')
    fireEvent.click(file)
    expect(h.recorded.opens).toHaveLength(1)
    // 规范地址:session 身份 + 绝对路径编码(平台按它选择预览渲染器)
    expect(h.recorded.opens[0]?.address).toBe('dsh-resource://file/session/s1//ws/proj/README.md')
    expect(h.recorded.opens[0]?.options).toBeUndefined()

    fireEvent.keyDown(file, { key: 'Enter' })
    expect(h.recorded.opens).toHaveLength(2)
    expect(h.recorded.opens[1]?.address).toBe(h.recorded.opens[0]?.address)
  })

  it('toggles a directory on click instead of opening a preview', async () => {
    await mountTree()
    fireEvent.click(rowByText(document.body, 'src'))
    expect(h.recorded.opens).toHaveLength(0)
    await waitFor(() => expect(rowByText(document.body, 'src')).toHaveAttribute('aria-expanded', 'true'))
  })
})
