/**
 * dsh-workspace-explorer — 平台工作区文件服务的客户端工作面
 *
 * DSH 0.2.2 起,宿主提供官方 Remote 命名空间 `workspaceFiles`(见
 * `@deepseek-ai/dsh-api-workspace-files`):以 **Session 身份** 寻址工作区,
 * 根目录由宿主按会话工作区解析,客户端无法指定任意绝对路径根;
 * 同时支持分页读、二进制读、按名/路径搜索,以及目录/文件变化流。
 *
 * 本模块把它包成面板需要的最小面:
 * - 只做结构适配,不 import 任何运行时模块(类型全部 `import type`,构建期擦除);
 * - 所有调用都不抛错:失败以 `{ ok: false, error }` 返回,调用方自行回退;
 * - 纯映射函数(`childRel` / `toPlatformEntries` / `pageOf` / `joinPages`)
 *   单独导出,便于单元测试。
 *
 * 面板仍保留旧的 `/dsh-we/api/*` 路由通道,仅在平台面**不可用**
 * (旧版 DSH / 组合未挂载 workspace-files)时使用。
 *
 * @module @deepseek-ai/dsh-workspace-explorer/client/platform
 */
import type { WorkspaceDirectoryListing, WorkspaceFileSearchRequest, WorkspaceFileSearchResult, WorkspaceFileStat, WorkspaceFileText, WorkspaceFileWatchFrame } from '@deepseek-ai/dsh-api-workspace-files/types';
/** Remote 失败的结构子集(`RemoteError` 的公开字段)。 */
export interface RemoteFailureLike {
    readonly code: string;
    readonly message?: string;
}
/** 生成式 Remote 方法的返回:成功值或结构化失败。 */
export type RemoteResultLike<T> = {
    readonly ok: true;
    readonly value: T;
} | {
    readonly ok: false;
    readonly error: RemoteFailureLike;
};
/** 平台 `workspaceFiles` 命名空间的结构子集(SessionId 按普通字符串传递)。 */
export interface WorkspaceFilesFace {
    list(sessionId: string, path: string, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceDirectoryListing>>;
    read(sessionId: string, path: string, range: {
        offset?: number;
        limit?: number;
    }, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileText>>;
    stat(sessionId: string, path: string, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileStat>>;
    search(sessionId: string, request: WorkspaceFileSearchRequest, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileSearchResult>>;
    changes(sessionId: string, path: string, signal?: AbortSignal): AsyncIterable<WorkspaceFileWatchFrame>;
}
/** 一行目录条目(与面板内 `WsEntry` 字段一致,可直接赋值)。 */
export interface PlatformEntry {
    name: string;
    type: 'directory' | 'file';
    path: string;
    rel: string;
    size: number | null;
}
/** 一页文本读的结果(面板 `PeekResult` 的结构子集)。 */
export interface PlatformPage {
    ok: true;
    binary: false;
    size: number | null;
    lineCount: number | null;
    startLine: number;
    content: string;
    hasMore: boolean;
}
/** 平台面不可用 / 调用失败时的统一失败值:码用于分支,信息用于展示。 */
export interface PlatformFailure {
    ok: false;
    /** Remote 失败码(`workspace-file/not-text` 等);本地异常时为 `error`。 */
    code: string;
    /** 供界面展示的可读信息。 */
    error: string;
}
/** 「不是可解码 UTF-8 文本」的失败码:面板据此按二进制处理。 */
export declare const NOT_TEXT_CODE = "workspace-file/not-text";
/** 注册/注销平台面(`ctx.remote.workspaceFiles`);null 表示回退旧路由。 */
export declare function setWorkspaceFilesFace(value: WorkspaceFilesFace | null): void;
/** 当前平台面;null 表示宿主没有官方工作区文件服务。 */
export declare function workspaceFilesFace(): WorkspaceFilesFace | null;
/** 规范化工作区根:去掉尾部分隔符,保留根自身。 */
export declare function normalizeRoot(root: string): string;
/** 拼接相对路径:`''` 根下的子项就是名字本身。 */
export declare function childRel(dirRel: string, name: string): string;
/** 判断绝对路径是否位于根目录内(含根自身);用于决定能否交给平台面。 */
export declare function isInsideRoot(root: string, absPath: string): boolean;
/** 面板的目录排序:目录在前,再按名字的自然顺序(与 Host 旧通道一致)。 */
export declare function compareEntries(a: Pick<PlatformEntry, 'name' | 'type'>, b: Pick<PlatformEntry, 'name' | 'type'>): number;
/**
 * 把平台目录列举映射为面板条目。
 *
 * 平台的条目顺序是后端顺序、且不做噪声过滤(它只负责列目录),因此这里补上
 * 面板既有语义:去掉 `.DS_Store` 与调用方给出的忽略名单、目录优先排序。
 * @param listing - 平台返回的直接子项。
 * @param rootAbs - 面板当前根目录(用于拼绝对路径)。
 * @param ignore - 需要隐藏的目录名(对应面板「隐藏噪声目录」设置)。
 */
export declare function toPlatformEntries(listing: WorkspaceDirectoryListing, rootAbs: string, ignore?: readonly string[]): PlatformEntry[];
/** 把平台文本页映射为面板预览结果;`offset` 是 1 起算的行号。 */
export declare function pageOf(text: WorkspaceFileText): PlatformPage;
/** UTF-8 字节数(浏览器与 Node 都有 TextEncoder)。 */
export declare function utf8Bytes(text: string): number;
/**
 * 多页合并为整文件文本(用于「插入内容」与编辑模式)。
 * 预算按 UTF-8 字节计算;超过预算返回 null,调用方不得把部分内容当成全文。
 */
export declare function joinPages(pages: readonly WorkspaceFileText[], maxBytes: number): string | null;
/** 失败是否表示「内容不是可解码文本」,面板据此按二进制展示。 */
export declare function isNotTextCode(code: string): boolean;
/**
 * 失败是否应回退到旧 `/dsh-we/api/*` 通道。
 *
 * 只回退两类:
 * - 装配性失败(平台面不存在、不认识这个 Session、根目录不在会话工作区);
 * - 平台能力更窄的**非策略性**拒绝:例如 `read` 拒绝末端符号链接,而旧通道
 *   跟随链接(落地前有 `realpath` 包含性复核,不会读到工作区之外)。
 *
 * 权限、越界、非文本、体积等**策略性**拒绝一律不回退——否则等于绕过平台约束,
 * 而且整读路径会拿半份内容当全文。
 */
export declare function shouldFallbackToLegacy(code: string): boolean;
/**
 * 列一个目录。
 * @param path 绝对路径或工作区相对路径;平台面按 Session 工作区解析。
 */
export declare function remoteList(sessionId: string, root: string, rel: string, signal?: AbortSignal, ignore?: readonly string[]): Promise<{
    ok: true;
    entries: PlatformEntry[];
    truncated: boolean;
} | PlatformFailure>;
/** 读一页文本(`offset` 为面板内的 0 起算行偏移)。 */
export declare function remotePage(sessionId: string, absPath: string, offset: number, limit: number, signal?: AbortSignal): Promise<PlatformPage | PlatformFailure>;
/**
 * 读整个文件(逐页),受 `maxBytes` 预算约束。
 *
 * 失败必须带码返回,不能折叠成 null:调用方要靠码区分「平台面不可用 → 可以
 * 走旧通道」与「平台拒绝(超限/非文本/取消)→ 绝不能拿半份内容当全文」。
 * @returns 全文文本,或结构化失败。
 */
export declare function remoteWholeText(sessionId: string, absPath: string, maxBytes: number, signal?: AbortSignal): Promise<{
    ok: true;
    text: string;
} | PlatformFailure>;
/** 按名称/路径搜索工作区条目(平台面走 ripgrep,支持 .gitignore 与排除规则)。 */
export declare function remoteSearchNames(sessionId: string, query: string, options?: {
    excludedPaths?: readonly string[];
    includeHidden?: boolean;
    respectGitignore?: boolean;
}, signal?: AbortSignal): Promise<{
    ok: true;
    matches: Array<{
        path: string;
        type: 'directory' | 'file';
    }>;
    truncated: boolean;
} | PlatformFailure>;
/**
 * 观察一个目录(或文件)的变化。
 *
 * 一次 `changes()` 只覆盖一条连接代际:连接异常中断时迭代会抛出。这里在
 * signal 未中止时按 250ms / 1s / 3s 退避重连,最多 3 次;正常结束(通常是目标
 * 被删除)不再重连。全部失败后静默结束,调用方仍保留手动刷新能力。
 * @returns `ready` 到达后每次失效产出一个 `change`。
 */
export declare function remoteWatch(sessionId: string, absPath: string, signal: AbortSignal): AsyncGenerator<'ready' | 'change', void, void>;
