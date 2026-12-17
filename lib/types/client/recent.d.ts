/** localStorage 键前缀(带版本,方便以后迁移);真实键 = 前缀 + sessionId。 */
export declare const RECENT_KEY_PREFIX = "dsh.workspace-explorer.recent.v1.";
/** 最多记住的最近文件数(超过后淘汰最旧的)。 */
export declare const RECENT_MAX = 8;
/** 一条可展示的最近文件:绝对路径、相对当前根的路径与显示名。 */
export interface RecentEntry {
    readonly path: string;
    readonly rel: string;
    readonly name: string;
}
/** 可注入的存储面(localStorage 的同步子集,便于纯函数单测)。 */
export interface RecentStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem?(key: string): void;
}
/** 该 Session 的最近文件存储键。 */
export declare function recentFilesKey(sessionId: string): string;
/**
 * 把任意值收紧为合法最近文件列表:绝对路径、去重、保序、封顶 {@link RECENT_MAX}。
 * @param raw - 来自存储或调用方的未知值。
 * @returns 合法列表(永不抛错;非数组时为 `[]`)。
 */
export declare function normalizeRecentPaths(raw: unknown): string[];
/**
 * 记录一次打开/插入:最新在前,重复的提到最前,超出上限淘汰最旧。
 * @param paths - 现有列表(可为任意脏值,内部先规范化)。
 * @param absPath - 新记录的绝对路径;非法时原样返回规范化后的旧列表。
 * @returns 新列表(不修改入参)。
 */
export declare function recordRecentPath(paths: readonly string[], absPath: string): string[];
/**
 * 把持久化的绝对路径映射为当前根下的可展示条目。
 * 不在根内的条目被过滤(切到别的工作区后不展示该根的「最近打开」);
 * 根自身与非法路径跳过。
 * @param root - 面板当前根目录;未知传 null。
 * @param paths - 最近文件绝对路径列表。
 */
export declare function recentEntries(root: string | null, paths: readonly string[]): RecentEntry[];
/**
 * 读取该 Session 的最近文件。
 * @returns 合法路径列表;没有、损坏或不可读时为 `[]`。
 */
export declare function loadRecentFiles(sessionId: string | undefined, storage?: RecentStorage | null): string[];
/**
 * 保存该 Session 的最近文件(整体覆盖,写入前先规范化)。
 * @returns 是否写入成功;存储不可用或抛错时为 false(不影响面板继续工作)。
 */
export declare function saveRecentFiles(sessionId: string | undefined, paths: readonly string[], storage?: RecentStorage | null): boolean;
