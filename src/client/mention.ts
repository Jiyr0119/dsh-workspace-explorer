/**
 * dsh-workspace-explorer — 引用文本的规范格式(canonical @mention)
 *
 * 平台把用户消息里的 `@path` 解析成可点击的文件 chip:规则在
 * `@deepseek-ai/dsh-client-ui-reference` 的 `user-text-rules.ts`
 * (token = `(?<!\S)(@"[^"\n]+"|@[^\s]+)`),渲染在 `FileReference.tsx`,
 * 点击后走 `sidebarRight.openResource(fileAddressFor(...))`——与面板行右键
 * 「预览」是同一个原生预览。因此本插件只要**发出语法合法的提及文本**,
 * 发送后的引用就会成为可点击的文件卡片,而不是纯文本。
 *
 * 该语法的三个要点(都有单元测试覆盖):
 * 1. token 前必须是行首或空白;
 * 2. 含空白的路径必须写成 `@"path"`(目录写成 `@"dir/"`,结尾斜杠决定它被
 *    识别为目录引用);
 * 3. 行号不属于 token(`@path:12` 会被当成文件名 `path:12`),不要拼进去。
 *
 * 本模块是纯函数(无 DOM、无平台运行时 import),便于 vitest 直接覆盖。
 *
 * @module @deepseek-ai/dsh-workspace-explorer/client/mention
 */
import { isInsideRoot, normalizeRoot } from './platform'

/** 引用目标类型:文件 / 目录。 */
export type MentionKind = 'file' | 'directory'

/** 生成一条提及所需的上下文。 */
export interface MentionContext {
  /** 面板当前根目录(绝对路径);未知为 null。 */
  readonly root: string | null
  /** 当前 Session 的 cwd;未知为 null。 */
  readonly cwd: string | null
  /** 设置里的引用风格。 */
  readonly refStyle: 'relative' | 'absolute'
}

/** 一条待插入引用的目标。 */
export interface MentionTarget {
  /** 绝对路径(反斜杠会被规范成 `/`)。 */
  readonly path: string
  /** 相对根目录的路径;未知时省略(此时只能发绝对路径)。 */
  readonly rel?: string
  readonly kind: MentionKind
}

/** 反斜杠转正斜杠,并去掉开头的 `./` 前缀(与平台 address 规范一致)。 */
export function normalizeSlashes(path: string): string {
  return path.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '')
}

/** 路径里是否含会打断 `@` token 的空白字符。 */
export function hasWhitespace(path: string): boolean {
  return /\s/u.test(path)
}

/** 路径里是否含无法安全引号包裹的双引号。 */
function hasQuote(path: string): boolean {
  return path.includes('"')
}

/** 路径里是否含控制字符(换行/制表等会让 token 断开)。 */
function hasControl(path: string): boolean {
  return /[\u0000-\u001f\u007f-\u009f]/u.test(path)
}

/**
 * 把一条路径格式化为 **单个** `@` token。
 *
 * - 无空白:`@path`;
 * - 有空白但无引号:`@"path"`(目录保留结尾 `/`,仍能命中目录规则);
 * - 含控制字符或"空白 + 引号":语法无法表达,退回 `@path` 的尽力形式
 *   (调用方仍会插入,只是平台可能只解析出前半段——这是语法本身的限制)。
 *
 * @param path - 已规范化的 `/` 分隔路径;目录需自带结尾 `/`。
 * @returns 可直接写进输入框的提及文本。
 */
export function mentionToken(path: string): string {
  if (path === '' || hasControl(path)) return `@${path}`
  if (!hasWhitespace(path)) return `@${path}`
  if (hasQuote(path)) return `@${path}`
  return `@"${path}"`
}

/**
 * 决定使用相对路径还是绝对路径。
 *
 * 只有"引用风格 = 相对"且"面板根 === 当前 Session cwd"且"目标确实在根内"
 * 时才用相对路径:否则相对路径会指到别的工作区(平台按 Session cwd 解析)。
 */
export function preferRelativePath(context: MentionContext, target: MentionTarget): boolean {
  if (context.refStyle !== 'relative') return false
  if (context.root === null || context.cwd === null) return false
  if (normalizeRoot(context.root) !== normalizeRoot(context.cwd)) return false
  return isInsideRoot(context.root, normalizeSlashes(target.path))
}

/**
 * 目标在根目录内的相对路径;不在根内或无法确定时返回 null。
 * @param root - 绝对根目录。
 * @param absPath - 绝对路径。
 */
export function relativeWithin(root: string, absPath: string): string | null {
  const base = normalizeRoot(normalizeSlashes(root))
  const path = normalizeSlashes(absPath)
  if (base === '' || !isInsideRoot(base, path)) return null
  if (path === base) return ''
  // 文件系统根 '/' 本身占一个字符,不能按 base.length + 1 切(会吃掉首字母)。
  if (base === '/') return path.slice(1)
  return path.slice(base.length + 1)
}

/**
 * 生成一条 `@` 提及(文件卡片 / 目录标签的输入形式)。
 *
 * @param context - 根目录、cwd 与引用风格。
 * @param target - 目标绝对路径、可选的根内相对路径与类型。
 * @returns 形如 `@src/a.ts`、`@"a b/c.ts"`、`@"dir/"`、`@/abs/x.ts` 的文本。
 */
export function mentionFor(context: MentionContext, target: MentionTarget): string {
  const abs = normalizeSlashes(target.path)
  const relative = preferRelativePath(context, { ...target, path: abs })
    ? (target.rel === undefined ? relativeWithin(normalizeRoot(context.root ?? ''), abs) : normalizeSlashes(target.rel))
    : null
  const base = relative !== null && relative !== '' ? relative : abs
  const withSlash = target.kind === 'directory'
    ? (base.endsWith('/') ? base : `${base}/`)
    : base
  return mentionToken(withSlash)
}

// ---------------------------------------------------------------------------
// 拖拽分类:图片/PDF → 真附件,其余文本 → @引用
// ---------------------------------------------------------------------------

/**
 * 可以作为**真附件**拖进 composer 的扩展名 → MIME。
 *
 * 只收 composer 附件通道确实接受的类型:图片(受 imageLimits 约束)与 PDF
 * (走通用文件 receipt)。其余类型继续用 `@引用`(既有的文本语义)。
 */
export const ATTACHABLE_MEDIA_TYPES: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  pdf: 'application/pdf',
}

/** 由文件名得到附件 MIME;不是附件类型返回 undefined。 */
export function attachMediaType(name: string): string | undefined {
  const dot = name.lastIndexOf('.')
  if (dot <= 0) return undefined
  return ATTACHABLE_MEDIA_TYPES[name.slice(dot + 1).toLowerCase()]
}

/** 该文件名是否应按真附件拖拽(图片 / PDF)。 */
export function isAttachableName(name: string): boolean {
  return attachMediaType(name) !== undefined
}

/** 一次拖拽的载荷决策。 */
export type DragPayload =
  | { readonly kind: 'attach'; readonly mediaType: string }
  | { readonly kind: 'reference'; readonly text: string }

/**
 * 拖拽载荷分类:目录与文本文件 → `@引用`;图片/PDF 且宿主具备附件通道 →
 * 真附件;附件通道不可用时退回 `@引用`(行为与 0.14 一致)。
 */
export function dragPayloadFor(
  entry: { readonly name: string; readonly type: 'file' | 'directory'; readonly path: string; readonly rel?: string },
  context: MentionContext,
  options: { readonly canAttach: boolean },
): DragPayload {
  const mediaType = entry.type === 'file' ? attachMediaType(entry.name) : undefined
  if (mediaType !== undefined && options.canAttach) return { kind: 'attach', mediaType }
  return {
    kind: 'reference',
    text: mentionFor(context, { path: entry.path, rel: entry.rel, kind: entry.type === 'directory' ? 'directory' : 'file' }),
  }
}
