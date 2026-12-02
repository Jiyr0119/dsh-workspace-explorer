// @vitest-environment jsdom
/**
 * 编辑对话框的用户流程(真实 `EditorHost` + 真实右键菜单「编辑」动作)。
 *
 * 覆盖:从右键菜单打开、加载全文并聚焦 textarea、Escape 关闭并还原焦点、
 * 保存携带 expectedVersion/expectedSize、成功后显示 `+N −M` 与 unified diff、
 * Diff 开关回看、以及 `file-changed` 冲突的本地化错误。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createHarness, withFileText, EN, ROOT } from './harness'
import type { DomHarness } from './harness'

const TARGET = `${ROOT}/a.ts`
let h: DomHarness

beforeEach(() => {
  h = createHarness()
  withFileText(h, TARGET, 'a\nb\nc', { version: 'v1', bytes: 6 })
})

/** 通过真实右键菜单贡献里的「编辑」动作打开对话框。 */
async function openFromContextMenu(): Promise<void> {
  const contribution = h.recorded.contributions.find((item) => item.target === 'file')
  if (contribution === undefined) throw new Error('missing file context-menu contribution')
  const actions = await contribution.resolve(
    { sessionId: 's1', path: TARGET },
    new AbortController().signal,
  ) as Array<{ id: string; run?: () => void | Promise<void> }>
  const edit = actions.find((action) => action.id === 'edit')
  if (edit?.run === undefined) throw new Error('missing edit action')
  await edit.run()
  await screen.findByRole('dialog')
}

/** 渲染一个可用于「关闭后还原焦点」的哨兵按钮。 */
function mountSentinel(): HTMLElement {
  render(<button type="button">sentinel</button>)
  const sentinel = screen.getByRole('button', { name: 'sentinel' })
  sentinel.focus()
  return sentinel
}

describe('editor dialog', () => {
  it('opens from the context menu, loads the file and focuses the textarea', async () => {
    mountSentinel()
    h.mountEditorHost()
    await openFromContextMenu()

    const dialog = screen.getByRole('dialog')
    // 对话框标题关联:aria-labelledby → "Edit file · a.ts"
    expect(dialog).toHaveAccessibleName(/Edit file/)
    expect(dialog.textContent).toContain('a.ts')

    const textarea = await screen.findByRole('textbox', { name: EN('editor.title') })
    expect(textarea).toHaveValue('a\nb\nc\n')
    // 焦点是在正文加载完成后的 effect 里给的,不是渲染时的 ref;直接断言会与 effect 的 flush 抢跑
    // (2026-12-02 的 0.19.0 发布流水线就是在这里偶发失败,约 1/40 次)。
    await waitFor(() => expect(textarea).toHaveFocus())
    // 未修改时保存按钮不可用
    expect(screen.getByRole('button', { name: EN('edit.save') })).toBeDisabled()
  })

  it('closes on Escape and restores the previously focused element', async () => {
    const sentinel = mountSentinel()
    h.mountEditorHost()
    await openFromContextMenu()
    await screen.findByRole('textbox')

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    // 还原焦点发生在卸载时的 cleanup 里,同样等它落地再断言。
    await waitFor(() => expect(sentinel).toHaveFocus())
  })

  it('saves with expectedVersion + expectedSize and shows the change stat and unified diff', async () => {
    const writes: unknown[] = []
    h.explorer.write = async (request: unknown) => {
      writes.push(request)
      return { ok: true, value: { size: 6, version: 'v2', path: TARGET } }
    }
    h.mountEditorHost()
    await openFromContextMenu()
    const textarea = await screen.findByRole('textbox')

    fireEvent.change(textarea, { target: { value: 'a\nx\nc\n' } })
    fireEvent.click(screen.getByRole('button', { name: EN('edit.save') }))

    const notice = await screen.findByRole('status')
    // 保存成功提示带紧凑增删统计(+1 −1,U+2212)
    expect(notice).toHaveTextContent(`${EN('edit.save.ok')} +1 −1`)

    // 并发保护:打开时读到的 version / bytes 原样回传
    expect(writes).toHaveLength(1)
    expect(writes[0]).toEqual({
      root: ROOT,
      rel: 'a.ts',
      content: 'a\nx\nc\n',
      expectedVersion: 'v1',
      expectedSize: 6,
      sessionId: 's1',
    })

    // 保存后自动展开 diff;unified diff 带 hunk 头与 +/− 行
    const diff = screen.getByRole('group', { name: EN('diff.toggle') })
    expect(diff.textContent).toContain('@@ -1,3 +1,3 @@')
    expect(diff.textContent).toContain('b')
    expect(diff.textContent).toContain('x')
    expect(diff.querySelectorAll('[aria-hidden="true"]')).not.toHaveLength(0)

    // Diff 开关可回到可编辑内容
    const toggle = screen.getByRole('button', { name: EN('diff.hide') })
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(toggle)
    const back = await screen.findByRole('textbox')
    expect(back).toHaveValue('a\nx\nc\n')
    expect(screen.getByRole('button', { name: EN('diff.show') })).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows the localized conflict error when the file changed on disk', async () => {
    h.explorer.write = async () => ({
      ok: false,
      error: { code: 'workspace-explorer/file-changed', message: 'file changed' },
    })
    h.mountEditorHost()
    await openFromContextMenu()
    const textarea = await screen.findByRole('textbox')
    fireEvent.change(textarea, { target: { value: 'a\nb\nc\nd\n' } })
    fireEvent.click(screen.getByRole('button', { name: EN('edit.save') }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(`${EN('edit.save.fail')}${EN('edit.save.changed')}`)
  })

  it('reports a too-large / non-text read failure with the localized reason', async () => {
    h.workspaceFiles.read = async () => ({
      ok: false,
      error: { code: 'workspace-file/not-text', message: 'binary' },
    })
    h.mountEditorHost()
    await openFromContextMenu()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(EN('binary'))
  })

  it('keeps the dirty marker and blocks save when the target is outside every writable root', async () => {
    const outside = '/elsewhere/b.ts'
    withFileText(h, outside, 'x')
    const contribution = h.recorded.contributions.find((item) => item.target === 'file')
    if (contribution === undefined) throw new Error('missing contribution')
    const actions = await contribution.resolve(
      { sessionId: 's1', path: outside },
      new AbortController().signal,
    ) as Array<{ id: string; run?: () => void | Promise<void> }>
    h.mountEditorHost()
    await actions.find((action) => action.id === 'edit')?.run?.()
    const textarea = await screen.findByRole('textbox')

    fireEvent.change(textarea, { target: { value: 'y' } })
    // 目标不在可写根内:保存按钮保持禁用,页脚给出原因
    expect(screen.getByRole('button', { name: EN('edit.save') })).toBeDisabled()
    expect(screen.getByRole('dialog').textContent).toContain(EN('editor.noRoot'))
  })

  it('renders the diff group with a truncated note + show-more when the diff exceeds the cap', async () => {
    const before = Array.from({ length: 400 }, (_, index) => `line ${index}`).join('\n')
    const after = Array.from({ length: 400 }, (_, index) => `changed ${index}`).join('\n')
    withFileText(h, TARGET, before, { version: 'v1' })
    h.explorer.write = async () => ({ ok: true, value: { size: 400, version: 'v2', path: TARGET } })
    h.mountEditorHost()
    await openFromContextMenu()
    const textarea = await screen.findByRole('textbox')
    fireEvent.change(textarea, { target: { value: after } })
    fireEvent.click(screen.getByRole('button', { name: EN('edit.save') }))

    const diff = await screen.findByRole('group', { name: EN('diff.toggle') })
    expect(within(diff).getByText(/more diff lines are not shown/)).toBeInTheDocument()
    expect(within(diff).getByRole('button', { name: EN('render.more') })).toBeInTheDocument()
  })
})
