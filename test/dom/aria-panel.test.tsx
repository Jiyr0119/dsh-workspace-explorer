// @vitest-environment jsdom
/**
 * final-ux W1 / W2 / W6 / W7 的 DOM 回归(真实 `Panel` + 真实输入桥):
 * - 选项卡有 id / aria-controls / roving tabindex / ←→ Home End 键盘模型,
 *   内容面板 role=tabpanel + aria-labelledby;
 * - 设置页 `<select>` 由 `<label htmlFor>` 命名(读屏能读出名称);
 * - 面板标题是 heading;
 * - 无平台右键菜单时,行上 I / Shift+Enter 可直接插入引用(W6)。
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
    { name: 'README.md', type: 'file', size: 12 },
  ])
  withListing(h, `${ROOT}/src`, [{ name: 'a.ts', type: 'file', size: 2 }])
})

describe('panel heading and tabs (W1 / W7)', () => {
  it('renders a heading and associates tabs with tabpanels, with arrow-key switching', async () => {
    h.mountPanel()
    await screen.findByText('README.md')

    expect(screen.getByRole('heading', { level: 2, name: new RegExp(EN('panel.title')) })).toBeInTheDocument()

    const filesTab = screen.getByRole('tab', { name: EN('tab.files') })
    const settingsTab = screen.getByRole('tab', { name: EN('tab.settings') })
    expect(filesTab).toHaveAttribute('aria-selected', 'true')
    expect(filesTab).toHaveAttribute('tabindex', '0')
    expect(settingsTab).toHaveAttribute('aria-selected', 'false')
    expect(settingsTab).toHaveAttribute('tabindex', '-1')

    const filesPanel = screen.getByRole('tabpanel', { name: EN('tab.files') })
    expect(filesTab).toHaveAttribute('aria-controls', filesPanel.id)
    expect(filesPanel).toHaveAttribute('aria-labelledby', filesTab.id)

    // → 切到设置页:aria-selected / roving tabindex / 焦点一起移动
    fireEvent.keyDown(filesTab, { key: 'ArrowRight' })
    const settingsPanel = await screen.findByRole('tabpanel', { name: EN('tab.settings') })
    expect(settingsTab).toHaveAttribute('aria-selected', 'true')
    expect(settingsTab).toHaveAttribute('tabindex', '0')
    expect(filesTab).toHaveAttribute('tabindex', '-1')
    expect(document.activeElement).toBe(settingsTab)
    expect(settingsTab).toHaveAttribute('aria-controls', settingsPanel.id)
    expect(settingsPanel).toHaveAttribute('aria-labelledby', settingsTab.id)

    // Home 回到第一个 tab
    fireEvent.keyDown(settingsTab, { key: 'Home' })
    await waitFor(() => expect(filesTab).toHaveAttribute('aria-selected', 'true'))
    expect(document.activeElement).toBe(filesTab)
  })
})

describe('settings selects are named (W2)', () => {
  it('gives every select an accessible name through its label', async () => {
    h.mountPanel()
    await screen.findByText('README.md')
    fireEvent.click(screen.getByRole('tab', { name: EN('tab.settings') }))

    const width = await screen.findByRole('combobox', { name: EN('settings.width') })
    const refStyle = screen.getByRole('combobox', { name: EN('settings.refStyle') })
    expect(width.tagName).toBe('SELECT')
    expect(refStyle.tagName).toBe('SELECT')
    expect(screen.getByLabelText(EN('settings.width'))).toBe(width)
    expect(screen.getByLabelText(EN('settings.refStyle'))).toBe(refStyle)
  })
})

describe('row keyboard insert without a platform menu (W6)', () => {
  it('inserts a reference with I and Shift+Enter', async () => {
    const drafts: string[] = []
    h.mountDockBridge((text) => drafts.push(text))
    h.mountPanel({ useContextMenu: undefined })
    await screen.findByText('README.md')
    const row = rowByText(document.body, 'README.md')
    row.focus()

    fireEvent.keyDown(row, { key: 'i' })
    expect(drafts).toEqual(['@README.md'])
    fireEvent.keyDown(row, { key: 'Enter', shiftKey: true })
    expect(drafts).toEqual(['@README.md', '@README.md'])
    // 普通 Enter 仍是打开预览,不插入引用
    fireEvent.keyDown(row, { key: 'Enter' })
    expect(drafts).toHaveLength(2)
  })
})
