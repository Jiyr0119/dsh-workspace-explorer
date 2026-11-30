// @vitest-environment jsdom
/**
 * `/files` 客户端命令(真实 `apply()` 注册的贡献项)。
 *
 * 回归点:有会话面时打开原生 tab;没有会话面时经 `SessionInput.notify` 给出
 * 本地化原因,而不是把 `/files` 当成普通消息发出去(action 型贡献项)。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createHarness, EN } from './harness'
import type { DomHarness } from './harness'

let h: DomHarness

beforeEach(() => {
  h = createHarness()
})

/** 取出唯一的 /files 命令。 */
function filesCommand(): DomHarness['recorded']['commands'][number] {
  expect(h.recorded.commands).toHaveLength(1)
  const command = h.recorded.commands[0]
  if (command === undefined) throw new Error('missing /files command')
  return command
}

describe('/files command', () => {
  it('is an action command with a localized name and description', () => {
    const command = filesCommand()
    expect(command.name).toBe('files')
    expect(command.ui.kind).toBe('action')
    expect(command.label?.()).toBe(EN('command.files.label'))
    expect(command.description?.()).toBe(EN('command.files.description'))
    // 本地化后的值不能还是字典键
    expect(command.label?.()).not.toBe('command.files.label')
  })

  it('opens the native workspace tab when the sidebar has a session surface', () => {
    filesCommand().ui.run({ sessionId: 's1' })
    expect(h.recorded.tabs).toEqual(['workspace-explorer'])
    expect(h.recorded.notices).toHaveLength(0)
  })

  it('notifies the localized reason instead of opening a tab without a session surface', () => {
    h.services.sidebarRight.commandTarget = () => undefined
    filesCommand().ui.run({ sessionId: 's1' })

    expect(h.recorded.tabs).toEqual([])
    expect(h.recorded.notices).toEqual([
      { level: 'error', text: EN('command.files.noSession') },
    ])
    // 提示是本语言的可读文案,不是字典键
    expect(h.recorded.notices[0]?.text).not.toBe('command.files.noSession')
    expect(h.recorded.notices[0]?.text).not.toMatch(/^[\w.]+$/)
  })

  it('stays silent when the target session is gone (no notification channel)', () => {
    h.services.sidebarRight.commandTarget = () => undefined
    h.services.sessions.scope = () => undefined
    expect(() => filesCommand().ui.run({ sessionId: 'gone' })).not.toThrow()
    expect(h.recorded.tabs).toEqual([])
    expect(h.recorded.notices).toHaveLength(0)
  })
})
