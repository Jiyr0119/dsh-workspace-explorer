// @vitest-environment jsdom
/**
 * 平台文档预览头部的两个动作(真实 `DocumentActions` + 真实输入桥 `DockBridge`)。
 *
 * 覆盖:两枚按钮的本地化可见文案、「插入内容」经平台面读全文后写入 composer、
 * 「编辑」打开本插件自己的编辑对话框、读取失败时的本地化提示、缺少 owner
 * 路径时的空渲染。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { createHarness, withFileText, EN, ROOT } from './harness'
import * as editor from '../../src/client/editor'
import type { DomHarness } from './harness'

const TARGET = `${ROOT}/README.md`
let h: DomHarness

beforeEach(() => {
  h = createHarness()
  withFileText(h, TARGET, 'hello')
})

describe('document preview header actions', () => {
  it('renders the two localized buttons inside the action group', () => {
    h.mountDocumentActions({ absolutePath: TARGET, sessionId: 's1' })
    const group = screen.getByRole('group', { name: EN('editor.actions') })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('button', { name: EN('btn.content') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: EN('edit') })).toBeInTheDocument()
  })

  it('inserts the whole file content into the composer bridge', async () => {
    const drafts: string[] = []
    h.mountDockBridge((text) => drafts.push(text))
    h.mountDocumentActions({ absolutePath: TARGET, sessionId: 's1' })

    fireEvent.click(screen.getByRole('button', { name: EN('btn.content') }))
    await waitFor(() => expect(drafts).toHaveLength(1))
    // remoteWholeText 按平台 bytes 还原文件末尾的换行终止符
    expect(drafts[0]).toBe('hello\n')
  })

  it('opens the editor dialog for the previewed absolute path', async () => {
    h.mountDocumentActions({ absolutePath: TARGET, sessionId: 's1' })
    fireEvent.click(screen.getByRole('button', { name: EN('edit') }))

    expect(editor.currentEditorRequest()).toEqual({
      sessionId: 's1',
      absolutePath: TARGET,
      roots: [ROOT],
    })
    editor.closeEditor()
  })

  it('shows the localized failure when the file cannot be read', async () => {
    h.workspaceFiles.read = async () => ({
      ok: false,
      error: { code: 'workspace-file/not-found', message: 'not found' },
    })
    h.mountDockBridge(() => {})
    h.mountDocumentActions({ absolutePath: TARGET, sessionId: 's1' })

    fireEvent.click(screen.getByRole('button', { name: EN('btn.content') }))
    expect(await screen.findByRole('status')).toHaveTextContent(EN('menu.insertContentFail'))
  })

  it('renders nothing without an owner absolutePath', () => {
    const view = h.mountDocumentActions({ sessionId: 's1' })
    expect(view.container).toBeEmptyDOMElement()
  })
})
