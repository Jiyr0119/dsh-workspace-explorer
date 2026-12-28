/**
 * dsh-workspace-explorer — Client 半区(原生包 v0.3)
 *
 * 交互对标 dsh-better-sidebar:面板顶部 Tab 栏(文件 / 设置)切换页面;
 * 设置页逐项开关/下拉实时生效;并注册 DSH 设置壳的 settings.section 页。
 * 数据通道全部走平台 Remote:读/列表/按名搜索/变化流用官方 `ctx.remote.workspaceFiles`,
 * 写入与内容搜索用本插件自己的 `ctx.remote.workspaceExplorer`(0.14 起不再有自建 HTTP 路由)。
 * 浏览器 bundle(src/client/index.tsx → lib/client.js,__ModuleLoader__ 格式)。
 */
import { Component, useCallback, useEffect, useId, useRef, useState } from 'react'
import type { InputTriggerSource } from '@deepseek-ai/dsh-client-input-trigger/client'
import styles from './panel.module.css'
import { basename, extOf, fmtSize } from './format'
import {
  EXPLORER_CONTRIBUTION, currentFileDragFace, explorerHostFace, normalizeRoot,
  joinAbsolute, remoteChangesSummary, remoteContentSearch, remoteList, remoteReadBytes, remoteSearchNames, remoteWatch,
  remoteWholeText, setExplorerFace, setFileDragFace, setWorkspaceFilesFace, workspaceFilesFace,
} from './platform'
import { EditorHost, INSERT_MAX_BYTES, onFileSaved, openEditor } from './editor'
import { loadPanelState, savePanelState } from './panel-state'
import type { PanelStateSnapshot } from './panel-state'
import { loadRecentFiles, recentEntries, recordRecentPath, saveRecentFiles } from './recent'
import { attachMediaType, mentionFor } from './mention'
import type { MentionContext } from './mention'
import { changedRows, latestChangesAnnouncement } from './changes'
import type { ChangedRow, SessionEventEntryLike } from './changes'
import { registerSlot } from './slots'
import type { EffectScopeLike, SlotsLike } from './slots'
import type {
  ExplorerChangesPayload, ExplorerRemoteLike, FileDragFace, PreparedFileDrag, SearchHit,
  WorkspaceFilesFace, WorkspaceTarget,
} from './platform'

const MARKER = 'application/x-dsh-ws-file'
/** 实时刷新最多同时监听的目录数(超出部分仍可手动刷新,避免一次开几十条流)。 */
const MAX_DIR_WATCHES = 24
/** 单次渲染的最大行数;超出后由「显示更多」继续(避免上万节点一次性建 DOM)。 */
const MAX_RENDER_ROWS = 800
/** 每次「显示更多」增加的行数。 */
const RENDER_ROWS_STEP = 800
/** 真附件拖拽预读的字节上限;超过则退回 @引用(平台还有自己的上限)。 */
const ATTACH_MAX_BYTES = 16 * 1024 * 1024
/** 恢复会话状态时最多补读的展开目录数(避免挂载瞬间的请求尖峰)。 */
const MAX_RESTORE_DIRS = 50
/** 原生右侧栏 tab 的实现 id:必须是唯一值,同时是 body 注册的 key(用包名是官方惯例)。 */
const TAB_ID = '@jiyr0119/dsh-workspace-explorer'
/** tab 类型:页面类型(不认领资源地址),由 `ctx.sidebarRight.openTab(kind)` 打开。 */
const TAB_KIND = 'workspace-explorer'
/** 浮层形态(旧版回退)的区域 id:HeaderAction 的 `aria-controls` 指向它。 */
const POPUP_REGION_ID = 'dshwe-popup-region'
/**
 * 所有 slot 注册点的显式优先级(0.21.1,崩溃安全修复)。
 *
 * 取值依据(DSH 0.3.0-rc.3 的 SlotCore):
 * - 本插件注册的 cell 全部是本插件命名空间内的唯一值(tab key = 包名、list id =
 *   `workspace-explorer*`、contextMenu key = `wsx.*`),与平台的占用清单
 *   (`dsh-cordis-client-runner` 的 slot-catalog)都不相交,因此用平台的默认
 *   追加位 0 即可;
 * - 负数(动态包从 -1 起分配)是「遮蔽平台已有 cell、最低者渲染」的语义,
 *   本插件没有要替换的平台 cell,乱用会在未来别人也替换同一 cell 时互撞;
 * - 显式写死 0 是为了不依赖平台缺省值,并让「同 cell 同 priority」的冲突在
 *   日志里带确定的 priority 数字。
 */
const SLOT_PRIORITY = 0
/** `/files` 客户端命令:斜杠名(平台菜单里的命令名)与插件命名空间内的命令 id。 */
const FILES_COMMAND_NAME = 'files'
/** 命令 id 沿用插件命名(与快捷键 `workspace.explorer.open` 不同,不冲突)。 */
const FILES_COMMAND_ID = 'workspace.explorer.files'
const C = (k: string): string => styles[k] ?? k

// ---------- 国际化(跟随 DSH 界面语言) ----------
// 词典集中在 ./locales:zh 为基准,其余 7 个语言保持同一 key 集合(测试会校验)。
// ja/es/fr/de/ru/pt 是 DSH 内置语言 id,第三方包必须复用这些 id 并只注册自己的命名空间。
import { DICTS, LOCALE_IDS } from './locales'

const NS = 'dsh-workspace-explorer'

interface LocaleLike {
  register(ns: string, locale: string, dict: Record<string, string>): () => void
  bind(ns: string): (key: string) => string
}

/** workspaces 服务:create 注册新工作区。目录选择在 DSH 0.2.0 起迁移到 uiWorkspace。 */
interface WorkspacesSvcLike {
  pickDirectory?: () => Promise<string | null>
  create(p: { path: string }): Promise<{ path: string }>
}
/** uiWorkspace 服务(DSH 0.2.0+):pickDirectory 打开宿主目录选择器,取消返回 null。 */
interface UiWorkspaceSvcLike {
  pickDirectory(): Promise<string | null>
}
/** 插件根 Context:服务在 apply() 时可能尚未创建,故延迟解析。 */
const root: { ctx: CtxLike | null } = { ctx: null }
/** 按名取服务(0.1.5/0.2.0 通用),缺失或未就绪返回 null。 */
const svc = <T,>(name: string): T | null => {
  const ctx = root.ctx
  if (ctx === null) return null
  try {
    return (ctx.get(name) as T | undefined) ?? null
  } catch {
    return null
  }
}

/** 目录选择:0.2.0 走 uiWorkspace,0.1.5 走 workspaces.pickDirectory,均不可用时返回 null。 */
const pickDirectory = async (): Promise<string | null> => {
  try {
    const ui = svc<UiWorkspaceSvcLike>('uiWorkspace')
    if (ui !== null) return await ui.pickDirectory()
    const ws = svc<WorkspacesSvcLike>('workspaces')
    if (ws !== null && typeof ws.pickDirectory === 'function') return await ws.pickDirectory()
    console.warn('[dsh-workspace-explorer] no directory picker service available')
  } catch (err) {
    console.warn('[dsh-workspace-explorer] pickDirectory failed', String((err as Error)?.message ?? err))
  }
  return null
}

/** HostObservable(DSH 0.2.0):getSnapshot/subscribe 对,与 renderer 标准源一致。 */
interface HostObservableLike<T> {
  getSnapshot(): T
  subscribe(fn: () => void): () => void
}
/** sessions.list 的一行(0.4 起可选带 summary 投影值;`workingDirectoryHost` 不在列表行里)。 */
interface SessionRowLike {
  cwd?: string
  projectionValues?: { readonly workingDirectory?: unknown }
}
/** sessions.list 句柄(快照 = ids/byId/phase/projectionsBySession,已无 current)。 */
interface SessionListLike {
  subscribe(fn: () => void): () => void
  getSnapshot(): { byId?: Record<string, SessionRowLike> }
}
/** apply() 注入成功后保存,供 @ 触发源按 sessionId 兜底查执行目录。 */
let sessionsList: SessionListLike | null = null
/** 当前会话 id 读取器(uiSession.adapter.current 的 StandardSourceBinding.key)。 */
let readCurrentSessionId: (() => string | undefined) | null = null
/** `workingDirectoryHost` 投影(0.4):非本机会话的执行主机与目录;本机为 null/undefined。 */
interface WorkingDirectoryHostLike {
  readonly id: string
  readonly cwd: string
}
/** 当前 Session 的执行目标:执行目录 + 可选的非本机执行主机 id。 */
interface SessionExecTarget {
  readonly cwd: string
  readonly hostId?: string
}
/** Host 侧 Session 投影面(结构子集;只读 Session 已打开后才有值)。 */
interface SessionFaceLike {
  readonly projections?: { faceOf(key: string): { getSnapshot(): unknown } }
  workingDirectory?(): string | undefined
  executionWorkingDirectory?(): string | undefined
  getSnapshot?(): { readonly cwd?: string }
}
/** sessions 服务的事件面(0.15:「本轮改动」订阅 workspace/changes 事件)。 */
interface SessionEventSourceLike {
  getSnapshot(): { readonly entries?: readonly SessionEventEntryLike[] }
  subscribe(fn: () => void): () => void
}
interface SessionsEventsLike {
  binding?(id: string): {
    readonly eventSource?: SessionEventSourceLike
    readonly session?: SessionFaceLike
  } | undefined
}
let sessionsEvents: SessionsEventsLike | null = null

/** 从不可信投影值里读出 `workingDirectoryHost`(`{ id, cwd }`,0.4 执行主机)。 */
function workingDirectoryHostOf(value: unknown): WorkingDirectoryHostLike | null {
  if (value === null || typeof value !== 'object') return null
  const id = (value as { id?: unknown }).id
  const cwd = (value as { cwd?: unknown }).cwd
  return typeof id === 'string' && id !== '' && typeof cwd === 'string' && cwd !== ''
    ? { id, cwd }
    : null
}

/**
 * 读一个 Session 的执行目标(0.4)。
 *
 * `workingDirectoryHost` 只在已打开的 Session 上提供,列表行没有该投影;因此先读
 * `sessions.binding(id).session` 的投影/执行目录,再退回列表行(本地目录)。
 * 绑定尚未就绪时返回 null,不缓存任何结果。
 */
function executionTargetFromBinding(sessionId: string): SessionExecTarget | null {
  let binding: ReturnType<NonNullable<SessionsEventsLike['binding']>> | undefined
  try {
    binding = sessionsEvents?.binding?.(sessionId)
  } catch {
    binding = undefined
  }
  const session = binding?.session
  if (session !== undefined) {
    try {
      const host = workingDirectoryHostOf(session.projections?.faceOf('workingDirectoryHost')?.getSnapshot())
      if (host !== null) return { cwd: host.cwd, hostId: host.id }
      const projected = session.projections?.faceOf('workingDirectory')?.getSnapshot()
      const local = typeof projected === 'string' && projected !== ''
        ? projected
        : session.executionWorkingDirectory?.() ?? session.workingDirectory?.() ?? session.getSnapshot?.().cwd
      if (typeof local === 'string' && local !== '') return { cwd: local }
    } catch {
      // 投影暂不可读:退回列表行。
    }
  }
  const row = sessionsList?.getSnapshot()?.byId?.[sessionId]
  if (row !== undefined) {
    const projected = row.projectionValues?.workingDirectory
    const cwd = typeof projected === 'string' && projected !== '' ? projected : row.cwd
    if (typeof cwd === 'string' && cwd !== '') return { cwd }
  }
  return null
}

/** 构造平台 `workspaceFiles` 调用目标:本机省略 hostId,远程执行主机带上它。 */
function workspaceTarget(sessionId: string, hostId?: string | null): WorkspaceTarget {
  return hostId === undefined || hostId === null || hostId === ''
    ? { sessionId }
    : { sessionId, hostId }
}
/** sessions 服务就绪(或重新挂载)时通知面板重挂事件订阅。 */
const sessionsReadyListeners = new Set<() => void>()
const notifySessionsReady = (): void => { for (const fn of sessionsReadyListeners) fn() }
const subscribeSessionsReady = (fn: () => void): (() => void) => {
  sessionsReadyListeners.add(fn)
  return () => { sessionsReadyListeners.delete(fn) }
}
/**
 * 正在进行的「真附件」拖拽(0.15:图片/PDF 走 fileDrag 接管拖拽载荷)。
 *
 * `fileDrag` 的 `start()` 会清空 dataTransfer 并只留它自己的 token,因此本插件的
 * drop 桥不能再靠 MARKER 判断拖拽来源;这个模块级标记就是那根线。
 */
let activeAttachDrag: { readonly path: string; readonly rel: string; readonly name: string } | null = null
/** 右侧栏导航面(ctx.sidebarRight,reflect 提供;旧版/未安装则 null → 隐藏预览菜单项)。 */
interface SidebarRightLike {
  openResource(address: string, options?: unknown): void
  openTab?(kind: string, options?: unknown): void
  /** 命令目标:给定焦点元素,判断当前是否有可作用的会话面(快捷键用)。 */
  commandTarget?(element: Element | null): unknown
}

/** `ctx.shortcuts.register` 的命令形状(结构子集)。 */
interface ShortcutCommandLike {
  id: string
  label: () => string
  aliases?: string[]
  defaults?: Record<string, { code: string; modifiers: string[] }>
  regions?: string[]
  modals?: string[]
  resolve: (context: { target: Element | null }) => { status: 'handled'; run: () => void } | { status: 'blocked'; reason: string }
}
/**
 * `ctx.commandUi` 的结构子集(平台 0.2.2-rc.5 的客户端命令贡献项):
 * 贡献项按 `name` 自动进入 `/` 菜单,`available` 是每轮候选合成的能力过滤,
 * action 型裸调用只运行客户端回调(不提交消息)。
 */
interface CommandUiLike {
  register(contribution: {
    name: string
    label?: () => string
    description?: () => string
    available(session: { sessionId: string }): boolean
    ui: { kind: 'action'; run(session: { sessionId: string }): void }
  }): () => void
}
/** 会话输入面(平台 `SessionInput.notify`):命令被拒绝时的本地化提示通道。 */
interface SessionInputNoticeLike {
  notify(level: 'info' | 'error', text: string): void
}
interface ConversationInputLike {
  input: { for(scope: unknown): SessionInputNoticeLike | undefined }
}
interface SessionScopesLike {
  scope(id: string): unknown
}
let sidebarRightSvc: SidebarRightLike | null = null
/** 平台菜单服务(ctx.contextMenus):行内省略号按钮与键盘共用同一份贡献。 */
let contextMenusSvc: ContextMenusLike | null = null

/** 原生右侧栏 tab 是否已注册(DSH 0.2.2+):是则面板走 tab,浮层只作为旧版兜底。 */
let nativeTabEnabled = false
/** openTab 失败过一次时强制走浮层(原生 tab 不可用的临时降级)。 */
let overlayForced = false
const nativeTabListeners = new Set<() => void>()
const setNativeTabEnabled = (v: boolean): void => {
  if (nativeTabEnabled === v) return
  nativeTabEnabled = v
  nativeTabListeners.forEach((fn) => fn())
}
const subscribeNativeTab = (fn: () => void): (() => void) => { nativeTabListeners.add(fn); return () => { nativeTabListeners.delete(fn) } }
/** 面板是否走原生 tab(注册成功且没有被迫降级)。 */
const useNativeTab = (): boolean => nativeTabEnabled && !overlayForced
/**
 * 构造文件资源地址(镜像 DSH 0.4 的 `sessionFileAddress` 编码约定):
 * 远程执行主机以 `?host=<hostId>` 选中;本机省略该参数。
 */
const FILE_ADDRESS_PREFIX = 'dsh-resource://file/'
const encodeSeg = (s: string): string => encodeURIComponent(s).replace(/%3A/gi, ':')
const fileAddressFor = (sessionId: string, path: string, hostId?: string): string => {
  const normalized = path.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '')
  const query = hostId !== undefined && hostId !== '' ? `?host=${encodeURIComponent(hostId)}` : ''
  return `${FILE_ADDRESS_PREFIX}session/${encodeSeg(sessionId)}/${normalized.split('/').map(encodeSeg).join('/')}${query}`
}

// ---------- 图标 ----------
const FOLDER_D = 'M1.5 2.5A1.5 1.5 0 0 1 3 1h3.2l1.6 2H13a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 13 13H3a1.5 1.5 0 0 1-1.5-1.5v-9z'
const DOC_BODY = 'M4.3 1.7h5.3l2.7 2.7v8.9a1 1 0 0 1-1 1H4.3a1 1 0 0 1-1-1V2.7a1 1 0 0 1 1-1z'
const DOC_FOLD = 'M9.6 1.7L12.3 4.4H9.6z'
const GEAR_D = 'M8 9.9a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8zM8 4.3V2.9M8 13.1v-1.4M4.3 8H2.9M13.1 8h-1.4M5.2 5.2L4.1 4.1M11.9 11.9l-1.1-1.1M5.2 10.8L4.1 11.9M11.9 4.1l-1.1 1.1'
const GLYPHS: Record<string, string> = {
  code: 'M6.4 6.1L4.9 8l1.5 1.9M9.6 6.1l1.5 1.9L9.6 9.9',
  image: 'M3.6 12.4l2.7-2.7 1.8 1.8 1.5-1.5 2.8 2.4M5.4 6.4a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2z',
  markdown: 'M5.1 11.2l1.9-2.9 1.9 2.9M5.1 8.4h3.8',
  config: 'M3.2 5.6h3.6M9 5.6h3.8M3.2 10.4h3.6M9 10.4h3.8M7.4 3.8v3.6M7.4 8.6v3.6',
  css: 'M6.2 4.4v7.2M9.8 4.4v7.2M4.9 6.9h6.2M4.9 9.1h6.2',
  shell: 'M3.6 5.4l2.4 2.6L3.6 10.6M8.1 10.6h4.3',
  plain: '',
}
const FILE_META: Record<string, [string, string]> = {
  ts: ['#3178c6', 'code'], tsx: ['#3178c6', 'code'], mts: ['#3178c6', 'code'], cts: ['#3178c6', 'code'],
  js: ['#d4a72c', 'code'], jsx: ['#d4a72c', 'code'], mjs: ['#d4a72c', 'code'], cjs: ['#d4a72c', 'code'],
  py: ['#3572a5', 'code'], pyi: ['#3572a5', 'code'], rs: ['#e0a15e', 'code'], go: ['#00add8', 'code'],
  java: ['#b07219', 'code'], rb: ['#cc342d', 'code'], php: ['#777bb4', 'code'], swift: ['#f05138', 'code'], kt: ['#7f52ff', 'code'],
  sh: ['#4c9a4a', 'shell'], bash: ['#4c9a4a', 'shell'], zsh: ['#4c9a4a', 'shell'],
  json: ['#c9a227', 'config'], yml: ['#5b7c99', 'config'], yaml: ['#5b7c99', 'config'], toml: ['#5b7c99', 'config'], ini: ['#5b7c99', 'config'], env: ['#5b7c99', 'config'], cfg: ['#5b7c99', 'config'], conf: ['#5b7c99', 'config'],
  md: ['#4f8ac9', 'markdown'], mdx: ['#4f8ac9', 'markdown'], txt: ['#8a919c', 'plain'], rst: ['#4f8ac9', 'markdown'],
  css: ['#2965f1', 'css'], scss: ['#c6538c', 'css'], less: ['#1d70b8', 'css'],
  html: ['#e34c26', 'code'], htm: ['#e34c26', 'code'], xml: ['#e34c26', 'code'],
  // 位图/矢量图统一用 image 图标(含 bmp)。点击后的图片预览由 DSH 原生文档预览承担
  // (见 openInPlatformPreview):本插件不自绘图片查看器,也不回退到二进制提示。
  svg: ['#5a67d8', 'image'], png: ['#5a67d8', 'image'], jpg: ['#5a67d8', 'image'], jpeg: ['#5a67d8', 'image'], gif: ['#5a67d8', 'image'], webp: ['#5a67d8', 'image'], bmp: ['#5a67d8', 'image'], ico: ['#5a67d8', 'image'], avif: ['#5a67d8', 'image'],
  sql: ['#c98a1b', 'config'],
}
const DEFAULT_META: [string, string] = ['#8a919c', 'plain']

interface WsEntry {
  name: string
  type: 'directory' | 'file'
  path: string
  rel: string
  size: number | null
}
/** 按名搜索的一条结果(平台按名搜索 / @ 触发源共用)。 */
interface NamedFile { rel: string; name: string; type: 'directory' | 'file'; path: string }
// ---------- 面板配置(默认内存级;DSH 0.1.7+ 存在 settings 域时持久化到 Profile) ----------
// 持久化机制:Host 入口导出 Config(字段 .volatile()),DSH settings 域把它投影为可热编辑表单;
// 浏览器侧经 configForms.get(entryId) 读写同一份值(写入落在 Profile 组合配置里,重启后保留)。
// 旧版 DSH / 零构建动态版没有 configForms 服务时,自动退回纯内存配置(行为与 0.9.0 一致)。
const NOISE = ['.git', 'node_modules', '__pycache__', '.venv', 'venv', '.pytest_cache', '.ruff_cache', '.mypy_cache', 'dist', 'build', '.next', '.nuxt', 'coverage', '.idea', 'target']
interface WsCfg {
  hideNoise: boolean
  showSize: boolean
  refStyle: 'relative' | 'absolute'
  width: number
  /** 是否在会话头部显示入口胶囊(默认关闭:侧栏引导页 + 快捷键 + /files 已足够)。 */
  headerEntry: boolean
}
// 0.17 起预览交给平台文档预览:预览行数(peekLines)不再存在。
const CFG_DEFAULTS: WsCfg = { hideNoise: true, showSize: true, refStyle: 'relative', width: 384, headerEntry: false }
const CFG_FIELDS = ['hideNoise', 'showSize', 'refStyle', 'width', 'headerEntry'] as const
/** 设置命名空间 = 组合补丁里的 entry id(cordis.patch.yml → workspace-explorer)。 */
const SETTINGS_NS = 'workspace-explorer'
/** 备用命名空间:不同安装路径下 entry id 可能不同,按序探测。 */
const SETTINGS_NS_CANDIDATES = [SETTINGS_NS, 'dsh-workspace-explorer', 'dsh-external/dsh-workspace-explorer', '@jiyr0119/dsh-workspace-explorer']
/** DSH settings 域表单(configForms.get(ns);见 dsh-client-ui-settings 的 ConfigFormController)。 */
interface SettingsFormLike {
  getSnapshot(): { status?: string; value?: Record<string, unknown> | undefined }
  subscribe(fn: () => void): () => void
  set(field: string, value: unknown): Promise<boolean>
}
/** 共享 describe 镜像(所有表单派生自同一份 settings 文档快照)。 */
interface SettingsMirrorLike extends HostObservableLike<{ view?: { namespaces?: Array<{ ns: string; schema?: { dict?: Record<string, unknown> } | undefined }> } | undefined }> {
  ensure?(): Promise<void>
}
interface ConfigFormsLike {
  get(ns: string): SettingsFormLike
  describe(): SettingsMirrorLike
}
let cfg: WsCfg = { ...CFG_DEFAULTS }
const cfgListeners = new Set<(c: WsCfg) => void>()
const getCfg = (): WsCfg => cfg
const notifyCfg = (): void => { cfgListeners.forEach((fn) => fn(cfg)) }
/** 当前绑定的 settings 表单(configForms 就绪后由 apply() 接入;null = 纯内存模式)。 */
let settingsForm: SettingsFormLike | null = null
/** 表单未就绪期间累积的写入,就绪后 flush(避免丢失启动早期的用户改动)。 */
let pendingWrites: Partial<WsCfg> | null = null
/** 把 Host settings 快照校验为合法配置补丁(逐字段类型/范围过滤,非法字段忽略)。 */
function sanitizeCfg(raw: unknown): Partial<WsCfg> {
  const out: Partial<WsCfg> = {}
  if (raw === null || typeof raw !== 'object') return out
  const v = raw as Record<string, unknown>
  if (typeof v.hideNoise === 'boolean') out.hideNoise = v.hideNoise
  if (typeof v.showSize === 'boolean') out.showSize = v.showSize
  if (v.refStyle === 'relative' || v.refStyle === 'absolute') out.refStyle = v.refStyle
  if (typeof v.width === 'number' && Number.isFinite(v.width)) out.width = Math.min(640, Math.max(240, Math.floor(v.width)))
  return out
}
/** 采纳外部(Host settings)值:仅应用与当前不同的字段并广播 + 同步 Host 路由;不回写 settings,避免回声循环。 */
function adoptCfg(raw: unknown): void {
  const patch = sanitizeCfg(raw)
  const changed: Partial<WsCfg> = {}
  for (const key of CFG_FIELDS) {
    const value = patch[key]
    if (value !== undefined && value !== cfg[key]) Object.assign(changed, { [key]: value })
  }
  if (Object.keys(changed).length === 0) return
  cfg = { ...cfg, ...changed }
  notifyCfg()
}
/** 把补丁记入待写队列并尝试 flush(表单未就绪时仅入队)。 */
function persistCfg(patch: Partial<WsCfg>): void {
  const pending: Partial<WsCfg> = pendingWrites ?? {}
  for (const key of CFG_FIELDS) {
    const value = patch[key]
    if (value !== undefined) Object.assign(pending, { [key]: value })
  }
  pendingWrites = pending
  flushPendingCfg()
}
/** 就绪时把待写队列逐字段写入 Host(相同值跳过);返回是否已派发写入(在途时调用方应跳过采纳,等 fold 回来)。 */
function flushPendingCfg(): boolean {
  const form = settingsForm
  const pending = pendingWrites
  if (form === null || pending === null) return false
  if (form.getSnapshot().status !== 'ready') return false
  pendingWrites = null
  for (const key of CFG_FIELDS) {
    const value = pending[key]
    if (value === undefined) continue
    if (form.getSnapshot().value?.[key] === value) continue
    void form.set(key, value).then((ok) => {
      if (!ok) console.warn('[dsh-workspace-explorer] settings write rejected:', key)
    }).catch((err: unknown) => {
      console.warn('[dsh-workspace-explorer] settings write failed:', key, String((err as Error)?.message ?? err))
    })
  }
  return true
}
const setCfg = (patch: Partial<WsCfg>): void => { cfg = { ...cfg, ...patch }; notifyCfg(); persistCfg(patch) }
const resetCfg = (): void => { cfg = { ...CFG_DEFAULTS }; notifyCfg(); persistCfg({ ...CFG_DEFAULTS }) }
const subscribeCfg = (fn: (c: WsCfg) => void): (() => void) => { cfgListeners.add(fn); return () => { cfgListeners.delete(fn) } }

function FolderSvg({ open }: { open: boolean }) {
  // 一个 C() 只取一个类名:C(k) 是 `styles[k] ?? k`,传「a b」这种多类名串会整串落空、样式静默失效。
  // fill 用 currentColor 交给主题 token(.dshwe-folder-svg):硬编码 #dcb67a 在浅色
  // 主题只有 1.91:1,且无法随主题切换(design-system 主改 2)。
  return <svg viewBox="0 0 16 16" width={16} height={16} className={`${C('dshwe-ico')} ${C('dshwe-folder-svg')}`} aria-hidden="true">
    <path d={FOLDER_D} fill="currentColor" opacity={open ? 1 : 0.82} />
  </svg>
}
function FileSvg({ color, glyph }: { color: string; glyph: string }) {
  return <svg viewBox="0 0 16 16" width={16} height={16} className={C('dshwe-ico')} aria-hidden="true">
    <path d={DOC_BODY} fill={color} />
    <path d={DOC_FOLD} fill="rgba(255,255,255,.92)" />
    {glyph !== '' ? <path d={glyph} fill="none" stroke="#fff" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" /> : null}
  </svg>
}
function ChevronSvg({ open }: { open: boolean }) {
  return <svg viewBox="0 0 16 16" width={14} height={14} className={C('dshwe-chev') + (open ? ` ${C('dshwe-chev-on')}` : '')} aria-hidden="true">
    <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}
function TabFolderSvg() {
  return <svg viewBox="0 0 16 16" width={13} height={13} aria-hidden="true"><path d={FOLDER_D} fill="currentColor" /></svg>
}
function GearSvg() {
  return <svg viewBox="0 0 16 16" width={13} height={13} aria-hidden="true"><path d={GEAR_D} fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" /></svg>
}
/** 「本轮改动」行尾的行数标记(二进制 / 过大 / +n −n)。 */
function ChangeCounts(props: { change: ChangedRow }): React.ReactNode {
  const { change } = props
  if (change.binary) return <span className={C('dshwe-size')}>{tr('changes.binary')}</span>
  if (change.oversized) return <span className={C('dshwe-size')}>{tr('changes.oversized')}</span>
  return (
    <>
      <span className={C('dshwe-changes-added')}>{tr('changes.added', { n: change.added })}</span>
      <span className={C('dshwe-changes-deleted')}>{tr('changes.deleted', { n: change.deleted })}</span>
    </>
  )
}

function iconFor(entry: WsEntry, open: boolean): React.ReactNode {
  if (entry.type === 'directory') return <FolderSvg open={open} />
  const meta = FILE_META[extOf(entry.name)] ?? DEFAULT_META
  return <FileSvg color={meta[0]} glyph={GLYPHS[meta[1]] ?? ''} />
}

// ---------- 共享状态(面板开关 / 输入桥) ----------
const openListeners = new Set<(v: boolean) => void>()
let open = false
/** 浮层形态打开前的焦点元素:关闭时归还(不抢焦点到 BODY)。 */
let overlayTrigger: HTMLElement | null = null
const getOpen = (): boolean => open
const setOpen = (v: boolean): void => { open = v; openListeners.forEach((fn) => fn(open)) }
const subscribeOpen = (fn: (v: boolean) => void): (() => void) => { openListeners.add(fn); return () => { openListeners.delete(fn) } }
// 打开/关闭右侧文件弹窗(纯 UI 状态,不驱动壳的 details 列)
const toggleDrawer = (): void => { setOpen(!getOpen()) }
// 关闭弹窗:把焦点还给打开它的元素(HeaderAction / 命令面板输入等),避免落到 BODY。
const closeDrawer = (): void => {
  setOpen(false)
  const target = overlayTrigger
  overlayTrigger = null
  if (target !== null && target.isConnected) {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => target.focus())
    else target.focus()
  }
}
/**
 * 右侧栏是否有可作用的会话面(快捷键 `workspace.explorer.open` 与 `/files`
 * 共用同一判据):原生 tab 形态下问平台 `sidebarRight.commandTarget`;
 * 旧版 DSH / 未注册原生 tab 时没有这个约束(入口退回浮层,始终可用)。
 * @param element - 命令输入目标(快捷键传入事件元素;斜杠命令传 null = 当前屏会话)。
 */
const hasSidebarSessionSurface = (element: Element | null = null): boolean => {
  if (!useNativeTab() || typeof sidebarRightSvc?.commandTarget !== 'function') return true
  try {
    return sidebarRightSvc.commandTarget(element) !== undefined
  } catch {
    return false
  }
}
/**
 * 在指定会话的 composer 上显示一条本地化提示(平台 `SessionInput.notify`)。
 * 会话已关闭 / conversation 服务缺失时静默跳过,命令本身不因此抛错。
 */
const notifyCommandUnavailable = (sessionId: string, text: string): void => {
  try {
    const sessions = svc<SessionScopesLike>('sessions')
    const conversation = svc<ConversationInputLike>('conversation')
    const actx = sessions?.scope(sessionId)
    if (actx === undefined || conversation === null) return
    conversation.input.for(actx)?.notify('error', text)
  } catch {
    // 会话面已回收:没有可展示的位置,静默降级
  }
}
/**
 * 入口:原生 tab 可用时打开右侧栏的「工作区文件」tab(获得停靠/浮出/全屏/分栏),
 * 旧版 DSH 没有该能力时退回浮层面板。
 */
const openPanel = (): void => {
  if (useNativeTab() && typeof sidebarRightSvc?.openTab === 'function') {
    try {
      sidebarRightSvc.openTab(TAB_KIND)
      return
    } catch (err) {
      // 侧栏服务还没挂上会话面(例如刚恢复会话):这次起改用浮层,避免点了没反应
      console.warn('[dsh-workspace-explorer] openTab failed, using the overlay:', String((err as Error)?.message ?? err))
      if (!overlayForced) {
        overlayForced = true
        nativeTabListeners.forEach((fn) => fn())
      }
    }
  }
  if (!getOpen()) {
    const active = typeof document === 'undefined' ? null : document.activeElement
    overlayTrigger = active instanceof HTMLElement ? active : null
  }
  toggleDrawer()
}

// 动态测量弹窗区域:顶部 = 会话 header 底部,底部 = 输入框(composer)顶部
// 即"对话框上方、顶部下方"这段区域,窗口/header/composer 变化时实时更新
const measurePopup = (): { top: number; height: number } => {
  const vh = window.innerHeight
  const header = document.querySelector('[data-slot="conversation.session.header"]')
  const composer = document.querySelector('[data-composer-card]')
  const top = header ? Math.round(header.getBoundingClientRect().bottom) + 8 : 48
  const bottomLimit = composer ? Math.round(composer.getBoundingClientRect().top) - 8 : vh - 48
  return { top, height: Math.max(200, bottomLimit - top) }
}

// ---------- 输入桥接口:追加 @引用 文本 ----------
interface WsBridge {
  /** 追加文本到输入框(setDraft) */
  insert(text: string): void
}
let bridge: WsBridge | null = null
const setBridge = (b: WsBridge | null): void => { bridge = b }
const getBridge = () => bridge

// ---------- @ 触发源:工作区文件搜索 ----------

/** 当前工作区根目录(Panel 打开/切换时同步;也可由 apply() 通过 sessions 服务自动推导) */
let activeWorkspaceRoot: string | null = null
const rootListeners = new Set<(r: string | null) => void>()
const setActiveRoot = (r: string | null): void => {
  if (r !== activeWorkspaceRoot) {
    activeWorkspaceRoot = r
    rootListeners.forEach((fn) => fn(r))
    lexiconPaths = [] // 根目录变化时清除 @ 补全缓存
  }
}

/** 从 sessions 服务自动推导工作区根目录(面板未打开时的 fallback) */
let sessionsCwdRoot: string | null = null
/** 当前会话的 cwd(用于 @ 引用格式化:判断是否可用相对路径;面板挂载时作为初始根目录) */
let activeCwd: string | null = null
const cwdListeners = new Set<(c: string | null) => void>()
const setActiveCwd = (c: string | null): void => {
  if (c === activeCwd) return
  activeCwd = c
  cwdListeners.forEach((fn) => fn(c))
}
const subscribeCwd = (fn: (c: string | null) => void): (() => void) => {
  cwdListeners.add(fn)
  return () => { cwdListeners.delete(fn) }
}
function getEffectiveRoot(): string | null {
  return activeWorkspaceRoot ?? sessionsCwdRoot
}

/**
 * 平台工作区文件面是否可用于该根目录。
 *
 * 只有「面板根 === 当前会话工作区」时才走官方 Remote:`list`/`search` 以会话
 * 工作区为界;返回 null 表示该根目录没有可用的平台面。0.4 的远程执行主机以
 * `workingDirectoryHost` 的 `cwd` 为执行目录,并在每次 RPC 的 location 里带
 * `hostId`;本机 Session 省略它。
 */
function platformScope(
  root: string | null,
  explicitSessionId?: string | null,
  explicitCwd?: string | null,
  explicitHostId?: string,
): (WorkspaceTarget & { readonly root: string }) | null {
  if (root === null || workspaceFilesFace() === null) return null
  const sessionId = explicitSessionId ?? readCurrentSessionId?.()
  if (sessionId === undefined || sessionId === null) return null
  // 会话 cwd 未知时一律不用平台面:平台 list/search 以会话工作区为界,
  // 根目录不确定就可能返回「别的工作区」的结果(尤其是没有 path 参数的 search)。
  const cwd = explicitCwd === undefined ? activeCwd : explicitCwd
  if (cwd === null || cwd === undefined) return null
  if (normalizeRoot(root) !== normalizeRoot(cwd)) return null
  return {
    sessionId, root,
    ...(explicitHostId === undefined || explicitHostId === '' ? {} : { hostId: explicitHostId }),
  }
}

/**
 * @ 补全/高亮的路径缓存:由平台按名搜索的结果填充(0.14 起不再爬整棵树)。
 * 只用于「最近看到过的路径」这一 UX 细节,不参与任何数据读取。
 */
let lexiconPaths: string[] = []
let lexiconRoot: string | null = null

/** 记录一批平台搜索命中的路径(去重、限量),供 @ 高亮装饰使用。 */
function rememberLexiconPaths(root: string, paths: readonly string[]): void {
  if (lexiconRoot !== root) {
    lexiconRoot = root
    lexiconPaths = []
  }
  const seen = new Set(lexiconPaths)
  for (const path of paths) {
    if (lexiconPaths.length >= 500) break
    if (seen.has(path)) continue
    seen.add(path)
    lexiconPaths.push(path)
  }
}

/**
 * 目标路径 → `@引用` 文本。
 *
 * 统一走 `mention.ts` 的规范格式(0.15 项 2):相对/绝对按设置挑选,含空白
 * 的路径写成 `@"path"`——平台 `user-text-rules` 只认这种 token,发送后的引用
 * 才会渲染成可点击的文件卡片。
 */
function refTextFor(path: string, kind: 'file' | 'directory'): string {
  return mentionFor(
    { root: getEffectiveRoot(), cwd: activeCwd, refStyle: cfg.refStyle },
    { path, kind },
  )
}

/**
 * 右键菜单 / 预览头部共用的「插入内容」:读整个文件(平台面,预算内必须证明是全文)。
 * 目标文件在远程执行主机上时带 `hostId`,让 `workspaceFiles.read` 从该主机读取。
 */
async function readWholeForMenu(sessionId: string, path: string, maxBytes: number, hostId?: string): Promise<string> {
  if (workspaceFilesFace() === null) throw new Error('no-remote')
  const result = await remoteWholeText(workspaceTarget(sessionId, hostId), path, maxBytes)
  if (!result.ok) throw new Error(result.error)
  return result.text
}

/**
 * 所有「打开文件」入口的唯一落点:平台的 `sidebarRight.openResource`(原生文档预览)。
 *
 * 0.17 起本插件不再自绘预览/分页:行点击、键盘激活、`:line` 行号与右键菜单
 * 全部走这里,由平台按资源地址选择文本/Markdown/图片/PDF/Office 等渲染器。
 * 图片(png/jpg/jpeg/gif/webp/bmp/ico/avif/svg 等)预览由 DSH 原生文档预览承担;
 * 本插件不自绘图片查看器,也不把图片判成二进制只给「插入引用」提示。
 * @param sessionId - 目标 Session(资源地址里带 Session 身份)。
 * @param path - 文件绝对路径。
 * @param line - 可选跳转行号(内容搜索命中)。
 * @param hostId - 非本机执行主机 id;本机省略。远程目标编码为 `?host=<hostId>`。
 * @returns 是否已把打开请求交给平台(右侧栏不可用/调用失败时为 false)。
 */
function openInPlatformPreview(sessionId: string, path: string, line?: number, hostId?: string): boolean {
  if (sidebarRightSvc === null) return false
  try {
    sidebarRightSvc.openResource(
      fileAddressFor(sessionId, path, hostId),
      line === undefined ? undefined : { params: { line } },
    )
    return true
  } catch {
    return false
  }
}

/**
 * 编辑器可用的候选写根:面板根(若面板挂载)/ 该 Session 的 cwd / 当前会话 cwd。
 * Host `write` 只允许这些根之下的路径,编辑器据此把绝对路径换算成 `{root, rel}`。
 * 远程执行主机的文件不在本机 Host 的写入范围内,直接不提供候选根(调用方也会隐藏编辑入口)。
 */
function writeRootCandidates(sessionId?: string, hostId?: string): string[] {
  if (hostId !== undefined && hostId !== '') return []
  const roots: string[] = []
  const push = (value: string | null | undefined): void => {
    if (typeof value !== 'string') return
    const trimmed = value.trim()
    if (trimmed === '' || roots.includes(trimmed)) return
    roots.push(trimmed)
  }
  push(activeWorkspaceRoot)
  if (sessionId !== undefined && sessionId !== '') {
    const exec = executionTargetFromBinding(sessionId)
    if (exec !== null) {
      // 远程执行主机的目录不在本机 Host 的写入范围内:不放进本地写根候选。
      if (exec.hostId === undefined) push(exec.cwd)
    } else {
      push(sessionsList?.getSnapshot()?.byId?.[sessionId]?.cwd)
    }
  }
  push(activeCwd)
  push(sessionsCwdRoot)
  return roots
}

/** 预览头部动作的运行时 props:list slot(`sidebar.right.tab.document.actions`)的 owner + session 标准值。 */
interface DocumentActionsProps {
  /** 预览中的文件真实绝对路径(owner 提供)。 */
  absolutePath?: string
  /** 该预览 tab 所属 Session(session 作用域标准 prop)。 */
  sessionId?: string
  /** 非本机执行主机 id(0.4 owner 提供);本机省略。 */
  hostId?: string
}

/**
 * 平台文档预览头部的两个动作(0.17 项 C):
 * - 插入内容:整文件读取后经输入桥插入 composer(平台不提供);
 * - 编辑:打开本插件自己的编辑对话框(平台没有编辑/保存路径)。
 *
 * 0.4 起预览可能来自远程执行主机:`absolutePath` 是该主机上的路径(owner 同时给出
 * `hostId`)。插入内容经 `workspaceFiles.read` 从目标主机读取;编辑走本插件 Host 的
 * 本地写入服务,不能写远程主机,因此远程预览隐藏编辑入口(只读/插入仍可用)。
 *
 * 通过 `ctx.slots.inject('sidebar.right.tab.document.actions', ...)` 注册,只有在
 * 平台声明该 list slot 时才出现;session 作用域保证拿到 `sessionId`,owner 给出
 * `absolutePath`(平台已解析符号链接的真实 Host 路径)。
 */
export function DocumentActions(props: DocumentActionsProps): React.ReactNode {
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current) }, [])
  const flash = (text: string): void => {
    setStatus(text)
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = setTimeout(() => setStatus(''), 2600)
  }
  const absolutePath = props.absolutePath
  if (typeof absolutePath !== 'string' || absolutePath === '') return null
  const sessionId = props.sessionId ?? readCurrentSessionId?.()
  const hostId = props.hostId !== undefined && props.hostId !== '' ? props.hostId : undefined
  const localHostOnly = hostId === undefined
  /** 插入内容:平台文档预览只负责显示,插入仍走本插件的输入桥。 */
  const insertContent = async (): Promise<void> => {
    if (busy) return
    if (sessionId === undefined) { flash(tr('preview.noSession')); return }
    setBusy(true)
    try {
      const text = await readWholeForMenu(sessionId, absolutePath, INSERT_MAX_BYTES, hostId)
      const bridge = getBridge()
      if (bridge === null) { flash(tr('menu.insertFail')); return }
      bridge.insert(text)
    } catch {
      flash(tr('menu.insertContentFail'))
    } finally {
      setBusy(false)
    }
  }
  /** 编辑:交给全局 EditorHost(平台没有编辑/保存能力)。 */
  const edit = (): void => {
    if (sessionId === undefined) { flash(tr('preview.noSession')); return }
    openEditor({ sessionId, absolutePath, roots: writeRootCandidates(sessionId, hostId) })
  }
  return (
    <div className={C('dshwe-docactions')} role="group" aria-label={tr('editor.actions')}>
      {status !== '' ? <span className={C('dshwe-docactions-status')} role="status">{status}</span> : null}
      <button type="button" className={C('dshwe-prevbtn')} disabled={busy}
        title={tr('btn.content.tip')} onClick={() => void insertContent()}>
        {tr('btn.content')}
      </button>
      {localHostOnly ? (
        <button type="button" className={C('dshwe-prevbtn')} title={tr('edit')} onClick={edit}>
          {tr('edit')}
        </button>
      ) : null}
    </div>
  )
}

// ---------- 会话头部工具区按钮(与 session log 同排:功能名称 + 图标胶囊) ----------
function HeaderAction() {
  const [on, setOn] = useState(getOpen())
  const [native, setNative] = useState(useNativeTab())
  const [c, setC] = useState(getCfg())
  useEffect(() => subscribeOpen(setOn), [])
  useEffect(() => subscribeNativeTab(() => setNative(useNativeTab())), [])
  useEffect(() => subscribeCfg(setC), [])
  // 默认不占用会话头部:入口由右侧栏引导页、⌘⇧E 与 /files 承担;设置里可重新打开。
  if (!c.headerEntry) return null
  const active = !native && on
  return (
    <button type="button" className={C('dshwe-hicon') + (active ? ` ${C('dshwe-hicon-on')}` : '')}
      onClick={openPanel} title={tr('drawer.tip')} aria-label={tr('drawer.open')}
      aria-expanded={native ? undefined : active}
      aria-controls={native ? undefined : POPUP_REGION_ID}>
      <span>{tr('drawer.label')}</span>
      <svg viewBox="0 0 16 16" width={13} height={13} aria-hidden="true">
        <path d={FOLDER_D} fill="currentColor" />
      </svg>
    </button>
  )
}

// ---------- 输入桥(捕获 inputActions) ----------
function DockBridge(props: { useInput?: (s: unknown) => unknown; inputActions?: { setDraft(d: string): void } }) {
  const input = props.useInput ? (props.useInput((s: unknown) => s) as { draft?: string }) : undefined
  const actions = props.inputActions
  const draftRef = useRef(input?.draft ?? '')
  draftRef.current = input?.draft ?? ''
  useEffect(() => {
    if (!actions) return
    setBridge({
      insert(text: string) {
        const draft = draftRef.current
        const sep = draft === '' || draft.endsWith('\n') ? '' : '\n'
        actions.setDraft(draft + sep + text)
      },
    })
  }, [actions])
  return null
}

// ---------- 设置控件 ----------
function SwitchRow(props: { label: string; caption?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className={C('dshwe-setrow')}>
      <div className={C('dshwe-setinfo')}>
        <div className={C('dshwe-setlabel')}>{props.label}</div>
        {props.caption ? <div className={C('dshwe-setcap')}>{props.caption}</div> : null}
      </div>
      <button type="button" role="switch" aria-checked={props.checked} className={C('dshwe-switch')}
        onClick={() => props.onChange(!props.checked)} aria-label={props.label} />
    </div>
  )
}
function SelectRow(props: { label: string; caption?: string; value: string; options: Array<{ value: string; label: string }>; onChange: (v: string) => void }) {
  const id = useId()
  const selectId = `${id}-select`
  const captionId = `${id}-caption`
  return (
    <div className={C('dshwe-setrow')}>
      <div className={C('dshwe-setinfo')}>
        <label className={C('dshwe-setlabel')} htmlFor={selectId}>{props.label}</label>
        {props.caption ? <div id={captionId} className={C('dshwe-setcap')}>{props.caption}</div> : null}
      </div>
      <select id={selectId} className={C('dshwe-setselect')} value={props.value}
        aria-describedby={props.caption ? captionId : undefined}
        onChange={(e) => props.onChange(e.target.value)}>
        {props.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}
function SettingsView() {
  const [c, setC] = useState(getCfg())
  useEffect(() => subscribeCfg(setC), [])
  const widthOpts = [
    { value: '320', label: `${tr('settings.width.narrow')} · 320` },
    { value: '384', label: `${tr('settings.width.std')} · 384` },
    { value: '480', label: `${tr('settings.width.wide')} · 480` },
  ]
  const refOpts = [
    { value: 'relative', label: tr('settings.refStyle.rel') },
    { value: 'absolute', label: tr('settings.refStyle.abs') },
  ]
  return (
    <div className={C('dshwe-set')}>
      <div className={C('dshwe-star-section')}>
        <div className={C('dshwe-star-row')}>
          <div className={C('dshwe-star-info')}>
            <div className={C('dshwe-star-label')}>{tr('star.ask')}</div>
          </div>
          <a className={C('dshwe-star-link')}
            href="https://github.com/Jiyr0119/dsh-workspace-explorer"
            target="_blank" rel="noreferrer">
            {tr('star.cta')}
          </a>
        </div>
      </div>
      <div className={C('dshwe-setsec')}>{tr('settings.general')}</div>
      <SwitchRow label={tr('settings.hideNoise')} caption={tr('settings.hideNoise.desc')} checked={c.hideNoise} onChange={(v) => setCfg({ hideNoise: v })} />
      <SwitchRow label={tr('settings.showSize')} checked={c.showSize} onChange={(v) => setCfg({ showSize: v })} />
      <SwitchRow label={tr('settings.headerEntry')} caption={tr('settings.headerEntry.desc')}
        checked={c.headerEntry} onChange={(v) => setCfg({ headerEntry: v })} />
      <SelectRow label={tr('settings.refStyle')} value={c.refStyle} options={refOpts} onChange={(v) => setCfg({ refStyle: v as 'relative' | 'absolute' })} />
      <SelectRow label={tr('settings.width')} value={String(c.width)} options={widthOpts} onChange={(v) => setCfg({ width: Number(v) })} />
      <div className={C('dshwe-setfoot')}>
        <button type="button" className={C('dshwe-prevbtn')} onClick={resetCfg}>{tr('settings.restore')}</button>
      </div>
      <div className={C('dshwe-setnote')}>{tr('settings.note')}</div>
    </div>
  )
}

// ---------- 右侧面板(顶部 Tab:文件 / 设置) ----------
export function Panel(props: {
  useWorkspaces: (selector: (s: unknown) => unknown) => unknown
  useSessions: (selector: (s: unknown) => unknown) => unknown
  /** 0.4 session-scope 标准 prop:`workingDirectoryHost` / `workingDirectory` 投影。 */
  useProjection?: (key: string) => unknown
  /** 0.4 session-scope 标准 prop:当前 Session 生命周期快照。 */
  useSession?: (selector: (s: unknown) => unknown) => unknown
  onDraggingChange: (v: 'file' | 'dir' | 'attach' | null) => void
  /** 平台菜单绑定(GlobalStandardProps 注入;旧组合没有则退化为无右键菜单)。 */
  useContextMenu?: UseContextMenuLike
  /** 原生 tab 形态:铺满侧栏内容区,不画浮层的关闭按钮/宽度动画。 */
  variant?: 'tab' | 'popup'
  /** 该 tab 所属 Session(由 session 作用域 slot 给出,比 uiSession 快照更准)。 */
  sessionId?: string
}) {
  const variant = props.variant ?? 'popup'
  const sessionId = props.sessionId ?? readCurrentSessionId?.()
  // 平台菜单绑定只取一次(它是普通闭包,不是 React hook;放在这里也符合 hooks 规则)
  const menuBindings = props.useContextMenu?.()
  const wsState = props.useWorkspaces((s: unknown) => s) as { items?: Array<{ workspaceId: string; path: string; title: string }>; recentWorkspaceId?: string; state?: string }
  // 0.4:执行目录与执行主机由 Session 投影/绑定决定(`workingDirectoryHost` 只在已打开的
  // Session 上提供,列表行没有该投影)。本机 Session 没有 hostId,仍退回列表行 cwd /
  // apply() 写入的 activeCwd。
  const projectedHost = workingDirectoryHostOf(props.useProjection?.('workingDirectoryHost'))
  const projectedWorkingDirectory = props.useProjection?.('workingDirectory')
  const sessionSnapshotCwd = props.useSession?.(
    (s: unknown) => (s as { cwd?: string } | undefined)?.cwd ?? null,
  ) as string | null | undefined
  const bindingTarget = sessionId === undefined ? null : executionTargetFromBinding(sessionId)
  const execHost = projectedHost
    ?? (bindingTarget?.hostId === undefined ? null : { id: bindingTarget.hostId, cwd: bindingTarget.cwd })
  const hostId = execHost?.id
  const remoteExecution = hostId !== undefined
  // 列表行的 cwd 是本地项目目录;投影值可能已随 Host 的 workspace-root/change 更新,
  // 两者都只作为本机执行目录的兜底。
  const sessionCwd = props.useSessions((s: unknown) => {
    const row = (s as { byId?: Record<string, SessionRowLike> }).byId?.[sessionId ?? '']
    const projected = row?.projectionValues?.workingDirectory
    return typeof projected === 'string' && projected !== '' ? projected : (row?.cwd ?? null)
  }) as string | null | undefined
  const workspaces = wsState.items ?? []
  const [cwd, setCwd] = useState<string | undefined>(activeCwd ?? undefined)
  useEffect(() => subscribeCwd((c) => setCwd(c ?? undefined)), [])
  const effectiveCwd = (execHost?.cwd
    ?? (typeof projectedWorkingDirectory === 'string' && projectedWorkingDirectory !== '' ? projectedWorkingDirectory : null)
    ?? (typeof sessionSnapshotCwd === 'string' && sessionSnapshotCwd !== '' ? sessionSnapshotCwd : null)
    ?? sessionCwd
    ?? cwd
    ?? null) as string | null

  // 每个 Session 一份 UI 快照(根目录 / 展开项 / 搜索词 / tab 页):
  // 只在挂载时读一次;写入由下方的防抖 effect 负责。
  const persistedRef = useRef<PanelStateSnapshot | null | undefined>(undefined)
  if (persistedRef.current === undefined) persistedRef.current = loadPanelState(sessionId)
  const persisted = persistedRef.current ?? null

  const [root, setRoot] = useState<string | null>(persisted?.root ?? null)
  const [dirs, setDirs] = useState<Record<string, { loading: boolean; error: string | null; entries: WsEntry[]; truncated: boolean }>>({})
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {}
    for (const rel of persisted?.expanded ?? []) initial[rel] = true
    return initial
  })
  const [filter, setFilter] = useState(persisted?.filter ?? '')
  /** 最近一次在平台预览里打开的文件(绝对路径):只用于行高亮,不提供任何渲染。 */
  const [openedPath, setOpenedPath] = useState<string | null>(null)
  /**
   * 多选集合:以**绝对路径**为身份(D1)。相对路径(resl)在最近分组/搜索命中
   * 里有不同的行序与来源,用它做键会让「最近行选中 → 插入所选」解析不到。
   */
  const [selected, setSelected] = useState<Set<string>>(new Set())
  /** 被选中条目的完整信息:即使行已折叠/移出视野,批量插入仍能拿到 path/rel/type。 */
  const selectedEntries = useRef<Map<string, WsEntry>>(new Map())
  const [selAnchor, setSelAnchor] = useState<string | null>(null)
  const [tab, setTab] = useState<'files' | 'settings'>(persisted?.tab ?? 'files')
  // Tab 语义(W1):每个实例生成唯一 id;tab 与 tabpanel 双向关联,按钮用 roving tabindex。
  const idBase = useId()
  const tabId = (which: 'files' | 'settings'): string => `${idBase}-tab-${which}`
  const tabPanelId = (which: 'files' | 'settings'): string => `${idBase}-panel-${which}`
  const tabRefs = useRef<Record<'files' | 'settings', HTMLButtonElement | null>>({ files: null, settings: null })
  const TAB_ORDER: ReadonlyArray<'files' | 'settings'> = ['files', 'settings']
  const selectTab = (next: 'files' | 'settings', focus = false): void => {
    setTab(next)
    if (!focus) return
    requestAnimationFrame(() => tabRefs.current[next]?.focus())
  }
  /** WAI-ARIA tabs 键盘模型:←/→ 循环切换,Home/End 到首尾并移动焦点。 */
  const onTabListKeyDown = (ev: React.KeyboardEvent<HTMLDivElement>): void => {
    const current = TAB_ORDER.indexOf(tab)
    let next: number | null = null
    if (ev.key === 'ArrowRight') next = (current + 1) % TAB_ORDER.length
    else if (ev.key === 'ArrowLeft') next = (current - 1 + TAB_ORDER.length) % TAB_ORDER.length
    else if (ev.key === 'Home') next = 0
    else if (ev.key === 'End') next = TAB_ORDER.length - 1
    if (next === null) return
    ev.preventDefault()
    const target = TAB_ORDER[next] ?? 'files'
    selectTab(target, true)
  }
  // 「最近打开」:按 Session 持久化的绝对路径(MRU,≤8),只展示落在当前根内的文件。
  // 与面板快照分开存(见 recent.ts):根目录/展开项/搜索词被覆盖时不应清空这份历史。
  const [recent, setRecent] = useState<string[]>(() => loadRecentFiles(sessionId))
  const [recentOpen, setRecentOpen] = useState(true)
  useEffect(() => { saveRecentFiles(sessionId, recent) }, [recent, sessionId])
  /** 搜索失败状态:按名/内容两路分别记录,不能再被当成「没有匹配」(UX Top 3)。 */
  const [nameSearchFailed, setNameSearchFailed] = useState(false)
  const [contentSearchFailed, setContentSearchFailed] = useState(false)
  /** 搜索重试计数:变化时两路搜索重新发起。 */
  const [searchAttempt, setSearchAttempt] = useState(0)
  /** 清空搜索后把焦点还给列表(Esc 的作用域修复)。 */
  const restoreListFocus = useRef(false)
  /** 记录一次文件打开/插入;目录与非法路径不记录,重复路径提到最前。 */
  const rememberRecent = useCallback((entry: WsEntry): void => {
    if (entry.type !== 'file') return
    setRecent((paths) => {
      const next = recordRecentPath(paths, entry.path)
      // 内容没变时复用原引用,避免每次点击都触发一次多余的 localStorage 写入
      return next.length === paths.length && next.every((path, index) => path === paths[index]) ? paths : next
    })
  }, [])
  // 树的无障碍焦点(roving tabindex,键为"已渲染行"的唯一 nav key)与大列表渲染上限
  const [focusedKey, setFocusedKey] = useState<string | null>(null)
  const [renderCap, setRenderCap] = useState(MAX_RENDER_ROWS)
  const treeRef = useRef<HTMLDivElement | null>(null)
  /** 搜索框引用:清除搜索后把焦点归还给输入框(UX 建议),Esc 从列表清空时保持列表焦点。 */
  const filterRef = useRef<HTMLInputElement | null>(null)
  const [c, setC] = useState(getCfg())
  useEffect(() => subscribeCfg(setC), [])

  // 行内提示(插入失败、剪贴板失败等);右键菜单已交给平台 `ctx.contextMenus`
  const [flash, setFlash] = useState('')
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const showFlash = (msg: string): void => {
    setFlash(msg)
    if (flashTimer.current !== null) clearTimeout(flashTimer.current)
    flashTimer.current = setTimeout(() => setFlash(''), 2000)
  }
  useEffect(() => () => { if (flashTimer.current !== null) clearTimeout(flashTimer.current) }, [])
  /**
   * 在右侧栏原生预览中打开文件;`line` 给定时按平台的 `{ params: { line } }`
   * 约定跳到该行(内容搜索命中行使用)。
   */
  const openInSidebarAt = (entry: WsEntry, line?: number): void => {
    const target = sessionId ?? readCurrentSessionId?.()
    if (target === undefined) {
      showFlash(tr('preview.noSession'))
      return
    }
    if (sidebarRightSvc === null) {
      showFlash(tr('preview.unavailable'))
      return
    }
    if (!openInPlatformPreview(target, entry.path, line, hostId)) {
      showFlash(tr('preview.fail'))
      return
    }
    setOpenedPath(entry.path)
    rememberRecent(entry)
  }

  // DSH 0.2.0 的 WorkspaceSnapshot 已无 recentWorkspaceId(0.1.5 在 workspaces 服务上),
  // 这里恒为 undefined,自动落到 firstItem —— 属预期降级,不作为错误。
  const recentItem = workspaces.find((w) => w.workspaceId === wsState.recentWorkspaceId)
  const firstItem = workspaces[0]

  useEffect(() => {
    if (root !== null) return
    const cand = effectiveCwd ?? recentItem?.path ?? firstItem?.path
    if (cand) setRoot(cand)
  }, [root, effectiveCwd, wsState.state, recentItem, firstItem])

  // 当前 root 已不在可用工作区/当前目录里(会话 cwd 变化等)时,跟随回退,避免下拉框空白
  const knownRoots = new Set<string>()
  if (effectiveCwd) knownRoots.add(effectiveCwd)
  for (const w of workspaces) knownRoots.add(w.path)
  useEffect(() => {
    if (root === null || knownRoots.has(root)) return
    setRoot(effectiveCwd ?? workspaces[0]?.path ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, effectiveCwd, wsState.items])

  /**
   * 目录加载请求序号(D5):重试/刷新/噪声开关并发时,只接受最后一次请求的
   * 响应,较慢的旧失败响应不能再覆盖较新的成功结果。
   */
  const loadSeq = useRef<Map<string, number>>(new Map())
  const loadDir = useCallback(async (r: string, rel: string, signal?: AbortSignal) => {
    const seq = (loadSeq.current.get(rel) ?? 0) + 1
    loadSeq.current.set(rel, seq)
    setDirs((d) => ({ ...d, [rel]: { loading: true, error: null, entries: d[rel]?.entries ?? [], truncated: false } }))
    // 平台工作区文件面(会话工作区 + 平台权限模型)是唯一通道;不可用/被拒绝时如实展示错误。
    const scope = platformScope(r, sessionId, effectiveCwd, hostId)
    if (scope === null) {
      setDirs((d) => ({ ...d, [rel]: { loading: false, error: loadErrorText('no-remote'), entries: [], truncated: false } }))
      return
    }
    const remote = await remoteList(scope, r, rel, signal, c.hideNoise ? NOISE : [])
    // 监听/重载被取消(目录被收起或根目录已切换)或已有更新的请求时,不落状态,
    // 避免写入过期错误(重试/刷新竞态,D5)。
    if (signal?.aborted === true || loadSeq.current.get(rel) !== seq) return
    if (remote.ok) {
      setDirs((d) => ({ ...d, [rel]: { loading: false, error: null, entries: remote.entries, truncated: remote.truncated } }))
      return
    }
    setDirs((d) => ({ ...d, [rel]: { loading: false, error: loadErrorText(remote.error, remote.code), entries: [], truncated: false } }))
  }, [sessionId, effectiveCwd, hostId, c.hideNoise])

  // 首次渲染且快照指向同一个根目录时保留已展开项,只把它们的目录读回来
  const restoredRef = useRef(false)
  useEffect(() => {
    if (root === null) return
    const restoring = !restoredRef.current
      && persisted !== null
      && persisted.root !== null
      && normalizeRoot(persisted.root) === normalizeRoot(root)
    restoredRef.current = true
    setDirs({})
    // 根目录切换:清空请求序号,上一轮的慢响应一律作废(D5)。
    loadSeq.current.clear()
    setFocusedKey(null)
    setRenderCap(MAX_RENDER_ROWS)
    if (!restoring) setExpanded({})
    setOpenedPath(null); selectedEntries.current.clear(); setSelected(new Set()); setSelAnchor(null)
    void loadDir(root, '')
    if (restoring) {
      // 恢复时最多补读前 50 个展开目录:持久化允许到 400 项,一次性打 400 个请求不合适
      const restore = Object.keys(expanded)
      if (restore.length > MAX_RESTORE_DIRS) {
        console.info(`[dsh-workspace-explorer] restoring ${MAX_RESTORE_DIRS} of ${restore.length} expanded dirs`)
      }
      const restored = restore.slice(0, MAX_RESTORE_DIRS)
      // 只保留真正恢复的目录,避免超出上限的目录显示"已展开但没有子项/没有加载中提示"
      if (restored.length !== restore.length) {
        setExpanded(Object.fromEntries(restored.map((rel) => [rel, true])))
      }
      for (const rel of restored) void loadDir(root, rel)
    }
    // 同步工作区根目录给 @ 触发源
    setActiveRoot(root)
    return () => setActiveRoot(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, loadDir])

  // 面板状态写回(防抖):根目录 / 展开项 / 搜索词 / tab 页,按 Session 隔离。
  // cleanup 里同步补写一次,避免 250ms 内切换会话/关闭 tab 丢掉最后一次改动。
  useEffect(() => {
    const snapshot = { root, expanded: Object.keys(expanded), filter, tab }
    const timer = setTimeout(() => { savePanelState(sessionId, snapshot) }, 250)
    return () => {
      clearTimeout(timer)
      savePanelState(sessionId, snapshot)
    }
  }, [root, expanded, filter, tab, sessionId])

  // 噪声目录开关变化时,重新加载已展开的目录 + 清除 @ 触发源的文件缓存
  useEffect(() => {
    if (root === null) return
    void loadDir(root, '')
    Object.keys(expanded).forEach((rel) => { if (rel !== '') void loadDir(root, rel) })
    lexiconPaths = []
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.hideNoise])

  const toggle = (rel: string): void => {
    const willExpand = !expanded[rel]
    setExpanded((e) => { const n = { ...e }; if (willExpand) n[rel] = true; else delete n[rel]; return n })
    if (willExpand && root) void loadDir(root, rel)
  }
  const refresh = (): void => {
    if (root === null) return
    void loadDir(root, '')
    Object.keys(expanded).forEach((rel) => { if (rel !== '') void loadDir(root, rel) })
  }
  // 编辑对话框保存成功后刷新大小/目录(只处理落在当前根下的事件)
  useEffect(() => onFileSaved((info) => {
    if (root === null) return
    if (info.root !== root && normalizeRoot(info.root) !== normalizeRoot(root)) return
    refresh()
    // refresh 依赖当前展开项;这里只订阅保存事件,展开变化会重新订阅
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [root, loadDir, expanded])

  // ---------- 0.15 项 4:本轮改动(平台 workspace/changes 事件 + 摘要) ----------
  // 事件来自 Session 事件窗口(`sessions.binding(id).eventSource`),摘要经本插件的
  // `workspaceExplorer.changesSummary` Remote 取回(Host 侧 workspaceChanges 服务)。
  // 读不到摘要(组合没挂载 dsh-workspace-changes / Session 已释放)时按空处理并隐藏。
  const [changes, setChanges] = useState<{ seq: number; turn: number; summary: ExplorerChangesPayload | null } | null>(null)
  const [changesOpen, setChangesOpen] = useState(true)
  useEffect(() => {
    let source: SessionEventSourceLike | undefined
    let offSource: (() => void) | null = null
    const read = (): void => {
      const announcement = source === undefined
        ? null
        : latestChangesAnnouncement(source.getSnapshot().entries ?? [])
      setChanges((prev) => {
        if (announcement === null) return prev === null ? prev : null
        if (prev !== null && prev.seq === announcement.seq) return prev
        return { seq: announcement.seq, turn: announcement.turn, summary: null }
      })
    }
    // Session binding 在会话首次打开后才存在,services 也可能晚于面板挂载就绪:
    // 两者变化时都重新挂载事件订阅。
    const attach = (): void => {
      const next = sessionId === undefined ? undefined : sessionsEvents?.binding?.(sessionId)?.eventSource
      if (next === source) { read(); return }
      offSource?.()
      offSource = null
      source = next
      if (source === undefined) { setChanges(null); return }
      read()
      offSource = source.subscribe(read)
    }
    attach()
    const offReady = subscribeSessionsReady(attach)
    const offList = sessionsList?.subscribe(attach) ?? (() => {})
    return () => {
      offReady()
      offList()
      offSource?.()
    }
  }, [sessionId])
  useEffect(() => {
    // 「本轮改动」摘要来自 Host 本地 `workspaceChanges` 服务(本地 turn recorder);
    // 远程执行主机上的文件不在它的记录范围内,跳过取摘要,避免把本地改动挂到主机根下。
    if (changes === null || sessionId === undefined || remoteExecution) return
    const seq = changes.seq
    const ctl = new AbortController()
    void remoteChangesSummary({ sessionId, seq }, ctl.signal).then((result) => {
      if (ctl.signal.aborted) return
      setChanges((prev) => (prev === null || prev.seq !== seq
        ? prev
        : { ...prev, summary: result.ok ? result.summary : null }))
    })
    return () => ctl.abort()
    // 只在 seq 变化时重新取摘要;turn 只是展示用。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changes?.seq, sessionId, remoteExecution])
  const changeRows = remoteExecution ? [] : changedRows(changes?.summary ?? null, root)
  /** 「最近打开」的展示行:只保留当前根内的绝对路径,切换工作区后不串根。 */
  const recentItems: WsEntry[] = recentEntries(root, recent).map((entry) => ({
    name: entry.name, type: 'file' as const, path: entry.path, rel: entry.rel, size: null,
  }))

  // ---------- C1 实时刷新:平台目录变化流 ----------
  // 展开中的目录(含根)各订阅一个 `workspaceFiles.changes` 流,失效时防抖重载该层。
  // 监听器按绝对路径增量维护(展开/收起只增删差异项,不整批重建),总量设上限;
  // 平台面不可用时不订阅,保留手动刷新按钮。
  const expandedKey = Object.keys(expanded).sort().join('|')
  const dirWatchers = useRef(new Map<string, { sessionId: string; ctl: AbortController; timer: ReturnType<typeof setTimeout> | null }>())
  useEffect(() => {
    const watchers = dirWatchers.current
    const stop = (abs: string): void => {
      const watcher = watchers.get(abs)
      if (watcher === undefined) return
      watcher.ctl.abort()
      if (watcher.timer !== null) clearTimeout(watcher.timer)
      watchers.delete(abs)
    }
    const scope = platformScope(root, sessionId, effectiveCwd, hostId)
    if (scope === null) {
      for (const abs of [...watchers.keys()]) stop(abs)
      return
    }
    const base = normalizeRoot(root ?? '')
    if (base === '') return
    const wanted = ['', ...Object.keys(expanded)
      .sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))
      .slice(0, MAX_DIR_WATCHES)]
      .map((rel) => joinAbsolute(base, rel))
    // 移除不再需要的(含会话切换:sessionId 不匹配也算过期)
    for (const [abs, watcher] of [...watchers]) {
      if (!wanted.includes(abs) || watcher.sessionId !== scope.sessionId) stop(abs)
    }
    // 增量补开
    for (const abs of wanted) {
      if (watchers.has(abs)) continue
      const ctl = new AbortController()
      const record = { sessionId: scope.sessionId, ctl, timer: null as ReturnType<typeof setTimeout> | null }
      watchers.set(abs, record)
      const rel = abs === base ? '' : abs.slice(base.length + 1)
      void (async () => {
        for await (const frame of remoteWatch(scope, abs, ctl.signal)) {
          if (ctl.signal.aborted) return
          if (frame !== 'change') continue
          if (record.timer !== null) clearTimeout(record.timer)
          record.timer = setTimeout(() => {
            record.timer = null
            if (!ctl.signal.aborted && root !== null) void loadDir(root, rel, ctl.signal)
          }, 180)
        }
      })()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, expandedKey, loadDir])
  // 卸载时关掉全部监听器
  useEffect(() => () => {
    for (const watcher of dirWatchers.current.values()) {
      watcher.ctl.abort()
      if (watcher.timer !== null) clearTimeout(watcher.timer)
    }
    dirWatchers.current.clear()
  }, [])
  /** 引用格式化的上下文:根目录 / 当前 Session cwd / 引用风格(0.15 项 2)。 */
  const mentionContext = (): MentionContext => ({ root, cwd: effectiveCwd, refStyle: c.refStyle })
  /** 生成规范 `@引用` 文本(目录带 / 后缀;含空白路径自动加引号)。 */
  const refAt = (entry: WsEntry): string => mentionFor(mentionContext(), { path: entry.path, rel: entry.rel, kind: entry.type })
  // 最近打开:所有「我在面板里用过这个文件」的入口共用一份记录(点击预览 / 行尾插入)。
  const insertMarker = (entry: WsEntry): void => {
    getBridge()?.insert(refAt(entry))
    rememberRecent(entry)
  }

  // ---------- 0.15 项 3:图片/PDF 拖拽 → 真附件;其余仍拖 @引用 ----------
  // `fileDrag.actions.prepare()` 是异步的,而 `dragstart` 里必须同步写入
  // dataTransfer,因此按平台约定在 pointerdown(主键)时预读字节并 prepare;
  // dragstart 时若已就绪就交给平台 `start()`(它负责 token + DownloadURL)。
  // 未就绪/通道缺失/读取失败 → 退回 0.14 的 @引用 文本拖拽。
  const attachDrag = useRef<{ key: string; ctl: AbortController; prepared: PreparedFileDrag | null; started: boolean } | null>(null)
  const releaseAttachDrag = (): void => {
    const record = attachDrag.current
    attachDrag.current = null
    if (record === null) return
    record.ctl.abort()
    // 已 start 的传输也要 release:平台在 dragend/drop 之后用它回收 blob URL。
    record.prepared?.release()
  }
  const prepareAttachDrag = (entry: WsEntry): void => {
    if (entry.type !== 'file') return
    const mediaType = attachMediaType(entry.name)
    const face = currentFileDragFace()
    // readBytes 按绝对路径 + Session 身份读取(允许工作区外的文件),因此这里
    // 只要求有 Session,不要求面板根 === 会话 cwd(工作区下拉切走后仍可拖附件)。
    // 0.4:远程执行主机还要带 hostId,让读取落在目标主机上。
    const readSessionId = sessionId ?? readCurrentSessionId?.()
    if (mediaType === undefined || face === null || readSessionId === undefined) return
    if (typeof workspaceFilesFace()?.readBytes !== 'function') return
    releaseAttachDrag()
    const ctl = new AbortController()
    const record: { key: string; ctl: AbortController; prepared: PreparedFileDrag | null; started: boolean } = {
      key: entry.path, ctl, prepared: null, started: false,
    }
    attachDrag.current = record
    void remoteReadBytes(workspaceTarget(readSessionId, hostId), entry.path, ATTACH_MAX_BYTES, ctl.signal).then((bytes) => {
      if (!bytes.ok || ctl.signal.aborted || attachDrag.current !== record) return
      // 复制成独立 ArrayBuffer:Blob 不接受 SharedArrayBuffer 视图。
      const buffer = bytes.data.buffer instanceof ArrayBuffer
        ? bytes.data.buffer.slice(bytes.data.byteOffset, bytes.data.byteOffset + bytes.data.byteLength)
        : new Uint8Array(bytes.data).buffer
      const blob = new Blob([buffer], { type: mediaType })
      return face.actions.prepare({ kind: 'blob', blob, name: entry.name, mediaType }, ctl.signal).then((prepared) => {
        if (ctl.signal.aborted || attachDrag.current !== record) {
          prepared.release()
          return
        }
        record.prepared = prepared
      })
    }).catch(() => {
      // 读取/准备失败:静默退回 @引用(不打断拖拽)
    })
  }
  // 面板卸载时回收尚未开始的准备,避免 blob URL 泄漏。
  useEffect(() => () => { releaseAttachDrag() }, [])

  // 拖拽:附件类型交给 fileDrag;其余文件 → @引用,目录 → 目录树文本(落点处异步生成)
  const onDragStart = (ev: React.DragEvent, entry: WsEntry): void => {
    activeAttachDrag = null
    const record = attachDrag.current
    if (record !== null && record.key === entry.path && record.prepared !== null) {
      const started = record.prepared.start(ev.dataTransfer, ev.currentTarget as HTMLElement)
      if (started) {
        record.started = true
        activeAttachDrag = { path: entry.path, rel: entry.rel, name: entry.name }
        ev.dataTransfer.effectAllowed = 'copy'
        props.onDraggingChange('attach')
        return
      }
    }
    ev.dataTransfer.setData('text/plain', entry.type === 'directory' ? entry.name : refAt(entry))
    ev.dataTransfer.setData(MARKER, JSON.stringify({ root, rel: entry.rel, path: entry.path, name: entry.name, type: entry.type }))
    ev.dataTransfer.effectAllowed = 'copy'
    props.onDraggingChange(entry.type === 'directory' ? 'dir' : 'file')
  }
  const onDragFinish = (): void => {
    activeAttachDrag = null
    releaseAttachDrag()
  }

  const addWorkspace = async (): Promise<void> => {
    const ws = svc<WorkspacesSvcLike>('workspaces')
    if (ws === null) {
      console.warn('[dsh-workspace-explorer] workspaces service unavailable')
      return
    }
    try {
      const p = await pickDirectory()
      if (!p) return
      const v = await ws.create({ path: p })
      if (v?.path) setRoot(v.path)
    } catch (err) {
      console.warn('addWorkspace failed', String((err as Error)?.message ?? err))
    }
  }

  const q = filter.trim().toLowerCase()
  // 搜索:平台按名/路径搜索工作区(宿主 ripgrep),无需爬整棵树
  const [searchFiles, setSearchFiles] = useState<NamedFile[]>([])
  const [searchLoading, setSearchLoading] = useState(false)

  useEffect(() => {
    if (q === '' || !root) {
      setSearchFiles([])
      setSearchLoading(false)
      setNameSearchFailed(false)
      return
    }
    const scope = platformScope(root, sessionId, effectiveCwd, hostId)
    if (scope === null) {
      setSearchFiles([])
      setSearchLoading(false)
      setNameSearchFailed(false)
      return
    }
    const ctl = new AbortController()
    setSearchLoading(true)
    setNameSearchFailed(false)
    const timer = setTimeout(() => {
      void remoteSearchNames(scope, root, q, {
        // 与目录树 + 宿主内容搜索保持一致:噪声目录永远不搜(即使树里设置成显示),
        // 隐藏文件永远可搜(树本身不过滤点文件),不按 .gitignore 过滤。
        excludedPaths: NOISE,
        includeHidden: true,
        respectGitignore: false,
      }, ctl.signal).then((res) => {
        if (ctl.signal.aborted) return
        const base = normalizeRoot(root)
        if (res.ok) {
          setSearchFiles(res.matches.map((m) => ({
            rel: m.path,
            name: basename(m.path),
            type: m.type,
            path: joinAbsolute(base, m.path),
          })))
          setNameSearchFailed(false)
        } else {
          // 搜索失败 ≠ 没有匹配:保留失败状态,由界面给出本地化原因与重试。
          setSearchFiles([])
          setNameSearchFailed(true)
        }
        setSearchLoading(false)
      })
    }, 200)
    return () => { clearTimeout(timer); ctl.abort() }
  }, [q, root, c.hideNoise, sessionId, effectiveCwd, hostId, searchAttempt])

  // 内容搜索(Remote `workspaceExplorer.contentSearch`):防抖 300ms,序号丢弃过期响应
  const [contentHits, setContentHits] = useState<SearchHit[]>([])
  const [contentLoading, setContentLoading] = useState(false)
  const [contentTruncated, setContentTruncated] = useState(false)
  const contentSeq = useRef(0)
  useEffect(() => {
    const seq = ++contentSeq.current
    if (q === '' || !root) {
      setContentHits([])
      setContentLoading(false)
      setContentTruncated(false)
      setContentSearchFailed(false)
      return
    }
    // 内容搜索走本插件 Host 的本地 ripgrep:远程执行主机的目录不在本机,
    // 不能用本地搜索冒充目标主机(也不应拿它去撞 Host 的根白名单)。只保留按名搜索。
    if (remoteExecution) {
      setContentHits([])
      setContentLoading(false)
      setContentTruncated(false)
      setContentSearchFailed(false)
      return
    }
    if (explorerHostFace() === null) {
      setContentHits([])
      setContentLoading(false)
      setContentTruncated(false)
      setContentSearchFailed(false)
      return
    }
    setContentLoading(true)
    setContentSearchFailed(false)
    const ctl = new AbortController()
    const timer = setTimeout(() => {
      void remoteContentSearch({
        root,
        query: q,
        // 与目录树保持一致:噪声目录永远不搜(即使树里设置成显示)。
        ignore: NOISE,
        ...sessionId === null || sessionId === undefined ? {} : { sessionId },
      }, ctl.signal).then((res) => {
        if (contentSeq.current !== seq || ctl.signal.aborted) return
        if (res.ok) {
          setContentHits(res.hits)
          setContentTruncated(res.truncated)
          setContentSearchFailed(false)
        } else {
          setContentHits([])
          setContentTruncated(false)
          setContentSearchFailed(true)
          // 安全拒绝要有明确的本地化提示,不能只是「没有匹配」(M5 + UX Top 3)。
          if (res.code === 'workspace-explorer/root-not-allowed' || res.code === 'workspace-explorer/path-escapes-root'
            || res.code === 'workspace-explorer/session-not-bound') {
            showFlash(tr('load.fail.notAllowed'))
          }
        }
        setContentLoading(false)
      })
    }, 300)
    return () => { clearTimeout(timer); ctl.abort() }
  }, [q, root, sessionId, remoteExecution, searchAttempt])

  const collectMatches = (rel: string, out: WsEntry[]): void => {
    const data = dirs[rel]
    if (!data) return
    for (const entry of data.entries) {
      if (entry.name.toLowerCase().includes(q)) out.push(entry)
      if (entry.type === 'directory') collectMatches(entry.rel, out)
    }
  }

  // 搜索所有文件（包括未展开的目录）
  const collectAllMatches = (out: WsEntry[]): void => {
    for (const f of searchFiles) {
      if (f.name.toLowerCase().includes(q) || f.rel.toLowerCase().includes(q)) {
        out.push({
          name: f.name,
          type: f.type as 'directory' | 'file',
          path: f.path,
          rel: f.rel,
          size: null,
        })
      }
    }
  }

  // 当前可见条目(平铺):搜索模式取匹配,否则按展开树顺序
  const flatVisible = (): WsEntry[] => {
    if (q !== '') {
      const hits: WsEntry[] = []
      collectAllMatches(hits)
      return hits
    }
    const out: WsEntry[] = []
    const walk = (rel: string): void => {
      const data = dirs[rel]
      if (!data) return
      for (const entry of data.entries) {
        out.push(entry)
        if (entry.type === 'directory' && expanded[entry.rel]) walk(entry.rel)
      }
    }
    walk('')
    return out
  }
  /**
   * 平台右键菜单绑定:把行绑到内置 `file` / `directory` 目标,平台负责定位、
   * 焦点、键盘(Shift+F10 / 上下文菜单键)与动作执行;这里只保留行自身的键盘行为。
   */
  /** 行的平台菜单目标:右键、行内省略号、键盘触发共用同一份。 */
  const targetFor = (entry: WsEntry, line?: number): MenuTargetLike | null => {
    const sid = sessionId ?? readCurrentSessionId?.()
    if (sid === undefined) return null
    // 0.4:远程执行主机的行在菜单目标里带 hostId;本机省略。
    const hostField = hostId === undefined || hostId === '' ? {} : { hostId }
    return entry.type === 'directory'
      ? { kind: 'directory', value: { sessionId: sid, path: entry.path, ...hostField } }
      : { kind: 'file', value: { sessionId: sid, path: entry.path, ...hostField, ...(line === undefined ? {} : { line }) } }
  }

  /** 当前可见行(展开树或搜索结果)。 */
  const visibleRows = flatVisible()

  /**
   * 键盘可导航的行集合,**必须与本次真正渲染出来的行一致**(渲染有 800 行预算):
   * 若用未截断的可见行做导航,End/↓ 会把焦点指向从未渲染的行,焦点停住且树失去 tab 停靠点。
   */
  interface NavRow {
    key: string
    rel: string
    type: 'directory' | 'file' | 'group'
    /** `type === 'group'` 时标识是哪个顶部分组(决定展开/收起状态与快捷键行为)。 */
    group?: 'changes' | 'recent'
    /** 该行对应条目的绝对路径(分组行没有);选中态与批量插入以它为身份(D1)。 */
    path?: string
    line?: number
    depth: number
  }
  const searchMode = q !== ''
  /** 内容命中行的条目形状(选中/批量插入与渲染共用同一份绝对路径)。 */
  const entryOfContentHit = (hit: SearchHit): WsEntry => ({
    name: hit.name, type: 'file', rel: hit.rel, path: joinAbsolute(root ?? '', hit.rel), size: null,
  })
  /** 本次渲染涉及的全部条目(树/搜索/最近/改动/内容命中),按绝对路径索引。 */
  const entriesByPath = new Map<string, WsEntry>()
  const registerEntry = (entry: WsEntry): void => {
    if (!entriesByPath.has(entry.path)) entriesByPath.set(entry.path, entry)
  }
  for (const entry of visibleRows) registerEntry(entry)
  for (const entry of recentItems) registerEntry(entry)
  for (const row of changeRows) registerEntry({ name: row.name, type: 'file', path: row.path, rel: row.rel, size: null })
  for (const hit of contentHits) registerEntry(entryOfContentHit(hit))
  /** 「本轮改动」分组头 + 展开后的改动行(渲染顺序与 navRows 必须一致)。 */
  const changeGroupKey = 'group:changes'
  const changeGroupRows: NavRow[] = (!searchMode && changeRows.length > 0)
    ? [
      { key: changeGroupKey, rel: '', type: 'group', group: 'changes', depth: 0 },
      ...(changesOpen
        ? changeRows.map((row) => ({ key: row.key, rel: row.rel, type: 'file' as const, path: row.path, depth: 1 }))
        : []),
    ]
    : []
  /** 「最近打开」分组头 + 展开后的文件行(同上;无记录时整组隐藏)。 */
  const recentGroupKey = 'group:recent'
  const recentGroupRows: NavRow[] = (!searchMode && recentItems.length > 0)
    ? [
      { key: recentGroupKey, rel: '', type: 'group', group: 'recent', depth: 0 },
      ...(recentOpen
        ? recentItems.map((entry) => ({ key: `recent:${entry.rel}`, rel: entry.rel, type: 'file' as const, path: entry.path, depth: 1 }))
        : []),
    ]
    : []
  const navRows: NavRow[] = (() => {
    if (!searchMode) {
      const treeRows = visibleRows.slice(0, renderCap).map((entry) => ({
        key: entry.rel, rel: entry.rel, type: entry.type, path: entry.path,
        depth: Math.max(0, entry.rel.split('/').length - 1),
      }))
      return [...changeGroupRows, ...recentGroupRows, ...treeRows]
    }
    const rows: NavRow[] = []
    for (const entry of visibleRows.slice(0, renderCap)) {
      rows.push({ key: entry.rel, rel: entry.rel, type: entry.type, path: entry.path, depth: 0 })
    }
    for (const hit of contentHits.slice(0, renderCap)) {
      rows.push({ key: `${hit.rel}:${hit.line}`, rel: hit.rel, type: 'file', path: joinAbsolute(root ?? '', hit.rel), line: hit.line, depth: 0 })
    }
    return rows
  })()
  const focusKey = navRows.some((row) => row.key === focusedKey) ? focusedKey : (navRows[0]?.key ?? null)

  /**
   * 选中集合的唯一写入口:以绝对路径为身份,Shift 区间按渲染顺序(树 ∪ 最近
   * ∪ 本轮改动 ∪ 搜索命中)计算;鼠标修饰键与键盘修饰键共用同一套语义(D1/B1)。
   */
  const applySelection = (entry: WsEntry, range: boolean): void => {
    const target = entry.path
    if (range && selAnchor !== null) {
      const paths = navRows
        .map((row) => row.path)
        .filter((path): path is string => path !== undefined)
      const a = paths.indexOf(selAnchor)
      const b = paths.indexOf(target)
      if (a >= 0 && b >= 0) {
        const [lo, hi] = a < b ? [a, b] : [b, a]
        const next = new Set(selected)
        for (const path of paths.slice(lo, hi + 1)) {
          next.add(path)
          const picked = entriesByPath.get(path)
          if (picked !== undefined) selectedEntries.current.set(path, picked)
        }
        selectedEntries.current.set(target, entry)
        setSelected(next)
        setSelAnchor(target)
        return
      }
    }
    const next = new Set(selected)
    if (next.has(target)) {
      next.delete(target)
      selectedEntries.current.delete(target)
    } else {
      next.add(target)
      selectedEntries.current.set(target, entry)
    }
    setSelected(next)
    setSelAnchor(target)
  }

  // 行点击:Shift 扩展选择区间,⌘/Ctrl 切换选择;普通点击保持原行为(目录展开 / 文件预览)
  const onRowClick = (ev: React.MouseEvent, entry: WsEntry): void => {
    // 普通点击(未开始拖拽)时回收 pointerdown 预读的附件准备:否则一张图片
    // 被点一次就会留下一个 blob URL,直到下一次 pointerdown/卸载。
    if (attachDrag.current !== null && !attachDrag.current.started) releaseAttachDrag()
    const isDir = entry.type === 'directory'
    if (ev.shiftKey || ev.metaKey || ev.ctrlKey) {
      ev.preventDefault()
      applySelection(entry, ev.shiftKey)
    } else if (isDir) {
      toggle(entry.rel)
    } else {
      // 点击(非拖拽激活)= 平台文档预览;插入引用仍走拖拽 / 行尾按钮 / 右键菜单
      openInSidebarAt(entry)
    }
  }

  // 批量插入所选:以选中路径集合解析条目(树内可见行 ∪ 最近行 ∪ 本轮改动 ∪ 搜索命中),
  // 不再只查 flatVisible()——否则最近行选中后点击「插入所选」会静默失效(D1)。
  const insertSelected = async (): Promise<void> => {
    const b = getBridge()
    if (!b) return
    const ordered: WsEntry[] = []
    const seen = new Set<string>()
    const add = (entry: WsEntry | undefined): void => {
      if (entry === undefined || !selected.has(entry.path) || seen.has(entry.path)) return
      seen.add(entry.path)
      ordered.push(entry)
    }
    for (const row of navRows) if (row.path !== undefined) add(entriesByPath.get(row.path))
    for (const path of selected) add(selectedEntries.current.get(path) ?? entriesByPath.get(path))
    if (ordered.length > 0) {
      // 统一:文件和目录都插入 @引用(与面板点击、@菜单一致)
      b.insert(ordered.map(refAt).join('\n'))
      for (const entry of ordered) rememberRecent(entry)
    }
    selectedEntries.current.clear()
    setSelected(new Set())
    setSelAnchor(null)
  }

  const rowKeyDown = (entry: WsEntry): ((ev: React.KeyboardEvent) => void) => (ev) => {
    // 键盘多选(B1):Shift+Space 扩展区间,Ctrl/Meta+Space 切换;复用鼠标同一条路径。
    if (ev.key === ' ' && (ev.shiftKey || ev.metaKey || ev.ctrlKey)) {
      ev.preventDefault()
      ev.stopPropagation()
      applySelection(entry, ev.shiftKey)
      return
    }
    // 无平台右键菜单时的键盘等价路径(W6):I 或 Shift+Enter 插入引用(目录按 Enter 展开)。
    if (entry.type !== 'directory' && !ev.altKey
      && ((ev.key === 'i' || ev.key === 'I') && !ev.metaKey && !ev.ctrlKey || (ev.key === 'Enter' && ev.shiftKey))) {
      ev.preventDefault()
      ev.stopPropagation()
      insertMarker(entry)
      return
    }
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault()
      // 非拖拽激活 = 平台文档预览(0.17):不再有自绘预览/分页
      if (entry.type === 'directory') toggle(entry.rel)
      else openInSidebarAt(entry)
    } else if (ev.key === 'p' && entry.type !== 'directory') {
      ev.preventDefault()
      openInSidebarAt(entry)
    }
  }

  const rowTrigger = (entry: WsEntry, navKey: string, line?: number): {
    onContextMenu?: (ev: React.MouseEvent) => void
    onKeyDown: (ev: React.KeyboardEvent) => void
    tabIndex: number
  } => {
    const onKeyDown = rowKeyDown(entry)
    const tabIndex = focusKey === navKey ? 0 : -1
    const target = targetFor(entry, line)
    if (menuBindings === undefined || target === null) return { onKeyDown, tabIndex }
    // 平台提供 onContextMenu / onKeyDown(Shift+F10、上下文菜单键);tabindex 用 roving
    const trigger = menuBindings.getTriggerProps(target, { onKeyDown })
    return { onContextMenu: trigger.onContextMenu, onKeyDown: trigger.onKeyDown ?? onKeyDown, tabIndex }
  }

  /** 把键盘焦点交给某一行(roving tabindex 的焦点移动必须显式 focus)。 */
  const focusRow = (key: string | null): void => {
    // D2:行不存在(例如最近行的父目录没有渲染在树里)时直接 no-op,
    // 不能把 focusedKey 指到一个永远不存在的 key,否则下一次方向键会错位。
    if (key !== null && !navRows.some((row) => row.key === key)) return
    setFocusedKey(key)
    if (key === null) return
    const move = (): void => {
      const rows = treeRef.current?.querySelectorAll<HTMLElement>('[data-nav-key]')
      if (rows === undefined) return
      for (const row of rows) {
        if (row.dataset.navKey === key) { row.focus({ preventScroll: false }); return }
      }
    }
    // 展开/收起会改动 DOM,等这一帧提交后再聚焦
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(move)
    else move()
  }

  /** 清除搜索并把焦点还给搜索框(无结果清除按钮/输入框内 Esc 用)。 */
  const clearSearch = (): void => {
    setFilter('')
    filterRef.current?.focus()
  }
  /**
   * 焦点在搜索结果行时按 Esc:先清空搜索、保持面板打开;清空后把焦点送回列表
   * 第一行(结果行会随搜索态消失,不做归还就会掉到 BODY)。UX Top 2。
   */
  const clearSearchFromList = (): void => {
    restoreListFocus.current = true
    setFilter('')
  }
  useEffect(() => {
    if (!restoreListFocus.current) return
    restoreListFocus.current = false
    const first = navRows[0]
    if (first !== undefined) focusRow(first.key)
    // 只在搜索词变化时消费一次标志;navRows 的变化由渲染同步。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter])

  /** 顶部分组的展开状态读写(「本轮改动」与「最近打开」共用一套键盘语义)。 */
  const groupOpen = (group: 'changes' | 'recent'): boolean => group === 'recent' ? recentOpen : changesOpen
  const setGroupOpen = (group: 'changes' | 'recent', open: boolean): void => {
    if (group === 'recent') setRecentOpen(open)
    else setChangesOpen(open)
  }

  /** 树级方向键导航(ARIA tree 模式):↑↓ 移动、→ 展开/进入、← 收起/回父级、Home/End。 */
  const onTreeKeyDown = (ev: React.KeyboardEvent): void => {
    if (ev.defaultPrevented) return
    // Esc 的作用域(UX Top 2):有搜索词时先清搜索并拦住事件,不让它冒泡到
    // document 关闭整个面板;没有搜索词时放行(由面板/平台决定是否关闭)。
    if (ev.key === 'Escape') {
      if (filter !== '') {
        ev.preventDefault()
        ev.stopPropagation()
        clearSearchFromList()
      }
      return
    }
    const rows = navRows
    if (rows.length === 0) return
    const index = Math.max(0, rows.findIndex((row) => row.key === focusKey))
    const current = rows[index]
    const moveTo = (next: number): void => {
      ev.preventDefault()
      focusRow(rows[Math.min(rows.length - 1, Math.max(0, next))]?.key ?? null)
    }
    switch (ev.key) {
      case 'ArrowDown': moveTo(index + 1); break
      case 'ArrowUp': moveTo(index - 1); break
      case 'Home': moveTo(0); break
      case 'End': moveTo(rows.length - 1); break
      case 'ArrowRight':
        if (searchMode) return
        // 顶部分组(本轮改动 / 最近打开):→ 展开,已展开则进入第一行
        if (current?.type === 'group') {
          ev.preventDefault()
          const group = current.group ?? 'changes'
          if (!groupOpen(group)) setGroupOpen(group, true)
          else focusRow(rows[index + 1]?.key ?? current.key)
          break
        }
        // 只在目录树模式下展开/进入详情;搜索结果里 → 不做额外动作
        if (current?.type !== 'directory') return
        ev.preventDefault()
        if (!expanded[current.rel]) toggle(current.rel)
        else focusRow(rows[index + 1]?.key ?? current.key)
        break
      case 'ArrowLeft': {
        if (searchMode) return
        // 顶部分组:← 收起
        if (current?.type === 'group') {
          const group = current.group ?? 'changes'
          if (groupOpen(group)) { ev.preventDefault(); setGroupOpen(group, false) }
          break
        }
        if (current?.type === 'directory' && expanded[current.rel]) {
          ev.preventDefault()
          toggle(current.rel)
          break
        }
        const parent = current === undefined ? '' : current.rel.split('/').slice(0, -1).join('/')
        // D2:父目录必须真的在当前 navRows 里才移动;最近行的父目录可能从未渲染,
        // 此时保持焦点在原地(而不是留下一个指向不存在行的 focusedKey)。
        if (parent !== '' && navRows.some((row) => row.key === parent)) {
          ev.preventDefault()
          focusRow(parent)
        }
        break
      }
      default: break
    }
  }

  /** 行内省略号按钮:在按钮下方打开平台共享菜单(与右键同一份贡献)。 */
  const openRowMenu = (entry: WsEntry, ev: React.MouseEvent, navKey: string, line?: number): void => {
    ev.preventDefault()
    ev.stopPropagation()
    const target = targetFor(entry, line)
    if (target === null || contextMenusSvc === null) return
    const rect = (ev.currentTarget as HTMLElement).getBoundingClientRect()
    setFocusedKey(navKey)
    contextMenusSvc.open(target, { x: rect.left, y: rect.bottom })
  }

  const rowFor = (entry: WsEntry, depth: number, isExp: boolean, extra?: { navKey?: string; change?: ChangedRow }): React.ReactNode => {
    const isDir = entry.type === 'directory'
    const navKey = extra?.navKey ?? entry.rel
    const isSel = selected.has(entry.path)
    // 只记录「最近一次交给平台预览的文件」用于行高亮;渲染完全由平台文档预览负责
    const isPreviewActive = openedPath === entry.path
    return (
      <div key={navKey} role="treeitem" {...rowTrigger(entry, navKey)}
        aria-level={depth + 1}
        aria-expanded={isDir ? isExp : undefined}
        aria-selected={isSel}
        aria-current={isPreviewActive ? 'true' : undefined}
        data-nav-key={navKey}
        onFocus={() => setFocusedKey(navKey)}
        className={C('dshwe-row') + (isDir ? ` ${C('dshwe-row-dir')}` : ` ${C('dshwe-row-file')}`) + (isSel ? ` ${C('dshwe-row-sel')}` : '') + (isPreviewActive ? ` ${C('dshwe-row-active')}` : '')}
        style={{ paddingLeft: 10 + depth * 16 }}
        title={entry.path + (isDir ? '' : ` · ${tr('row.tip')}`)}
        draggable
        onPointerDown={(ev) => { if (ev.button === 0) prepareAttachDrag(entry) }}
        onDragStart={(ev) => onDragStart(ev, entry)}
        onDragEnd={onDragFinish}
        onClick={(ev) => onRowClick(ev, entry)}>
        <span className={C('dshwe-chev-slot')} aria-hidden="true">{isDir ? <ChevronSvg open={isExp} /> : null}</span>
        {!isDir ? (
          // 行尾「插入引用」按钮对键盘用户隐藏(等价操作:右键菜单 / 多选插入 / 拖拽),
          // 避免 treeitem 内出现嵌套可聚焦控件(ARIA tree 的 roving tabindex 不被破坏)
          <span role="presentation" aria-hidden="true"
            className={C('dshwe-preview-btn')}
            title={tr('insert.tip')}
            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onClick={(e) => { e.stopPropagation(); insertMarker(entry) }}>
            <svg viewBox="0 0 16 16" width={15} height={15} aria-hidden="true">
              <path d="M2.5 8h7M6.5 4.5L10 8l-3.5 3.5M12.5 3v10" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        ) : null}
        {iconFor(entry, isExp)}
        <span className={C('dshwe-name')}>{entry.name}</span>
        {extra?.change !== undefined ? <ChangeCounts change={extra.change} /> : null}
        {!isDir && c.showSize && entry.size != null ? <span className={C('dshwe-size')}>{fmtSize(entry.size)}</span> : null}
        {!isDir && isPreviewActive ? <span className={C('dshwe-row-preview-dot')} /> : null}
        {contextMenusSvc !== null ? (
          <span role="presentation" aria-hidden="true" className={C('dshwe-row-menu')} title={tr('row.menu')}
            onClick={(ev) => openRowMenu(entry, ev, navKey)}>⋯</span>
        ) : null}
      </div>
    )
  }

  // 单次渲染预算:超过 MAX_RENDER_ROWS 后由「显示更多」继续,避免上万行同时建 DOM
  const budget = { remaining: renderCap }
  let capped = false

  const renderTree = (rel: string, depth: number): React.ReactNode[] => {
    const data = dirs[rel]
    if (!data) return []
    const rows: React.ReactNode[] = []
    for (const entry of data.entries) {
      if (budget.remaining <= 0) { capped = true; break }
      budget.remaining--
      const isDir = entry.type === 'directory'
      const isExp = isDir && !!expanded[entry.rel]
      rows.push(rowFor(entry, depth, isExp))
      if (isExp) rows.push(...renderTree(entry.rel, depth + 1))
    }
    const noteKey = (tag: string): string => `${rel}::${tag}`
    // 树容器里只应有 treeitem;这些提示是状态说明,标记为 none 以免被当成树节点
    if (data.truncated) rows.push(<div key={noteKey('trunc')} role="none" className={C('dshwe-note')}>{tr('truncated', { n: data.entries.length })}</div>)
    if (data.loading) rows.push(<div key={noteKey('load')} role="none" className={C('dshwe-note')}><span className={C('dshwe-spin')} />{tr('loading')}</div>)
    // 已加载但一个条目都没有:明确说"为空",不要留一块没有任何提示的空白。
    if (!data.loading && data.error === null && data.entries.length === 0) {
      rows.push(<div key={noteKey('empty')} role="none" className={C('dshwe-note')}>{tr('empty.dir')}</div>)
    }
    // 加载失败:树内只放不可聚焦的原因文本(role=none);「重试」按钮移到树外
    // 的状态动作区,避免 role="tree" 的直接子级出现可聚焦控件(D3/W5)。
    if (data.error) {
      rows.push(
        <div key={noteKey('err')} role="none" className={`${C('dshwe-note')} ${C('dshwe-note-err')}`}>
          <span>{data.error}</span>
        </div>,
      )
    }
    return rows
  }

  /** 「显示更多」按钮:提高渲染上限。 */
  const showMore = (): React.ReactNode => (
    <div key="render-more" className={C('dshwe-note')}>
      <button type="button" className={C('dshwe-prevbtn')} onClick={() => setRenderCap((cap) => cap + RENDER_ROWS_STEP)}>
        {tr('render.more')}
      </button>
    </div>
  )

  // 内容命中行:文件名 + 行号 + 片段(命中高亮);点击插入引用
  const contentRowFor = (hit: SearchHit): React.ReactNode => {
    const entry: WsEntry = {
      name: hit.name, type: 'file', rel: hit.rel,
      path: joinAbsolute(root ?? '', hit.rel),
      size: null,
    }
    return (
      <div key={`c:${hit.rel}:${hit.line}`} role="treeitem" {...rowTrigger(entry, `${hit.rel}:${hit.line}`, hit.line)}
        aria-level={1}
        data-nav-key={`${hit.rel}:${hit.line}`}
        onFocus={() => setFocusedKey(`${hit.rel}:${hit.line}`)}
        className={C('dshwe-row') + ` ${C('dshwe-row-file')} ${C('dshwe-crow')}`}
        title={entry.path + ` · L${hit.line} · ${tr('row.tip')}`}
        draggable
        onDragStart={(ev) => onDragStart(ev, entry)}
        onDragEnd={onDragFinish}
        onClick={() => openInSidebarAt(entry, hit.line)}>
        <span className={C('dshwe-chev-slot')} aria-hidden="true" />
        {iconFor(entry, false)}
        <span className={C('dshwe-name')}>{hit.name}</span>
        <span role="presentation" aria-hidden="true" className={C('dshwe-crow-line')} title={tr('row.jump')}
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
          onClick={(e) => { e.stopPropagation(); openInSidebarAt(entry, hit.line) }}>
          :{hit.line}
        </span>
        <span className={C('dshwe-crow-snippet')}>
          {hit.text.slice(0, hit.start)}
          <mark className={C('dshwe-mark')}>{hit.text.slice(hit.start, hit.end)}</mark>
          {hit.text.slice(hit.end)}
        </span>
      </div>
    )
  }

  /**
   * 「本轮改动」分组(0.15 项 4):在根目录列表之前折叠展示本 turn 改动的文件。
   * 行与普通行完全同构(同一份 `rowFor`:预览按钮、右键菜单、拖拽、插入引用),
   * 只是 key 用 `change:` 前缀、行尾换成 +n/−n。没有改动时整组隐藏。
   */
  const renderChangeGroup = (): React.ReactNode => {
    if (changeRows.length === 0) return null
    let added = 0
    let deleted = 0
    for (const row of changeRows) { added += row.added; deleted += row.deleted }
    const toggleGroup = (): void => {
      const next = !changesOpen
      setChangesOpen(next)
      // 收起后组头仍是同一 DOM 节点;显式把焦点还给组头,避免落到 BODY(UX Top 1)。
      if (!next) focusRow(changeGroupKey)
    }
    const header = (
      <div key={changeGroupKey} role="treeitem" aria-level={1} aria-expanded={changesOpen}
        tabIndex={focusKey === changeGroupKey ? 0 : -1}
        data-nav-key={changeGroupKey}
        onFocus={() => setFocusedKey(changeGroupKey)}
        onClick={toggleGroup}
        onKeyDown={(ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggleGroup() }
        }}
        className={C('dshwe-changes-head')}
        title={`${tr('changes.title')} · ${String(changes?.turn ?? 0)}`}>
        <span className={C('dshwe-chev-slot')} aria-hidden="true"><ChevronSvg open={changesOpen} /></span>
        <span className={C('dshwe-name')}>{tr('changes.title')}</span>
        <span className={C('dshwe-size')}>{tr('changes.files', { n: changeRows.length })}</span>
        <span className={C('dshwe-changes-added')}>{tr('changes.added', { n: added })}</span>
        <span className={C('dshwe-changes-deleted')}>{tr('changes.deleted', { n: deleted })}</span>
      </div>
    )
    const rows = changeRows.map((row) => rowFor(
      { name: row.name, type: 'file', path: row.path, rel: row.rel, size: null },
      1, false, { navKey: row.key, change: row },
    ))
    // 始终返回 Fragment(组头 + 可选 group):收起时不会把整棵子树换掉,
    // 组头 DOM 节点保持挂载,焦点不会丢(UX Top 1)。
    return (
      <>
        {header}
        {changesOpen ? <div key={`${changeGroupKey}:rows`} role="group" className={C('dshwe-changes-body')}>{rows}</div> : null}
      </>
    )
  }

  /**
   * 「最近打开」分组:本 Session 里点开预览/插入过引用的文件(MRU,≤8)。
   * 行与普通文件行完全同构(预览、右键菜单、拖拽、插入引用),只是 key 用 `recent:` 前缀;
   * 清空历史的动作放在树外的状态动作区(真按钮 + aria-label),组头 Delete 提供键盘等价路径。
   */
  const renderRecentGroup = (): React.ReactNode => {
    if (recentItems.length === 0) return null
    const toggleGroup = (): void => {
      const next = !recentOpen
      setRecentOpen(next)
      // 收起后显式归还焦点到组头;组头节点本身不会被卸载(见下方 Fragment)。
      if (!next) focusRow(recentGroupKey)
    }
    const clearRecent = (): void => setRecent([])
    const header = (
      <div key={recentGroupKey} role="treeitem" aria-level={1} aria-expanded={recentOpen}
        aria-keyshortcuts="Delete"
        tabIndex={focusKey === recentGroupKey ? 0 : -1}
        data-nav-key={recentGroupKey}
        onFocus={() => setFocusedKey(recentGroupKey)}
        onClick={toggleGroup}
        onKeyDown={(ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggleGroup() }
          // 键盘清空历史(D3/W4):组头上的 Delete 与下方可见按钮等价。
          else if (ev.key === 'Delete') { ev.preventDefault(); clearRecent() }
        }}
        className={C('dshwe-changes-head')}
        title={`${tr('recent.title')} · ${tr('recent.clear')} (Delete)`}>
        <span className={C('dshwe-chev-slot')} aria-hidden="true"><ChevronSvg open={recentOpen} /></span>
        <span className={C('dshwe-name')}>{tr('recent.title')}</span>
        <span className={C('dshwe-size')}>{tr('recent.count', { n: recentItems.length })}</span>
      </div>
    )
    const rows = recentItems.map((entry) => rowFor(entry, 1, false, { navKey: `recent:${entry.rel}` }))
    return (
      <>
        {header}
        {recentOpen ? <div key={`${recentGroupKey}:rows`} role="group" className={C('dshwe-changes-body')}>{rows}</div> : null}
      </>
    )
  }

  // 搜索命中与失败态在 body 之外先算:失败不能被渲染成「没有匹配」(UX Top 3),
  // 常驻 live region 也要用同一份状态(W3)。
  const searchHits: WsEntry[] = []
  if (q !== '') collectAllMatches(searchHits)
  const searchFailed = nameSearchFailed || (!remoteExecution && contentSearchFailed)
  const noSearchResults = q !== ''
    && !searchFailed
    && !contentLoading
    && !searchLoading
    && searchHits.length === 0
    && contentHits.length === 0
    // 远程执行主机不跑本地内容搜索:不能声称「文件名或内容都没有匹配」。
    && !remoteExecution
  const rootLoading = dirs['']?.loading === true
  /** 常驻 aria-live 文本:搜索进度/结果计数/失败、目录加载都要能被读屏听到。 */
  // 文本刻意与可见提示不同:同一句话既可见又 live 会被读两遍,也会让按文本
  // 查询的单测出现重复节点。搜索失败走树外 role="alert"。
  const liveMessage = searchFailed
    ? ''
    : searchLoading || contentLoading
      ? tr('a11y.searching')
      : rootLoading
        ? tr('loading')
        : q !== ''
          ? noSearchResults
            ? tr('a11y.noResults')
            : remoteExecution
              ? `${tr('hit.name', { n: searchHits.length })} · ${tr('hit.content.remote')}`
              : `${tr('hit.name', { n: searchHits.length })} · ${tr('hit.content', { n: contentHits.length })}`
          : ''
  const treeBusy = searchLoading || contentLoading || rootLoading
  const errorRels = Object.keys(dirs).filter((rel) => dirs[rel].error)

  let body: React.ReactNode
  if (q !== '') {
    // 搜索结果同样受渲染预算约束,避免大仓库搜索一次铺几千个节点
    const nameHits = searchHits.slice(0, renderCap)
    const contentSlice = contentHits.slice(0, renderCap)
    body = (
      <>
        <div className={C('dshwe-note')}>{tr('hit.name', { n: searchHits.length })}</div>
        {nameHits.map((h) => rowFor(h, 0, false))}
        {searchLoading ? <div className={C('dshwe-note')}><span className={C('dshwe-spin')} />{tr('hit.name.load')}</div> : null}
        {contentLoading ? <div className={C('dshwe-note')}><span className={C('dshwe-spin')} />{tr('hit.content.load')}</div> : null}
        {!contentLoading && contentHits.length > 0 ? (
          <>
            <div className={C('dshwe-note')}>
              {tr('hit.content', { n: contentHits.length })}
              {contentTruncated ? ` · ${tr('truncated', { n: contentHits.length })}` : ''}
            </div>
            {contentSlice.map((h) => contentRowFor(h))}
          </>
        ) : null}
        {remoteExecution ? <div className={C('dshwe-note')}>{tr('hit.content.remote')}</div> : null}
        {noSearchResults ? (
          <div className={C('dshwe-empty')}>
            <div>{tr('hit.none', { q: filter })}</div>
          </div>
        ) : null}
      </>
    )
  } else if (root === null) {
    body = (
      <div className={C('dshwe-empty')}>
        <div className={C('dshwe-empty-ico')}>
          <svg viewBox="0 0 16 16" width={17} height={17} aria-hidden="true"><path d={FOLDER_D} fill="currentColor" /></svg>
        </div>
        <div>{tr('empty.title')}</div>
        <button type="button" className={C('dshwe-addbtn')} onClick={() => void addWorkspace()}>{tr('empty.add')}</button>
      </div>
    )
  } else {
    body = <>{renderChangeGroup()}{renderRecentGroup()}{renderTree('', 0)}</>
  }

  const options: Array<{ value: string; label: string }> = []
  if (effectiveCwd) options.push({ value: effectiveCwd, label: `${tr('ws.current')} · ${basename(effectiveCwd)}` })
  for (const w of workspaces) options.push({ value: w.path, label: `${w.title} · ${w.path}` })
  const seen = new Set<string>()
  const uniqOptions = options.filter((o) => (seen.has(o.value) ? false : (seen.add(o.value), true)))
  const rootLabel = root ? basename(root) : ''

  const filesBody = (
    <>
      <div className={C('dshwe-selrow')}>
        <select className={C('dshwe-sel')} value={root ?? ''} aria-label={tr('root.label')}
          onChange={(e) => setRoot(e.target.value)}>
          {uniqOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <button type="button" className={C('dshwe-addbtn')} onClick={() => void addWorkspace()} title={tr('add.ws')}>+</button>
      </div>
      <div className={C('dshwe-filterrow')}>
        <input ref={filterRef} className={C('dshwe-filter')} type="text" value={filter} placeholder={tr('search.ph')}
          aria-label={tr('search.ph')} onChange={(e) => setFilter(e.target.value)}
          onKeyDown={(e) => {
            // 键盘用户的一次性退出:Esc 清空搜索(焦点留在输入框,树立即恢复)
            if (e.key === 'Escape' && filter !== '') {
              e.preventDefault()
              e.stopPropagation()
              clearSearch()
            }
          }} />
        {filter !== '' ? (
          <button type="button" className={C('dshwe-filter-clear')} onClick={clearSearch} title={tr('close')} aria-label={tr('close')}>
            <svg viewBox="0 0 16 16" width={12} height={12} aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
          </button>
        ) : null}
      </div>
      <div className={C('dshwe-hintline')}><span>↩</span>{tr('hint')}</div>
      {flash !== '' ? <div className={C('dshwe-note')} role="status" aria-live="polite">{flash}</div> : null}
      {/* 常驻 live region:搜索进度/计数/失败、目录加载都走这里播报(W3)。 */}
      <div role="status" aria-live="polite" className={C('dshwe-sr')}>{liveMessage}</div>
      <div className={C('dshwe-tree')} role="tree" aria-label={tr('panel.title')} aria-multiselectable="true"
        aria-busy={treeBusy} ref={treeRef} onKeyDown={onTreeKeyDown}>{body}</div>
      {/*
        状态动作区(树容器之外):重试 / 清除搜索 / 清空最近都是可聚焦控件,
        放进 role="tree" 会成为非 treeitem 的直接子级,破坏树语义(UX/D3/W5)。
      */}
      {searchFailed || noSearchResults || errorRels.length > 0 || (!searchMode && recentItems.length > 0) ? (
        <div className={C('dshwe-tree-actions')}>
          {searchFailed ? (
            <>
              <span role="alert" className={C('dshwe-note-err')}>{tr('search.fail')}</span>
              <button type="button" className={C('dshwe-prevbtn')} onClick={() => setSearchAttempt((n) => n + 1)}>{tr('search.retry')}</button>
            </>
          ) : null}
          {noSearchResults ? (
            <button type="button" className={C('dshwe-prevbtn')} onClick={clearSearch}>{tr('filter.clear')}</button>
          ) : null}
          {errorRels.map((rel) => (
            <button key={`retry:${rel}`} type="button" className={C('dshwe-prevbtn')} aria-label={tr('retry')}
              onClick={() => { if (root !== null) void loadDir(root, rel) }}>{tr('retry')}</button>
          ))}
          {!searchMode && recentItems.length > 0 ? (
            <button type="button" className={C('dshwe-prevbtn')} title={tr('recent.clear')} aria-label={tr('recent.clear')}
              onClick={() => setRecent([])}>{tr('recent.clear')}</button>
          ) : null}
        </div>
      ) : null}
      {/* 「显示更多」放在树容器之外:树里只能是 treeitem,按钮会成为一个多余的 tab 停靠点 */}
      {(() => {
        const overName = searchMode && visibleRows.length > renderCap
        const overContent = searchMode && contentHits.length > renderCap
        const overTree = !searchMode && capped
        return overName || overContent || overTree ? showMore() : null
      })()}
      {selected.size > 0 ? (
        <div className={C('dshwe-selbar')}>
          <span className={C('dshwe-selbar-count')}>{tr('sel.count', { n: selected.size })}</span>
          <button type="button" className={C('dshwe-prevbtn')} onClick={() => void insertSelected()}>{tr('sel.insert')}</button>
          <button type="button" className={C('dshwe-prevbtn')} onClick={() => { selectedEntries.current.clear(); setSelected(new Set()); setSelAnchor(null) }}>{tr('sel.clear')}</button>
        </div>
      ) : null}
    </>
  )

  return (
    // data-window-drag-exclude:DSH 0.2.2-rc.1 起 macOS 桌面只自动排除 drag 行内的控件,
    // 覆盖窗口顶带的浮层必须自己声明排除,否则顶部 48px 的交互会变成拖动窗口。
    // tab 形态由平台侧栏给尺寸,不做宽度动画、也不需要拖拽排除。
    <div className={C('dshwe-panel') + (variant === 'tab' ? ` ${C('dshwe-panel-tab')}` : '')}
      data-window-drag-exclude={variant === 'tab' ? undefined : 'true'}
      ref={(el) => {
        if (variant === 'tab') return
        // 浮层形态的宽度固定为设置值(平台预览在独立 tab 里打开,不再需要撑宽)
        // 但窄视口(390px / 125%)必须收敛到可用宽度,否则 fixed 定位会右出血。
        if (el?.parentElement) el.parentElement.style.width = 'min(var(--dshwe-base-w, 384px), calc(100vw - 32px))'
      }}>
      <div className={C('dshwe-head')}>
        {/* 浮层形态:关闭按钮放头部最左侧,远离窗口右上角的原生关闭按钮(issue #1);
           原生右侧栏 tab 形态由平台侧栏负责关闭,这里不渲染本按钮。 */}
        {variant === 'tab' ? null : (
          <button type="button" className={C('dshwe-icobtn')} onClick={closeDrawer} title={tr('close')} aria-label={tr('close')}>
            <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
          </button>
        )}
        <span className={C('dshwe-head-ico')}>
          <svg viewBox="0 0 16 16" width={17} height={17} aria-hidden="true"><path d={FOLDER_D} fill="currentColor" /></svg>
        </span>
        <h2 className={C('dshwe-title')}>{tr('panel.title')}{rootLabel ? ` · ${rootLabel}` : ''}</h2>
        <button type="button" className={C('dshwe-icobtn')} onClick={refresh} title={tr('refresh')} aria-label={tr('refresh')}>
          <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.61-3.89M13.5 1.5v3h-3" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
        </button>
      </div>
      <div className={C('dshwe-tabs')} role="tablist" aria-label={tr('panel.title')} onKeyDown={onTabListKeyDown}>
        <button type="button" role="tab" id={tabId('files')} aria-controls={tabPanelId('files')} aria-selected={tab === 'files'}
          tabIndex={tab === 'files' ? 0 : -1} ref={(el) => { tabRefs.current.files = el }}
          className={C('dshwe-tab') + (tab === 'files' ? ` ${C('dshwe-tab-on')}` : '')}
          onClick={() => selectTab('files')}>
          <TabFolderSvg /><span>{tr('tab.files')}</span><span className={C('dshwe-tab-ind')} />
        </button>
        <button type="button" role="tab" id={tabId('settings')} aria-controls={tabPanelId('settings')} aria-selected={tab === 'settings'}
          tabIndex={tab === 'settings' ? 0 : -1} ref={(el) => { tabRefs.current.settings = el }}
          className={C('dshwe-tab') + (tab === 'settings' ? ` ${C('dshwe-tab-on')}` : '')}
          onClick={() => selectTab('settings')}>
          <GearSvg /><span>{tr('tab.settings')}</span><span className={C('dshwe-tab-ind')} />
        </button>
      </div>
      {tab === 'files' ? (
        <div className={C('dshwe-body')} role="tabpanel" id={tabPanelId('files')} aria-labelledby={tabId('files')}>
          <div className={C('dshwe-tree-col')} onKeyDown={(ev) => {
            // 树外的动作/选择条上按 Esc 也要先清搜索(与树内同一作用域)。
            if (ev.key === 'Escape' && filter !== '') {
              ev.preventDefault()
              ev.stopPropagation()
              clearSearchFromList()
            }
          }}>{filesBody}</div>
        </div>
      ) : <div className={C('dshwe-tabbody')} role="tabpanel" id={tabPanelId('settings')} aria-labelledby={tabId('settings')}><SettingsView /></div>}
    </div>
  )
}

/** 引导页与 tab chip 共用的文件夹图形:不引入 ui-primitives,自己画。 */
function FolderGlyph(props: { size?: number; className?: string }): React.ReactNode {
  const size = props.size ?? 16
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={props.className} aria-hidden="true">
      <path d={FOLDER_D} fill="currentColor" opacity={0.9} />
    </svg>
  )
}

/**
 * tab chip(以及浮动面板标题)的标题:图标 + 平台记录的标题文本。
 * 注册在 keyed `sidebar.right.pane.tab.title`,key = tab 定义 id。
 */
function TabTitle(props: { useTabInfo?: () => { tab: { title: string } } }): React.ReactNode {
  const info = props.useTabInfo?.()
  const title = info?.tab.title ?? tr('panel.title')
  return (
    <span className={C('dshwe-chiptitle')}>
      <FolderGlyph size={14} />
      <span className={C('dshwe-chiplabel')}>{title}</span>
    </span>
  )
}

/** 无钩子时的稳定替身(React 规则要求 hook 身份稳定)。 */
const NO_HOOK = (): unknown => undefined

/** 原生右侧栏 tab 的正文 props(session 作用域 slot 提供 sessionId 与标准 hook)。 */
interface TabBodyProps {
  sessionId?: string
  useSessions?: (selector: (s: unknown) => unknown) => unknown
  useWorkspaces?: (selector: (s: unknown) => unknown) => unknown
  /** 0.4 session-scope 标准 prop。 */
  useProjection?: (key: string) => unknown
  /** 0.4 session-scope 标准 prop。 */
  useSession?: (selector: (s: unknown) => unknown) => unknown
  useContextMenu?: UseContextMenuLike
}

/**
 * 原生 tab 形态的面板正文。
 * 与浮层共用 `Panel` 与拖拽桥;尺寸/关闭由平台侧栏负责,这里只负责内容与投放接管。
 */
export function TabBody(props: TabBodyProps) {
  const [dragKind, setDragKind] = useState<'file' | 'dir' | 'attach' | null>(null)
  useDragBridge(setDragKind)
  return (
    <div className={C('dshwe-tabwrap')}>
      {dragKind !== null ? (
        <div className={C('dshwe-hint')}><div className={C('dshwe-hint-chip')}>
          <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true"><path d="M8 3.5v6M5.7 7.2L8 9.5l2.3-2.3M3.5 12.5h9" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" /></svg>
          {dragKind === 'dir' ? tr('drop.hint.dir') : dragKind === 'attach' ? tr('drop.hint.attach') : tr('drop.hint')}
        </div></div>
      ) : null}
      <Panel
        variant="tab"
        sessionId={props.sessionId}
        useWorkspaces={props.useWorkspaces ?? NO_HOOK}
        useSessions={props.useSessions ?? NO_HOOK}
        useProjection={props.useProjection}
        useSession={props.useSession}
        useContextMenu={props.useContextMenu}
        onDraggingChange={setDragKind}
      />
    </div>
  )
}

// ---------- 弹窗根:浮动面板,位于顶部 header 与输入框之间,带展开/收起动画 ----------
/** 拖拽桥:面板行把 MARKER 数据放进 dataTransfer,这里在 document 上接管投放。
 *  浮层形态与原生 tab 形态共用同一实现,两种入口都能把文件引用送进 composer。 */
function useDragBridge(setDragKind: (v: 'file' | 'dir' | 'attach' | null) => void): void {
  useEffect(() => {
    const hasMarker = (e: DragEvent): boolean => !!e.dataTransfer && Array.from(e.dataTransfer.types ?? []).includes(MARKER)
    type DropPayload = { root?: string; rel?: string; path?: string; name?: string; type?: string }
    const readPayload = (e: DragEvent): DropPayload | null => {
      const raw = e.dataTransfer?.getData(MARKER) ?? ''
      try { return raw ? JSON.parse(raw) as DropPayload : null } catch { return null }
    }
    const overComposer = (e: DragEvent): boolean => e.target instanceof Element && e.target.closest('[data-composer-card]') !== null
    const insertRef = (payload: DropPayload): void => {
      const b = getBridge()
      // Tree rows carry both; changed-file rows (outside the root) carry `path` only.
      const absPath = payload.path ?? (payload.rel === undefined ? undefined : (getEffectiveRoot() === null
        ? payload.rel
        : `${(getEffectiveRoot() ?? '').replace(/\/+$/, '')}/${payload.rel}`))
      if (!b || absPath === undefined || absPath === '') {
        console.warn('[dsh-workspace-explorer] drop: bridge not set, cannot insert reference')
        return
      }
      b.insert(mentionFor(
        { root: getEffectiveRoot(), cwd: activeCwd, refStyle: cfg.refStyle },
        { path: absPath, rel: payload.rel, kind: payload.type === 'directory' ? 'directory' : 'file' },
      ))
    }
    const onDragOver = (e: DragEvent): void => {
      // 真附件拖拽:composer 自己的 drop 处理器负责落点,这里不抢;其它落点按文本处理。
      if (activeAttachDrag !== null) {
        if (overComposer(e)) return
        e.preventDefault()
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
        return
      }
      if (!hasMarker(e)) return
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
    }
    const onDrop = (e: DragEvent): void => {
      // 真附件拖拽:落在 composer 上由附件通道接管(它会 fileDrag.read);
      // 落在别处保持 0.14 行为——插入 @引用。
      if (activeAttachDrag !== null) {
        const payload = activeAttachDrag
        activeAttachDrag = null
        if (!overComposer(e)) {
          e.preventDefault()
          e.stopPropagation()
          insertRef({ path: payload.path, rel: payload.rel, type: 'file' })
        }
        setDragKind(null)
        return
      }
      if (!hasMarker(e)) return
      const payload = readPayload(e)
      if (payload === null) return
      const target = e.target instanceof HTMLElement ? e.target : null
      const inComposer = !!target?.closest('[data-composer-card] textarea')
      // 文件落在 composer 上由输入框自己处理(它已拿到 text/plain 的 @引用)
      if (payload.type !== 'directory' && inComposer) { setDragKind(null); return }
      e.preventDefault(); e.stopPropagation(); setDragKind(null)
      insertRef(payload)
    }
    const onDragEnd = (): void => {
      activeAttachDrag = null
      setDragKind(null)
    }
    document.addEventListener('dragover', onDragOver, true)
    document.addEventListener('drop', onDrop, true)
    document.addEventListener('dragend', onDragEnd)
    return () => {
      document.removeEventListener('dragover', onDragOver, true)
      document.removeEventListener('drop', onDrop, true)
      document.removeEventListener('dragend', onDragEnd)
    }
  }, [setDragKind])
}

function DrawerRoot(props: {
  useWorkspaces: (selector: (s: unknown) => unknown) => unknown
  useSessions: (selector: (s: unknown) => unknown) => unknown
  useContextMenu?: UseContextMenuLike
}) {
  const [on, setOn] = useState(getOpen())
  const [shown, setShown] = useState(getOpen())
  const [closing, setClosing] = useState(false)
  const [c, setC] = useState(getCfg())
  const [native, setNative] = useState(useNativeTab())
  useEffect(() => subscribeOpen(setOn), [])
  useEffect(() => subscribeCfg(setC), [])
  useEffect(() => subscribeNativeTab(() => setNative(useNativeTab())), [])
  // 打开/收起动画:打开先挂载再置 shown,关闭保留挂载 ~200ms 让过渡播完
  useEffect(() => {
    if (on) {
      setClosing(false)
      setShown(false)
      const raf = requestAnimationFrame(() => setShown(true))
      return () => cancelAnimationFrame(raf)
    }
    setShown(false)
    setClosing(true)
    const t = setTimeout(() => setClosing(false), 200)
    return () => clearTimeout(t)
  }, [on])
  // 原生 tab 可用时浮层彻底让位:不渲染、不装监听、不测量
  if (native) return null
  return (
    <OverlaySurface
      useWorkspaces={props.useWorkspaces}
      useSessions={props.useSessions}
      useContextMenu={props.useContextMenu}
      on={on}
      shown={shown}
      closing={closing}
      width={c.width}
    />
  )
}

/** 浮层形态的本体:只有它挂载时才安装 document 级拖拽监听。 */
function OverlaySurface(props: {
  useWorkspaces: (selector: (s: unknown) => unknown) => unknown
  useSessions: (selector: (s: unknown) => unknown) => unknown
  useContextMenu?: UseContextMenuLike
  on: boolean
  shown: boolean
  closing: boolean
  width: number
}) {
  const { on, shown, closing, width } = props
  const [rect, setRect] = useState({ top: 48, height: 480 })
  const [dragKind, setDragKind] = useState<'file' | 'dir' | 'attach' | null>(null)
  useDragBridge(setDragKind)
  // Esc 关闭弹窗
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') closeDrawer() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  // 动态测量弹窗区域:header 底部 → composer 顶部;窗口尺寸/布局变化时实时更新
  useEffect(() => {
    const update = (): void => setRect(measurePopup())
    update()
    const ro = new ResizeObserver(update)
    const header = document.querySelector('[data-slot="conversation.session.header"]')
    const composer = document.querySelector('[data-composer-card]')
    if (header) ro.observe(header)
    if (composer) ro.observe(composer)
    window.addEventListener('resize', update)
    return () => { ro.disconnect(); window.removeEventListener('resize', update) }
  }, [])
  return (
    <div className={C('dshwe-layer')}>
      {dragKind !== null ? <div className={C('dshwe-hint')}><div className={C('dshwe-hint-chip')}><svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true"><path d="M8 3.5v6M5.7 7.2L8 9.5l2.3-2.3M3.5 12.5h9" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" /></svg>{dragKind === 'dir' ? tr('drop.hint.dir') : dragKind === 'attach' ? tr('drop.hint.attach') : tr('drop.hint')}</div></div> : null}
      {on || closing ? (
        <div id={POPUP_REGION_ID} role="region" aria-label={tr('panel.title')}
          className={C('dshwe-popup') + (shown ? ` ${C('dshwe-popup-on')}` : '')}
          data-window-drag-exclude="true"
          style={{ top: rect.top, height: rect.height, '--dshwe-base-w': `${width}px` } as React.CSSProperties}>
          <Panel
            useWorkspaces={props.useWorkspaces}
            useSessions={props.useSessions}
            useContextMenu={props.useContextMenu}
            onDraggingChange={setDragKind}
          />
        </div>
      ) : null}
    </div>
  )
}

// ---------- i18n / 入口 ----------
let tr = (k: string, vars?: Record<string, string | number>): string => {
  let s = DICTS.zh[k] ?? k
  if (vars) for (const key in vars) s = s.split(`{${key}}`).join(String(vars[key]))
  return s
}

/**
 * 目录加载失败的展示文案。
 *
 * 平台 Remote 的失败信息是英文 message(有时直接是错误码),直接拼接会让中文界面
 * 出现半句英文。已知的"通道不可用"改成本地化说明;其余保留原始信息便于排查,
 * 同时加一个统一的本地化前缀。
 */
function loadErrorText(raw: string, code = ''): string {
  if (raw === 'no-remote' || raw === 'workspace-file/no-remote') return tr('load.fail.noRemote')
  // 安全边界拒绝(真实路径越界)给出明确定位,而不是拼半句英文原文。
  if (code === 'workspace-explorer/root-not-allowed' || code === 'workspace-explorer/path-escapes-root'
    || code === 'workspace-explorer/session-not-bound'
    || raw === 'workspace-explorer/root-not-allowed' || raw === 'workspace-explorer/path-escapes-root'
    || raw === 'workspace-explorer/session-not-bound' || raw === 'outside-workspace') {
    return tr('load.fail.notAllowed')
  }
  return `${tr('load.fail')}${raw}`
}

/** 平台右键菜单目标(结构子集;`file` / `directory` 是内置目标类别,0.4 起带可选 `hostId`)。 */
type MenuTargetLike =
  | { kind: 'file'; value: { sessionId: string; path: string; hostId?: string; line?: number } }
  | { kind: 'directory'; value: { sessionId: string; path: string; hostId?: string } }

/** `useContextMenu()` 返回的绑定面(结构子集)。 */
interface ContextMenuBindingsLike {
  getTriggerProps(
    target: MenuTargetLike | (() => MenuTargetLike) | undefined,
    handlers?: { onContextMenu?: (ev: React.MouseEvent) => void; onKeyDown?: (ev: React.KeyboardEvent) => void; tabIndex?: number },
  ): { onContextMenu?: (ev: React.MouseEvent) => void; onKeyDown?: (ev: React.KeyboardEvent) => void; tabIndex?: number }
}
type UseContextMenuLike = () => ContextMenuBindingsLike

/** 菜单贡献(结构子集)。 */
interface MenuContributionLike {
  id: string
  target: 'file' | 'directory'
  order: number
  resolve(target: { sessionId: string; path: string; hostId?: string; line?: number }, signal: AbortSignal): MenuActionLike[] | Promise<MenuActionLike[]>
}
interface MenuActionLike {
  id: string
  label: string
  disabled?: boolean
  separatorBefore?: boolean
  icon?: { key: string }
  failureLabel?: string
  run?: () => void | Promise<void>
}
interface ContextMenusLike {
  register(contribution: MenuContributionLike): () => void
  notify(text: string, success?: boolean): void
  /** 在指定视口坐标打开共享菜单(行内省略号按钮使用)。 */
  open(target: MenuTargetLike, point: { x: number; y: number }): void
}

interface CtxLike {
  get(name: string): unknown
  effect(fn: () => () => void): void
  inject(deps: string[], callback: (scope: unknown) => unknown): unknown
}

export const inject = ['slots', 'locale']

/**
 * 渲染错误边界:任一面板组件渲染抛错时只摘掉自己(返回 null),
 * 避免 React 向上解绑导致整个 DSH 会话界面连坐卸载。
 */
class SafeBoundary extends Component<{ children?: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true } }
  componentDidCatch(error: unknown): void {
    console.error('[dsh-workspace-explorer] render error caught:', error)
  }
  render(): React.ReactNode { return this.state.failed ? null : this.props.children }
}

export function apply(ctx: CtxLike): void {
  // 激活期兜底:DSH web boot 要求所有条目激活成功,任一插件在 apply 抛错都会让整个前端启动失败。
  // 这里整体捕获——功能可能降级,但绝不拖垮 DSH。
  try {
    applyImpl(ctx)
  } catch (err) {
    console.error('[dsh-workspace-explorer] apply failed (plugin degraded, DSH unaffected):', err)
  }
}

function applyImpl(ctx: CtxLike): void {
  const slots = ctx.get('slots') as SlotsLike | undefined
  if (slots === undefined) return
  // workspaces / uiWorkspace 未在本插件 inject 列表里,创建时机可能晚于 apply(),延迟到调用时解析
  root.ctx = ctx
  // 诊断:cordis inject 会在服务就绪后回调,便于确认 0.2.0 服务是否真的存在
  for (const name of ['workspaces', 'uiWorkspace']) {
    try {
      ctx.inject([name], () => {
        console.info('[dsh-workspace-explorer] service', name, 'ready, ctx.get =', svc(name) !== null)
        return () => {}
      })
    } catch (err) {
      console.info('[dsh-workspace-explorer] service', name, 'inject failed', String((err as Error)?.message ?? err))
    }
  }
  const locale = ctx.get('locale') as LocaleLike | undefined
  if (locale !== undefined) {
    try {
      ctx.effect(() => {
        const disposers = LOCALE_IDS.map((id) => locale.register(NS, id, DICTS[id]))
        return () => {
          for (const dispose of disposers) {
            try { dispose() } catch { /* 已随语言服务回收 */ }
          }
        }
      })
      const t = locale.bind(NS)
      tr = (k: string, vars?: Record<string, string | number>): string => {
        let s = t(k)
        // 缺词时按 en → zh → key 回退,避免非中文界面出现中文
        if (typeof s !== 'string' || s === k) s = DICTS.en[k] ?? DICTS.zh[k] ?? k
        if (vars) for (const key in vars) s = s.split(`{${key}}`).join(String(vars[key]))
        return s
      }
    } catch (err) {
      console.warn('locale init failed, fallback zh', String(err))
    }
  }

  // ---------- 持久化配置接入(DSH 0.1.7+ settings 域) ----------
  // configForms 由 dsh-client-ui-settings 提供;写入落在 Profile 组合配置(重启后保留)。
  // 旧版 DSH / 零构建动态版没有该服务 → inject 回调永不触发,保持内存级配置(不影响核心功能)。
  try {
    ctx.inject(['configForms'], (scope) => {
      const forms = (scope as unknown as { configForms?: ConfigFormsLike }).configForms
      if (forms === undefined || typeof forms.get !== 'function') return
      const mirror = forms.describe()
      let bound: SettingsFormLike | null = null
      let boundNs: string | null = null
      let offForm: (() => void) | null = null
      const adopt = (): void => { if (bound !== null) adoptCfg(bound.getSnapshot().value) }
      const onChange = (): void => {
        // 写入在途时跳过采纳:等 write answer fold 回来再读,避免闪回旧值
        if (flushPendingCfg()) return
        adopt()
      }
      const bind = (ns: string): void => {
        if (bound !== null && boundNs === ns) return
        offForm?.()
        bound = forms.get(ns)
        boundNs = ns
        settingsForm = bound
        offForm = bound.subscribe(onChange)
        console.info('[dsh-workspace-explorer] settings persisted via configForms ns =', ns)
        onChange()
      }
      const sync = (): void => {
        if (bound !== null && bound.getSnapshot().status === 'ready') return
        const rows = mirror.getSnapshot().view?.namespaces
        if (rows === undefined) return
        // 优先按 Config 字段指纹识别命名空间(entry id 随安装方式可能不同)
        const byFields = rows.find((r) => r.schema?.dict !== undefined && 'hideNoise' in r.schema.dict)
        if (byFields !== undefined) { bind(byFields.ns); return }
        const byId = rows.find((r) => SETTINGS_NS_CANDIDATES.includes(r.ns))
        if (byId !== undefined) bind(byId.ns)
      }
      // 主路径:组合补丁里的 entry id;立即绑定以触发 mirror 首次读取
      bind(SETTINGS_NS)
      const offMirror = mirror.subscribe(sync)
      void mirror.ensure?.()
      sync()
      return () => {
        offMirror()
        offForm?.()
        offForm = null
        if (settingsForm === bound) settingsForm = null
        bound = null
        boundNs = null
      }
    })
  } catch {
    // configForms 注入失败:静默退回内存级配置
  }

  // ---------- 自动推导工作区根目录(面板未打开时,从当前会话读 cwd) ----------
  // 这样 @ 触发源即使面板未打开也能搜索文件
  // DSH 0.2.0 起 sessions.list.getSnapshot() 不再有 current 字段,
  // 当前会话改由 uiSession.adapter.current(StandardSourceBinding.key = sessionId) 提供。
  try {
    ctx.inject(['uiSession', 'sessions'], (scope) => {
      const s = scope as unknown as {
        sessions?: { list: SessionListLike }
        uiSession?: { adapter?: { current?: HostObservableLike<{ key?: string | undefined }> } }
      }
      const sessions = s.sessions
      const current = s.uiSession?.adapter?.current
      if (sessions === undefined) return
      const currentId = (): string | undefined => current?.getSnapshot?.()?.key
      sessionsList = sessions.list
      sessionsEvents = sessions as unknown as SessionsEventsLike
      readCurrentSessionId = currentId
      notifySessionsReady()
      const update = (): void => {
        const id = currentId()
        // 0.4:当前会话的执行目录可能是远程执行主机上的目录(`workingDirectoryHost`);
        // 绑定尚未打开/投影缺失时退回列表行的本地 cwd。
        const cwd = (id === undefined ? null : executionTargetFromBinding(id)?.cwd) ?? null
        const changed = cwd !== activeCwd
        setActiveCwd(cwd)
        // 只在面板未主动设置根目录时使用 sessions cwd 作为 fallback
        if (activeWorkspaceRoot === null) {
          sessionsCwdRoot = cwd
          if (cwd !== null && changed) {
            console.info('[dsh-workspace-explorer] auto-discovered workspace root from session:', cwd)
          }
        }
      }
      update()
      const disposeList = sessions.list.subscribe(update)
      const disposeCurrent = current?.subscribe(update)
      return () => {
        disposeList()
        if (disposeCurrent !== undefined) disposeCurrent()
        if (sessionsEvents === (sessions as unknown as SessionsEventsLike)) sessionsEvents = null
      }
    })
  } catch {
    // sessions / uiSession 服务不可用时静默忽略(不影响核心功能)
  }

  // ---------- 右侧栏导航面(打开文件 → 原生预览,同 chat openFile/reference openReference 落点) ----------
  try {
    ctx.inject(['sidebarRight', 'sidebarRightTabs'], (scope) => {
      const s = scope as unknown as {
        sidebarRight?: SidebarRightLike
        sidebarRightTabs?: { register(definition: unknown): () => void }
      }
      const svc = s.sidebarRight
      const tabs = s.sidebarRightTabs
      if (svc === undefined) return
      sidebarRightSvc = svc
      if (tabs === undefined) {
        // 只有导航面、没有 tab 注册表(极旧组合):保留浮层入口
        return () => {
          if (sidebarRightSvc === svc) sidebarRightSvc = null
        }
      }
      // 原生 tab:类型(静态声明)+ 正文(keyed slot),两者随注入生命周期自动摘除
      const disposeType = tabs.register({
        id: TAB_ID,
        kind: TAB_KIND,
        priority: 'extension',
        // 折叠侧栏 / 切走再回来不重挂载,展开状态与滚动位置得以保留
        keepMounted: true,
        title: () => tr('panel.title'),
        guide: [{
          id: 'workspace',
          order: 20,
          // 让引导页显示本插件自己的快捷键(与内置「工作区文件」的 ⌘P 区分开)
          commandId: 'workspace.explorer.open',
          title: () => tr('guide.title'),
          description: () => tr('guide.description'),
          // 平台在引导页按 IconProps({ size, className }) 渲染
          icon: FolderGlyph,
        }],
      })
      // keyed 槽:key 用包名(平台惯例)、显式 priority;注册由 registerSlot 用
      // scope.effect 管住 disposer,服务抖动/重复 apply 时真正摘除/跳过。
      const disposeBody = registerSlot(scope as unknown as EffectScopeLike, slots, {
        name: 'sidebar.right.pane.tab',
        key: TAB_ID,
        priority: SLOT_PRIORITY,
      }, (props: never) => <SafeBoundary><TabBody {...(props as unknown as TabBodyProps)} /></SafeBoundary>)
      // tab chip 的标题:图标 + 标题文本(不注册则只有纯文字)
      const disposeTitle = registerSlot(scope as unknown as EffectScopeLike, slots, {
        name: 'sidebar.right.pane.tab.title',
        key: TAB_ID,
        priority: SLOT_PRIORITY,
      }, (props: never) => <SafeBoundary><TabTitle {...(props as unknown as { useTabInfo?: () => { tab: { title: string } } })} /></SafeBoundary>)
      setNativeTabEnabled(true)
      console.info('[dsh-workspace-explorer] native right-sidebar tab registered')
      return () => {
        setNativeTabEnabled(false)
        // 服务重新挂载后应重新尝试原生 tab,不要沿用上一次的降级
        overlayForced = false
        disposeBody()
        disposeTitle()
        disposeType()
        if (sidebarRightSvc === svc) sidebarRightSvc = null
      }
    })
  } catch {
    // sidebarRight 不可用(旧版 DSH):预览菜单项自动隐藏,入口退回浮层
  }

  // ---------- 快捷键命令:打开「工作区文件」tab ----------
  // 与官方 tab 插件一致:命令归各自插件所有,标签本地化、可用性由自己判定。
  try {
    ctx.inject(['shortcuts'], (scope) => {
      const shortcuts = (scope as unknown as { shortcuts?: { register(command: ShortcutCommandLike): () => void } }).shortcuts
      if (shortcuts === undefined) return
      const binding = { code: 'KeyE', modifiers: ['primary', 'shift'] }
      return shortcuts.register({
        id: 'workspace.explorer.open',
        label: () => tr('shortcut.label'),
        aliases: ['workspace explorer', 'workspace files', 'files', '工作区文件'],
        defaults: {
          'desktop:macos': binding,
          'desktop:windows': binding,
          'desktop:linux': binding,
          'web:macos': binding,
          'web:windows': binding,
        },
        regions: ['page', 'editable', 'terminal'],
        modals: [],
        resolve: ({ target }) => {
          // 原生 tab 形态:没有会话面就没有可打开的位置,给出本地化拒绝原因
          if (!hasSidebarSessionSurface(target)) {
            return { status: 'blocked', reason: tr('shortcut.noSession') }
          }
          return { status: 'handled', run: () => { openPanel() } }
        },
      })
    })
  } catch {
    // 组合未挂载 ui-shortcuts:仅少了快捷键,入口按钮仍在
  }

  // ---------- `/files` 客户端斜杠命令:打开「工作区文件」tab ----------
  // 平台 `ctx.commandUi` 的贡献项由 ui-commands 的 '/' source 在每轮候选合成时
  // 合并进 `/` 菜单(service.ts candidates()),**不需要**再注册菜单行;
  // 裸调用是 action 型:消费触发词后只运行客户端回调、不提交消息。
  // 命令面未挂载时只少一个命令,插件其余部分照常工作。
  try {
    ctx.inject(['commandUi'], (scope) => {
      const commandUi = (scope as unknown as { commandUi?: CommandUiLike }).commandUi
      if (commandUi === undefined) return
      console.info('[dsh-workspace-explorer] client command registered:', FILES_COMMAND_ID, `(/${FILES_COMMAND_NAME})`)
      return commandUi.register({
        name: FILES_COMMAND_NAME,
        label: () => tr('command.files.label'),
        description: () => tr('command.files.description'),
        // 贡献项的 available 只有 boolean、没有 reason 载荷(平台 ui-commands
        // 的 src/client/contract.ts:111、service.ts:237 只按 true/false 过滤候选),所以
        // 「可用性」不在这里过滤:行保持可调用,由 run() 用与快捷键同一判据
        // (hasSidebarSessionSurface)判定,并通过 SessionInput.notify 给出本地化原因。
        // 这样手输 `/files` 也不会在不可用时被当成普通消息发出去。
        available: () => true,
        ui: {
          kind: 'action',
          run: (session) => {
            if (!hasSidebarSessionSurface()) {
              notifyCommandUnavailable(session.sessionId, tr('command.files.noSession'))
              return
            }
            openPanel()
          },
        },
      })
    })
  } catch {
    // 组合未挂载 ui-commands:仅少了 /files,快捷键与入口按钮仍在
  }

  // ---------- 行右键菜单:注册到平台 ctx.contextMenus(0.2.2+) ----------
  // 内置目标类别 `file` / `directory` 复用平台菜单:定位、焦点、键盘(Shift+F10)、
  // 无障碍与"点外部关闭"都由 ui-context-menu 负责,本插件只贡献动作。
  try {
    ctx.inject(['contextMenus'], (scope) => {
      const menus = (scope as unknown as { contextMenus?: ContextMenusLike }).contextMenus
      if (menus === undefined) return
      contextMenusSvc = menus
      const buildActions = (
        target: { sessionId: string; path: string; hostId?: string; line?: number },
        kind: 'file' | 'directory',
      ): MenuActionLike[] => {
        // 0.4:远程执行主机上的目标带 hostId。读取走目标主机;编辑依赖本插件 Host 的
        // 本地写入服务,不能写远程主机,因此远程目标隐藏编辑入口。
        const remoteHost = target.hostId !== undefined && target.hostId !== ''
        const actions: MenuActionLike[] = [{
          id: 'insert-ref',
          label: tr('menu.insertRef'),
          icon: { key: 'wsx.ref' },
          failureLabel: tr('menu.insertFail'),
          run: () => {
            const bridge = getBridge()
            if (bridge === null) throw new Error('no-composer')
            bridge.insert(refTextFor(target.path, kind))
          },
        }]
        if (kind === 'file') {
          actions.push({
            id: 'insert-content',
            label: tr('menu.insertContent'),
            icon: { key: 'wsx.content' },
            failureLabel: tr('menu.insertContentFail'),
            run: async () => {
              const text = await readWholeForMenu(target.sessionId, target.path, INSERT_MAX_BYTES, target.hostId)
              const bridge = getBridge()
              if (bridge === null) throw new Error('no-composer')
              bridge.insert(text)
            },
          })
          // 0.17:编辑是平台没有的能力,由本插件自己的对话框承担
          if (!remoteHost) {
            actions.push({
              id: 'edit',
              label: tr('editor.title'),
              icon: { key: 'wsx.edit' },
              failureLabel: tr('edit.save.fail'),
              run: () => {
                openEditor({
                  sessionId: target.sessionId,
                  absolutePath: target.path,
                  roots: writeRootCandidates(target.sessionId, target.hostId),
                })
              },
            })
          }
          if (sidebarRightSvc !== null) {
            actions.push({
              id: 'open-preview',
              label: tr('menu.openPreview'),
              icon: { key: 'wsx.preview' },
              run: () => {
                if (!openInPlatformPreview(target.sessionId, target.path, target.line, target.hostId)) {
                  throw new Error('preview-unavailable')
                }
              },
            })
          }
          if (target.line !== undefined && sidebarRightSvc !== null) {
            const line = target.line
            actions.push({
              id: 'open-at-line',
              label: tr('row.jump'),
              icon: { key: 'wsx.line' },
              run: () => {
                if (!openInPlatformPreview(target.sessionId, target.path, line, target.hostId)) {
                  throw new Error('preview-unavailable')
                }
              },
            })
          }
        }
        actions.push({
          id: 'copy-path',
          label: tr('row.menu.copy'),
          icon: { key: 'wsx.copy' },
          separatorBefore: true,
          failureLabel: tr('copy.fail'),
          run: async () => {
            await navigator.clipboard.writeText(target.path)
            menus.notify(tr('path.copied'), true)
          },
        })
        return actions
      }
      const disposers: Array<() => void> = []
      for (const kind of ['file', 'directory'] as const) {
        disposers.push(menus.register({
          id: `${TAB_ID}/${kind}`,
          target: kind,
          order: 120,
          resolve: (target) => buildActions(target, kind),
        }))
      }
      // 动作图标走 keyed slot `contextMenu.icon`,不引入 ui-primitives(第三方包不宜运行时依赖它)
      const icons: Array<[string, () => React.ReactNode]> = [
        ['wsx.ref', () => <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M2.5 8h7M6.5 4.5L10 8l-3.5 3.5M12.5 3v10" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" /></svg>],
        ['wsx.content', () => <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M4 2.5h5l3 3v8H4zM9 2.5v3h3M5.8 9h4.4M5.8 11.2h3.2" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" /></svg>],
        ['wsx.line', () => <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M8 2.5v9M5.2 8.9L8 11.7l2.8-2.8M3 14h10" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" /></svg>],
        ['wsx.preview', () => <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M1.5 8s2.6-4.5 6.5-4.5S14.5 8 14.5 8 11.9 12.5 8 12.5 1.5 8 1.5 8zM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" /></svg>],
        ['wsx.edit', () => <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M10.8 2.6l2.6 2.6-7.6 7.6-3.2.6.6-3.2zM9.4 4l2.6 2.6" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" /></svg>],
        ['wsx.copy', () => <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M5.5 5.5h7v8h-7zM3.5 10.5v-8h7" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" /></svg>],
      ]
      for (const [key, Icon] of icons) {
        // keyed 图标槽:key 在 `wsx.*` 命名空间内唯一,显式 priority + disposer 入 cleanup。
        disposers.push(registerSlot(scope as unknown as EffectScopeLike, slots, {
          name: 'contextMenu.icon',
          key,
          priority: SLOT_PRIORITY,
        }, Icon as (props: never) => React.ReactNode))
      }
      console.info('[dsh-workspace-explorer] context menu contributions registered')
      return () => {
        if (contextMenusSvc === menus) contextMenusSvc = null
        for (const dispose of disposers) { try { dispose() } catch { /* 已随插件卸载回收 */ } }
      }
    })
  } catch {
    // 组合未挂载 ui-context-menu:行右键退回浏览器原生菜单
  }

  // ---------- 自建 Remote 命名空间(ctx.remote.workspaceExplorer,0.14) ----------
  // 写入与内容搜索是本插件自己的 Host 能力。命名空间由本插件在客户端 `$mount`
  // 自己手写的 Host-for-Client contribution(平台只在 dsh-api-remotes 里静态挂载
  // 内置命名空间,第三方不会自动被发现),挂载后以 `remote.workspaceExplorer`
  // 服务存在;0.4 的 Cordis 关联服务键为 `remote:workspaceExplorer`(属性访问仍是
  // `ctx.remote.workspaceExplorer`);旧 `remote.<namespace>` 键仅作过渡兼容。
  // 不可用的组合里两个能力都退化为「无 Remote」失败,不再有旧路由。
  try {
    ctx.inject(['remote'], (scope) => {
      const scoped = scope as unknown as { remote?: ExplorerRemoteLike; effect(fn: () => () => void): void }
      const remote = scoped.remote
      if (remote === undefined || typeof remote.$mount !== 'function') {
        console.info('[dsh-workspace-explorer] remote.$mount unavailable; workspaceExplorer disabled')
        return
      }
      let disposed = false
      let release: (() => Promise<void>) | null = null
      void remote.$mount(EXPLORER_CONTRIBUTION).then((dispose) => {
        if (disposed) { void dispose(); return }
        release = dispose
        console.info('[dsh-workspace-explorer] workspaceExplorer remote mounted')
      }).catch((err: unknown) => {
        console.warn('[dsh-workspace-explorer] workspaceExplorer mount failed', String((err as Error)?.message ?? err))
      })
      scoped.effect(() => () => {
        disposed = true
        const dispose = release
        release = null
        if (dispose !== null) void dispose()
      })
    })
    // 注入对:父 `remote` 用来读命名空间,`remote:workspaceExplorer` 等命名空间服务
    // 真正挂载(与 workspaceFiles 的写法一致,只等父服务会撞竞态)。
    ctx.inject(['remote', 'remote:workspaceExplorer'], (scope) => {
      const scoped = scope as unknown as { remote?: ExplorerRemoteLike; effect(fn: () => () => void): void }
      const face = scoped.remote?.workspaceExplorer
      if (face === undefined) return
      setExplorerFace(face)
      console.info('[dsh-workspace-explorer] workspaceExplorer remote available')
      scoped.effect(() => () => setExplorerFace(null))
    })
  } catch {
    // 旧版 DSH:没有 remote 服务 → 写入/内容搜索如实失败
  }

  // ---------- 平台工作区文件面(ctx.remote.workspaceFiles,DSH 0.2.2+) ----------
  // 会话绑定 + 平台权限 + 分页/二进制/搜索/变化流;它不可用时不再有自建 HTTP 回退。
  try {
    // 两个名字都要注入(与官方消费方 dsh-client-ui-sidebar-files / dsh-api-workspace-files 一致):
    // - 'remote' 让回调里可以读 `scope.remote`(只注入命名空间会抛 cannot get property "remote" without inject);
    // - 'remote:workspaceFiles' 让回调等到该命名空间服务真正挂载 —— 每个 namespace 是独立
    //   Cordis 服务,由 dsh-api-remotes 在 `remote` 就绪后异步 $mount,只等父服务会撞竞态。
    // 0.4 起 Cordis 关联服务键改为冒号;属性访问仍保持 `scope.remote.workspaceFiles`。
    ctx.inject(['remote', 'remote:workspaceFiles'], (scope) => {
      const remote = (scope as unknown as { remote?: { workspaceFiles?: WorkspaceFilesFace } }).remote
      const face = remote?.workspaceFiles
      if (face === undefined) return
      setWorkspaceFilesFace(face)
      console.info('[dsh-workspace-explorer] workspaceFiles remote available')
      return () => setWorkspaceFilesFace(null)
    })
  } catch {
    // 旧版 DSH / 组合未挂载 workspace-files:平台面保持 null,面板按失败展示
  }

  // ---------- 自动设置输入桥:从 conversation.input 服务获取 setDraft ----------
  // DockBridge 可能未挂载(会话未激活或 dock 槽位未渲染),这里作为 fallback
  try {
    ctx.inject(['sessions', 'conversation'], (scope) => {
      const s = scope as unknown as {
        sessions?: { list: SessionListLike; scope: (id: string) => unknown }
        conversation?: { input: { for: (scope: unknown) => { setDraft?: (text: string) => void } } }
      }
      const sessions = s.sessions
      const conversation = s.conversation
      if (sessions === undefined || conversation === undefined) return
      const update = (): void => {
        const currentId = readCurrentSessionId?.()
        if (!currentId) return
        try {
          const actx = sessions.scope(currentId)
          if (actx === undefined) return
          // input.for() 返回 SessionInput:setDraft 直接挂在 face 上(没有 .actions)
          const inputFace = conversation.input.for(actx)
          const setDraft = inputFace?.setDraft
          if (typeof setDraft === 'function') {
            // 只在 bridge 未设置时更新(DockBridge 优先)
            if (bridge === null) {
              setBridge({
                insert(text: string) {
                  // 获取当前 draft(通过 DOM 读取或 input face)
                  const textarea = document.querySelector('[data-composer-card] textarea') as HTMLTextAreaElement | null
                  const draft = textarea?.value ?? ''
                  const sep = draft === '' || draft.endsWith('\n') ? '' : '\n'
                  setDraft(draft + sep + text)
                },
              })
              console.info('[dsh-workspace-explorer] bridge set via conversation.input fallback')
            }
          }
        } catch {
          // session scope 不可用时忽略
        }
      }
      update()
      return sessions.list.subscribe(update)
    })
  } catch {
    // conversation 服务不可用时静默忽略
  }

  // ---------- 附件通道(ctx.fileDrag,0.15 项 3:图片/PDF 拖拽成真附件) ----------
  // 组合未挂载 dsh-client-ui-file-drag 时该服务不存在:拖拽继续按 0.14 的
  // @引用 文本处理(不报错、不阻塞)。
  try {
    ctx.inject(['fileDrag'], (scope) => {
      const fileDrag = (scope as unknown as { fileDrag?: FileDragFace }).fileDrag
      if (fileDrag === undefined || typeof fileDrag.actions?.prepare !== 'function') return
      setFileDragFace(fileDrag)
      console.info('[dsh-workspace-explorer] fileDrag available; image/PDF drags attach real files')
      return () => setFileDragFace(null)
    })
  } catch {
    // 组合未挂载附件通道:拖拽退化 @引用
  }

  // ---------- 注册 @ 触发源:工作区文件搜索(@纯文本引用) ----------
  // 0.4 起 inputTriggers 由 @deepseek-ai/dsh-client-input-trigger 在独立 fiber 上提供(非 root),
  // ui-input-trigger 只负责候选菜单;直接 ctx.inputTriggers 会抛 "cannot get property
  // inputTriggers without inject"。
  // 用 ctx.inject 动态注入:inputTriggers 就绪时注册源、卸载时自动摘除,且不阻塞主插件。
  ctx.inject(['inputTriggers'], (scope) => {
    const triggers = (scope as unknown as { inputTriggers?: { registerSource(src: InputTriggerSource): () => void } }).inputTriggers
    if (triggers === undefined) return
    console.info('[dsh-workspace-explorer] registering @ trigger source')
    return triggers.registerSource({
          trigger: '@',
          name: 'workspace-files',
          order: 10,

          async candidates(session, req) {
            // 0.4:从该 Session 的绑定读执行目标(远程执行主机 => 主机目录 + hostId);
            // 列表行没有 workingDirectoryHost 投影。
            const exec = executionTargetFromBinding(session.sessionId)
            let root = getEffectiveRoot()
            // 面板从未打开 / 当前会话切换后的兜底:用该 Session 的执行目录;
            // 面板主动选择的根目录仍在时保持它(下面 platformScope 会校验根 === 执行目录)。
            if (exec !== null && (root === null || (activeWorkspaceRoot === null && normalizeRoot(root) !== normalizeRoot(exec.cwd)))) {
              setActiveCwd(exec.cwd)
              if (activeWorkspaceRoot === null) sessionsCwdRoot = exec.cwd
              root = exec.cwd
              console.info('[dsh-workspace-explorer] @ candidates: root from session execution directory:', exec.cwd)
            }
            if (!root) {
              console.debug('[dsh-workspace-explorer] @ candidates: no workspace root available')
              return []
            }
            const q = req.query.trim().toLowerCase()
            if (q === '') return []
            // 平台面:直接把查询交给宿主 ripgrep,不必先爬整棵树(也是唯一通道)。
            const scope = platformScope(root, session.sessionId, exec?.cwd ?? activeCwd, exec?.hostId)
            if (scope === null) return []
            const res = await remoteSearchNames(scope, root, q, {
              // 与面板搜索使用同一套可见性规则
              excludedPaths: NOISE,
              includeHidden: true,
              respectGitignore: false,
            })
            if (!res.ok) {
              console.debug('[dsh-workspace-explorer] @ candidates: name search failed', res.code)
              return []
            }
            console.debug(`[dsh-workspace-explorer] @ candidates: ${res.matches.length} platform matches for "${q}"`)
            rememberLexiconPaths(root, res.matches.map((m) => (m.type === 'directory' ? `${m.path}/` : m.path)))
            return res.matches.slice(0, 50).map((m) => ({
              name: basename(m.path),
              description: m.type === 'directory' ? `${m.path}/` : m.path,
            }))
          },

          onPick(pick) {
            // 统一格式:与面板 refAt 共用 mention.ts 的规范语法(0.15 项 2):
            // 含空白的路径写成 @"path",目录保留结尾 /,这样平台 user-text
            // 规则能在发送后把它渲染成可点击的文件卡片。
            const desc = pick.candidate.description ?? pick.candidate.name
            const isDir = desc.endsWith('/')
            const rel = isDir ? desc.slice(0, -1) : desc
            const root = getEffectiveRoot()
            // 0.4:引用格式化的 cwd 取该 Session 的执行目录(远程主机为远程目录)。
            const exec = executionTargetFromBinding(pick.session.sessionId)
            const cwd = exec?.cwd ?? activeCwd
            // 绝对路径按根目录现拼(平台搜索结果都带工作区相对路径)
            const absPath = root !== null ? joinAbsolute(root, rel) : rel
            const text = mentionFor(
              { root, cwd, refStyle: cfg.refStyle },
              { path: absPath, rel, kind: isDir ? 'directory' : 'file' },
            )
            console.debug('[dsh-workspace-explorer] @ onPick:', text)
            return { text }
          },

          lexicon(_session) {
            // 返回最近见过的文件路径,让 @path/to/file 被高亮装饰(数据来自平台按名搜索)。
            const root = getEffectiveRoot()
            if (!root || lexiconRoot !== root || lexiconPaths.length === 0) return undefined
            return lexiconPaths.slice(0, 500)
          },
        })
  })

  // ---------- apply 期直注册(0.21.1):逐个走 registerSlot ----------
  // 这里不再依赖 apply 外壳 try/catch —— 那会在第一处 throw 时中止整段 apply,
  // 让后面的编辑宿主/设置页/dock 静默消失。registerSlot 内部兜住单点失败并
  // 用 ctx.effect 管 disposer;显式 priority 见 SLOT_PRIORITY 的注释。
  registerSlot(ctx, slots, {
    name: 'conversation.session.header.utilities',
    id: 'workspace-explorer-drawer',
    order: 20,
    label: () => tr('drawer.tip'),
    priority: SLOT_PRIORITY,
  }, () => <SafeBoundary><HeaderAction /></SafeBoundary>)
  // 占位注册(空渲染):list 型 slot 是叠加语义,这一条不会「顶掉」别人的按钮,
  // 只是保证本插件的 footer 位置不出现任何东西(入口仅保留会话头部胶囊)。
  registerSlot(ctx, slots, {
    name: 'sidebar.footer.action',
    id: 'workspace-explorer',
    priority: SLOT_PRIORITY,
  }, () => null)
  registerSlot(ctx, slots, {
    name: 'shell.overlay',
    id: 'workspace-explorer-panel',
    priority: SLOT_PRIORITY,
  }, (props: never) => <SafeBoundary><DrawerRoot {...(props as unknown as {
    useWorkspaces: (selector: (s: unknown) => unknown) => unknown
    useSessions: (selector: (s: unknown) => unknown) => unknown
    useContextMenu?: UseContextMenuLike
  })} /></SafeBoundary>)
  // 0.17 项 B:编辑对话框的全局宿主(预览头部动作与行右键菜单共用同一个模态)
  registerSlot(ctx, slots, {
    name: 'shell.overlay',
    id: 'workspace-explorer-editor',
    priority: SLOT_PRIORITY,
  }, () => <SafeBoundary><EditorHost t={(key, vars) => tr(key, vars)} /></SafeBoundary>)
  // 0.17 项 C:平台文档预览头部的「插入内容 / 编辑」。
  // 该 list slot 是 session 作用域(平台 SlotMap:`contract.ts` 的
  // `kind: 'list', scope: 'session', owner: { absolutePath }`),session 作用域会
  // 额外注入标准 prop `sessionId`,owner 给出平台已解析的真实绝对路径
  // (`TextPreview.tsx` 的 `fileOwner = { absolutePath }`)。平台没有文档预览时
  // `slots.inject` 的回调不会运行,插件其余部分照常(行右键菜单仍有编辑/插入)。
  // 组合里没有文档预览 owner 时:inject 停在待声明态,不影响其它注册(不再需要
  // 本地空 catch;声明晚于 apply 的失败由 registerSlot 在回调内兜住)。
  registerSlot(ctx, slots, {
    name: 'sidebar.right.tab.document.actions',
    id: 'workspace-explorer-document-actions',
    order: 40,
    priority: SLOT_PRIORITY,
  }, (props: never) => <SafeBoundary><DocumentActions {...(props as unknown as DocumentActionsProps)} /></SafeBoundary>)
  registerSlot(ctx, slots, {
    name: 'conversation.input.dock',
    id: 'workspace-explorer-bridge',
    priority: SLOT_PRIORITY,
  }, (props: never) => <SafeBoundary><DockBridge {...(props as { useInput?: (s: unknown) => unknown; inputActions?: { setDraft(d: string): void } })} /></SafeBoundary>)
  registerSlot(ctx, slots, {
    name: 'settings.section',
    id: 'workspace-explorer',
    order: 30,
    label: () => tr('settings.nav'),
    priority: SLOT_PRIORITY,
  }, () => <SafeBoundary><div className={C('dshwe-setpage')}><SettingsView /></div></SafeBoundary>)
}
