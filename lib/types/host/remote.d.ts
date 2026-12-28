import type { Context } from '@deepseek-ai/cordis';
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import { type ContentSearchResult } from './search';
/** 单次写入上限:超过即拒绝(原 `WRITE_MAX_BYTES`,防止一次调用把宿主内存/磁盘打满)。 */
export declare const WRITE_MAX_BYTES: number;
/** Remote 命名空间 / Cordis 服务键。 */
export declare const EXPLORER_NAMESPACE = "workspaceExplorer";
/** 本命名空间的失败码(与平台 `RemoteError` 的 details 映射合并声明)。 */
declare module '@deepseek-ai/dsh-typert-protocol' {
    interface RemoteErrorDetailsMap {
        /** 请求体字段缺失或类型不对(SRC 回退不校验业务类型,由方法自己兜底)。 */
        'workspace-explorer/bad-request': {
            readonly field?: string;
        };
        /** 根目录不在宿主允许的工作区范围内。 */
        'workspace-explorer/root-not-allowed': {
            readonly root?: string;
        };
        /** 相对路径含 `..` / `.` / 空段,或拼出的绝对路径越出根目录。 */
        'workspace-explorer/path-escapes-root': {
            readonly path?: string;
        };
        /** 写入目标本身是符号链接(拒绝写穿到链接指向的文件)。 */
        'workspace-explorer/symlink-target': {
            readonly path?: string;
        };
        /** 内容超过单次写入上限。 */
        'workspace-explorer/too-large': {
            readonly size: number;
            readonly limit: number;
        };
        /** 文件在打开后、保存前被外部改动。 */
        'workspace-explorer/file-changed': {
            readonly currentSize?: number;
            readonly currentVersion?: string;
        };
        /** 宿主没有可用的子进程服务,内容搜索不可用。 */
        'workspace-explorer/search-unavailable': {};
        /** 内容搜索无法启动或进程异常退出。 */
        'workspace-explorer/search-failed': {
            readonly reason?: string;
        };
        /** 原子写入失败(权限 / 磁盘等)。 */
        'workspace-explorer/write-failed': {
            readonly reason?: string;
        };
        /** 宿主没有挂载 `dsh-workspace-changes`,或该事件对应的摘要已随 Session 释放。 */
        'workspace-explorer/changes-unavailable': {
            readonly seq?: number;
        };
        /**
         * 非 owner 调用方携带 wire `sessionId` 访问会话作用域能力。
         *
         * 平台 `RemoteInvocation` 只暴露连接级 Peer 与 `principal`,不暴露调用方
         * 当前聊天 Session;因此非 owner 调用方无法被服务端绑定到其声称的会话,
         * 一律拒绝而不是信任入参(M12)。
         */
        'workspace-explorer/session-not-bound': {
            readonly sessionId?: string;
        };
    }
}
/** 写入请求(客户端 → Host)。 */
export interface WriteRequest {
    /** 面板当前根目录(绝对路径);必须是允许的工作区之一。 */
    root: string;
    /** 相对根目录的路径;不得含 `..` / `.` / 空段。 */
    rel: string;
    /** 完整的新内容。 */
    content: string;
    /** 打开文件时的大小:与磁盘不一致则拒绝保存。 */
    expectedSize?: number;
    /** 可选的新鲜度标记(本服务用 `size:mtime` 计算)。 */
    expectedVersion?: string;
    /** 当前 Session id:用于把该 Session 的 cwd 加入允许根目录。 */
    sessionId?: string;
}
/** 写入成功的结果。 */
export interface WriteResult {
    /** 写入后的字节数。 */
    size: number;
    /** 写入后的新鲜度标记(`<size>:<mtimeMs>`)。 */
    version: string;
    /** 落地后的绝对路径。 */
    path: string;
}
/** 内容搜索请求(客户端 → Host)。 */
export interface ContentSearchRequest {
    /** 面板当前根目录(绝对路径)。 */
    root: string;
    /** 查询串(大小写不敏感的子串);trim 后非空、≤ 200 字符。 */
    query: string;
    /** 额外跳过的目录名(面板「隐藏噪声目录」开关);最多 100 项、每项 ≤ 256 字符。 */
    ignore?: readonly string[];
    /** 单次最多返回的命中行;只能收紧,超过服务端上限会被钳到 `SEARCH_MAX_HITS`。 */
    maxHits?: number;
    /** 单次最多扫描的文件数;达到即终止 rg 并置 `truncated`,上限 `SEARCH_MAX_FILES`。 */
    maxFiles?: number;
    /** 跳过大于该字节数的文件;上限 `SEARCH_MAX_FILE_BYTES`。 */
    maxFileBytes?: number;
    /** 单文件最多返回的命中行;上限 `SEARCH_MAX_PER_FILE`。 */
    maxPerFile?: number;
    /** 当前 Session id:用于把该 Session 的 cwd 加入允许根目录。 */
    sessionId?: string;
}
/**
 * 宿主工作区注册表的结构子集(`ctx.workspaceRegistry`,DSH 0.4+)。
 *
 * 0.4 起 `Workspace.path` 不再存在:工作区拥有一个环境,默认环境的主目录才是
 * 它的目录,由 `environments.mainDirectory(workspace.defaultEnvironmentId)` 读出
 * (见升级指南 workspace-environment)。
 */
export interface WorkspaceRegistryLike {
    list(): ReadonlyArray<{
        readonly defaultEnvironmentId: string;
    }>;
    readonly environments: {
        mainDirectory(id: string): string;
    };
}
/** `workspaceChanges.summary()` 里的一行(结构子集,只保留客户端需要的字段)。 */
export interface WorkspaceChangedFileLike {
    readonly path: string;
    readonly display: string;
    readonly added: number;
    readonly deleted: number;
    readonly binary?: boolean;
    readonly oversized?: boolean;
}
/** `workspaceChanges.summary()` 的返回值(结构子集)。 */
export interface WorkspaceChangesSummaryLike {
    readonly turn: number;
    readonly files: readonly WorkspaceChangedFileLike[];
    readonly total: number;
    readonly added: number;
    readonly deleted: number;
}
/**
 * 平台 `@deepseek-ai/dsh-workspace-changes` 提供的 Host 服务(`ctx.workspaceChanges`)。
 *
 * 摘要与逐文件对比只在 Session 存活期间可读;本地没有该服务(组合未挂载)时
 * 面板的「本轮改动」分组保持隐藏。
 */
export interface WorkspaceChangesLike {
    summary(sessionId: string, seq: number): WorkspaceChangesSummaryLike | undefined;
}
/** 一条改动摘要请求(客户端 → Host)。 */
export interface ChangesSummaryRequest {
    /** 摘要所属 Session。 */
    sessionId: string;
    /** `workspace/changes` 事件的 seq(非负安全整数)。 */
    seq: number;
}
/** 改动摘要结果(只带客户端渲染需要的字段)。 */
export interface ChangesSummaryResult {
    turn: number;
    files: WorkspaceChangedFileLike[];
    total: number;
    added: number;
    deleted: number;
}
/** 沙箱策略的结构子集(`ctx.sandboxPolicy`):部署级 workspace 根。 */
export interface SandboxPolicyLike {
    readonly workspaceRoot: string;
}
/** 会话表的结构子集(`ctx.sessions`):取 Session 的 cwd。 */
export interface SessionsLike {
    get(id: string): {
        readonly header?: {
            readonly cwd?: string;
        };
    } | undefined;
}
/** 一次写入用到的宿主管线(测试可注入替身)。 */
export interface WriteHooks {
    /** 允许的根目录;`null` 表示宿主没有任何可信根目录 → 默认拒绝。 */
    roots: readonly string[] | null;
    /**
     * 测试接缝:在首次校验 / 冲突检测之后、原子写入之前的最终复核之前调用。
     *
     * 只有单元测试会传入它来把「父目录被换成符号链接」的竞态固定在这个窗口;
     * 它不是 Remote wire 字段,也不会从请求里读取。
     */
    beforeWrite?: (abs: string) => void | Promise<void>;
}
/** 把路径折叠成可与白名单比较的绝对路径(折叠 `..`/`.`/重复分隔符)。 */
export declare function resolveRootPath(root: string): string | null;
/** `resolved` 是否等于 `base` 或位于其下(两者都应已折叠)。 */
export declare function isUnderBase(base: string, resolved: string): boolean;
/**
 * 路径对比用的规范形式:Unicode NFC 归一化(避免同一名字的 NFD/NFC 两种写法
 * 在 macOS 上被当成两条不同路径),Windows 上再折叠大小写。
 *
 * @param path - 已由 `realpath` 解析过的真实路径。
 * @param caseInsensitive - 是否忽略大小写;默认 Windows 忽略、其它平台区分。
 */
export declare function canonicalPathForCompare(path: string, caseInsensitive?: boolean): string;
/**
 * 真实路径包含性判定(对比前先做 NFC / 平台大小写归一化)。
 *
 * @param base - 允许根的真实路径。
 * @param resolved - 目标(或请求根)的真实路径。
 * @param caseInsensitive - 是否忽略大小写;默认按平台。
 */
export declare function isUnderRealPath(base: string, resolved: string, caseInsensitive?: boolean): boolean;
/**
 * 请求的根目录是否落在允许列表之内。
 * @param roots - 允许的根目录;`null` 表示宿主无法给出可信根目录。
 * @returns 只有 `roots` 非空且 `root` 位于其中才为 true(默认拒绝)。
 */
export declare function isRootAllowed(roots: readonly string[] | null, root: string): boolean;
/**
 * 目标路径(真实路径)是否仍在根目录(真实路径)之内。
 *
 * 用于挡住符号链接逃逸:白名单只比较请求里的字符串根,`/ws/link -> /etc` 这种
 * 链接会把后续读写带到工作区之外,所以落地前再按 `realpath` 复核一次;
 * 目标尚不存在(新建文件)时用最近的已存在祖先判定。
 */
export declare function staysInsideRoot(rootAbs: string, targetAbs: string): Promise<boolean>;
/**
 * 命中的允许根 + 双方真实路径。只有真实路径复核也通过时才会返回。
 */
export interface AllowedRealRoot {
    /** 请求的根(词法规范化后)。 */
    readonly requested: string;
    /** 命中的允许根(词法规范化后)。 */
    readonly allowedRoot: string;
    /** 允许根的真实路径。 */
    readonly realRoot: string;
    /** 请求根的真实路径。 */
    readonly realRequested: string;
}
/**
 * 解析请求根命中的允许根,并用 **允许根的真实路径** 做二次包含性判定。
 *
 * 这是符号链接逃逸的修复点:旧实现只做词法白名单比较,然后在
 * `staysInsideRoot(请求 root, 目标)` 里以「请求 root 的真实路径」为锚点,
 * 于是 `registered/link -> /tmp/out` 这种请求根会因为 realRoot 与 realTarget
 * 都变成 `/tmp/out` 而被判为「在根内」。这里改成:
 * 1. 词法上仍要求请求根落在某个允许根之下;
 * 2. 对 **允许根** 与 **请求根** 都取 realpath;
 * 3. 请求根的真实路径必须仍落在允许根的真实路径之下(多重软链由 realpath 解析,
 *    NFC / Windows 大小写归一化后比较)。
 *
 * @param roots - 允许根目录;`null`/空列表默认拒绝。
 * @param root - 请求的根目录(绝对路径)。
 * @returns 命中信息;词法或真实路径任一不满足时返回 `null`。
 */
export declare function resolveAllowedRealRoot(roots: readonly string[] | null, root: string): Promise<AllowedRealRoot | null>;
/**
 * 目标(真实路径)是否仍在 **允许根的真实路径** 之内。
 *
 * 与 {@link staysInsideRoot} 的区别是锚点来自白名单根的真实路径,而不是请求
 * 根的真实路径——后者本身可能是指向工作区外的符号链接(M5)。
 *
 * @param realRoot - 允许根的 realpath 结果。
 * @param targetAbs - 待写入/搜索的目标绝对路径(可以尚不存在)。
 */
export declare function staysInsideRealRoot(realRoot: string, targetAbs: string): Promise<boolean>;
/** 拒绝符号链接目标(realpath 已解析,这里防「检查后被替换成链接」的竞态)。 */
export declare function isSymlinkTarget(targetAbs: string): Promise<boolean>;
/**
 * 绝对或相对路径是否含任一 `.git` 等价段(同时按 `/` 与 `\` 切分)。
 * @param path - 已解析或待解析的路径字符串。
 * @returns 命中 `.git` 段时为 true。
 */
export declare function hasGitSegment(path: string): boolean;
/** 最终写入前对父目录与目标的复核结果。 */
export type WriteTargetCheck = 'ok' | 'parent-escapes' | 'symlink-target' | 'protected-path';
/**
 * 原子写前的再复核:父目录的 realpath 与目标都必须仍落在允许根的真实路径内。
 *
 * 首次 `staysInsideRealRoot` / `isSymlinkTarget` 与 `writeFileAtomic` 之间存在
 * 一个可被并发替换父目录的窗口;在真正落盘前立刻重查:
 * - 目标当前是符号链接 → `symlink-target`(拒绝写穿 / 拒绝替换链接);
 * - 父目录(或尚不存在的父目录的最近已存在祖先)realpath 越界 → `parent-escapes`;
 * - 目标已存在时其 realpath 也必须仍在根内;
 * - 解析后的真实目标含 `.git` 段(例如工作区里 `alias -> .git` 的符号链接)
 *   → `protected-path`,堵住绕过词法 `.git` 检查的路径。
 *
 * 注意:Node 的 `fs` 没有 `openat`/目录 fd 绑定路径的便携 API,最终复核之后到
 * `writeFileAtomic` 的 `rename` 之间仍是理论上的极窄窗口;这层复核把「检查→写入」
 * 从一次校验收紧到紧邻落盘前的再校验,并把可稳定复现的替换窗口关掉。
 *
 * @param realRoot - 允许根的真实路径(锚点)。
 * @param targetAbs - 待写入的绝对路径。
 */
export declare function checkWriteTarget(realRoot: string, targetAbs: string): Promise<WriteTargetCheck>;
/**
 * 把「根目录 + 相对路径」解析为绝对路径,并校验 rel 不含危险段。
 * @returns 绝对路径或错误码(与旧实现一致)。
 */
export declare function resolveRel(root: string, rel: string): {
    abs: string;
} | {
    error: string;
};
/** 文件的新鲜度标记:大小 + mtime(不解析、只做相等比较)。 */
export declare function versionOf(info: {
    size: number;
    mtimeMs: number;
}): string;
/**
 * 校验一次写入请求的字段形状(SRC 回退不做类型校验,这里是唯一兜底)。
 *
 * 在碰文件系统之前拒绝:非对象请求、空/NUL/超长路径、非字符串内容、超 8MB
 * 内容、非法 `expectedSize`/`expectedVersion`/`sessionId`。失败都带
 * `workspace-explorer/bad-request`;体积超限沿用既有 `workspace-explorer/too-large`。
 *
 * @throws RemoteError(`workspace-explorer/bad-request` | `workspace-explorer/too-large`) 字段缺失、类型不对或超出上限。
 */
export declare function parseWriteRequest(raw: unknown): WriteRequest;
/**
 * 校验一次内容搜索请求的字段形状:非空查询(trim 后 ≤ 200 字符)、有界忽略
 * 目录名、可调上限(只能收紧到服务端上限)。未给出的上限保持默认值。
 *
 * @throws RemoteError(`workspace-explorer/bad-request`) 字段缺失、类型不对或超出上限。
 */
export declare function parseContentSearchRequest(raw: unknown): ContentSearchRequest;
/**
 * 校验一次改动摘要请求:Session id 非空、seq 是非负安全整数。
 *
 * @throws RemoteError(`workspace-explorer/bad-request`) 字段缺失或类型不对。
 */
export declare function parseChangesSummaryRequest(raw: unknown): ChangesSummaryRequest;
/** 单次摘要最多返回的文件行数(与平台 `maxFiles` 默认值对齐)。 */
export declare const CHANGES_MAX_FILES = 500;
/**
 * 把 Host 摘要裁剪成客户端需要的字段(逐项校验,跳过畸形行,行数有界)。
 *
 * 摘要本身来自可信的 Host 服务,但跨 Remote 传输后的形状仍按“只信自己校验
 * 过的数据”处理:非字符串路径、非数字行数都不会流到界面里。
 */
export declare function sanitizeChangesSummary(summary: WorkspaceChangesSummaryLike | undefined, maxFiles?: number): ChangesSummaryResult | null;
/**
 * 写入一个工作区文件(纯函数,便于单元测试)。
 *
 * 顺序:根白名单 → `resolveRel` → realpath 包含性 → 符号链接目标 → 体积上限
 * → 冲突检测 → 原子替换。任何一步失败都抛 `RemoteError`,不落半份内容。
 *
 * @param request - 已通过 {@link parseWriteRequest} 的请求。
 * @param hooks - 允许根目录。
 * @returns 写入后的大小、版本与绝对路径。
 */
export declare function writeWorkspaceFile(request: WriteRequest, hooks: WriteHooks): Promise<WriteResult>;
/**
 * `workspaceExplorer` Remote 服务。
 *
 * 继承平台的 `TypertRemoteService` 并用 `@Remote` 标记公开方法:网关的 SRC
 * 反射回退据此发现 endpoint(`typertRemote` 绑定 + 原型上的方法标记),
 * 无需构建期生成产物。方法参数必须是简单标识符(SRC 的限制),因此对外形状是
 * `write(request, signal)` / `contentSearch(request, signal)`,wire 字段名 `request`。
 */
export declare class WorkspaceExplorerService extends TypertRemoteService {
    private readonly services;
    /**
     * @param ctx - 插件入口的 Cordis Context。
     */
    constructor(ctx: Context);
    /**
     * 本次调用允许的根目录:登记工作区 ∪ 部署 workspace 根 ∪ Session cwd。
     * @returns 允许的根目录;一个都取不到时返回 `null`(默认拒绝写入)。
     */
    private explorerRoots;
    /**
     * 非 owner 调用方不得用 wire `sessionId` 扩大根白名单或读取会话摘要。
     *
     * 平台 `RemoteInvocation`(见 `@deepseek-ai/dsh-typert-protocol`)只给出连接级
     * `peer` 与 `principal`,没有「调用方当前聊天 Session」字段;`peer` 按已认证的
     * 浏览器/配对设备建立,同一个 Peer 可以浏览多个 Session。因此服务端无法把
     * wire `sessionId` 与调用方绑定:owner 调用方以 owner 身份本来就可访问其全部
     * Session(残余风险见 README「Security notes」);非 owner 调用方一律 fail-closed。
     *
     * @param invocation - 当前 Remote 调用(`this.ctx.invocation`);非 Remote 调用为 undefined。
     * @param sessionId - 请求携带的 Session id。
     * @throws RemoteError(`workspace-explorer/session-not-bound`) 非 owner 且携带了 sessionId。
     */
    private assertSessionCaller;
    /**
     * 保存一个工作区文本文件。
     * @param request - 根目录、相对路径、完整内容与可选的冲突检测字段。
     * @param signal - 调用方的取消信号(写入开始后由原子替换自行完成)。
     * @returns 写入后的大小、版本与绝对路径。
     */
    write(request: WriteRequest, signal: AbortSignal): Promise<WriteResult>;
    /**
     * 在工作区内做内容搜索(平台打包 ripgrep)。
     * @param request - 根目录、查询串与额外忽略目录。
     * @param signal - 取消信号:直接终止 ripgrep 子进程。
     * @returns 命中、扫描文件数与截断标记。
     */
    contentSearch(request: ContentSearchRequest, signal: AbortSignal): Promise<ContentSearchResult>;
    /**
     * 读取一条 `workspace/changes` 事件对应的本轮改动摘要。
     *
     * Host 侧摘要由平台 `workspaceChanges` 服务在 Session 存活期间提供;没有该
     * 服务(组合未挂载 `dsh-workspace-changes`)或事件已被释放时抛
     * `workspace-explorer/changes-unavailable`——客户端把「本轮改动」分组按空
     * 处理并隐藏,不当作错误展示。
     *
     * @param request - Session id 与该事件的 seq。
     * @param signal - 取消信号(纯内存读,通常立即完成)。
     * @returns 裁剪后的摘要:turn、逐文件路径/展示名/行数与总计。
     */
    changesSummary(request: ChangesSummaryRequest, signal: AbortSignal): Promise<ChangesSummaryResult>;
}
