import type { SubprocessHandle, SubprocessRuntime } from '@deepseek-ai/dsh-subprocess';
import { spawnRipgrep } from '@deepseek-ai/dsh-util-ripgrep';
/** 内容搜索命中(片段窗口内的行文本;start/end 为匹配区间,相对 text)。 */
export interface SearchHit {
    rel: string;
    name: string;
    line: number;
    text: string;
    start: number;
    end: number;
}
/** 内容搜索结果(与 0.13 的 `/dsh-we/api/search` 响应形状一致)。 */
export interface ContentSearchResult {
    ok: boolean;
    error?: string;
    hits: SearchHit[];
    scanned: number;
    truncated: boolean;
}
/** 内容搜索可调上限(测试用;生产走默认常量)。 */
export interface SearchOptions {
    maxHits?: number;
    maxFiles?: number;
    maxFileBytes?: number;
    maxPerFile?: number;
    timeoutMs?: number;
    /** 额外跳过的目录名(面板「隐藏噪声目录」开关);总是跳过的名单见 SEARCH_ALWAYS_IGNORED。 */
    ignore?: readonly string[];
}
/** 一次搜索的输入。 */
export interface ContentSearchRequest {
    root: string;
    query: string;
    ignore?: readonly string[];
}
/**
 * 命中上限(超出置 truncated,并终止子进程)。
 * 导出给 Remote 入参校验做上限收窄(请求只能收紧,不能放宽)。
 */
export declare const SEARCH_MAX_HITS = 100;
/** 单次最多扫描的文件数(达到上限即终止 rg,置 truncated)。 */
export declare const SEARCH_MAX_FILES = 4000;
/** 跳过大于 1MB 的文件。 */
export declare const SEARCH_MAX_FILE_BYTES: number;
/** 单文件最多返回命中行。 */
export declare const SEARCH_MAX_PER_FILE = 3;
/**
 * 内容搜索永远跳过的目录名。
 *
 * 与目录树/旧搜索一致:即使用户在树里关闭了噪声过滤,也不爬 `node_modules` 等。
 * 注意这里刻意**不**尊重 `.gitignore`:旧搜索是「遍历全部文件」的语义,改成
 * `--no-ignore` 才能保持命中集合不变;平台按名搜索(workspaceFiles.search)各自
 * 尊重 ignore,两者互不影响。
 */
export declare const SEARCH_ALWAYS_IGNORED: readonly string[];
/** 上限缺省值。 */
export interface ResolvedSearchLimits {
    maxHits: number;
    maxFiles: number;
    maxFileBytes: number;
    maxPerFile: number;
    timeoutMs: number;
}
/** 把可调上限折叠成一次搜索的确定值(每一项至少为 1)。 */
export declare function resolveSearchLimits(options?: SearchOptions): ResolvedSearchLimits;
/** 把目录名转成 rg 的字面量 glob 排除项(不解释用户名字里的元字符)。 */
export declare function exclusionGlob(name: string): string;
/**
 * 构造一次搜索的 rg 参数(不含可执行文件:util 会补上 packaged rg 与 `--no-config`)。
 * @param query - 非空查询串(调用方已 trim)。
 * @param options - 上限与额外忽略目录。
 * @returns rg 参数数组;`-e` 之后是查询,避免以 `-` 开头的查询被当作开关。
 */
export declare function buildSearchArgv(query: string, options?: SearchOptions): string[];
/** 从一行 rg --json 输出中取出匹配行;非 match 记录返回 null。 */
export declare function parseRgMatchLine(record: string): {
    rel: string;
    line: number;
    text: string;
} | null;
/**
 * 从一行 rg --json 输出中取出 begin 记录的文件路径;非 begin 记录返回 null。
 *
 * `--json` 对每个被搜索的文件都发一条 begin(包括零命中的文件),所以它是
 * 「已扫描文件数」的流式计数器:达到 `maxFiles` 时据此终止 rg。
 */
export declare function parseRgBeginLine(record: string): string | null;
/** 从 rg --json 的 summary 记录里取 stats(结构子集)。 */
export declare function parseRgSummaryLine(record: string): {
    scanned: number;
} | null;
/** 命中行片段窗口:与 0.13 的实现逐字一致(前 40 / 后 80,总长 400)。 */
export declare function snippetFor(line: string, needle: string): {
    text: string;
    start: number;
    end: number;
} | null;
/** 启动一次 ripgrep 的可注入接缝(生产用 util 的 spawnRipgrep;测试用替身)。 */
export type RipgrepLauncher = (subprocess: Pick<SubprocessRuntime, 'spawn'>, spec: Parameters<typeof spawnRipgrep>[1]) => Promise<SubprocessHandle>;
/**
 * 在工作区内做内容搜索。
 *
 * @param subprocess - 宿主子进程服务(平台 `ctx.subprocess`)。
 * @param root - 已校验的绝对工作区根目录。
 * @param request - 查询与额外忽略目录。
 * @param options - 上限(测试可调)。
 * @param signal - 调用方取消信号。
 * @param launcher - 可注入的 rg 启动器(默认 `spawnRipgrep`)。
 */
export declare function searchContent(subprocess: Pick<SubprocessRuntime, 'spawn'>, root: string, request: ContentSearchRequest, options?: SearchOptions, signal?: AbortSignal, launcher?: RipgrepLauncher): Promise<ContentSearchResult>;
