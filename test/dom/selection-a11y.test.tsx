// @vitest-environment jsdom
/**
 * 多选/键盘/焦点/搜索失败与重试竞态回归(真实 `Panel` + 真实输入桥)。
 *
 * 覆盖本轮修复:
 * - D1:最近行(树里不可见)多选后「插入所选」能真正批量插入;
 * - D2:最近行在未展开的嵌套目录下时 ← 不把焦点指到不存在的父行;
 * - B1:Shift/Ctrl+Space 键盘多选可达,且「插入所选」在树外;
 * - 收起分组后焦点留在组头(UX Top 1);
 * - Esc 在结果行上先清搜索、拦截冒泡(UX Top 2);
 * - 搜索失败 ≠ 无结果,给出本地化原因+重试(UX Top 3);
 * - 常驻 live region 与 aria-busy(W3);重试/刷新竞态(D5);重试按钮移出树(D3/W5)。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { createHarness, rowByText, withListing, EN, ROOT, SESSION } from './harness'
import type { DomHarness } from './harness'
import { RECENT_KEY_PREFIX } from '../../src/client/recent'

let h: DomHarness

const RECENT_KEY = `${RECENT_KEY_PREFIX}${SESSION}`

/** 预置该 Session 的最近文件(绝对路径,最新在前)。 */
function seedRecent(paths: readonly string[]): void {
  localStorage.setItem(RECENT_KEY, JSON.stringify(paths))
}

/** 按稳定 nav key 找行。 */
function rowByKey(key: string): HTMLElement {
  const node = document.querySelector<HTMLElement>(`[data-nav-key="${key}"]`)
  if (node === null) throw new Error(`no row with data-nav-key="${key}"`)
  return node
}

beforeEach(() => {
  h = createHarness()
  withListing(h, ROOT, [
    { name: 'src', type: 'directory' },
    { name: 'README.md', type: 'file', size: 12 },
    { name: 'z.ts', type: 'file', size: 4 },
  ])
  withListing(h, `${ROOT}/src`, [
    { name: 'app', type: 'directory' },
  ])
  withListing(h, `${ROOT}/src/app`, [
    { name: 'a.ts', type: 'file', size: 2 },
    { name: 'b.ts', type: 'file', size: 2 },
  ])
})

describe('D1 recent-row multi-select batch insert', () => {
  it('inserts a recently opened file whose tree row is not visible', async () => {
    seedRecent([`${ROOT}/src/app/a.ts`])
    const drafts: string[] = []
    h.mountDockBridge((text) => drafts.push(text))
    h.mountPanel()
    await screen.findByText('README.md')
    // src 未展开 → 树里没有该文件,只有最近行
    expect(document.querySelector('[data-nav-key="src/app/a.ts"]')).toBeNull()

    fireEvent.click(rowByKey('recent:src/app/a.ts'), { metaKey: true })
    expect(screen.getByText(EN('sel.count', { n: 1 }))).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: EN('sel.insert') }))

    await waitFor(() => expect(drafts).toEqual(['@src/app/a.ts']))
    // 插入成功后选中态清空
    expect(screen.queryByText(EN('sel.count', { n: 1 }))).not.toBeInTheDocument()
  })

  it('extends a Shift range from a recent row into the visible tree', async () => {
    seedRecent([`${ROOT}/z.ts`])
    const drafts: string[] = []
    h.mountDockBridge((text) => drafts.push(text))
    h.mountPanel()
    await screen.findByText('README.md')

    fireEvent.click(rowByKey('recent:z.ts'), { metaKey: true })
    fireEvent.click(rowByText(document.body, 'README.md'), { shiftKey: true })
    // 区间:recent:z.ts → src → README.md(按渲染顺序、按绝对路径去重)
    expect(screen.getByText(EN('sel.count', { n: 3 }))).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: EN('sel.insert') }))
    await waitFor(() => expect(drafts).toEqual(['@z.ts\n@src/\n@README.md']))
  })
})

describe('B1 keyboard multi-select', () => {
  it('selects with Shift+Space and toggles with Ctrl+Space, keeping insert outside the tree', async () => {
    h.mountPanel()
    await screen.findByText('README.md')
    const row = rowByText(document.body, 'README.md')
    row.focus()

    fireEvent.keyDown(row, { key: ' ', shiftKey: true })
    expect(rowByText(document.body, 'README.md')).toHaveAttribute('aria-selected', 'true')
    const insert = screen.getByRole('button', { name: EN('sel.insert') })
    expect(screen.getByRole('tree').contains(insert)).toBe(false)

    fireEvent.keyDown(rowByText(document.body, 'README.md'), { key: ' ', ctrlKey: true })
    expect(rowByText(document.body, 'README.md')).toHaveAttribute('aria-selected', 'false')
    expect(screen.queryByRole('button', { name: EN('sel.insert') })).not.toBeInTheDocument()
  })
})

describe('D2 recent-row arrow navigation', () => {
  it('does not point focus at an unrendered parent when pressing ArrowLeft on a nested recent row', async () => {
    seedRecent([`${ROOT}/src/app/b.ts`, `${ROOT}/src/app/a.ts`])
    h.mountPanel()
    await screen.findByText('README.md')
    const tree = screen.getByRole('tree', { name: 'File Search' })
    rowByKey('group:recent').focus()

    fireEvent.keyDown(tree, { key: 'ArrowRight' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'recent:src/app/b.ts')
    fireEvent.keyDown(tree, { key: 'ArrowDown' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'recent:src/app/a.ts')

    // 父目录 src/app 未渲染 → ← 保持原地,不把 focusedKey 指向不存在的 key
    fireEvent.keyDown(tree, { key: 'ArrowLeft' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'recent:src/app/a.ts')

    // 下一次 ↓ 正常走到树里的下一行(而不是跳回第一个最近行)
    fireEvent.keyDown(tree, { key: 'ArrowDown' })
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'src')
  })
})

describe('recent group focus and keyboard clear', () => {
  it('keeps focus on the group header after collapsing (UX Top 1)', async () => {
    seedRecent([`${ROOT}/README.md`])
    h.mountPanel()
    await screen.findByText(EN('recent.title'))
    const header = rowByKey('group:recent')
    header.focus()
    expect(document.activeElement).toBe(header)

    fireEvent.keyDown(header, { key: 'Enter' })
    await waitFor(() => expect(document.querySelector('[data-nav-key="recent:README.md"]')).toBeNull())
    // 组头节点未被卸载,焦点仍在组头(不是 BODY)
    expect(document.activeElement).toHaveAttribute('data-nav-key', 'group:recent')
    expect(document.activeElement).not.toBe(document.body)
  })

  it('clears recent history from the keyboard with Delete, and exposes a labelled button outside the tree', async () => {
    seedRecent([`${ROOT}/README.md`])
    h.mountPanel()
    await screen.findByText(EN('recent.title'))

    const clear = screen.getByRole('button', { name: EN('recent.clear') })
    expect(screen.getByRole('tree').contains(clear)).toBe(false)

    const header = rowByKey('group:recent')
    header.focus()
    fireEvent.keyDown(header, { key: 'Delete' })
    await waitFor(() => expect(screen.queryByText(EN('recent.title'))).not.toBeInTheDocument())
    // 清空只清历史:文件树与预览仍可用
    expect(rowByText(document.body, 'README.md')).toBeInTheDocument()
  })
})

describe('UX Top 2: Escape clears search from a result row', () => {
  it('clears the query, keeps the panel open and moves focus back to the list', async () => {
    h.workspaceFiles.search = async () => ({
      ok: true,
      value: { matches: [{ path: 'docs/foo.md', type: 'file' }], truncated: false, incomplete: false },
    })
    h.mountPanel()
    await screen.findByText('README.md')
    const input = screen.getByRole('textbox', { name: EN('search.ph') })
    fireEvent.change(input, { target: { value: 'foo' } })
    await waitFor(() => expect(document.querySelector('[data-nav-key="docs/foo.md"]')).not.toBeNull())
    const resultRow = rowByKey('docs/foo.md')
    resultRow.focus()

    // preventDefault → fireEvent 返回 false;文档级「Esc 关闭」监听不会拿到事件
    expect(fireEvent.keyDown(resultRow, { key: 'Escape' })).toBe(false)
    await waitFor(() => expect(input).toHaveValue(''))
    // 搜索态退出后回到树,焦点留在列表行而不是 BODY
    await waitFor(() => expect(rowByText(document.body, 'README.md')).toBeInTheDocument())
    await waitFor(() => expect(document.activeElement).toHaveAttribute('data-nav-key', 'src'))
  })
})

describe('UX Top 3: search failure is not shown as "no matches"', () => {
  it('shows a localized failure with retry, then recovers', async () => {
    const failing = async (): Promise<unknown> => ({
      ok: false,
      error: { code: 'workspace-explorer/root-not-allowed', message: 'root denied' },
    })
    h.workspaceFiles.search = failing
    h.mountPanel()
    await screen.findByText('README.md')
    const input = screen.getByRole('textbox', { name: EN('search.ph') })
    fireEvent.change(input, { target: { value: 'boom' } })

    expect(await screen.findByText(EN('search.fail'))).toBeInTheDocument()
    expect(screen.queryByText(EN('hit.none', { q: 'boom' }))).not.toBeInTheDocument()
    const retry = screen.getByRole('button', { name: EN('search.retry') })
    expect(screen.getByRole('tree').contains(retry)).toBe(false)

    // 修好后点重试:错误消失、结果出现
    h.workspaceFiles.search = async () => ({
      ok: true,
      value: { matches: [{ path: 'docs/boom.md', type: 'file' }], truncated: false, incomplete: false },
    })
    fireEvent.click(retry)
    await waitFor(() => expect(rowByKey('docs/boom.md')).toBeInTheDocument())
    expect(screen.queryByText(EN('search.fail'))).not.toBeInTheDocument()
  })
})

describe('W3 live status and aria-busy', () => {
  it('announces name-search progress and marks the tree busy', async () => {
    h.workspaceFiles.search = () => new Promise(() => {})
    h.mountPanel()
    await screen.findByText('README.md')
    fireEvent.change(screen.getByRole('textbox', { name: EN('search.ph') }), { target: { value: 'slow' } })

    expect(await screen.findByText(EN('hit.name.load'))).toBeInTheDocument()
    expect(screen.getByRole('tree', { name: 'File Search' })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveTextContent(EN('a11y.searching'))
  })

  it('moves the retry action outside the tree container (D3/W5)', async () => {
    h.workspaceFiles.list = async () => ({
      ok: false,
      error: { code: 'workspace-file/denied', message: 'denied' },
    })
    h.mountPanel()
    expect(await screen.findByText(`${EN('load.fail')}denied`)).toBeInTheDocument()
    const retry = screen.getByRole('button', { name: EN('retry') })
    expect(screen.getByRole('tree').contains(retry)).toBe(false)
  })
})

describe('D5 load/retry race', () => {
  it('drops stale responses so an older failure cannot overwrite a newer success', async () => {
    let calls = 0
    const pending: Array<(value: unknown) => void> = []
    h.workspaceFiles.list = async () => {
      calls++
      if (calls <= 1) return await new Promise((resolve) => { pending.push(resolve) })
      return {
        ok: true,
        value: { path: '', entries: [{ name: 'fresh.ts', type: 'file', size: 1 }], truncated: false },
      }
    }
    h.mountPanel()
    await waitFor(() => expect(calls).toBe(1))
    fireEvent.click(screen.getByRole('button', { name: EN('refresh') }))
    expect(await screen.findByText('fresh.ts')).toBeInTheDocument()

    // 旧请求的失败晚到:序号已过期,不得回写
    pending[0]?.({ ok: false, error: { code: 'workspace-file/denied', message: 'denied' } })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByText(`${EN('load.fail')}denied`)).not.toBeInTheDocument()
    expect(screen.getByText('fresh.ts')).toBeInTheDocument()
  })
})
