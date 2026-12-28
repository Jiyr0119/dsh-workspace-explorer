/**
 * dsh-workspace-explorer — 平台工作区文件服务的客户端工作面
 *
 * DSH 0.2.2 起,宿主提供官方 Remote 命名空间 `workspaceFiles`(见
 * `@deepseek-ai/dsh-api-workspace-files`):以 **Session 身份** 寻址工作区,
 * 根目录由宿主按会话工作区解析,客户端无法指定任意绝对路径根;
 * 同时支持分页读、二进制读、按名/路径搜索,以及目录/文件变化流。
 * 0.4 起六个 RPC 的第二个参数固定为 `WorkspaceLocation`(`{ path, hostId? }`):
 * 本机省略 `hostId`,远程执行主机由 Session 绑定的 `workingDirectoryHost` 决定并随
 * 每次调用发送;`path` 必须是目标主机上的绝对路径。
 *
 * 本模块把它包成面板需要的最小面:
 * - 只做结构适配,不 import 任何运行时模块(类型全部 `import type`,构建期擦除);
 * - 所有调用都不抛错:失败以 `{ ok: false, error }` 返回,调用方按失败展示;
 * - 纯映射函数(`childRel` / `toPlatformEntries` / `joinPages`)
 *   单独导出,便于单元测试。
 *
 * 0.14 起写入(``write``)与内容搜索(``contentSearch``)也走 Remote:它们是
 * 本插件自己贡献的 ``workspaceExplorer`` 命名空间,由本模块挂载并调用。
 * 平台面**不可用**(旧版 DSH / 组合未挂载对应服务)时不再有任何自建 HTTP
 * 回退通道,调用方按失败展示。
 *
 * @module @deepseek-ai/dsh-workspace-explorer/client/platform
 */
import type { WorkspaceByteReadOptions, WorkspaceDirectoryListing, WorkspaceFileBytes, WorkspaceFileRange, WorkspaceFileSearchRequest, WorkspaceFileSearchResult, WorkspaceFileStat, WorkspaceFileText, WorkspaceFileWatchFrame, WorkspaceLocation } from '@deepseek-ai/dsh-api-workspace-files/types';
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
/**
 * 一次平台 `workspaceFiles` 调用要寻址的 Session 与可选执行主机。
 *
 * DSH 0.4 起六个 RPC 都接收 `(sessionId, location: { path, hostId? }, ...)`:
 * 本机 Session 省略 `hostId`;远程执行主机必须带上从 Session 绑定读到的
 * `workingDirectoryHost.id`,否则 Host 会把请求当成对本地主机的访问而拒绝。
 */
export interface WorkspaceTarget {
    readonly sessionId: string;
    /** 非本机执行主机标识;本机 Session 省略。 */
    readonly hostId?: string;
}
/**
 * 把绝对路径与可选执行主机编码成平台的 `WorkspaceLocation`。
 * @param path - 绝对路径(平台要求);`readBytes` 的 `baseFile` 场景除外,本插件始终传绝对路径。
 * @param hostId - 非本机执行主机标识;省略/空串表示本机。
 */
export declare function locationFor(path: string, hostId?: string): WorkspaceLocation;
/** 平台 `workspaceFiles` 命名空间的结构子集(SessionId 按普通字符串传递)。 */
export interface WorkspaceFilesFace {
    list(sessionId: string, location: WorkspaceLocation, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceDirectoryListing>>;
    read(sessionId: string, location: WorkspaceLocation, range: WorkspaceFileRange, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileText>>;
    /**
     * 二进制读(0.2.2 生成产物里的 `readBytes`):拖拽真附件时取原始字节。
     * 旧组合可能没有该方法,调用方必须 feature-detect。
     */
    readBytes?(sessionId: string, location: WorkspaceLocation, options: WorkspaceByteReadOptions, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileBytes>>;
    stat(sessionId: string, location: WorkspaceLocation, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileStat>>;
    search(sessionId: string, location: WorkspaceLocation, request: WorkspaceFileSearchRequest, signal?: AbortSignal): Promise<RemoteResultLike<WorkspaceFileSearchResult>>;
    changes(sessionId: string, location: WorkspaceLocation, signal?: AbortSignal): AsyncIterable<WorkspaceFileWatchFrame>;
}
/** 一次二进制读的结果(面板侧结构子集)。 */
export interface PlatformBytes {
    ok: true;
    /** 原始字节(平台可能按页返回;调用方按 `eof` 判定完整性)。 */
    data: Uint8Array;
    /** 完整文件的大小(平台报告时)。 */
    size: number | null;
    /** 真实绝对路径(符号链接已解析)。 */
    absolutePath: string | null;
    /** 是否已读到文件末尾。 */
    eof: boolean;
}
/** 一行目录条目(与面板内 `WsEntry` 字段一致,可直接赋值)。 */
export interface PlatformEntry {
    name: string;
    type: 'directory' | 'file';
    path: string;
    rel: string;
    size: number | null;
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
/** 注册/注销平台面(`ctx.remote.workspaceFiles`);null 表示平台面不可用。 */
export declare function setWorkspaceFilesFace(value: WorkspaceFilesFace | null): void;
/** 当前平台面;null 表示宿主没有官方工作区文件服务。 */
export declare function workspaceFilesFace(): WorkspaceFilesFace | null;
/**
 * 规范化工作区根:去掉尾部分隔符,保留根自身。
 * 文件系统根 `/` 必须保留,否则 `root === '/'` 会被折叠成空串,最近分组与
 * 平台路径拼接整体失效(D6)。
 */
export declare function normalizeRoot(root: string): string;
/**
 * 拼接「根 + 相对路径」:文件系统根 `/` 与空根都不会产生重复分隔符。
 * @param root - 绝对根目录(调用方已做过 `normalizeRoot`,或传原始路径)。
 * @param rel - 根内相对路径;空串表示根自身。
 */
export declare function joinAbsolute(root: string, rel: string): string;
/** 拼接相对路径:`''` 根下的子项就是名字本身。 */
export declare function childRel(dirRel: string, name: string): string;
/** 判断绝对路径是否位于根目录内(含根自身);用于决定能否交给平台面。 */
export declare function isInsideRoot(root: string, absPath: string): boolean;
/** 面板的目录排序:目录在前,再按名字的自然顺序。 */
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
 * 列一个目录。
 * @param target - Session 与可选执行主机。
 * @param root - 面板当前根目录(绝对路径)。
 * @param rel - 根内相对路径;空串表示根自身。
 */
export declare function remoteList(target: WorkspaceTarget, root: string, rel: string, signal?: AbortSignal, ignore?: readonly string[]): Promise<{
    ok: true;
    entries: PlatformEntry[];
    truncated: boolean;
} | PlatformFailure>;
/** 整文件文本读的客户端成功值。 */
export interface WholeTextResult {
    ok: true;
    /** 全文文本(页与页之间用 `\n` 连接;文件本身以换行结尾时保留这个终止符)。 */
    text: string;
    /** 平台新鲜度标记(同一文件所有页必须一致;空串表示平台未提供)。 */
    version: string;
    /** 完整文件字节数(平台报告时);`null` 表示未知。 */
    size: number | null;
}
/** 跨页读时文件版本发生变化(读到的不是同一份内容)。 */
export declare const WHOLE_TEXT_CHANGED_CODE = "workspace-file/changed";
/**
 * 读整个文件(逐页),受 `maxBytes` 预算约束。
 *
 * 平台分页语义(DSH 0.2.2,`WorkspaceFileText`):`offset` 是 1 起算的行号,
 * `limit` 省略时由 Host 用配置的 `maxLines` 当页大小(请求更大的 `limit` 会被
 * 拒绝),`lines` 是本页行数、`eof` 表示本页是否包含最后一行。因此这里**不再
 * 传人为的 `limit`**,只按 `offset` 前进,并如实使用 `lines` / `eof` / `version`。
 *
 * 精确性:页的 `text` 只把行用 `\n` 连起来、**不带末尾终止符**,而 `bytes` 是
 * 完整文件大小。因此「全文 UTF-8 字节数比 `bytes` 少 1」恰好表示文件以换行
 * 结尾(CRLF 的 `\r` 属于行内容,不受影响);编辑保存必须还原这一字节,否则
 * 保存一次就会静默改掉文件末尾。大小信息缺失时保持平台返回的文本不变。
 *
 * 失败必须带码返回,不能折叠成 null:调用方要靠码区分「平台面不可用」与
 * 「平台拒绝(超限/非文本/取消)」——后者绝不能拿半份内容当全文。
 * @returns 全文文本 + 版本/大小,或结构化失败。
 */
export declare function remoteWholeText(target: WorkspaceTarget, absPath: string, maxBytes: number, signal?: AbortSignal): Promise<WholeTextResult | PlatformFailure>;
/**
 * 读一个文件的原始字节(拖拽真附件用)。
 *
 * 只读一次完整文件(平台按自身 `maxFileBytes` 上限拒绝超限);返回前要求
 * `eof` 为真,否则按超限处理——绝不把半份字节当附件。
 * 平台面不可用 / 该组合没有 `readBytes` 时返回 `no-remote`,调用方退回
 * `@引用` 文本(0.14 行为)。
 */
export declare function remoteReadBytes(target: WorkspaceTarget, absPath: string, maxBytes: number, signal?: AbortSignal): Promise<PlatformBytes | PlatformFailure>;
/** 按名称/路径搜索工作区条目(平台面走 ripgrep,支持 .gitignore 与排除规则)。 */
export declare function remoteSearchNames(target: WorkspaceTarget, root: string, query: string, options?: {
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
export declare function remoteWatch(target: WorkspaceTarget, absPath: string, signal: AbortSignal): AsyncGenerator<'ready' | 'change', void, void>;
/** 本插件贡献的 Remote 命名空间名(与 Host 侧 `EXPLORER_NAMESPACE` 一致)。 */
export declare const EXPLORER_NAMESPACE = "workspaceExplorer";
/** Host `write` 的请求形状。 */
export interface ExplorerWriteRequest {
    /** 面板当前根目录(绝对路径)。 */
    root: string;
    /** 相对根目录的路径。 */
    rel: string;
    /** 完整的新内容。 */
    content: string;
    /** 打开文件时的大小;与磁盘不一致时 Host 拒绝保存。 */
    expectedSize?: number;
    /** 打开文件时的平台新鲜度标记;与磁盘不一致时 Host 拒绝保存(优先于 expectedSize)。 */
    expectedVersion?: string;
    /** 当前 Session id:Host 用它把该 Session 的 cwd 加入允许根目录。 */
    sessionId?: string;
}
/** Host `write` 成功时返回的形状。 */
export interface ExplorerWriteResult {
    size: number;
    version: string;
    path: string;
}
/** Host `contentSearch` 的请求形状。 */
export interface ExplorerSearchRequest {
    root: string;
    query: string;
    /** 额外跳过的目录名(面板「隐藏噪声目录」)。 */
    ignore?: readonly string[];
    /** 当前 Session id。 */
    sessionId?: string;
}
/** 内容搜索命中(与 Host `SearchHit` 同形)。 */
export interface SearchHit {
    rel: string;
    name: string;
    line: number;
    text: string;
    start: number;
    end: number;
}
/** 内容搜索的 wire 结果(Remote value)。 */
export interface ExplorerContentSearchPayload {
    hits: SearchHit[];
    scanned: number;
    truncated: boolean;
}
/** 内容搜索结果(客户端成功值:多一个可判别字段)。 */
export interface ExplorerContentSearchResult extends ExplorerContentSearchPayload {
    ok: true;
}
/** `changesSummary` 的请求:Session id + `workspace/changes` 事件的 seq。 */
export interface ExplorerChangesRequest {
    sessionId: string;
    /** 事件 seq(正整数/零)。 */
    seq: number;
}
/** Host 侧 `workspaceChanges.summary()` 的一行(结构子集,只带客户端需要的字段)。 */
export interface ExplorerChangedFile {
    path: string;
    display: string;
    added: number;
    deleted: number;
    binary?: boolean;
    oversized?: boolean;
}
/** `changesSummary` 的 wire 结果(与 `WorkspaceChangesSummary` 的客户端子集同形)。 */
export interface ExplorerChangesPayload {
    turn: number;
    files: ExplorerChangedFile[];
    total: number;
    added: number;
    deleted: number;
}
/** `workspaceExplorer` 命名空间的结构子集(客户端 Remote 面)。 */
export interface ExplorerFace {
    write(request: ExplorerWriteRequest, signal?: AbortSignal): Promise<RemoteResultLike<ExplorerWriteResult>>;
    contentSearch(request: ExplorerSearchRequest, signal?: AbortSignal): Promise<RemoteResultLike<ExplorerContentSearchPayload>>;
    /** 可能缺失:旧 Host 组合没有这个方法,调用方按 no-remote 处理。 */
    changesSummary?(request: ExplorerChangesRequest, signal?: AbortSignal): Promise<RemoteResultLike<ExplorerChangesPayload>>;
}
/** 客户端挂载面:`ctx.remote` 上我们用到的最小形状。 */
export interface ExplorerRemoteLike {
    /** 挂载本包手写的 Host-for-Client contribution。 */
    $mount(contribution: ExplorerContribution): Promise<() => Promise<void>>;
    readonly workspaceExplorer?: ExplorerFace;
}
/** 一个严格 codec:与生成产物同形(`mode: 'strict'` + `typeSymbol` + `create()` factory)。 */
export interface StrictCodec<Value = unknown> {
    readonly mode: 'strict';
    readonly typeSymbol: string;
    readonly create: () => {
        parse(value: unknown): Value;
    };
    readonly description?: string;
}
/** 一个调用参数描述(SRC/生成产物描述符的结构子集)。 */
export interface ExplorerParameter {
    readonly name: string;
    readonly wire: string;
    readonly source: 'json';
    readonly codec: StrictCodec;
    readonly description?: string;
}
/** 一个 direct Remote 方法描述符。 */
export interface ExplorerDescriptor {
    readonly id: string;
    readonly service: string;
    readonly namespace: string;
    readonly method: string;
    readonly invocation: {
        readonly kind: 'direct';
    };
    readonly parameters: readonly ExplorerParameter[];
    readonly cancellation?: {
        readonly parameter: 'signal';
    };
    readonly result: StrictCodec;
    readonly description?: string;
}
/** 挂载到 `ctx.remote.$mount()` 的 contribution。 */
export interface ExplorerContribution {
    readonly package: string;
    readonly descriptors: readonly ExplorerDescriptor[];
}
/**
 * 本包手动维护的 Host-for-Client contribution。
 *
 * 为什么手写而不是生成:官方 `@deepseek-ai/dsh-typert-generator` 只支持 DSH
 * 单仓布局(`tsconfig.host.json` + `packages/`),本仓是独立包,无法运行它。
 * `$mount` 只要求描述符形状(每个输入 codec 必须是 `mode: 'strict'` 且带
 * `create()`),因此这里按生成产物的同一形状手写两个 direct 方法;Host 侧
 * 走网关的 SRC 反射回退,由业务方法自己校验参数(见 `host/remote.ts`)。
 */
export declare const EXPLORER_CONTRIBUTION: ExplorerContribution;
/** 注册/注销本插件的 `workspaceExplorer` 命名空间面(null = Remote 不可用)。 */
export declare function setExplorerFace(value: ExplorerFace | null): void;
/** 当前 `workspaceExplorer` 命名空间面;null 表示本组合里拿不到(旧版 DSH / 挂载失败)。 */
export declare function explorerHostFace(): ExplorerFace | null;
/**
 * 保存一个文件(经 `workspaceExplorer.write`)。
 * @returns 成功时给出新的大小与版本;失败带稳定错误码(`file-changed` 等)。
 */
export declare function remoteWrite(request: ExplorerWriteRequest, signal?: AbortSignal): Promise<{
    ok: true;
    size: number;
    version: string;
} | PlatformFailure>;
/**
 * 工作区内容搜索(经 `workspaceExplorer.contentSearch`)。
 * @returns 与 0.13 相同的结果形状,调用方无需区分通道。
 */
export declare function remoteContentSearch(request: ExplorerSearchRequest, signal?: AbortSignal): Promise<ExplorerContentSearchResult | PlatformFailure>;
/**
 * 读取一条 `workspace/changes` 事件对应的改动摘要(经 `workspaceExplorer.changesSummary`)。
 *
 * 摘要只在其 Session 存活期间可读(Host 侧 `workspaceChanges` 服务);组合里没有
 * `dsh-workspace-changes` 时方法返回 `changes-unavailable`,调用方把「本轮改动」
 * 分组视为空(按设计隐藏,而不是报错)。
 */
export declare function remoteChangesSummary(request: ExplorerChangesRequest, signal?: AbortSignal): Promise<{
    ok: true;
    summary: ExplorerChangesPayload;
} | PlatformFailure>;
/**
 * 一次拖拽准备的来源(结构子集)。
 *
 * 平台从 `@deepseek-ai/dsh-client-ui-primitives` 导出完整类型;本插件按结构
 * 使用,避免把平台包变成运行时 import(客户端 bundle purity 只允许平台单例)。
 */
export interface FileDragSource {
    readonly kind: 'blob' | 'url';
    readonly blob?: Blob;
    readonly url?: string;
    /** 导出文件名(必须带扩展名,平台据此决定 MIME/后缀)。 */
    readonly name: string;
    readonly mediaType: string;
}
/** `prepare()` 返回的同步启动/释放句柄(结构子集)。 */
export interface PreparedFileDrag {
    /**
     * 在 `dragstart` 里同步写入 dataTransfer(平台负责 token 与 `DownloadURL`)。
     * @param transfer - 当前拖拽的 DataTransfer。
     * @param source - 拖拽源元素(平台在它上面挂 dragend 清理)。
     * @returns 是否已开始(未准备好的拖拽返回 false)。
     */
    start(transfer: DataTransfer, source: HTMLElement): boolean;
    /** 释放本次准备(未 start 的也会被回收)。 */
    release(): void;
}
/** `ctx.fileDrag` 的结构子集。 */
export interface FileDragFace {
    readonly actions: {
        prepare(source: FileDragSource, signal: AbortSignal): Promise<PreparedFileDrag>;
        reportFailure(): void;
    };
    readonly read: (transfer: DataTransfer) => File | undefined;
}
/** 注册/注销 `fileDrag` 服务面(null = 组合未挂载附件通道)。 */
export declare function setFileDragFace(value: FileDragFace | null): void;
/** 当前 `fileDrag` 面;null 表示拖拽只能退化为 `@引用` 文本(0.14 行为)。 */
export declare function currentFileDragFace(): FileDragFace | null;
