// @vitest-environment jsdom
/**
 * 行与平台共享右键菜单的接线(真实 `Panel` + 真实 `apply()` 注册的菜单贡献)。
 *
 * 覆盖:行 trigger 收到的目标形状(file / directory)、行尾省略号按钮调用
 * `contextMenus.open` 的坐标与目标、以及右键事件确实被平台 trigger 接管。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { createHarness, rowByText, withListing, EN, ROOT } from './harness'
import type { DomHarness } from './harness'

let h: DomHarness

beforeEach(() => {
  h = createHarness()
  withListing(h, ROOT, [
    { name: 'src', type: 'directory' },
    { name: 'a.ts', type: 'file', size: 10 },
  ])
  withListing(h, `${ROOT}/src`, [{ name: 'b.ts', type: 'file', size: 20 }])
})

/** 找到某个路径对应的 trigger 目标记录。 */
function triggerFor(path: string): unknown {
  return h.recorded.triggerCalls.map((call) => call.target).find((target) => {
    const value = (target as { value?: { path?: string } }).value
    return value?.path === path
  })
}

describe('row context-menu wiring', () => {
  it('spreads platform trigger props and names the right file / directory target', async () => {
    h.mountPanel()
    await screen.findByText('src')

    // 目录行:kind=directory,value 只带 sessionId + path
    expect(triggerFor(`${ROOT}/src`)).toEqual({
      kind: 'directory',
      value: { sessionId: 's1', path: `${ROOT}/src` },
    })
    // 文件行:kind=file,无行号时不带 line
    expect(triggerFor(`${ROOT}/a.ts`)).toEqual({
      kind: 'file',
      value: { sessionId: 's1', path: `${ROOT}/a.ts` },
    })

    // 平台 trigger 的 onContextMenu 已铺到行上
    fireEvent.contextMenu(rowByText(document.body, 'a.ts'))
    expect(h.recorded.contextMenuEvents).toContainEqual({
      kind: 'file',
      value: { sessionId: 's1', path: `${ROOT}/a.ts` },
    })
  })

  it('opens the shared platform menu from the row trailing button', async () => {
    h.mountPanel()
    await screen.findByText('src')
    const dirRow = rowByText(document.body, 'src')
    const menuButton = within(dirRow).getByTitle(EN('row.menu'))
    fireEvent.click(menuButton)

    expect(h.recorded.menuOpens).toHaveLength(1)
    expect(h.recorded.menuOpens[0]?.target).toEqual({
      kind: 'directory',
      value: { sessionId: 's1', path: `${ROOT}/src` },
    })
    // 坐标来自按钮的 getBoundingClientRect(共享菜单在按钮下方打开)
    expect(typeof h.recorded.menuOpens[0]?.point.x).toBe('number')
    expect(typeof h.recorded.menuOpens[0]?.point.y).toBe('number')

    fireEvent.click(within(rowByText(document.body, 'a.ts')).getByTitle(EN('row.menu')))
    expect(h.recorded.menuOpens).toHaveLength(2)
    expect(h.recorded.menuOpens[1]?.target).toEqual({
      kind: 'file',
      value: { sessionId: 's1', path: `${ROOT}/a.ts` },
    })
  })

  it('keeps the roving tab stop when the platform trigger adds its own handlers', async () => {
    h.mountPanel()
    await screen.findByText('src')
    // getTriggerProps 每次渲染都被调用;Panel 必须仍用 roving tabindex,
    // 不能被平台 trigger 返回值里的 tabIndex 覆盖
    const stop = screen.getAllByRole('treeitem').filter((row) => row.tabIndex === 0)
    expect(stop).toHaveLength(1)
    expect(stop[0]?.dataset.navKey).toBe('src')
  })

  it('exposes line targets for content-search rows (line is part of the menu target)', async () => {
    h.workspaceFiles.search = async () => ({
      ok: true,
      value: { matches: [], truncated: false, incomplete: false },
    })
    h.explorer.contentSearch = async () => ({
      ok: true,
      value: {
        hits: [{ rel: 'src/b.ts', name: 'b.ts', line: 12, text: 'const foo = 1', start: 6, end: 9 }],
        scanned: 1,
        truncated: false,
      },
    })
    h.mountPanel()
    const input = await screen.findByPlaceholderText(EN('search.ph'))
    fireEvent.change(input, { target: { value: 'foo' } })

    // 内容命中行:目标必须带 line(平台据此提供「跳到该行」等动作)
    await waitFor(() => {
      expect(triggerFor(`${ROOT}/src/b.ts`)).toEqual({
        kind: 'file',
        value: { sessionId: 's1', path: `${ROOT}/src/b.ts`, line: 12 },
      })
    })
  })
})
