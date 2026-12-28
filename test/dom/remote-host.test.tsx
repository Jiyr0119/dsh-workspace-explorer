// @vitest-environment jsdom
/**
 * DSH 0.4 远程执行主机(execution host)回归:
 * - Panel 的 list/search/watch 与行菜单目标都带 `hostId`,预览资源地址带 `?host=`；
 * - 远程预览隐藏只读/本地写入的「编辑」,但「插入内容」从目标主机读取；
 * - 远程会话不走本插件 Host 的本地内容搜索,给出明确说明而不是误报失败/无结果；
 * - `workingDirectoryHost` 只从已打开的 Session 绑定读取,列表行没有该投影。
 */
import { describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { createHarness, rowByText, withFileText, withListing, EN, ROOT } from './harness'
import type { DomHarness } from './harness'
import type { WorkspaceLocation } from '@deepseek-ai/dsh-api-workspace-files/types'

const HOST = 'exec-1'
const REMOTE_ROOT = '/remote/ws'

interface LocationCall {
  sessionId: string
  location: WorkspaceLocation
}

/** 建一个「远程执行主机」夹具:列表行 cwd 仍是本地,执行目录来自 Session 投影/绑定。 */
function remoteHarness(): {
  h: DomHarness
  listCalls: LocationCall[]
  searchCalls: Array<LocationCall & { request: { query: string } }>
  contentSearchCalls: () => number
} {
  const h = createHarness({ sessionHost: { id: HOST, cwd: REMOTE_ROOT } })
  const listCalls: LocationCall[] = []
  const searchCalls: Array<LocationCall & { request: { query: string } }> = []
  let contentSearchCalls = 0
  const originalList = h.workspaceFiles.list
  h.workspaceFiles.list = async (sessionId: string, location: WorkspaceLocation) => {
    listCalls.push({ sessionId, location })
    return originalList(sessionId, location)
  }
  h.workspaceFiles.search = async (sessionId: string, location: WorkspaceLocation, request: { query: string }) => {
    searchCalls.push({ sessionId, location, request })
    return { ok: true, value: { matches: [], truncated: false, incomplete: false } }
  }
  h.explorer.contentSearch = async () => {
    contentSearchCalls += 1
    return { ok: true, value: { hits: [], scanned: 0, truncated: false } }
  }
  return {
    h, listCalls, searchCalls,
    contentSearchCalls: () => contentSearchCalls,
  }
}

describe('Panel on a remote execution host (0.4)', () => {
  it('lists/searches on the host, marks row targets with hostId and opens host-scoped previews', async () => {
    const { h, listCalls, searchCalls, contentSearchCalls } = remoteHarness()
    withListing(h, REMOTE_ROOT, [
      { name: 'src', type: 'directory' },
      { name: 'a.ts', type: 'file', size: 10 },
    ])
    // Host 本地 turn recorder 的「本轮改动」不覆盖远程主机:明确隐藏且不取摘要。
    h.eventSource.entries = [
      { type: 'event', event: { type: 'workspace/changes', seq: 7, data: { turn: 2 } } },
    ]
    let changesCalls = 0
    h.explorer.changesSummary = async () => {
      changesCalls += 1
      return { ok: true, value: { turn: 2, files: [], total: 0, added: 0, deleted: 0 } }
    }
    h.mountPanel()
    await screen.findByText('a.ts')

    // 执行目录来自 workingDirectoryHost,而不是列表行的本地 cwd。
    expect(listCalls[0]).toEqual({
      sessionId: 's1',
      location: { hostId: HOST, path: REMOTE_ROOT },
    })

    // 行右键目标带 hostId(平台据此把动作路由到目标主机)。
    const target = h.recorded.triggerCalls
      .map((call) => call.target)
      .find((candidate) => (candidate as { value?: { path?: string } }).value?.path === `${REMOTE_ROOT}/a.ts`)
    expect(target).toEqual({
      kind: 'file',
      value: { sessionId: 's1', path: `${REMOTE_ROOT}/a.ts`, hostId: HOST },
    })

    // 平台预览地址携带 ?host=,平台文档预览会从目标主机读取内容。
    fireEvent.click(rowByText(document.body, 'a.ts'))
    expect(h.recorded.opens).toHaveLength(1)
    expect(h.recorded.opens[0]?.address).toBe(`dsh-resource://file/session/s1//remote/ws/a.ts?host=${HOST}`)

    // 按名搜索走目标主机。
    const input = screen.getByPlaceholderText(EN('search.ph'))
    fireEvent.change(input, { target: { value: 'a' } })
    await waitFor(() => expect(searchCalls).toHaveLength(1))
    expect(searchCalls[0]).toEqual({
      sessionId: 's1',
      location: { hostId: HOST, path: REMOTE_ROOT },
      request: {
        query: 'a',
        excludedPaths: expect.any(Array),
        includeHidden: true,
        respectGitignore: false,
      },
    })

    // 内容搜索是本插件 Host 的本地 ripgrep:远程会话不发起调用,并明确说明原因。
    expect(await screen.findByText(EN('hit.content.remote'))).toBeInTheDocument()
    expect(contentSearchCalls()).toBe(0)
    expect(screen.queryByText(EN('search.fail'))).not.toBeInTheDocument()
    expect(screen.queryByText(EN('hit.none', { q: 'a' }))).not.toBeInTheDocument()

    // 本地「本轮改动」不挂到远程根下。
    expect(document.querySelector('[data-nav-key="group:changes"]')).toBeNull()
    expect(changesCalls).toBe(0)
  })
})

describe('document preview actions on a remote host (0.4)', () => {
  it('hides local-only edit and reads inserted content from the target host', async () => {
    const h = createHarness()
    const target = `${REMOTE_ROOT}/README.md`
    withFileText(h, target, 'hello')
    const readCalls: Array<LocationCall & { range: { offset?: number } }> = []
    const originalRead = h.workspaceFiles.read
    h.workspaceFiles.read = async (
      sessionId: string,
      location: WorkspaceLocation,
      range: { offset?: number },
      signal?: AbortSignal,
    ) => {
      readCalls.push({ sessionId, location, range })
      return originalRead(sessionId, location, range, signal)
    }
    const drafts: string[] = []
    h.mountDockBridge((text) => drafts.push(text))
    h.mountDocumentActions({ absolutePath: target, sessionId: 's1', hostId: HOST })

    expect(screen.getByRole('button', { name: EN('btn.content') })).toBeInTheDocument()
    // 编辑走本插件 Host 的本地写入服务,不能写远程主机:远程预览不显示该按钮。
    expect(screen.queryByRole('button', { name: EN('edit') })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: EN('btn.content') }))
    await waitFor(() => expect(drafts).toHaveLength(1))
    expect(drafts[0]).toBe('hello\n')
    expect(readCalls[0]).toEqual({
      sessionId: 's1',
      location: { hostId: HOST, path: target },
      range: { offset: 1 },
    })
  })
})

describe('context menu actions on a remote host (0.4)', () => {
  it('omits edit, reads with hostId and opens host-scoped previews; local targets keep edit', async () => {
    const h = createHarness()
    const remoteFile = `${REMOTE_ROOT}/a.ts`
    withFileText(h, remoteFile, 'remote text')
    const readCalls: Array<LocationCall & { range: { offset?: number } }> = []
    const originalRead = h.workspaceFiles.read
    h.workspaceFiles.read = async (
      sessionId: string,
      location: WorkspaceLocation,
      range: { offset?: number },
      signal?: AbortSignal,
    ) => {
      readCalls.push({ sessionId, location, range })
      return originalRead(sessionId, location, range, signal)
    }
    const drafts: string[] = []
    h.mountDockBridge((text) => drafts.push(text))

    const contribution = h.recorded.contributions.find((item) => item.target === 'file')
    if (contribution === undefined) throw new Error('missing file context-menu contribution')
    const signal = new AbortController().signal
    const actions = await contribution.resolve(
      { sessionId: 's1', path: remoteFile, hostId: HOST, line: 12 },
      signal,
    ) as Array<{ id: string; run?: () => void | Promise<void> }>

    // 远程目标:没有 edit;插入内容/预览/复制仍可用。
    expect(actions.map((action) => action.id)).toEqual(['insert-ref', 'insert-content', 'open-preview', 'open-at-line', 'copy-path'])

    await actions.find((action) => action.id === 'insert-content')?.run?.()
    await waitFor(() => expect(drafts).toHaveLength(1))
    expect(drafts[0]).toBe('remote text\n')
    expect(readCalls[0]).toEqual({
      sessionId: 's1',
      location: { hostId: HOST, path: remoteFile },
      range: { offset: 1 },
    })

    await actions.find((action) => action.id === 'open-preview')?.run?.()
    expect(h.recorded.opens).toHaveLength(1)
    expect(h.recorded.opens[0]?.address).toBe(`dsh-resource://file/session/s1//remote/ws/a.ts?host=${HOST}`)
    expect(h.recorded.opens[0]?.options).toEqual({ params: { line: 12 } })

    // 本地目标仍保留编辑入口(与远程目标形成对照)。
    const localActions = await contribution.resolve({ sessionId: 's1', path: `${ROOT}/a.ts` }, signal) as Array<{ id: string }>
    expect(localActions.map((action) => action.id)).toContain('edit')
  })
})

describe('@ trigger on a remote execution host (0.4)', () => {
  it('searches the target host and keeps relative candidate paths', async () => {
    const { h, searchCalls } = remoteHarness()
    h.workspaceFiles.search = async (sessionId: string, location: WorkspaceLocation, request: { query: string }) => {
      searchCalls.push({ sessionId, location, request })
      return {
        ok: true,
        value: { matches: [{ path: 'src/a.ts', type: 'file' }], truncated: false, incomplete: false },
      }
    }
    const source = h.recorded.triggerSources[0]
    if (source === undefined) throw new Error('missing @ trigger source')
    const candidates = await source.candidates({ sessionId: 's1' }, { query: 'a' })
    expect(candidates).toEqual([{ name: 'a.ts', description: 'src/a.ts' }])
    expect(searchCalls[0]).toEqual({
      sessionId: 's1',
      location: { hostId: HOST, path: REMOTE_ROOT },
      request: {
        query: 'a',
        excludedPaths: expect.any(Array),
        includeHidden: true,
        respectGitignore: false,
      },
    })
  })
})
