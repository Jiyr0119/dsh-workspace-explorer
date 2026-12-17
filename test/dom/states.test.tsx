// @vitest-environment jsdom
/**
 * 空态 / 错误态 / 搜索态与键盘可达性(真实 `Panel`)。
 *
 * 回归点:
 * 1. 目录加载失败时给出可读原因,并能在原地重试恢复(不必切工作区);
 * 2. 空目录不再显示一块没有任何说明的空白;
 * 3. 搜索无结果时提供「清除搜索」动作;按名搜索慢时先显示进度而不是闪空态;
 * 4. 工作区根下拉与搜索框有可读的 aria-label;Esc 清空搜索。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { createHarness, withListing, EN, ROOT } from './harness'
import type { DomHarness } from './harness'

let h: DomHarness

beforeEach(() => {
  h = createHarness()
  withListing(h, ROOT, [
    { name: 'src', type: 'directory' },
    { name: 'README.md', type: 'file', size: 12 },
  ])
})

describe('empty and error states', () => {
  it('explains an empty folder instead of rendering a blank tree', async () => {
    withListing(h, ROOT, [])
    h.mountPanel()
    expect(await screen.findByText(EN('empty.dir'))).toBeInTheDocument()
  })

  it('shows a readable load error and recovers through the retry button', async () => {
    const original = h.workspaceFiles.list
    h.workspaceFiles.list = async () => ({ ok: false, error: { code: 'workspace-file/denied', message: 'denied' } })
    h.mountPanel()

    const error = await screen.findByText(`${EN('load.fail')}denied`)
    expect(error).toBeInTheDocument()
    // 原始错误信息保留(便于排查),但前缀是本地化文案
    h.workspaceFiles.list = original
    fireEvent.click(screen.getByRole('button', { name: EN('retry') }))

    expect(await screen.findByText('README.md')).toBeInTheDocument()
    expect(screen.queryByText(`${EN('load.fail')}denied`)).not.toBeInTheDocument()
  })

  it('announces the workspace-file channel being unavailable in the user language', async () => {
    // 平台面不可用(Remote 返回 no-remote)→ 文案走本地化分支,而不是显示原始错误码
    h.workspaceFiles.list = async () => ({ ok: false, error: { code: 'no-remote' } })
    h.mountPanel()
    expect(await screen.findByText(EN('load.fail.noRemote'))).toBeInTheDocument()
  })
})

describe('search states and keyboard access', () => {
  it('offers a clear-search action when nothing matches', async () => {
    h.mountPanel()
    await screen.findByText('README.md')
    const input = screen.getByRole('textbox', { name: EN('search.ph') })
    fireEvent.change(input, { target: { value: 'nothing-matches' } })

    expect(await screen.findByText(EN('hit.none', { q: 'nothing-matches' }))).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: EN('filter.clear') }))
    await waitFor(() => expect(screen.getByText('README.md')).toBeInTheDocument())
    expect(input).toHaveValue('')
  })

  it('shows name-search progress while the platform search is still pending', async () => {
    h.workspaceFiles.search = () => new Promise(() => {})
    h.mountPanel()
    await screen.findByText('README.md')
    fireEvent.change(screen.getByRole('textbox', { name: EN('search.ph') }), { target: { value: 'slow' } })
    expect(await screen.findByText(EN('hit.name.load'))).toBeInTheDocument()
  })

  it('clears the search with Escape and labels the root selector', async () => {
    h.mountPanel()
    await screen.findByText('README.md')
    const input = screen.getByRole('textbox', { name: EN('search.ph') })
    expect(screen.getByRole('combobox', { name: EN('root.label') })).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'README' } })
    expect(input).toHaveValue('README')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(input).toHaveValue('')
    expect(screen.getByText('README.md')).toBeInTheDocument()
  })
})
