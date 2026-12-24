// @vitest-environment jsdom
/**
 * Issue #1(面板关闭按钮与窗口关闭按钮几乎重叠)回归:
 *
 * 原生 tab 打开失败时 `openPanel()` 会降级为浮层。浮层形态下关闭按钮必须放在
 * 头部最左侧(标题之前、远离窗口右上角的 ✕),刷新按钮仍保留;浮层本身也不能
 * 贴顶(`top: 0`),而应使用 `measurePopup()` 算出的偏移(无 header/composer 时 48px)。
 *
 * 注意:`overlayForced` 是模块级状态,所以本文件只保留依赖浮层降级的用例,
 * 不混入依赖原生 tab 的测试。
 */
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createHarness, EN, ROOT, SESSION } from './harness'

describe('issue #1: overlay close button placement', () => {
  it('puts the close button first in the head, before the heading, and offsets the popup from the top', async () => {
    const h = createHarness()
    // 模拟侧栏服务没有会话面:openTab 抛错 → openPanel 捕获后本次起改用浮层
    h.services.sidebarRight.openTab = () => { throw new Error('no-tab') }

    expect(h.recorded.commands).toHaveLength(1)
    const command = h.recorded.commands[0]
    if (command === undefined) throw new Error('missing /files command')
    command.ui.run({ sessionId: SESSION })

    // 渲染 shell.overlay 槽里的真实 DrawerRoot(浮层形态),不是 tab 正文
    const Overlay = h.component('shell.overlay', 'workspace-explorer-panel')
    render(createElement(Overlay, {
      useSessions: (selector: (state: unknown) => unknown) => selector({
        byId: { [SESSION]: { cwd: ROOT } },
      }),
      useWorkspaces: (selector: (state: unknown) => unknown) => selector({
        items: [{ workspaceId: 'w1', path: ROOT, title: 'proj' }],
        state: 'ready',
      }),
      useContextMenu: () => ({
        getTriggerProps: (_target: unknown, handlers: { onKeyDown?: (ev: unknown) => void } = {}) => ({
          onContextMenu: () => {},
          onKeyDown: (ev: unknown) => handlers.onKeyDown?.(ev),
        }),
      }),
    }))

    // 浮层确实已打开(只有打开状态才渲染 region / 面板)
    expect(await screen.findByRole('region', { name: EN('panel.title') })).toBeInTheDocument()

    const close = screen.getByRole('button', { name: EN('close') })
    const refresh = screen.getByRole('button', { name: EN('refresh') })

    // CSS Modules 在测试环境会把类名哈希成 `_dshwe-head_<hash>`,所以用子串选择器
    // 定位头部容器,而不是精确类名。
    const headEl = close.closest<HTMLElement>('[class*="dshwe-head"]')
    if (headEl === null) throw new Error('close button should live inside the .dshwe-head header')

    // 关闭按钮应在头部容器内;修复前它排在刷新按钮之后、贴近窗口右上角的 ✕
    expect(headEl.contains(close)).toBe(true)
    const headButtons = within(headEl).getAllByRole('button')
    expect(headButtons[0]).toBe(close)
    expect(headButtons).toContain(refresh)

    // 关闭按钮位于标题(heading)之前:关闭键在左、标题在其后
    const title = within(headEl).getByRole('heading', { name: new RegExp(EN('panel.title')) })
    expect(close.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0)
    // 修复后关闭键是头部第一个子元素/按钮;这里同时接受「第一个子元素」与
    // 「第一个按钮」(装饰性图标可以留在更左侧,但可交互按钮里关闭键必须最先出现)
    expect(headEl.firstElementChild === close || headEl.querySelector('button') === close).toBe(true)

    // 浮层的 inline top 来自 measurePopup():没有平台 header/composer 时是 48px,
    // 不能是旧版贴顶的 0
    const popup = document.querySelector<HTMLElement>('[class*="dshwe-popup"]')
    if (popup === null) throw new Error('overlay popup (.dshwe-popup) should be rendered')
    const top = Number.parseFloat(popup.style.top)
    expect(Number.isFinite(top)).toBe(true)
    expect(top).toBeGreaterThan(0)

    // 关闭按钮仍可用:点击后面板收起,动画结束后浮层从 DOM 移除
    fireEvent.click(close)
    await waitFor(
      () => expect(document.querySelector('[class*="dshwe-popup"]')).not.toBeInTheDocument(),
      { timeout: 2000 },
    )
  })
})
