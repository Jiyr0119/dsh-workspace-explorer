/** Session 事件窗口里的一条 `workspace/changes` 事件(结构子集)。 */
export interface ChangesEventLike {
    readonly type: string;
    readonly seq?: number;
    readonly data?: unknown;
}
/** 事件窗口条目(结构子集;`transient` 是客户端实时帧,不含持久事件)。 */
export interface SessionEventEntryLike {
    readonly type: string;
    readonly event?: ChangesEventLike;
}
/** 找到的事件公告:事件 seq 与它总结的 turn。 */
export interface ChangesAnnouncement {
    readonly seq: number;
    readonly turn: number;
}
/** Host 摘要里的一行改动(与 `WorkspaceChangedFile` 同形的结构子集)。 */
export interface ChangedFileLike {
    /** Host 的持久路径;防御性:远程边界之外的数据可能缺失。 */
    readonly path?: string;
    readonly display?: string;
    readonly added?: number;
    readonly deleted?: number;
    readonly binary?: boolean;
    readonly oversized?: boolean;
}
/** Host 摘要(结构子集)。 */
export interface ChangesSummaryLike {
    readonly turn: number;
    readonly files: readonly ChangedFileLike[];
    readonly total?: number;
    readonly added?: number;
    readonly deleted?: number;
}
/** 一条面板行:文件路径、相对路径、显示名与行数。 */
export interface ChangedRow {
    /** 行 key(摘要内唯一)。 */
    readonly key: string;
    /** 绝对路径(相对路径按面板根解析;根未知时保留原样)。 */
    readonly path: string;
    /** 相对面板根的路径;目标不在根内时为 display 或绝对路径。 */
    readonly rel: string;
    /** 行上显示的名字。 */
    readonly name: string;
    /** Host 给出的展示路径(可能带 `../` / `~`)。 */
    readonly display: string;
    readonly added: number;
    readonly deleted: number;
    readonly binary: boolean;
    readonly oversized: boolean;
}
/** 读取事件窗口里最近一条 `workspace/changes`;没有则 null。 */
export declare function latestChangesAnnouncement(entries: readonly SessionEventEntryLike[]): ChangesAnnouncement | null;
/**
 * 把 Host 摘要映射成面板行。
 *
 * `path` 是相对工作区(在根内)或绝对路径(Host 明确说"inside it relative,
 * elsewhere absolute");显示名取 basename,`rel` 优先用相对根路径,便于
 * 复用面板既有的插入/选择语义。非法条目(空路径/非字符串)直接跳过。
 *
 * @param summary - Remote 返回的摘要,或 null。
 * @param root - 面板当前根目录;未知传 null。
 * @param limit - 最多输出的行数(默认 500,与 Host `maxFiles` 对齐)。
 */
export declare function changedRows(summary: ChangesSummaryLike | null | undefined, root: string | null, limit?: number): ChangedRow[];
