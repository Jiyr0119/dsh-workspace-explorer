/**
 * dsh-workspace-explorer — 文件编辑对话框(0.17)
 *
 * 0.17 把文件预览完全交给平台的 `sidebar.right.tab.document`(文本/图片/PDF/
 * Office 等由平台渲染);平台**没有**编辑/保存路径(`workspaceFiles` 只有
 * read/stat/search/changes),所以编辑框是本插件自己的那部分。
 *
 * 本模块是一个自包含的模态对话框:
 * - 打开时经 `remoteWholeText` 读全文(4 MB 上限),同时拿到平台的 `version`
 *   与 `bytes`,保存时作为 `expectedVersion` / `expectedSize` 一并发给
 *   `workspaceExplorer.write`——文件在对话框打开后被外部改动时 Host 拒绝覆盖;
 * - 保存成功后显示 `+N −M` 与 Diff 开关(`./diff` 的纯函数,unified diff 回看
 *   现在也在这个对话框里);
 * - 键盘可访问:打开时聚焦、Tab 焦点圈在对话框内、Escape 关闭(有未保存改动时
 *   先确认),`role="dialog"` + `aria-modal` + 标题关联;对话框不在树内,
 *   不参与树的 roving tabindex。
 *
 * 本模块的纯函数(`resolveWriteTarget` / `buildSaveRequest`)单独导出,便于在
 * node 环境单测;组件本身不 import 任何平台 UI 包(只用 react)。
 *
 * @module @deepseek-ai/dsh-workspace-explorer/client/editor
 */
import { useEffect, useId, useRef, useState } from 'react'
import styles from './panel.module.css'
import { basename, fmtSize } from './format'
import { DIFF_MAX_LINES, formatChangeStat, unifiedDiff } from './diff'
import type { UnifiedDiff } from './diff'
import { remoteWholeText, remoteWrite } from './platform'
import type { ExplorerWriteRequest } from './platform'

const C = (k: string): string => styles[k] ?? k

/** 编辑模式允许读取/保存的最大文件字节数。 */
export const EDIT_MAX_BYTES = 4 * 1024 * 1024
/** 「插入内容」允许读取的最大文件字节数(与右键菜单同一条通道)。 */
export const INSERT_MAX_BYTES = 4 * 1024 * 1024

/** 面板注入的翻译函数(由 index.tsx 的 `tr` 包一层传入,保持模块无全局依赖)。 */
export type Translator = (key: string, vars?: Record<string, string | number>) => string

/** 平台路径统一成 `/`(Windows 的 absolutePath 可能是反斜杠)。 */
function slashPath(value: string): string {
  return value.replace(/\\/gu, '/')
}

/** 去掉尾部斜杠,保留 `/` 与 Windows 盘符根。 */
function trimRoot(value: string): string {
  const s = slashPath(value.trim())
  if (s === '') return ''
  const trimmed = s.replace(/\/+$/u, '')
  if (trimmed === '') return '/'
  if (/^[A-Za-z]:$/u.test(trimmed)) return `${trimmed}/`
  return trimmed
}

/** 是否为绝对路径(POSIX / Windows 盘符 / UNC)。 */
export function isAbsoluteWritePath(value: string): boolean {
  const s = slashPath(value)
  return s.startsWith('/') || /^[A-Za-z]:\//u.test(s) || s.startsWith('//')
}

/** Host `write` 需要的根 + 相对路径。 */
export interface WriteTarget {
  readonly root: string
  readonly rel: string
}

/**
 * 把绝对路径映射成 Host `write` 需要的 `{ root, rel }`。
 *
 * 只有文件位于某个候选根之下时才返回;文件等于根、根为空 / 非绝对路径都跳过。
 * 绝不用 `..` 拼一个可能越界的相对路径——Host 仍会做根白名单与 realpath 复核,
 * 这里只是把可写的目标算出来。
 * @param absolutePath - 平台给的真实绝对路径(已解析符号链接)。
 * @param roots - 候选根(面板根 / 会话 cwd / 最近工作区),按优先级排列。
 * @returns 可写目标,或 null(文件不在任何已知可写根内)。
 */
export function resolveWriteTarget(
  absolutePath: string,
  roots: readonly (string | null | undefined)[],
): WriteTarget | null {
  const abs = slashPath(absolutePath.trim())
  if (abs === '' || !isAbsoluteWritePath(abs)) return null
  for (const candidate of roots) {
    if (typeof candidate !== 'string') continue
    const root = trimRoot(candidate)
    if (root === '' || !isAbsoluteWritePath(root)) continue
    const prefix = root.endsWith('/') ? root : `${root}/`
    if (abs === root) continue
    // Windows 盘符不区分大小写;POSIX 保持原样
    const fold = /^[A-Za-z]:/u.test(root)
    const haystack = fold ? abs.toLowerCase() : abs
    const needle = fold ? prefix.toLowerCase() : prefix
    if (!haystack.startsWith(needle)) continue
    const rel = abs.slice(prefix.length)
    if (rel === '') continue
    return { root: candidate.trim(), rel }
  }
  return null
}

/**
 * 构造 `workspaceExplorer.write` 请求(纯函数)。
 *
 * `expectedVersion` 是 0.17 新增的并发保护:打开文件时读到的平台版本与保存时
 * 磁盘上的版本不一致就拒绝覆盖;`expectedSize` 保留为旧 Host 的兜底。
 */
export function buildSaveRequest(input: {
  root: string
  rel: string
  content: string
  version?: string | null
  size?: number | null
  sessionId?: string | null
}): ExplorerWriteRequest {
  const version = input.version
  const size = input.size
  return {
    root: input.root,
    rel: input.rel,
    content: input.content,
    ...typeof version === 'string' && version !== '' ? { expectedVersion: version } : {},
    ...typeof size === 'number' && Number.isFinite(size) && size >= 0 ? { expectedSize: size } : {},
    ...typeof input.sessionId === 'string' && input.sessionId !== '' ? { sessionId: input.sessionId } : {},
  }
}

// ---------------------------------------------------------------------------
// 编辑器请求总线:预览头部动作 / 行右键菜单都只发一个请求,由全局 Host 渲染
// ---------------------------------------------------------------------------

/** 一次「打开编辑器」请求。 */
export interface EditorRequest {
  readonly sessionId: string
  /** 平台给的真实绝对路径。 */
  readonly absolutePath: string
  /** 候选可写根(面板根 / 会话 cwd),按优先级排列。 */
  readonly roots: readonly (string | null | undefined)[]
}

let currentRequest: EditorRequest | null = null
const requestListeners = new Set<() => void>()
const notifyRequest = (): void => { for (const fn of requestListeners) fn() }

/** 打开编辑器(同一时间只保留一个请求)。 */
export function openEditor(request: EditorRequest): void {
  currentRequest = request
  notifyRequest()
}

/** 关闭编辑器。 */
export function closeEditor(): void {
  if (currentRequest === null) return
  currentRequest = null
  notifyRequest()
}

/** 当前请求(供 Host 首次渲染读取)。 */
export function currentEditorRequest(): EditorRequest | null {
  return currentRequest
}

/** 订阅请求变化。 */
export function subscribeEditor(fn: () => void): () => void {
  requestListeners.add(fn)
  return () => { requestListeners.delete(fn) }
}

const savedListeners = new Set<(info: { absolutePath: string; root: string; rel: string }) => void>()

/** 订阅「保存成功」(面板据此刷新文件大小/目录)。 */
export function onFileSaved(fn: (info: { absolutePath: string; root: string; rel: string }) => void): () => void {
  savedListeners.add(fn)
  return () => { savedListeners.delete(fn) }
}

/** 发布保存成功。 */
function notifySaved(info: { absolutePath: string; root: string; rel: string }): void {
  for (const fn of savedListeners) {
    try { fn(info) } catch { /* 单个订阅者失败不影响其它订阅者 */ }
  }
}

// ---------------------------------------------------------------------------
// 保存后的 unified diff 只读视图(上下文 / + / - 行;行数已由算法截断)
// ---------------------------------------------------------------------------

/**
 * 打开编辑器时读取失败的本地化文案(纯函数,便于单测)。
 * 超限与二进制要给出各自的明确原因,其余保留平台错误信息。
 * @param t - 当前语言的翻译函数。
 * @param failure - 平台面失败(稳定错误码 + 可读信息)。
 * @returns 展示在对话框里的错误文案。
 */
export function editReadFailureText(t: Translator, failure: { code: string; error: string }): string {
  if (failure.code === 'workspace-file/too-large') return t('edit.too.large')
  if (failure.code === 'workspace-file/not-text') return t('binary')
  return `${t('read.fail')}${failure.error}`
}

/** 保存后的 diff 回看视图(从 0.16 的内联预览挪到本对话框)。 */
export function DiffLines(props: {
  review: UnifiedDiff
  t: Translator
  onMore?: () => void
}): React.ReactNode {
  const { review, t, onMore } = props
  return (
    <div className={C('dshwe-diff')} role="group" aria-label={t('diff.toggle')}>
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
          <span>{t('diff.truncated', { n: review.omitted })}</span>
          {onMore === undefined ? null : (
            <button type="button" className={C('dshwe-prevbtn')} onClick={onMore}>{t('render.more')}</button>
          )}
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 编辑对话框
// ---------------------------------------------------------------------------

/** 编辑对话框 props(自包含:只要 Session、绝对路径与候选根)。 */
export interface EditorDialogProps {
  readonly t: Translator
  readonly sessionId: string
  readonly absolutePath: string
  readonly roots: readonly (string | null | undefined)[]
  readonly onClose: () => void
}

type Phase = 'loading' | 'ready' | 'error'

/**
 * 文件编辑对话框:读全文 → textarea → 保存(带 version/size 冲突检测)→ diff。
 * @param props - 翻译函数、Session、绝对路径、候选根与关闭回调。
 * @returns 模态对话框(固定在视口中央,不参与树的键盘/焦点模型)。
 */
export function EditorDialog(props: EditorDialogProps): React.ReactNode {
  const { t, sessionId, absolutePath, roots, onClose } = props
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const titleId = useId()
  const [phase, setPhase] = useState<Phase>('loading')
  const [error, setError] = useState('')
  const [content, setContent] = useState('')
  const [base, setBase] = useState<string | null>(null)
  const [version, setVersion] = useState('')
  const [size, setSize] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [notice, setNotice] = useState('')
  const [review, setReview] = useState<UnifiedDiff | null>(null)
  const [diffSource, setDiffSource] = useState<{ before: string; after: string } | null>(null)
  const [diffLimit, setDiffLimit] = useState(DIFF_MAX_LINES)
  const [showDiff, setShowDiff] = useState(false)

  // 翻译函数每次渲染可能换新引用(语言切换),异步回调里用 ref 取最新值
  const tRef = useRef(t)
  tRef.current = t

  // 打开即读全文:平台 read 的 version/bytes 原样留下,保存时作为并发保护
  useEffect(() => {
    const ctl = new AbortController()
    setPhase('loading')
    setError('')
    setContent('')
    setBase(null)
    setVersion('')
    setSize(null)
    setReview(null)
    setDiffSource(null)
    setShowDiff(false)
    setSaveError('')
    setNotice('')
    void remoteWholeText({ sessionId }, absolutePath, EDIT_MAX_BYTES, ctl.signal).then((result) => {
      if (ctl.signal.aborted) return
      if (!result.ok) {
        setPhase('error')
        setError(editReadFailureText(tRef.current, result))
        return
      }
      setContent(result.text)
      setBase(result.text)
      setVersion(result.version)
      setSize(result.size)
      setPhase('ready')
    })
    return () => ctl.abort()
    // 只在打开的目标变化时重读;t 通过 ref 取最新语言
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, absolutePath])

  const dirty = phase === 'ready' && base !== null && content !== base
  const target = phase === 'ready' ? resolveWriteTarget(absolutePath, roots) : null
  const reviewStat = review === null ? '' : formatChangeStat(review)
  const mustConfirm = dirty

  /** 关闭(有未保存改动时先确认);Escape / 取消 / 遮罩点击共用。 */
  const cancel = (): void => {
    if (mustConfirm && typeof window !== 'undefined' && !window.confirm(t('edit.confirm.discard'))) return
    onClose()
  }
  // document 级监听的闭包要保持最新,避免把 stale 的 dirty/语言带进 Escape 路径
  const cancelRef = useRef(cancel)
  cancelRef.current = cancel

  // 焦点管理:打开时把焦点送进对话框;Tab 圈在对话框内;Escape 关闭;卸载时还原焦点。
  useEffect(() => {
    const previous = typeof document === 'undefined' ? null : document.activeElement as HTMLElement | null
    const onKeyDown = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') {
        ev.preventDefault()
        ev.stopPropagation()
        cancelRef.current()
        return
      }
      if (ev.key !== 'Tab') return
      const root = dialogRef.current
      if (root === null) return
      const focusables = Array.from(root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      )).filter((el) => el.getClientRects().length > 0)
      if (focusables.length === 0) return
      const first = focusables[0] as HTMLElement
      const last = focusables[focusables.length - 1] as HTMLElement
      const active = document.activeElement
      if (ev.shiftKey) {
        if (active === first || active === null || !root.contains(active)) { ev.preventDefault(); last.focus() }
        return
      }
      if (active === last || active === null || !root.contains(active)) { ev.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      if (previous !== null && typeof previous.focus === 'function') previous.focus()
    }
  }, [])

  // 正文加载完成后把焦点放到编辑器(错误态则聚焦对话框本身,保证键盘可用)
  useEffect(() => {
    if (phase === 'ready') textareaRef.current?.focus()
    else if (phase === 'error') dialogRef.current?.focus()
  }, [phase])

  /** 保存:带 expectedVersion/expectedSize;成功后更新版本并显示 diff。 */
  const save = async (): Promise<void> => {
    if (phase !== 'ready' || saving) return
    if (target === null) {
      setSaveError(t('editor.noRoot'))
      return
    }
    setSaving(true)
    setSaveError('')
    setNotice('')
    try {
      const result = await remoteWrite(buildSaveRequest({
        root: target.root,
        rel: target.rel,
        content,
        version,
        size,
        sessionId,
      }))
      if (!result.ok) {
        // 安全边界拒绝(真实路径越界)给出明确本地化原因,不把英文原文抛给用户。
        const denied = result.code === 'workspace-explorer/root-not-allowed'
          || result.code === 'workspace-explorer/path-escapes-root'
          || result.code === 'workspace-explorer/session-not-bound'
        setSaveError(result.code === 'workspace-explorer/file-changed'
          ? `${t('edit.save.fail')}${t('edit.save.changed')}`
          : denied
            ? `${t('edit.save.fail')}${t('edit.save.notAllowed')}`
            : `${t('edit.save.fail')}${result.error}`)
        return
      }
      const before = base ?? ''
      const nextReview = unifiedDiff(before, content)
      const stat = formatChangeStat(nextReview)
      setBase(content)
      setVersion(result.version)
      setSize(result.size)
      setReview(nextReview)
      setDiffSource({ before, after: content })
      setDiffLimit(DIFF_MAX_LINES)
      setShowDiff(stat !== '')
      setNotice(stat === '' ? t('edit.save.ok') : `${t('edit.save.ok')} ${stat}`)
      notifySaved({ absolutePath, root: target.root, rel: target.rel })
    } catch (err) {
      setSaveError(`${t('edit.save.fail')}${String((err as Error)?.message ?? err)}`)
    } finally {
      setSaving(false)
    }
  }

  /** diff 被渲染上限截断时展开下一段(每次 +DIFF_MAX_LINES 行)。 */
  const showMoreDiff = (): void => {
    if (diffSource === null) return
    const limit = diffLimit + DIFF_MAX_LINES
    setDiffLimit(limit)
    setReview(unifiedDiff(diffSource.before, diffSource.after, { maxLines: limit }))
  }

  // 页脚元信息:大小 + 保存目标(或"文件不在可写工作区"的原因)
  const metaBits = [
    fmtSize(size),
    target === null ? t('editor.noRoot') : `${t('editor.writeRoot')} ${target.rel}`,
  ].filter((value) => value !== '')

  return (
    <div className={C('dshwe-modal-backdrop')} data-window-drag-exclude="true"
      onMouseDown={(ev) => { if (ev.target === ev.currentTarget) cancel() }}>
      <div ref={dialogRef} className={C('dshwe-modal')} role="dialog" aria-modal="true"
        aria-labelledby={titleId} tabIndex={-1}>
        <div className={C('dshwe-modal-head')}>
          <span className={C('dshwe-head-ico')} aria-hidden="true">
            <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true">
              <path d="M4.3 1.7h5.3l2.7 2.7v8.9a1 1 0 0 1-1 1H4.3a1 1 0 0 1-1-1V2.7a1 1 0 0 1 1-1zM9.6 1.7L12.3 4.4H9.6z" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" />
            </svg>
          </span>
          <h2 id={titleId} className={C('dshwe-modal-title')}>
            {t('editor.title')}
            <span className={C('dshwe-modal-file')}> · {basename(absolutePath)}</span>
          </h2>
          {dirty ? <span className={C('dshwe-edit-dirty')}>{t('edit.dirty')}</span> : null}
          <button type="button" className={C('dshwe-icobtn')} onClick={cancel} title={t('close')} aria-label={t('close')}>
            <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
          </button>
        </div>
        {phase === 'loading' ? (
          <div className={C('dshwe-modal-note')}><span className={C('dshwe-spin')} />{t('read')}</div>
        ) : phase === 'error' ? (
          <div className={C('dshwe-modal-note') + ` ${C('dshwe-note-err')}`} role="alert">{error}</div>
        ) : (
          <>
            <div className={C('dshwe-modal-body')}>
              {showDiff && review !== null && reviewStat !== '' ? (
                <DiffLines review={review} t={t} onMore={review.truncated ? showMoreDiff : undefined} />
              ) : (
                <textarea ref={textareaRef} className={C('dshwe-editor')} value={content}
                  onChange={(ev) => setContent(ev.target.value)} spellCheck={false}
                  aria-label={t('editor.title')} />
              )}
            </div>
            <div className={C('dshwe-modal-foot')}>
              <span className={C('dshwe-modal-meta')} title={absolutePath}>
                {metaBits.join(' · ')}
              </span>
              {notice !== '' ? <span className={C('dshwe-diffstat')} role="status">{notice}</span> : null}
              {saveError !== '' ? <span className={C('dshwe-edit-saveerr')} role="alert">{saveError}</span> : null}
              {reviewStat !== '' ? (
                <button type="button"
                  className={C('dshwe-prevbtn') + (showDiff ? ` ${C('dshwe-prevbtn-on')}` : '')}
                  aria-pressed={showDiff}
                  aria-label={showDiff ? t('diff.hide') : t('diff.show')}
                  title={showDiff ? t('diff.hide') : t('diff.show')}
                  onClick={() => setShowDiff((value) => !value)}>
                  {t('diff.toggle')}
                </button>
              ) : null}
              <button type="button" className={C('dshwe-prevbtn')} onClick={cancel}>{t('edit.cancel')}</button>
              <button type="button" className={C('dshwe-prevbtn')} onClick={() => void save()}
                disabled={saving || !dirty || target === null}>
                {saving ? t('edit.saving') : t('edit.save')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/**
 * 全局编辑器宿主:注册在 `shell.overlay`,预览头部动作与行右键菜单共用。
 * @param props - 翻译函数。
 * @returns 当前请求对应的对话框(没有请求时渲染 null)。
 */
export function EditorHost(props: { t: Translator }): React.ReactNode {
  const [request, setRequest] = useState<EditorRequest | null>(() => currentEditorRequest())
  useEffect(() => subscribeEditor(() => setRequest(currentEditorRequest())), [])
  if (request === null) return null
  return (
    <EditorDialog
      key={`${request.sessionId}\u0000${request.absolutePath}`}
      t={props.t}
      sessionId={request.sessionId}
      absolutePath={request.absolutePath}
      roots={request.roots}
      onClose={closeEditor}
    />
  )
}
