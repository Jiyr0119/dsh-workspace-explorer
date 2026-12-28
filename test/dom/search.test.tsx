// @vitest-environment jsdom
/**
 * 搜索:输入即过滤(文件名 + 内容),内容命中的 `:line` chip 仍可键盘访问。
 *
 * 关键回归点:搜索模式会替换整棵树;内容命中行必须带行号目标(平台菜单的
 * 「跳到该行」),`:line` chip 点击/右键都不能丢掉行号。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createHarness, rowByText, withListing, EN, ROOT } from './harness'
import type { DomHarness } from './harness'

let h: DomHarness

beforeEach(() => {
  h = createHarness()
  withListing(h, ROOT, [
    { name: 'src', type: 'directory' },
    { name: 'README.md', type: 'file', size: 12 },
  ])
  withListing(h, `${ROOT}/src`, [{ name: 'b.ts', type: 'file', size: 20 }])
  // 按名搜索:只返回一个不在当前展开树里的文件
  h.workspaceFiles.search = async (_sessionId: string, _location: unknown, request: { query: string }) => ({
    ok: true,
    value: {
      matches: request.query === 'foo' ? [{ path: 'docs/foo-notes.md', type: 'file' }] : [],
      truncated: false,
      incomplete: false,
    },
  })
  // 内容搜索:一行命中,带列偏移(用于 <mark> 高亮)
  h.explorer.contentSearch = async () => ({
    ok: true,
    value: {
      hits: [{ rel: 'src/b.ts', name: 'b.ts', line: 12, text: 'const foo = 1', start: 6, end: 9 }],
      scanned: 1,
      truncated: false,
    },
  })
})

describe('search filtering', () => {
  it('filters by file name and content, and shows the :line chip for content hits', async () => {
    const user = userEvent.setup()
    h.mountPanel()
    await screen.findByText('README.md')

    await user.type(screen.getByPlaceholderText(EN('search.ph')), 'foo')

    // 文件名命中:平台按名搜索的结果(名字 + 路径)
    expect(await screen.findByText('File name matches: 1')).toBeInTheDocument()
    const nameRow = rowByText(document.body, 'notes.md')
    expect(nameRow).toHaveAttribute('aria-level', '1')

    // 内容命中:片段与行号 chip
    expect(await screen.findByText('Content matches: 1 lines')).toBeInTheDocument()
    const contentRow = rowByText(document.body, 'b.ts')
    expect(contentRow.textContent).toContain('const')
    expect(contentRow.textContent).toContain('foo')
    const lineChip = Array.from(contentRow.querySelectorAll('span')).find((span) => span.textContent === ':12')
    expect(lineChip).toBeDefined()

    // 搜索模式不再渲染普通目录树(回归:搜索必须替换树,而不是叠加)
    expect(screen.queryByText('README.md')).not.toBeInTheDocument()
  })

  it('keeps the content hit keyboard-reachable through the platform context menu', async () => {
    h.mountPanel()
    await screen.findByText('README.md')
    fireEvent.change(screen.getByPlaceholderText(EN('search.ph')), { target: { value: 'foo' } })
    await screen.findByText('Content matches: 1 lines')

    const contentRow = rowByText(document.body, 'b.ts')
    // 平台 trigger 提供的键盘菜单键(Shift+F10)必须仍挂在行上,且目标带行号
    fireEvent.keyDown(contentRow, { key: 'F10', shiftKey: true })
    expect(h.recorded.menuKeyTargets).toContainEqual({
      kind: 'file',
      value: { sessionId: 's1', path: `${ROOT}/src/b.ts`, line: 12 },
    })
  })

  it('opens the content hit at the exact line when the :line chip is clicked', async () => {
    h.mountPanel()
    await screen.findByText('README.md')
    fireEvent.change(screen.getByPlaceholderText(EN('search.ph')), { target: { value: 'foo' } })
    await screen.findByText('Content matches: 1 lines')

    const contentRow = rowByText(document.body, 'b.ts')
    const lineChip = Array.from(contentRow.querySelectorAll('span')).find((span) => span.textContent === ':12')
    if (lineChip === undefined) throw new Error('missing :line chip')
    fireEvent.click(lineChip)

    expect(h.recorded.opens).toHaveLength(1)
    expect(h.recorded.opens[0]?.address).toBe('dsh-resource://file/session/s1//ws/proj/src/b.ts')
    // 行号按平台的 { params: { line } } 约定传递
    expect(h.recorded.opens[0]?.options).toEqual({ params: { line: 12 } })
  })

  it('clearing the search restores the regular tree', async () => {
    h.mountPanel()
    await screen.findByText('README.md')
    const input = screen.getByPlaceholderText(EN('search.ph'))
    fireEvent.change(input, { target: { value: 'foo' } })
    await screen.findByText('File name matches: 1')

    fireEvent.click(screen.getByRole('button', { name: EN('close') }))
    await waitFor(() => expect(screen.getByText('README.md')).toBeInTheDocument())
    expect(screen.queryByText('File name matches: 1')).not.toBeInTheDocument()
  })
})
