/**
 * dsh-workspace-explorer — Client 半区(原生包 v0.3)
 *
 * 交互对标 dsh-better-sidebar:面板顶部 Tab 栏(文件 / 设置)切换页面;
 * 设置页逐项开关/下拉实时生效;并注册 DSH 设置壳的 settings.section 页。
 * 数据通道全部走平台 Remote:读/列表/按名搜索/变化流用官方 `ctx.remote.workspaceFiles`,
 * 写入与内容搜索用本插件自己的 `ctx.remote.workspaceExplorer`(0.14 起不再有自建 HTTP 路由)。
 * 浏览器 bundle(src/client/index.tsx → lib/client.js,__ModuleLoader__ 格式)。
 */
import { Component, useCallback, useEffect, useRef, useState } from 'react'
import type { InputTriggerSource } from '@deepseek-ai/dsh-client-ui-input-trigger/client'
import styles from './panel.module.css'
import { basename, extOf, fmtSize } from './format'
import {
  EXPLORER_CONTRIBUTION, currentFileDragFace, explorerHostFace, isNotTextCode, normalizeRoot,
  remoteChangesSummary, remoteContentSearch, remoteList, remotePage, remoteReadBytes, remoteSearchNames, remoteWatch,
  remoteWholeText, remoteWrite, setExplorerFace, setFileDragFace, setWorkspaceFilesFace, workspaceFilesFace,
} from './platform'
import { loadPanelState, savePanelState } from './panel-state'
import type { PanelStateSnapshot } from './panel-state'
import { attachMediaType, mentionFor } from './mention'
import type { MentionContext } from './mention'
import { changedRows, latestChangesAnnouncement } from './changes'
import type { ChangedRow, SessionEventEntryLike } from './changes'
import { DIFF_MAX_LINES, formatChangeStat, unifiedDiff } from './diff'
import type { UnifiedDiff } from './diff'
import type {
  ExplorerChangesPayload, ExplorerRemoteLike, FileDragFace, PlatformFailure, PreparedFileDrag, SearchHit,
  WorkspaceFilesFace,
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
/** sessions.list 句柄(0.2.0 快照 = ids/byId/phase/projectionsBySession,已无 current)。 */
interface SessionListLike {
  subscribe(fn: () => void): () => void
  getSnapshot(): { byId?: Record<string, { cwd?: string }> }
}
/** apply() 注入成功后保存,供 @ 触发源按 sessionId 兜底查 cwd。 */
let sessionsList: SessionListLike | null = null
/** 当前会话 id 读取器(uiSession.adapter.current 的 StandardSourceBinding.key)。 */
let readCurrentSessionId: (() => string | undefined) | null = null
/** sessions 服务的事件面(0.15:「本轮改动」订阅 workspace/changes 事件)。 */
interface SessionEventSourceLike {
  getSnapshot(): { readonly entries?: readonly SessionEventEntryLike[] }
  subscribe(fn: () => void): () => void
}
interface SessionsEventsLike {
  binding?(id: string): { readonly eventSource?: SessionEventSourceLike } | undefined
}
let sessionsEvents: SessionsEventsLike | null = null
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
/** 构造文件资源地址(镜像 DSH 的 fileAddressFor/sessionFileAddress 编码约定)。 */
const FILE_ADDRESS_PREFIX = 'dsh-resource://file/'
const encodeSeg = (s: string): string => encodeURIComponent(s).replace(/%3A/gi, ':')
const fileAddressFor = (sessionId: string, path: string): string => {
  const normalized = path.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '')
  return `${FILE_ADDRESS_PREFIX}session/${encodeSeg(sessionId)}/${normalized.split('/').map(encodeSeg).join('/')}`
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
  svg: ['#5a67d8', 'image'], png: ['#5a67d8', 'image'], jpg: ['#5a67d8', 'image'], jpeg: ['#5a67d8', 'image'], gif: ['#5a67d8', 'image'], webp: ['#5a67d8', 'image'], ico: ['#5a67d8', 'image'], avif: ['#5a67d8', 'image'],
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
/** 预览一页的渲染数据(平台面;0.14 起没有旧路由通道的等价物)。 */
interface PreviewData {
  ok: true
  binary: boolean
  size?: number
  lineCount: number | null
  startLine: number
  content: string
  hasMore: boolean
}
/** 预览面板状态(预览 / 编辑 / 保存后的 diff 回看共用一份)。 */
interface PreviewState {
  entry: WsEntry
  loading: boolean
  data: PreviewData | null
  error: string | null
  page: number
  mode: 'preview' | 'edit'
  editContent: string
  /** 进入编辑模式时的完整内容:保存后计算 diff 的基准。 */
  baseContent: string | null
  dirty: boolean
  saving: boolean
  saveError: string | null
  /** 最近一次保存的 diff;只在同一文件保存成功后存在。 */
  review: UnifiedDiff | null
  /** diff 的源文本(仅「显示更多」重算用);新文件时 before 为 null。 */
  reviewSource: { before: string | null; after: string } | null
  /** 当前请求的 diff 渲染上限(「显示更多」每次 +DIFF_MAX_LINES)。 */
  diffLimit: number
  /** 预览区显示 diff 而不是文件内容(默认在保存有改动后打开)。 */
  showDiff: boolean
}

// ---------- 面板配置(默认内存级;DSH 0.1.7+ 存在 settings 域时持久化到 Profile) ----------
// 持久化机制:Host 入口导出 Config(字段 .volatile()),DSH settings 域把它投影为可热编辑表单;
// 浏览器侧经 configForms.get(entryId) 读写同一份值(写入落在 Profile 组合配置里,重启后保留)。
// 旧版 DSH / 零构建动态版没有 configForms 服务时,自动退回纯内存配置(行为与 0.9.0 一致)。
const NOISE = ['.git', 'node_modules', '__pycache__', '.venv', 'venv', '.pytest_cache', '.ruff_cache', '.mypy_cache', 'dist', 'build', '.next', '.nuxt', 'coverage', '.idea', 'target']
interface WsCfg {
  hideNoise: boolean
  showSize: boolean
  refStyle: 'relative' | 'absolute'
  peekLines: number
  width: number
}
const CFG_DEFAULTS: WsCfg = { hideNoise: true, showSize: true, refStyle: 'relative', peekLines: 60, width: 384 }
const CFG_FIELDS = ['hideNoise', 'showSize', 'refStyle', 'peekLines', 'width'] as const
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
  if (typeof v.peekLines === 'number' && Number.isFinite(v.peekLines)) out.peekLines = Math.min(500, Math.max(10, Math.floor(v.peekLines)))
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
  return <svg viewBox="0 0 16 16" width={16} height={16} className={C('dshwe-ico dshwe-folder-svg')} aria-hidden="true">
    <path d={FOLDER_D} fill={open ? '#e8c47c' : '#dcb67a'} />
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

/** 保存后的 unified diff 只读视图(上下文 / + / - 行;行数已由算法截断)。 */
function DiffLines({ review, onMore }: { review: UnifiedDiff; onMore?: () => void }): React.ReactNode {
  return (
    <div className={C('dshwe-diff')} role="group" aria-label={tr('diff.toggle')}>
      {review.lines.map((line, index) => line.kind === '@' ? (
        <div key={index} className={C('dshwe-diff-hunk')}>{line.text}</div>
      ) : (
        <div key={index}
          className={C('dshwe-diff-line') + (line.kind === '+' ? ` ${C('dshwe-diff-add')}` : line.kind === '-' ? ` ${C('dshwe-diff-del')}` : '')}>
          <span className={C('dshwe-diff-mark')} aria-hidden="true">{line.kind}</span>
          <span className={C('dshwe-diff-text')}>{line.text}</span>
        </div>
      ))}
      {review.truncated ? (
        <div className={C('dshwe-diff-note')}>
          <span>{tr('diff.truncated', { n: review.omitted })}</span>
          {onMore === undefined ? null : (
            <button type="button" className={C('dshwe-prevbtn')} onClick={onMore}>{tr('render.more')}</button>
          )}
        </div>
      ) : null}
    </div>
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
const getOpen = (): boolean => open
const setOpen = (v: boolean): void => { open = v; openListeners.forEach((fn) => fn(open)) }
const subscribeOpen = (fn: (v: boolean) => void): (() => void) => { openListeners.add(fn); return () => { openListeners.delete(fn) } }
// 打开/关闭右侧文件弹窗(纯 UI 状态,不驱动壳的 details 列)
const toggleDrawer = (): void => { setOpen(!getOpen()) }
// 关闭弹窗
const closeDrawer = (): void => { setOpen(false) }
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
 * 工作区为界;返回 null 表示该根目录没有可用的平台面。
 */
function platformScope(
  root: string | null,
  explicitSessionId?: string | null,
  explicitCwd?: string | null,
): { sessionId: string; root: string } | null {
  if (root === null || workspaceFilesFace() === null) return null
  const sessionId = explicitSessionId ?? readCurrentSessionId?.()
  if (sessionId === undefined || sessionId === null) return null
  // 会话 cwd 未知时一律不用平台面:平台 list/search 以会话工作区为界,
  // 根目录不确定就可能返回「别的工作区」的结果(尤其是没有 path 参数的 search)。
  const cwd = explicitCwd === undefined ? activeCwd : explicitCwd
  if (cwd === null) return null
  if (normalizeRoot(root) !== normalizeRoot(cwd)) return null
  return { sessionId, root }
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
 * 右键菜单里的「插入内容」:读整个文件(平台面,预算内必须证明是全文)。
 */
async function readWholeForMenu(sessionId: string, path: string, maxBytes: number): Promise<string> {
  if (workspaceFilesFace() === null) throw new Error('no-remote')
  const result = await remoteWholeText(sessionId, path, maxBytes)
  if (!result.ok) throw new Error(result.error)
  return result.text
}

// ---------- 会话头部工具区按钮(与 session log 同排:功能名称 + 图标胶囊) ----------
function HeaderAction() {
  const [on, setOn] = useState(getOpen())
  const [native, setNative] = useState(useNativeTab())
  useEffect(() => subscribeOpen(setOn), [])
  useEffect(() => subscribeNativeTab(() => setNative(useNativeTab())), [])
  const active = !native && on
  return (
    <button type="button" className={C('dshwe-hicon') + (active ? ` ${C('dshwe-hicon-on')}` : '')}
      onClick={openPanel} title={tr('drawer.tip')} aria-label={tr('drawer.open')}>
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
  return (
    <div className={C('dshwe-setrow')}>
      <div className={C('dshwe-setinfo')}>
        <div className={C('dshwe-setlabel')}>{props.label}</div>
        {props.caption ? <div className={C('dshwe-setcap')}>{props.caption}</div> : null}
      </div>
      <select className={C('dshwe-setselect')} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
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
  const lineOpts = [
    { value: '30', label: '30' },
    { value: '60', label: '60' },
    { value: '120', label: '120' },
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
      <SelectRow label={tr('settings.refStyle')} value={c.refStyle} options={refOpts} onChange={(v) => setCfg({ refStyle: v as 'relative' | 'absolute' })} />
      <SelectRow label={tr('settings.peekLines')} value={String(c.peekLines)} options={lineOpts} onChange={(v) => setCfg({ peekLines: Number(v) })} />
      <SelectRow label={tr('settings.width')} value={String(c.width)} options={widthOpts} onChange={(v) => setCfg({ width: Number(v) })} />
      <div className={C('dshwe-setfoot')}>
        <button type="button" className={C('dshwe-prevbtn')} onClick={resetCfg}>{tr('settings.restore')}</button>
      </div>
      <div className={C('dshwe-setnote')}>{tr('settings.note')}</div>
    </div>
  )
}

// ---------- 右侧面板(顶部 Tab:文件 / 设置) ----------
function Panel(props: {
  useWorkspaces: (selector: (s: unknown) => unknown) => unknown
  useSessions: (selector: (s: unknown) => unknown) => unknown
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
  // 0.2.0 起 useSessions 快照已无 current 字段:保留订阅用于会话列表变化时重渲染,
  // 当前会话的 cwd 由 apply() 写入 activeCwd,tab 形态则直接取该 Session 的 cwd。
  const sessionCwd = props.useSessions(
    (s: unknown) => (s as { byId?: Record<string, { cwd?: string | null }> }).byId?.[sessionId as string]?.cwd ?? null,
  ) as string | null | undefined
  const workspaces = wsState.items ?? []
  const [cwd, setCwd] = useState<string | undefined>(activeCwd ?? undefined)
  useEffect(() => subscribeCwd((c) => setCwd(c ?? undefined)), [])
  const effectiveCwd = (sessionCwd ?? cwd ?? null) as string | null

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
  const [preview, setPreview] = useState<PreviewState | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [selAnchor, setSelAnchor] = useState<string | null>(null)
  const [tab, setTab] = useState<'files' | 'settings'>(persisted?.tab ?? 'files')
  // 树的无障碍焦点(roving tabindex,键为"已渲染行"的唯一 nav key)与大列表渲染上限
  const [focusedKey, setFocusedKey] = useState<string | null>(null)
  const [renderCap, setRenderCap] = useState(MAX_RENDER_ROWS)
  const treeRef = useRef<HTMLDivElement | null>(null)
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
    try {
      sidebarRightSvc.openResource(
        fileAddressFor(target, entry.path),
        line === undefined ? undefined : { params: { line } },
      )
    } catch (err) {
      showFlash(tr('preview.fail') + String((err as Error)?.message ?? err))
    }
  }

  // DSH 0.2.0 的 WorkspaceSnapshot 已无 recentWorkspaceId(0.1.5 在 workspaces 服务上),
  // 这里恒为 undefined,自动落到 firstItem —— 属预期降级,不作为错误。
  const recentItem = workspaces.find((w) => w.workspaceId === wsState.recentWorkspaceId)
  const firstItem = workspaces[0]

  useEffect(() => {
    if (root !== null) return
    const cand = cwd ?? recentItem?.path ?? firstItem?.path
    if (cand) setRoot(cand)
  }, [root, cwd, wsState.state, recentItem, firstItem])

  // 当前 root 已不在可用工作区/当前目录里(会话 cwd 变化等)时,跟随回退,避免下拉框空白
  const knownRoots = new Set<string>()
  if (cwd) knownRoots.add(cwd)
  for (const w of workspaces) knownRoots.add(w.path)
  useEffect(() => {
    if (root === null || knownRoots.has(root)) return
    setRoot(cwd ?? workspaces[0]?.path ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, cwd, wsState.items])

  const loadDir = useCallback(async (r: string, rel: string, signal?: AbortSignal) => {
    setDirs((d) => ({ ...d, [rel]: { loading: true, error: null, entries: d[rel]?.entries ?? [], truncated: false } }))
    // 平台工作区文件面(会话工作区 + 平台权限模型)是唯一通道;不可用/被拒绝时如实展示错误。
    const scope = platformScope(r, sessionId, effectiveCwd)
    if (scope === null) {
      setDirs((d) => ({ ...d, [rel]: { loading: false, error: 'no-remote', entries: [], truncated: false } }))
      return
    }
    const remote = await remoteList(scope.sessionId, r, rel, signal, c.hideNoise ? NOISE : [])
    // 监听/重载被取消(目录被收起或根目录已切换)时不落状态,避免写入过期错误
    if (signal?.aborted === true) return
    if (remote.ok) {
      setDirs((d) => ({ ...d, [rel]: { loading: false, error: null, entries: remote.entries, truncated: remote.truncated } }))
      return
    }
    setDirs((d) => ({ ...d, [rel]: { loading: false, error: remote.error, entries: [], truncated: false } }))
  }, [sessionId, effectiveCwd, c.hideNoise])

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
    setFocusedKey(null)
    setRenderCap(MAX_RENDER_ROWS)
    if (!restoring) setExpanded({})
    setPreview(null); setSelected(new Set()); setSelAnchor(null)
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
    if (changes === null || sessionId === undefined) return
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
  }, [changes?.seq, sessionId])
  const changeRows = changedRows(changes?.summary ?? null, root)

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
    const scope = platformScope(root, sessionId, effectiveCwd)
    if (scope === null) {
      for (const abs of [...watchers.keys()]) stop(abs)
      return
    }
    const base = normalizeRoot(root ?? '')
    if (base === '') return
    const wanted = ['', ...Object.keys(expanded)
      .sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))
      .slice(0, MAX_DIR_WATCHES)]
      .map((rel) => (rel === '' ? base : `${base}/${rel}`))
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
        for await (const frame of remoteWatch(scope.sessionId, abs, ctl.signal)) {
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
  const insertMarker = (entry: WsEntry): void => { getBridge()?.insert(refAt(entry)) }

  // 分页预览:按行加载第 page 页(每页 c.peekLines 行)
  const loadPreviewPage = useCallback(async (entry: WsEntry, page: number, keepMode = false): Promise<void> => {
    const offset = page * c.peekLines
    setPreview((prev) => ({
      entry, loading: true, data: null, error: null, page,
      mode: keepMode && prev?.entry.rel === entry.rel ? prev.mode : 'preview',
      editContent: keepMode && prev?.entry.rel === entry.rel ? prev.editContent : '',
      baseContent: keepMode && prev?.entry.rel === entry.rel ? prev.baseContent : null,
      dirty: keepMode && prev?.entry.rel === entry.rel ? prev.dirty : false,
      saving: false, saveError: null,
      review: keepMode && prev?.entry.rel === entry.rel ? prev.review : null,
      reviewSource: keepMode && prev?.entry.rel === entry.rel ? prev.reviewSource : null,
      diffLimit: keepMode && prev?.entry.rel === entry.rel ? prev.diffLimit : DIFF_MAX_LINES,
      showDiff: keepMode && prev?.entry.rel === entry.rel ? prev.showDiff : false,
    }))
    let res: PreviewData | null = null
    let failure: PlatformFailure | null = null
    // 平台面是唯一通道:按行窗口读,超出部分由 eof 判断;非文本 → 按二进制展示。
    const scope = platformScope(root, sessionId, effectiveCwd)
    if (scope === null) {
      failure = { ok: false, code: 'no-remote', error: 'no-remote' }
    } else {
      const remote = await remotePage(scope.sessionId, entry.path, offset, c.peekLines)
      if (remote.ok) {
        res = {
          ok: true, binary: false, size: remote.size ?? undefined,
          lineCount: remote.lineCount, startLine: remote.startLine,
          content: remote.content, hasMore: remote.hasMore,
        }
      } else if (isNotTextCode(remote.code)) {
        res = { ok: true, binary: true, size: undefined, lineCount: null, startLine: offset, content: '', hasMore: false }
      } else {
        // 业务拒绝(权限/超限/非普通文件)如实展示,不绕过平台策略。
        failure = remote
      }
    }
    if (res !== null) {
      const page0 = res
      setPreview((prev) => ({
        entry, loading: false, data: page0, error: null, page,
        mode: prev?.entry.rel === entry.rel ? prev.mode : 'preview',
        editContent: prev?.entry.rel === entry.rel ? prev.editContent : '',
        baseContent: prev?.entry.rel === entry.rel ? prev.baseContent : null,
        dirty: prev?.entry.rel === entry.rel ? prev.dirty : false,
        saving: false, saveError: null,
        review: prev?.entry.rel === entry.rel ? prev.review : null,
        reviewSource: prev?.entry.rel === entry.rel ? prev.reviewSource : null,
        diffLimit: prev?.entry.rel === entry.rel ? prev.diffLimit : DIFF_MAX_LINES,
        showDiff: prev?.entry.rel === entry.rel ? prev.showDiff : false,
      }))
      return
    }
    const message = failure === null ? 'unknown' : failure.error
    setPreview((prev) => ({
      entry, loading: false, data: null, error: message, page,
      mode: prev?.entry.rel === entry.rel ? prev.mode : 'preview',
      editContent: prev?.entry.rel === entry.rel ? prev.editContent : '',
      baseContent: prev?.entry.rel === entry.rel ? prev.baseContent : null,
      dirty: prev?.entry.rel === entry.rel ? prev.dirty : false,
      saving: false, saveError: null,
      review: prev?.entry.rel === entry.rel ? prev.review : null,
      reviewSource: prev?.entry.rel === entry.rel ? prev.reviewSource : null,
      diffLimit: prev?.entry.rel === entry.rel ? prev.diffLimit : DIFF_MAX_LINES,
      showDiff: prev?.entry.rel === entry.rel ? prev.showDiff : false,
    }))
  }, [root, c.peekLines, sessionId, effectiveCwd])
  /**
   * 读整文件文本(「插入内容」与编辑模式共用),受 `maxBytes` 预算约束。
   * 平台面按页累积;超预算/非文本/取消一律返回 null,绝不拿一页当全文。
   */
  const readWholeText = useCallback(async (entry: WsEntry, maxBytes: number): Promise<string | null> => {
    const scope = platformScope(root, sessionId, effectiveCwd)
    if (scope === null) return null
    const remote = await remoteWholeText(scope.sessionId, entry.path, maxBytes)
    return remote.ok ? remote.text : null
  }, [root, sessionId, effectiveCwd])
  const openPreview = (entry: WsEntry): void => { void loadPreviewPage(entry, 0) }
  const previewPrev = (): void => { if (preview && preview.page > 0 && !preview.loading) void loadPreviewPage(preview.entry, preview.page - 1) }
  const previewNext = (): void => { if (preview && preview.data?.hasMore && !preview.loading) void loadPreviewPage(preview.entry, preview.page + 1) }

  // ---------- C1 预览实时刷新:平台文件变化流 ----------
  // 预览中的文件被外部改动时自动重读当前页;编辑态且已修改时不打扰用户。
  useEffect(() => {
    const scope = platformScope(root)
    const entry = preview?.entry ?? null
    const page = preview?.page ?? 0
    const editing = preview?.mode === 'edit' && preview.dirty === true
    if (scope === null || entry === null || editing) return
    const ctl = new AbortController()
    let timer: ReturnType<typeof setTimeout> | null = null
    void (async () => {
      for await (const frame of remoteWatch(scope.sessionId, entry.path, ctl.signal)) {
        if (ctl.signal.aborted) return
        if (frame !== 'change') continue
        if (timer !== null) clearTimeout(timer)
        timer = setTimeout(() => {
          timer = null
          if (!ctl.signal.aborted) void loadPreviewPage(entry, page, true)
        }, 300)
      }
    })()
    return () => {
      ctl.abort()
      if (timer !== null) clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, preview?.entry.path, preview?.page, preview?.mode, preview?.dirty, loadPreviewPage])
  // 「插入内容」:小文件(≤32KB)整文件取回
  const insertContent = async (): Promise<void> => {
    if (!preview || preview.loading || preview.error || !preview.data || root === null) return
    const d = preview.data
    if (d.binary || (d.size ?? 0) > 32768) return
    const content = await readWholeText(preview.entry, 32 * 1024)
    if (content === null) return
    const b = getBridge()
    if (b) b.insert(content)
  }

  // ---------- 编辑模式 ----------
  const enterEditMode = async (): Promise<void> => {
    if (!preview || preview.loading || preview.error || !preview.data || root === null) return
    // 加载完整文件内容用于编辑
    const d = preview.data
    let fullContent = d.content ?? ''
    if (d.binary || (d.size ?? 0) > 4 * 1024 * 1024) return // 超大文件不编辑
    const needsWhole = (d.lineCount != null && d.lineCount > c.peekLines) || (d.lineCount == null && d.hasMore === true)
    if (needsWhole) {
      // 内容不完整 → 读全文;平台面拒绝时必须提示,否则「点了编辑没反应」
      const whole = await readWholeText(preview.entry, 4 * 1024 * 1024)
      if (whole === null) {
        showFlash(tr('edit.too.large'))
        return
      }
      fullContent = whole
    }
    setPreview((prev) => prev ? {
      ...prev, mode: 'edit', editContent: fullContent, baseContent: fullContent,
      dirty: false, saveError: null, review: null, reviewSource: null, diffLimit: DIFF_MAX_LINES, showDiff: false,
    } : prev)
  }
  const updateEditContent = (content: string): void => {
    setPreview((prev) => prev ? { ...prev, editContent: content, dirty: true } : prev)
  }
  const saveFile = async (): Promise<void> => {
    if (!preview || !root || preview.mode !== 'edit') return
    setPreview((prev) => prev ? { ...prev, saving: true, saveError: null } : prev)
    try {
      const res = await remoteWrite({
        root,
        rel: preview.entry.rel,
        content: preview.editContent,
        ...preview.entry.size === null ? {} : { expectedSize: preview.entry.size },
        ...sessionId === null || sessionId === undefined ? {} : { sessionId },
      })
      if (!res.ok) {
        if (res.code === 'workspace-explorer/file-changed') {
          setPreview((prev) => prev ? { ...prev, saving: false, saveError: tr('edit.save.fail') + tr('edit.save.changed') } : prev)
        } else {
          setPreview((prev) => prev ? { ...prev, saving: false, saveError: tr('edit.save.fail') + res.error } : prev)
        }
        return
      }
      // 保存成功:算 diff(保存前内容 vs 保存后内容),切回预览模式并回看改动。
      // 新文件(没有保存前内容)只显示 +N;无改动时不显示标记,也不自动打开 diff。
      const saved = preview.editContent
      const review = unifiedDiff(preview.baseContent, saved)
      const stat = formatChangeStat(review)
      setPreview((prev) => prev ? {
        ...prev, saving: false, saveError: null, dirty: false, mode: 'preview',
        entry: { ...prev.entry, size: res.size },
        baseContent: null,
        review,
        reviewSource: { before: preview.baseContent, after: saved },
        diffLimit: DIFF_MAX_LINES,
        showDiff: stat !== '',
      } : prev)
      showFlash(stat === '' ? tr('edit.save.ok') : `${tr('edit.save.ok')} ${stat}`)
      // 刷新文件树(反映可能的大小变化)
      if (root) void loadDir(root, '')
    } catch (err) {
      setPreview((prev) => prev ? { ...prev, saving: false, saveError: tr('edit.save.fail') + String((err as Error)?.message ?? err) } : prev)
    }
  }
  const discardEdit = (): void => {
    if (preview?.dirty && !window.confirm(tr('edit.confirm.discard'))) return
    setPreview((prev) => prev ? {
      ...prev, mode: 'preview', editContent: '', baseContent: null, dirty: false, saveError: null,
      review: null, reviewSource: null, diffLimit: DIFF_MAX_LINES, showDiff: false,
    } : prev)
  }
  const cancelEdit = (): void => {
    setPreview((prev) => prev ? {
      ...prev, mode: 'preview', editContent: '', baseContent: null, dirty: false, saveError: null,
      review: null, reviewSource: null, diffLimit: DIFF_MAX_LINES, showDiff: false,
    } : prev)
  }
  /**
   * diff 被渲染上限截断时展开下一段(每次 +DIFF_MAX_LINES 行)。
   * 用保存时留存的源文本重算,保证与首次渲染同源同算法。
   */
  const showMoreDiff = (): void => {
    setPreview((prev) => {
      if (prev === null || prev.reviewSource === null) return prev
      const diffLimit = prev.diffLimit + DIFF_MAX_LINES
      return {
        ...prev, diffLimit,
        review: unifiedDiff(prev.reviewSource.before, prev.reviewSource.after, { maxLines: diffLimit }),
      }
    })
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
    const readSessionId = sessionId ?? readCurrentSessionId?.()
    if (mediaType === undefined || face === null || readSessionId === undefined) return
    if (typeof workspaceFilesFace()?.readBytes !== 'function') return
    releaseAttachDrag()
    const ctl = new AbortController()
    const record: { key: string; ctl: AbortController; prepared: PreparedFileDrag | null; started: boolean } = {
      key: entry.path, ctl, prepared: null, started: false,
    }
    attachDrag.current = record
    void remoteReadBytes(readSessionId, entry.path, ATTACH_MAX_BYTES, ctl.signal).then((bytes) => {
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
      return
    }
    const scope = platformScope(root, sessionId, effectiveCwd)
    if (scope === null) {
      setSearchFiles([])
      setSearchLoading(false)
      return
    }
    const ctl = new AbortController()
    setSearchLoading(true)
    const timer = setTimeout(() => {
      void remoteSearchNames(scope.sessionId, q, {
        // 与目录树 + 宿主内容搜索保持一致:噪声目录永远不搜(即使树里设置成显示),
        // 隐藏文件永远可搜(树本身不过滤点文件),不按 .gitignore 过滤。
        excludedPaths: NOISE,
        includeHidden: true,
        respectGitignore: false,
      }, ctl.signal).then((res) => {
        if (ctl.signal.aborted) return
        const base = normalizeRoot(root)
        setSearchFiles(res.ok
          ? res.matches.map((m) => ({
            rel: m.path,
            name: basename(m.path),
            type: m.type,
            path: `${base}/${m.path}`,
          }))
          : [])
        setSearchLoading(false)
      })
    }, 200)
    return () => { clearTimeout(timer); ctl.abort() }
  }, [q, root, c.hideNoise, sessionId, effectiveCwd])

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
      return
    }
    if (explorerHostFace() === null) {
      setContentHits([])
      setContentLoading(false)
      setContentTruncated(false)
      return
    }
    setContentLoading(true)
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
        } else {
          setContentHits([])
          setContentTruncated(false)
        }
        setContentLoading(false)
      })
    }, 300)
    return () => { clearTimeout(timer); ctl.abort() }
  }, [q, root, sessionId])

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
  // 行点击:Shift 扩展选择区间,⌘/Ctrl 切换选择;普通点击保持原行为(目录展开 / 文件插入引用)
  const onRowClick = (ev: React.MouseEvent, entry: WsEntry): void => {
    // 普通点击(未开始拖拽)时回收 pointerdown 预读的附件准备:否则一张图片
    // 被点一次就会留下一个 blob URL,直到下一次 pointerdown/卸载。
    if (attachDrag.current !== null && !attachDrag.current.started) releaseAttachDrag()
    const isDir = entry.type === 'directory'
    if (ev.shiftKey || ev.metaKey || ev.ctrlKey) {
      ev.preventDefault()
      if (ev.shiftKey && selAnchor !== null) {
        const list = flatVisible()
        const a = list.findIndex((e) => e.rel === selAnchor)
        const b = list.findIndex((e) => e.rel === entry.rel)
        if (a >= 0 && b >= 0) {
          const [lo, hi] = a < b ? [a, b] : [b, a]
          const range = list.slice(lo, hi + 1).map((e) => e.rel)
          setSelected((prev) => new Set([...prev, ...range]))
        }
      } else {
        setSelected((prev) => {
          const n = new Set(prev)
          if (n.has(entry.rel)) n.delete(entry.rel); else n.add(entry.rel)
          return n
        })
      }
      setSelAnchor(entry.rel)
    } else if (isDir) {
      toggle(entry.rel)
    } else {
      insertMarker(entry)
    }
  }
  // 批量插入所选:文件 → 引用;目录 → 目录树文本
  const insertSelected = async (): Promise<void> => {
    const b = getBridge()
    if (!b) return
    const rels = new Set(selected)
    const list = flatVisible().filter((e) => rels.has(e.rel))
    // 统一:文件和目录都插入 @引用(与面板点击、@菜单一致)
    const parts: string[] = []
    for (const e of list) {
      parts.push(refAt(e))
    }
    if (parts.length > 0) b.insert(parts.join('\n'))
    setSelected(new Set())
    setSelAnchor(null)
  }

  /**
   * 平台右键菜单绑定:把行绑到内置 `file` / `directory` 目标,平台负责定位、
   * 焦点、键盘(Shift+F10 / 上下文菜单键)与动作执行;这里只保留行自身的键盘行为。
   */
  /** 行的平台菜单目标:右键、行内省略号、键盘触发共用同一份。 */
  const targetFor = (entry: WsEntry, line?: number): MenuTargetLike | null => {
    const sid = sessionId ?? readCurrentSessionId?.()
    if (sid === undefined) return null
    return entry.type === 'directory'
      ? { kind: 'directory', value: { sessionId: sid, path: entry.path } }
      : { kind: 'file', value: { sessionId: sid, path: entry.path, ...(line === undefined ? {} : { line }) } }
  }

  /** 当前可见行(展开树或搜索结果)。 */
  const visibleRows = flatVisible()

  /**
   * 键盘可导航的行集合,**必须与本次真正渲染出来的行一致**(渲染有 800 行预算):
   * 若用未截断的可见行做导航,End/↓ 会把焦点指向从未渲染的行,焦点停住且树失去 tab 停靠点。
   */
  interface NavRow { key: string; rel: string; type: 'directory' | 'file' | 'group'; line?: number; depth: number }
  const searchMode = q !== ''
  /** 「本轮改动」分组头 + 展开后的改动行(渲染顺序与 navRows 必须一致)。 */
  const changeGroupKey = 'group:changes'
  const changeGroupRows: NavRow[] = (!searchMode && changeRows.length > 0)
    ? [
      { key: changeGroupKey, rel: '', type: 'group', depth: 0 },
      ...(changesOpen
        ? changeRows.map((row) => ({ key: row.key, rel: row.rel, type: 'file' as const, depth: 1 }))
        : []),
    ]
    : []
  const navRows: NavRow[] = (() => {
    if (!searchMode) {
      const treeRows = visibleRows.slice(0, renderCap).map((entry) => ({
        key: entry.rel, rel: entry.rel, type: entry.type,
        depth: Math.max(0, entry.rel.split('/').length - 1),
      }))
      return [...changeGroupRows, ...treeRows]
    }
    const rows: NavRow[] = []
    for (const entry of visibleRows.slice(0, renderCap)) {
      rows.push({ key: entry.rel, rel: entry.rel, type: entry.type, depth: 0 })
    }
    for (const hit of contentHits.slice(0, renderCap)) {
      rows.push({ key: `${hit.rel}:${hit.line}`, rel: hit.rel, type: 'file', line: hit.line, depth: 0 })
    }
    return rows
  })()
  const focusKey = navRows.some((row) => row.key === focusedKey) ? focusedKey : (navRows[0]?.key ?? null)

  const rowKeyDown = (entry: WsEntry): ((ev: React.KeyboardEvent) => void) => (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault()
      if (entry.type === 'directory') toggle(entry.rel)
      else insertMarker(entry)
    } else if (ev.key === 'p' && entry.type !== 'directory') {
      ev.preventDefault()
      void openPreview(entry)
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

  /** 树级方向键导航(ARIA tree 模式):↑↓ 移动、→ 展开/进入、← 收起/回父级、Home/End。 */
  const onTreeKeyDown = (ev: React.KeyboardEvent): void => {
    if (ev.defaultPrevented) return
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
        // 「本轮改动」分组:→ 展开,已展开则进入第一行
        if (current?.type === 'group') {
          ev.preventDefault()
          if (!changesOpen) setChangesOpen(true)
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
        // 「本轮改动」分组:← 收起
        if (current?.type === 'group') {
          if (changesOpen) { ev.preventDefault(); setChangesOpen(false) }
          break
        }
        if (current?.type === 'directory' && expanded[current.rel]) {
          ev.preventDefault()
          toggle(current.rel)
          break
        }
        const parent = current === undefined ? '' : current.rel.split('/').slice(0, -1).join('/')
        if (parent !== '') { ev.preventDefault(); focusRow(parent) }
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
    const isSel = selected.has(entry.rel)
    const isPreviewActive = preview?.entry.rel === entry.rel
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
          // 预览按钮对键盘用户隐藏(等价操作:P 键 / 右键菜单),避免 treeitem 内出现嵌套可聚焦控件
          <span role="presentation" aria-hidden="true"
            className={C('dshwe-preview-btn') + (isPreviewActive ? ` ${C('dshwe-preview-btn-on')}` : '')}
            title={tr('edit.preview.tip')}
            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onClick={(e) => { e.stopPropagation(); void openPreview(entry) }}>
            <svg viewBox="0 0 16 16" width={15} height={15} aria-hidden="true">
              <path d="M1.5 8s2.6-4.5 6.5-4.5S14.5 8 14.5 8 11.9 12.5 8 12.5 1.5 8 1.5 8zM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" />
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
    if (data.error) rows.push(<div key={noteKey('err')} role="none" className={C('dshwe-note dshwe-note-err')}>{tr('load.fail')}{data.error}</div>)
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
      path: root ? root.replace(/\/+$/, '') + '/' + hit.rel : hit.rel,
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
        onClick={() => insertMarker(entry)}>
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
    const toggleGroup = (): void => setChangesOpen((value) => !value)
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
    if (!changesOpen) return header
    const rows = changeRows.map((row) => rowFor(
      { name: row.name, type: 'file', path: row.path, rel: row.rel, size: null },
      1, false, { navKey: row.key, change: row },
    ))
    return <>{header}<div key={`${changeGroupKey}:rows`} role="group" className={C('dshwe-changes-body')}>{rows}</div></>
  }

  let body: React.ReactNode
  if (q !== '') {
    const hits: WsEntry[] = []
    collectAllMatches(hits)
    const none = !contentLoading && hits.length === 0 && contentHits.length === 0
    // 搜索结果同样受渲染预算约束,避免大仓库搜索一次铺几千个节点
    const nameHits = hits.slice(0, renderCap)
    const contentSlice = contentHits.slice(0, renderCap)
    const searchCapped = hits.length > nameHits.length || contentHits.length > contentSlice.length
    body = (
      <>
        <div className={C('dshwe-note')}>{tr('hit.name', { n: hits.length })}</div>
        {nameHits.map((h) => rowFor(h, 0, false))}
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
        {none ? <div className={C('dshwe-empty')}>{tr('hit.none', { q: filter })}</div> : null}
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
    body = <>{renderChangeGroup()}{renderTree('', 0)}</>
  }

  const options: Array<{ value: string; label: string }> = []
  if (cwd) options.push({ value: cwd, label: `${tr('ws.current')} · ${basename(cwd)}` })
  for (const w of workspaces) options.push({ value: w.path, label: `${w.title} · ${w.path}` })
  const seen = new Set<string>()
  const uniqOptions = options.filter((o) => (seen.has(o.value) ? false : (seen.add(o.value), true)))
  const rootLabel = root ? basename(root) : ''

  let pv: React.ReactNode = null
  if (preview) {
    const d = preview.data
    const isEdit = preview.mode === 'edit'
    const canInline = !preview.loading && !preview.error && !!d && !d.binary && (d.size ?? 0) <= 32768
    const canEdit = !preview.loading && !preview.error && !!d && !d.binary && (d.size ?? 0) <= 4 * 1024 * 1024
    const metaBits: string[] = []
    if (preview.entry.size != null) metaBits.push(fmtSize(preview.entry.size))
    if (d?.lineCount != null && d.lineCount > 0) metaBits.push(tr('preview.lines', { n: d.lineCount }))
    if (!isEdit && (preview.page > 0 || d?.hasMore === true)) metaBits.push(tr('preview.page', { n: preview.page + 1 }))
    if (isEdit && preview.dirty) metaBits.push(tr('edit.dirty'))
    // 保存后的紧凑增删标记(+N −M);无改动时为空,不占位
    const reviewStat = preview.review === null ? '' : formatChangeStat(preview.review)
    const reviewTitle = preview.review === null ? '' : tr('diff.stat', { added: preview.review.added, deleted: preview.review.deleted })

    let contentArea: React.ReactNode
    if (preview.loading) {
      contentArea = <div className={C('dshwe-note')}><span className={C('dshwe-spin')} />{tr('read')}</div>
    } else if (preview.error) {
      contentArea = <div className={C('dshwe-note dshwe-note-err')}>{tr('read.fail')}{preview.error}</div>
    } else if (d?.binary) {
      contentArea = <div className={C('dshwe-note')}>{tr('binary')}</div>
    } else if (isEdit) {
      contentArea = (
        <textarea className={C('dshwe-editor')} value={preview.editContent}
          onChange={(e) => updateEditContent(e.target.value)}
          spellCheck={false} />
      )
    } else if (preview.showDiff && preview.review !== null && reviewStat !== '') {
      // diff 回看:替换正文显示,不改变预览分页/编辑状态(关掉开关即回到文件内容)
      contentArea = <DiffLines review={preview.review} onMore={preview.review.truncated ? showMoreDiff : undefined} />
    } else {
      contentArea = <pre className={C('dshwe-preview-pre')}>{d?.content ?? ''}</pre>
    }

    pv = (
      <div className={C('dshwe-preview-panel')}>
        <div className={C('dshwe-preview-head')}>
          <div className={C('dshwe-preview-name')}>{preview.entry.name}</div>
          <div className={C('dshwe-preview-meta')}>{metaBits.join(' · ')}</div>
          {reviewStat !== ''
            ? <span className={C('dshwe-diffstat')} title={reviewTitle} aria-label={reviewTitle}>{reviewStat}</span>
            : null}
          {isEdit ? (
            <>
              {preview.saving ? <span className={C('dshwe-edit-saving')}>{tr('edit.saving')}</span> : null}
              {preview.saveError ? <span className={C('dshwe-edit-saveerr')}>{preview.saveError}</span> : null}
              <button type="button" className={C('dshwe-prevbtn')} onClick={() => void saveFile()} disabled={preview.saving || !preview.dirty}>{tr('edit.save')}</button>
              <button type="button" className={C('dshwe-prevbtn')} onClick={discardEdit}>{tr('edit.discard')}</button>
              <button type="button" className={C('dshwe-prevbtn')} style={{ width: 28, padding: 0 }} onClick={cancelEdit} title={tr('edit.cancel')} aria-label={tr('edit.cancel')}>
                <svg viewBox="0 0 16 16" width={13} height={13} aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
              </button>
            </>
          ) : (
            <>
              <button type="button" className={C('dshwe-pager-btn')} disabled={preview.page === 0 || preview.loading} onClick={previewPrev} title={tr('preview.prev')} aria-label={tr('preview.prev')}>‹</button>
              <button type="button" className={C('dshwe-pager-btn')} disabled={d?.hasMore !== true || preview.loading} onClick={previewNext} title={tr('preview.next')} aria-label={tr('preview.next')}>›</button>
              {reviewStat !== '' ? (
                <button type="button"
                  className={C('dshwe-prevbtn') + (preview.showDiff ? ` ${C('dshwe-prevbtn-on')}` : '')}
                  aria-pressed={preview.showDiff}
                  aria-label={preview.showDiff ? tr('diff.hide') : tr('diff.show')}
                  title={preview.showDiff ? tr('diff.hide') : tr('diff.show')}
                  onClick={() => setPreview((prev) => prev ? { ...prev, showDiff: !prev.showDiff } : prev)}>
                  {tr('diff.toggle')}
                </button>
              ) : null}
              {canEdit ? <button type="button" className={C('dshwe-prevbtn')} onClick={() => void enterEditMode()}>{tr('edit')}</button> : null}
              <button type="button" className={C('dshwe-icobtn')} onClick={() => setPreview(null)} title={tr('close.preview')} aria-label={tr('close.preview')}>
                <svg viewBox="0 0 16 16" width={13} height={13} aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
              </button>
            </>
          )}
        </div>
        {contentArea}
        {!isEdit ? (
          <div className={C('dshwe-preview-actions')}>
            <button type="button" className={C('dshwe-prevbtn')} onClick={() => insertMarker(preview.entry)}>{tr('btn.ref')}</button>
            <button type="button" className={C('dshwe-prevbtn')} disabled={!canInline}
              title={canInline ? tr('btn.content.tip') : tr('btn.content.no')} onClick={() => void insertContent()}>{tr('btn.content')}</button>
          </div>
        ) : null}
      </div>
    )
  }

  const filesBody = (
    <>
      <div className={C('dshwe-selrow')}>
        <select className={C('dshwe-sel')} value={root ?? ''} onChange={(e) => setRoot(e.target.value)}>
          {uniqOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <button type="button" className={C('dshwe-addbtn')} onClick={() => void addWorkspace()} title={tr('add.ws')}>+</button>
      </div>
      <div className={C('dshwe-filterrow')}>
        <input className={C('dshwe-filter')} type="text" value={filter} placeholder={tr('search.ph')} onChange={(e) => setFilter(e.target.value)} />
        {filter !== '' ? (
          <button type="button" className={C('dshwe-filter-clear')} onClick={() => setFilter('')} title={tr('close')} aria-label={tr('close')}>
            <svg viewBox="0 0 16 16" width={12} height={12} aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
          </button>
        ) : null}
      </div>
      <div className={C('dshwe-hintline')}><span>↩</span>{tr('hint')}</div>
      {flash !== '' ? <div className={C('dshwe-note')} role="status" aria-live="polite">{flash}</div> : null}
      <div className={C('dshwe-tree')} role="tree" aria-label={tr('panel.title')} aria-multiselectable="true"
        ref={treeRef} onKeyDown={onTreeKeyDown}>{body}</div>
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
          <button type="button" className={C('dshwe-prevbtn')} onClick={() => { setSelected(new Set()); setSelAnchor(null) }}>{tr('sel.clear')}</button>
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
        // 通知 popup 更新宽度:preview 打开时撑宽,关闭时缩回
        if (el?.parentElement) {
          const expanded = !!pv
          el.parentElement.style.width = expanded ? `calc(var(--dshwe-base-w, 384px) + 340px)` : `var(--dshwe-base-w, 384px)`
        }
      }}>
      <div className={C('dshwe-head')}>
        <span className={C('dshwe-head-ico')}>
          <svg viewBox="0 0 16 16" width={17} height={17} aria-hidden="true"><path d={FOLDER_D} fill="currentColor" /></svg>
        </span>
        <div className={C('dshwe-title')}>{tr('panel.title')}{rootLabel ? ` · ${rootLabel}` : ''}</div>
        <button type="button" className={C('dshwe-icobtn')} onClick={refresh} title={tr('refresh')} aria-label={tr('refresh')}>
          <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.61-3.89M13.5 1.5v3h-3" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
        </button>
        {variant === 'tab' ? null : (
          <button type="button" className={C('dshwe-icobtn')} onClick={closeDrawer} title={tr('close')} aria-label={tr('close')}>
            <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
          </button>
        )}
      </div>
      <div className={C('dshwe-tabs')} role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'files'}
          className={C('dshwe-tab') + (tab === 'files' ? ` ${C('dshwe-tab-on')}` : '')}
          onClick={() => setTab('files')}>
          <TabFolderSvg /><span>{tr('tab.files')}</span><span className={C('dshwe-tab-ind')} />
        </button>
        <button type="button" role="tab" aria-selected={tab === 'settings'}
          className={C('dshwe-tab') + (tab === 'settings' ? ` ${C('dshwe-tab-on')}` : '')}
          onClick={() => setTab('settings')}>
          <GearSvg /><span>{tr('tab.settings')}</span><span className={C('dshwe-tab-ind')} />
        </button>
      </div>
      {tab === 'files' ? (
        <div className={C('dshwe-body')}>
          {pv ? <div className={C('dshwe-preview-slot')}>{pv}</div> : null}
          <div className={C('dshwe-tree-col')}>{filesBody}</div>
        </div>
      ) : <div className={C('dshwe-tabbody')}><SettingsView /></div>}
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
  useContextMenu?: UseContextMenuLike
}

/**
 * 原生 tab 形态的面板正文。
 * 与浮层共用 `Panel` 与拖拽桥;尺寸/关闭由平台侧栏负责,这里只负责内容与投放接管。
 */
function TabBody(props: TabBodyProps) {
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
        <div className={C('dshwe-popup') + (shown ? ` ${C('dshwe-popup-on')}` : '')}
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

/** 平台右键菜单目标(结构子集;`file` / `directory` 是 rc.5 内置目标类别)。 */
type MenuTargetLike =
  | { kind: 'file'; value: { sessionId: string; path: string; line?: number } }
  | { kind: 'directory'; value: { sessionId: string; path: string } }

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
  resolve(target: { sessionId: string; path: string; line?: number }, signal: AbortSignal): MenuActionLike[] | Promise<MenuActionLike[]>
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

interface SlotsLike {
  inject(name: string, fn: () => unknown): void
  register(
    options: {
      name: string
      id?: string
      key?: string
      order?: number
      locale?: string
      label?: string | (() => string)
    },
    component: (props: never) => React.ReactNode,
  ): unknown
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
        const byFields = rows.find((r) => r.schema?.dict !== undefined && ('hideNoise' in r.schema.dict || 'peekLines' in r.schema.dict))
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
        const snap = sessions.list.getSnapshot()
        const id = currentId()
        const currentSummary = id !== undefined && snap.byId ? snap.byId[id] : undefined
        const cwd = currentSummary?.cwd ?? null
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
          title: () => tr('guide.title'),
          description: () => tr('guide.description'),
          // 平台在引导页按 IconProps({ size, className }) 渲染
          icon: FolderGlyph,
        }],
      })
      // `slots.inject(name, cb)` 返回的正是该注入的 disposer(与官方 ui-sidebar-files 的
      // `ctx.effect(() => ctx.slots.inject(...))` 同构),服务抖动重跑时必须先摘旧的 keyed 注册。
      const disposeBody = slots.inject('sidebar.right.pane.tab', () => slots.register(
        { name: 'sidebar.right.pane.tab', key: TAB_ID },
        (props: never) => <SafeBoundary><TabBody {...(props as unknown as TabBodyProps)} /></SafeBoundary>,
      )) as (() => void) | undefined
      // tab chip 的标题:图标 + 标题文本(不注册则只有纯文字)
      const disposeTitle = slots.inject('sidebar.right.pane.tab.title', () => slots.register(
        { name: 'sidebar.right.pane.tab.title', key: TAB_ID },
        (props: never) => <SafeBoundary><TabTitle {...(props as unknown as { useTabInfo?: () => { tab: { title: string } } })} /></SafeBoundary>,
      )) as (() => void) | undefined
      setNativeTabEnabled(true)
      console.info('[dsh-workspace-explorer] native right-sidebar tab registered')
      return () => {
        setNativeTabEnabled(false)
        // 服务重新挂载后应重新尝试原生 tab,不要沿用上一次的降级
        overlayForced = false
        try { disposeBody?.() } catch { /* 注入已被框架回收 */ }
        try { disposeTitle?.() } catch { /* 注入已被框架回收 */ }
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
        target: { sessionId: string; path: string; line?: number },
        kind: 'file' | 'directory',
      ): MenuActionLike[] => {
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
              const text = await readWholeForMenu(target.sessionId, target.path, 4 * 1024 * 1024)
              const bridge = getBridge()
              if (bridge === null) throw new Error('no-composer')
              bridge.insert(text)
            },
          })
          if (target.line !== undefined && sidebarRightSvc !== null) {
            const line = target.line
            actions.push({
              id: 'open-at-line',
              label: tr('row.jump'),
              icon: { key: 'wsx.line' },
              run: () => {
                sidebarRightSvc?.openResource(
                  fileAddressFor(target.sessionId, target.path),
                  { params: { line } },
                )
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
        ['wsx.copy', () => <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M5.5 5.5h7v8h-7zM3.5 10.5v-8h7" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" /></svg>],
      ]
      for (const [key, Icon] of icons) {
        disposers.push(slots.inject('contextMenu.icon', () => slots.register(
          { name: 'contextMenu.icon', key },
          Icon as (props: never) => React.ReactNode,
        )) as unknown as () => void)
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
  // 服务存在;不可用的组合里两个能力都退化为「无 Remote」失败,不再有旧路由。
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
    // 注入对:父 `remote` 用来读命名空间,`remote.workspaceExplorer` 等命名空间服务
    // 真正挂载(与 workspaceFiles 的写法一致,只等父服务会撞竞态)。
    ctx.inject(['remote', 'remote.workspaceExplorer'], (scope) => {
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
    // - 'remote.workspaceFiles' 让回调等到该命名空间服务真正挂载 —— 每个 namespace 是独立
    //   Cordis 服务,由 dsh-api-remotes 在 `remote` 就绪后异步 $mount,只等父服务会撞竞态。
    ctx.inject(['remote', 'remote.workspaceFiles'], (scope) => {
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
  // inputTriggers 由 @deepseek-ai/dsh-client-ui-input-trigger 在独立 fiber 上提供(非 root),
  // 直接 ctx.inputTriggers 会抛 "cannot get property inputTriggers without inject"。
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
            let root = getEffectiveRoot()
            // 面板从未打开、uiSession 尚未建立时的兜底:
            // 直接用触发源传入的 sessionId 查该会话 cwd(0.2.0 快照已无 current)。
            if (!root && session.sessionId) {
              const cwd = sessionsList?.getSnapshot()?.byId?.[session.sessionId]?.cwd
              if (cwd) {
                setActiveCwd(cwd)
                if (activeWorkspaceRoot === null) sessionsCwdRoot = cwd
                root = cwd
                console.info('[dsh-workspace-explorer] @ candidates: root from session cwd:', cwd)
              }
            }
            if (!root) {
              console.debug('[dsh-workspace-explorer] @ candidates: no workspace root available')
              return []
            }
            const q = req.query.trim().toLowerCase()
            if (q === '') return []
            // 平台面:直接把查询交给宿主 ripgrep,不必先爬整棵树(也是唯一通道)。
            const scope = platformScope(root)
            if (scope === null) return []
            const res = await remoteSearchNames(scope.sessionId, q, {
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
            // 绝对路径按根目录现拼(平台搜索结果都带工作区相对路径)
            const absPath = root !== null ? `${normalizeRoot(root)}/${rel}` : rel
            const text = mentionFor(
              { root, cwd: activeCwd, refStyle: cfg.refStyle },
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

  slots.inject('conversation.session.header.utilities', () => slots.register(
    { name: 'conversation.session.header.utilities', id: 'workspace-explorer-drawer', order: 20, label: () => tr('drawer.tip') },
    () => <SafeBoundary><HeaderAction /></SafeBoundary>,
  ))
  // 占位注册(空渲染):list 型 slot 是叠加语义,这一条不会「顶掉」别人的按钮,
  // 只是保证本插件的 footer 位置不出现任何东西(入口仅保留会话头部胶囊)。
  slots.inject('sidebar.footer.action', () => slots.register(
    { name: 'sidebar.footer.action', id: 'workspace-explorer' },
    () => null,
  ))
  slots.inject('shell.overlay', () => slots.register(
    { name: 'shell.overlay', id: 'workspace-explorer-panel' },
    (props: never) => <SafeBoundary><DrawerRoot {...(props as unknown as {
      useWorkspaces: (selector: (s: unknown) => unknown) => unknown
      useSessions: (selector: (s: unknown) => unknown) => unknown
      useContextMenu?: UseContextMenuLike
    })} /></SafeBoundary>,
  ))
  slots.inject('conversation.input.dock', () => slots.register(
    { name: 'conversation.input.dock', id: 'workspace-explorer-bridge' },
    (props: never) => <SafeBoundary><DockBridge {...(props as { useInput?: (s: unknown) => unknown; inputActions?: { setDraft(d: string): void } })} /></SafeBoundary>,
  ))
  slots.inject('settings.section', () => slots.register(
    { name: 'settings.section', id: 'workspace-explorer', order: 30, label: () => tr('settings.nav') },
    () => <SafeBoundary><div className={C('dshwe-setpage')}><SettingsView /></div></SafeBoundary>,
  ))
}
