import type { UnifiedDiff } from './diff';
import type { ExplorerWriteRequest } from './platform';
/** 编辑模式允许读取/保存的最大文件字节数。 */
export declare const EDIT_MAX_BYTES: number;
/** 「插入内容」允许读取的最大文件字节数(与右键菜单同一条通道)。 */
export declare const INSERT_MAX_BYTES: number;
/** 面板注入的翻译函数(由 index.tsx 的 `tr` 包一层传入,保持模块无全局依赖)。 */
export type Translator = (key: string, vars?: Record<string, string | number>) => string;
/** 是否为绝对路径(POSIX / Windows 盘符 / UNC)。 */
export declare function isAbsoluteWritePath(value: string): boolean;
/** Host `write` 需要的根 + 相对路径。 */
export interface WriteTarget {
    readonly root: string;
    readonly rel: string;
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
export declare function resolveWriteTarget(absolutePath: string, roots: readonly (string | null | undefined)[]): WriteTarget | null;
/**
 * 构造 `workspaceExplorer.write` 请求(纯函数)。
 *
 * `expectedVersion` 是 0.17 新增的并发保护:打开文件时读到的平台版本与保存时
 * 磁盘上的版本不一致就拒绝覆盖;`expectedSize` 保留为旧 Host 的兜底。
 */
export declare function buildSaveRequest(input: {
    root: string;
    rel: string;
    content: string;
    version?: string | null;
    size?: number | null;
    sessionId?: string | null;
}): ExplorerWriteRequest;
/** 一次「打开编辑器」请求。 */
export interface EditorRequest {
    readonly sessionId: string;
    /** 平台给的真实绝对路径。 */
    readonly absolutePath: string;
    /** 候选可写根(面板根 / 会话 cwd),按优先级排列。 */
    readonly roots: readonly (string | null | undefined)[];
}
/** 打开编辑器(同一时间只保留一个请求)。 */
export declare function openEditor(request: EditorRequest): void;
/** 关闭编辑器。 */
export declare function closeEditor(): void;
/** 当前请求(供 Host 首次渲染读取)。 */
export declare function currentEditorRequest(): EditorRequest | null;
/** 订阅请求变化。 */
export declare function subscribeEditor(fn: () => void): () => void;
/** 订阅「保存成功」(面板据此刷新文件大小/目录)。 */
export declare function onFileSaved(fn: (info: {
    absolutePath: string;
    root: string;
    rel: string;
}) => void): () => void;
/**
 * 打开编辑器时读取失败的本地化文案(纯函数,便于单测)。
 * 超限与二进制要给出各自的明确原因,其余保留平台错误信息。
 * @param t - 当前语言的翻译函数。
 * @param failure - 平台面失败(稳定错误码 + 可读信息)。
 * @returns 展示在对话框里的错误文案。
 */
export declare function editReadFailureText(t: Translator, failure: {
    code: string;
    error: string;
}): string;
/** 保存后的 diff 回看视图(从 0.16 的内联预览挪到本对话框)。 */
export declare function DiffLines(props: {
    review: UnifiedDiff;
    t: Translator;
    onMore?: () => void;
}): React.ReactNode;
/** 编辑对话框 props(自包含:只要 Session、绝对路径与候选根)。 */
export interface EditorDialogProps {
    readonly t: Translator;
    readonly sessionId: string;
    readonly absolutePath: string;
    readonly roots: readonly (string | null | undefined)[];
    readonly onClose: () => void;
}
/**
 * 文件编辑对话框:读全文 → textarea → 保存(带 version/size 冲突检测)→ diff。
 * @param props - 翻译函数、Session、绝对路径、候选根与关闭回调。
 * @returns 模态对话框(固定在视口中央,不参与树的键盘/焦点模型)。
 */
export declare function EditorDialog(props: EditorDialogProps): React.ReactNode;
/**
 * 全局编辑器宿主:注册在 `shell.overlay`,预览头部动作与行右键菜单共用。
 * @param props - 翻译函数。
 * @returns 当前请求对应的对话框(没有请求时渲染 null)。
 */
export declare function EditorHost(props: {
    t: Translator;
}): React.ReactNode;
