// @vitest-environment jsdom
/**
 * 「最近打开」分组(真实 `Panel`,真实 localStorage)。
 *
 * 回归点:打开预览/插入引用后文件进入树顶分组;分组按 Session 持久化;
 * 清空只清历史;键盘可进入/收起分组;最近行复用普通行的预览与插入动作。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { createHarness, rowByText, withListing, EN, ROOT } from './harness'
import type { DomHarness } from './harness'

let h: DomHarness

beforeEach(() => {
  h = createHarness()
  withListing(h, ROOT, [
    { name: 'src', type: 'directory' },
    { name: 'README.md', type: 'file', size: 32 },
    { name: 'z.ts', type: 'file', size: 12 },
  ])
  withListing(h, `${ROOT}/src`, [{ name: 'a.ts', type: 'file', size: 10 }])
})

/** 渲染面板并等到根目录列表出现。 */
async function mountTree(): Promise<void> {
  h.mountPanel()
  await screen.findByText('README.md')
}

/** 按稳定 nav key 找行(最近行与树内同名,不能只按文本找)。 */
function rowByKey(key: string): HTMLElement {
  const node = document.querySelector<HTMLElement>(`[data-nav-key="${key}"]`)
  if (node === null) throw new Error(`no row with data-nav-key="${key}"`)
  return node
}

/** 点击一次文件行(打开平台预览),等最近分组出现。 */
async function rememberReadme(): Promise<void> {
  fireEvent.click(rowByText(document.body, 'README.md'))
  await screen.findByText(EN('recent.title'))
  await waitFor(() => expect(rowByKey('recent:README.md')).toBeInTheDocument())
}

describe('recent files group', () => {
  it('records a file when it is opened and reuses the ordinary row actions', async () => {
    await mountTree()
    expect(screen.queryByText(EN('recent.title'))).not.toBeInTheDocument()

    await rememberReadme()
    // 分组头 + 最近行都出现在树顶部
    expect(rowByText(document.body, EN('recent.title'))).toHaveAttribute('aria-expanded', 'true')
    expect(rowByText(document.body, EN('recent.count', { n: 1 }))).toBeInTheDocument()

    const recentRow = rowByKey('recent:README.md')
    expect(recentRow).toHaveAttribute('role', 'treeitem')
    // 最近行点击 = 平台预览(与普通文件行一致)
    fireEvent.click(recentRow)
    expect(h.recorded.opens).toHaveLength(2)
    expect(h.recorded.opens[1]?.address).toBe('dsh-resource://file/session/s1//ws/proj/README.md')
  })

  it('persists the list per session across remounts and keeps it newest-first', async () => {
    const first = h.mountPanel()
    await screen.findByText('README.md')
    fireEvent.click(rowByText(document.body, 'README.md'))
    await screen.findByText(EN('recent.title'))
    fireEvent.click(rowByText(document.body, 'z.ts'))
    await waitFor(() => expect(rowByKey('recent:z.ts')).toBeInTheDocument())

    const keys = screen.getAllByRole('treeitem')
      .map((row) => row.dataset.navKey)
      .filter((key) => key !== undefined && key.startsWith('recent:'))
    expect(keys).toEqual(['recent:z.ts', 'recent:README.md'])

    first.unmount()
    h.mountPanel()
    await screen.findByText('README.md')
    // 重新挂载后最近分组从 localStorage 恢复,顺序不变
    await waitFor(() => expect(rowByKey('recent:README.md')).toBeInTheDocument())
    const restored = screen.getAllByRole('treeitem')
      .map((row) => row.dataset.navKey)
      .filter((key) => key !== undefined && key.startsWith('recent:'))
    expect(restored).toEqual(['recent:z.ts', 'recent:README.md'])
  })

  it('clears the history from the group header without touching the tree', async () => {
    await mountTree()
    await rememberReadme()

    fireEvent.click(screen.getByTitle(EN('recent.clear')))
    await waitFor(() => expect(screen.queryByText(EN('recent.title'))).not.toBeInTheDocument())
    // 文件树仍在,文件仍可预览
    expect(screen.getByText('README.md')).toBeInTheDocument()
    fireEvent.click(rowByText(document.body, 'README.md'))
    expect(h.recorded.opens).toHaveLength(2)
  })

  it('navigates into and out of the group with the arrow keys', async () => {
    await mountTree()
    await rememberReadme()
    const tree = screen.getByRole('tree', { name: 'File Search' })

    // 分组是树里的第一个 treeitem,初始 tab stop 落在它上面
    expect(rowByText(document.body, EN('recent.title'))).toHaveAttribute('tabindex', '0')
    fireEvent.keyDown(tree, { key: 'ArrowRight' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'recent:README.md')

    // ↑ 回到分组头后按 ← 收起:最近行从树里消失
    fireEvent.keyDown(tree, { key: 'ArrowUp' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'group:recent')
    fireEvent.keyDown(tree, { key: 'ArrowLeft' })
    await waitFor(() => expect(document.querySelector('[data-nav-key="recent:README.md"]')).toBeNull())

    // 再按 → 展开,最近行回来(折叠状态不丢历史)
    fireEvent.keyDown(tree, { key: 'ArrowRight' })
    await waitFor(() => expect(rowByKey('recent:README.md')).toBeInTheDocument())
  })
})
