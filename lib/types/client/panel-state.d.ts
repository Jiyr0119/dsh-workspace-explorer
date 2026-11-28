/**
 * dsh-workspace-explorer — 面板 UI 状态持久化
 *
 * 原生 tab 会随会话切换、侧栏折叠、页面刷新而重新挂载;不持久化的话用户每次
 * 回来都丢掉「上次看到哪、展开了哪些目录、在搜什么」。这里按 Session 存一份
 * 最小快照(localStorage),读写都做严格校验:外部篡改或旧版本残留一律丢弃,
 * 绝不把坏数据喂给面板。
 *
 * 纯函数 + 可注入 storage,便于在 node 环境单测。
 */
/** 面板 tab 页。 */
export type PanelTab = 'files' | 'settings';
/** 一份面板 UI 状态快照。 */
export interface PanelStateSnapshot {
    /** 上次浏览的工作区根目录;null 表示跟随会话 cwd。 */
    root: string | null;
    /** 已展开的相对路径(相对 root)。 */
    expanded: string[];
    /** 搜索框内容。 */
    filter: string;
    /** 上次停留的 tab 页。 */
    tab: PanelTab;
}
/** 快照键前缀(带版本,方便以后迁移)。 */
export declare const PANEL_STATE_KEY_PREFIX = "dsh.workspace-explorer.v1.";
/** 该 Session 的快照键。 */
export declare function panelStateKey(sessionId: string): string;
/**
 * 校验持久化的根目录:只接受 `null`(跟随会话 cwd)或**绝对路径**。
 * 相对路径/空串/怪值一律视为脏数据(否则被篡改的键会把面板指向任意目录)。
 * @returns 规范化后的值;非法时为 undefined。
 */
export declare function normalizeStoredRoot(value: unknown): string | null | undefined;
/** 判断一个相对路径是否可以安全恢复(不接受空段、`.`、`..` 与绝对路径)。 */
export declare function isRestorableRel(value: unknown): value is string;
/**
 * 把任意值收紧为合法快照。
 * @param raw - 来自存储的未知值。
 * @returns 合法快照,或 null(整体不可用时调用方应忽略)。
 */
export declare function parsePanelState(raw: unknown): PanelStateSnapshot | null;
/** 可注入的存储面(localStorage 的同步子集)。 */
export interface PanelStateStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem?(key: string): void;
}
/**
 * 读取该 Session 的面板状态。
 * @returns 合法快照;没有、损坏或不可读时为 null。
 */
export declare function loadPanelState(sessionId: string | undefined, storage?: PanelStateStorage | null): PanelStateSnapshot | null;
/**
 * 保存该 Session 的面板状态(整体覆盖)。
 * @returns 是否写入成功;存储不可用或抛错时为 false(不影响面板继续工作)。
 */
export declare function savePanelState(sessionId: string | undefined, state: PanelStateSnapshot, storage?: PanelStateStorage | null): boolean;
