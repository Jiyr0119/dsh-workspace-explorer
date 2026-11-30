/**
 * dsh-workspace-explorer — 行级 diff(纯函数,无 IO / 无 React)
 *
 * 保存编辑后要回答两个问题:改了多少行(+N −M),以及具体改了哪几行
 * (unified diff 预览)。两者共用**同一份**最短编辑脚本:本模块先算出
 * 行操作序列,再由 {@link countLineChanges} 计数、由 {@link unifiedDiff}
 * 加上下文与 hunk 头渲染成可显示的行。不引入任何 diff 依赖。
 *
 * 算法:先剪掉公共前缀/后缀(真实编辑通常只占文件一小段),中间的
 * 不同部分用 LCS 动态规划求最短编辑脚本;若中间部分超过单元格预算
 * (`MAX_DP_CELLS`,防止 4MB 文件把内存打满),退化为「整段删除 + 整段新增」,
 * 仍然是合法 diff,只是不再是严格最短。
 *
 * 行切分约定(与常见编辑器一致):
 * - `\r\n` 与裸 `\r` 都视为换行,不把行尾回车算进行内容;
 * - 末尾换行**不**多算一行(`"a\n"` 与 `"a"` 都是 1 行,改动 0 行);
 * - 空文本是 0 行;`"\n"` 是 1 个空行。
 *
 * @module @deepseek-ai/dsh-workspace-explorer/client/diff
 */
/** 一行 unified diff 的种类:` ` 上下文、`+` 新增、`-` 删除、`@` hunk 头。 */
export type DiffLineKind = ' ' | '+' | '-' | '@';
/** 渲染用的一行(unified diff 形状)。 */
export interface DiffLine {
    readonly kind: DiffLineKind;
    /** 行内容(不含行尾换行;hunk 头就是 `@@ -a,b +c,d @@` 文本)。 */
    readonly text: string;
    /** 旧文件行号(1 起);新增行与 hunk 头为 null。 */
    readonly oldLine: number | null;
    /** 新文件行号(1 起);删除行与 hunk 头为 null。 */
    readonly newLine: number | null;
}
/** 增删行数。 */
export interface DiffCounts {
    readonly added: number;
    readonly deleted: number;
}
/** unified diff 的渲染结果(含截断信息)。 */
export interface UnifiedDiff extends DiffCounts {
    /** 可直接渲染的行(hunk 头 + 上下文 + 标记行)。 */
    readonly lines: readonly DiffLine[];
    /** 完整 diff 的行数(hunk 头也计入)。 */
    readonly totalLines: number;
    /** 被 `maxLines` 截掉、没有输出的行数。 */
    readonly omitted: number;
    /** 是否有行被截断(`omitted > 0` 的便捷判断)。 */
    readonly truncated: boolean;
}
/** unified diff 选项。 */
export interface UnifiedDiffOptions {
    /** 每个 hunk 两侧保留的上下文行数(默认 3)。 */
    readonly context?: number;
    /** 最多渲染多少行(默认 200);超出的行计入 {@link UnifiedDiff.omitted}。 */
    readonly maxLines?: number;
}
/** 默认上下文行数(与 `git diff -U3` 一致)。 */
export declare const DIFF_CONTEXT = 3;
/** 默认渲染上限:面板里一次最多画多少行 diff(超出显示「还有 N 行」)。 */
export declare const DIFF_MAX_LINES = 200;
/**
 * 把文本切成行:统一换行、去掉末尾换行带来的空行。
 * @param text - 文件文本。
 * @returns 行数组(不含换行符)。
 */
export declare function splitLines(text: string): string[];
/** 只数增删行(不构造渲染行,给「保存成功」提示用)。 */
export declare function countLineChanges(before: string | null, after: string): DiffCounts;
/**
 * 生成 unified diff 渲染行(带上下文与 hunk 头),按 `maxLines` 截断。
 *
 * @param before - 保存前内容;`null` 表示新文件(只有新增行)。
 * @param after - 保存后内容。
 * @param options - 上下文行数与渲染上限。
 * @returns 渲染行、增删行数与截断信息。
 */
export declare function unifiedDiff(before: string | null, after: string, options?: UnifiedDiffOptions): UnifiedDiff;
/**
 * 预览头部的紧凑增删标记:`+N −M`(U+2212,负数不适用)。
 * 一侧为 0 时只显示另一侧;两侧都为 0(无改动)时返回空串。
 * @param counts - 增删行数。
 * @returns 供头部/提示展示的紧凑文本。
 */
export declare function formatChangeStat(counts: DiffCounts): string;
