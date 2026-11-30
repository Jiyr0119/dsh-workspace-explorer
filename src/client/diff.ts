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
export type DiffLineKind = ' ' | '+' | '-' | '@'

/** 渲染用的一行(unified diff 形状)。 */
export interface DiffLine {
  readonly kind: DiffLineKind
  /** 行内容(不含行尾换行;hunk 头就是 `@@ -a,b +c,d @@` 文本)。 */
  readonly text: string
  /** 旧文件行号(1 起);新增行与 hunk 头为 null。 */
  readonly oldLine: number | null
  /** 新文件行号(1 起);删除行与 hunk 头为 null。 */
  readonly newLine: number | null
}

/** 增删行数。 */
export interface DiffCounts {
  readonly added: number
  readonly deleted: number
}

/** unified diff 的渲染结果(含截断信息)。 */
export interface UnifiedDiff extends DiffCounts {
  /** 可直接渲染的行(hunk 头 + 上下文 + 标记行)。 */
  readonly lines: readonly DiffLine[]
  /** 完整 diff 的行数(hunk 头也计入)。 */
  readonly totalLines: number
  /** 被 `maxLines` 截掉、没有输出的行数。 */
  readonly omitted: number
  /** 是否有行被截断(`omitted > 0` 的便捷判断)。 */
  readonly truncated: boolean
}

/** unified diff 选项。 */
export interface UnifiedDiffOptions {
  /** 每个 hunk 两侧保留的上下文行数(默认 3)。 */
  readonly context?: number
  /** 最多渲染多少行(默认 200);超出的行计入 {@link UnifiedDiff.omitted}。 */
  readonly maxLines?: number
}

/** 默认上下文行数(与 `git diff -U3` 一致)。 */
export const DIFF_CONTEXT = 3
/** 默认渲染上限:面板里一次最多画多少行 diff(超出显示「还有 N 行」)。 */
export const DIFF_MAX_LINES = 200
/** LCS 动态规划的单元格预算(约 16MB 的 Uint32Array 峰值)。 */
const MAX_DP_CELLS = 4_000_000

/** 行操作(内部形状,不带行号)。 */
interface Op {
  readonly kind: ' ' | '+' | '-'
  readonly text: string
}

/**
 * 把文本切成行:统一换行、去掉末尾换行带来的空行。
 * @param text - 文件文本。
 * @returns 行数组(不含换行符)。
 */
export function splitLines(text: string): string[] {
  const normalized = text.replace(/\r\n?/gu, '\n')
  if (normalized === '') return []
  const lines = normalized.split('\n')
  // 末尾换行表示「最后一行结束」,不产生额外的空行
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  return lines
}

/** LCS 求最短编辑脚本(调用方已剪掉公共前后缀)。 */
function lcsOps(before: readonly string[], after: readonly string[]): Op[] {
  const n = before.length
  const m = after.length
  if (n === 0) return after.map((text) => ({ kind: '+', text }))
  if (m === 0) return before.map((text) => ({ kind: '-', text }))
  if (n * m > MAX_DP_CELLS) {
    // 预算外:整段替换。合法(不是最短),但保证内存有界。
    return [
      ...before.map((text) => ({ kind: '-', text } as const)),
      ...after.map((text) => ({ kind: '+', text } as const)),
    ]
  }
  const width = m + 1
  const dp = new Uint32Array((n + 1) * width)
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * width + j] = before[i] === after[j]
        ? dp[(i + 1) * width + (j + 1)] + 1
        : Math.max(dp[(i + 1) * width + j], dp[i * width + (j + 1)])
    }
  }
  const ops: Op[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (before[i] === after[j]) {
      ops.push({ kind: ' ', text: before[i] as string })
      i++
      j++
    } else if (dp[(i + 1) * width + j] >= dp[i * width + (j + 1)]) {
      ops.push({ kind: '-', text: before[i] as string })
      i++
    } else {
      ops.push({ kind: '+', text: after[j] as string })
      j++
    }
  }
  while (i < n) { ops.push({ kind: '-', text: before[i] as string }); i++ }
  while (j < m) { ops.push({ kind: '+', text: after[j] as string }); j++ }
  return ops
}

/** 完整文件的最短编辑脚本:剪公共前后缀 + 中间 LCS。 */
function computeOps(before: readonly string[], after: readonly string[]): Op[] {
  const limit = Math.min(before.length, after.length)
  let start = 0
  while (start < limit && before[start] === after[start]) start++
  let endBefore = before.length
  let endAfter = after.length
  while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) {
    endBefore--
    endAfter--
  }
  const ops: Op[] = []
  for (let i = 0; i < start; i++) ops.push({ kind: ' ', text: before[i] as string })
  ops.push(...lcsOps(before.slice(start, endBefore), after.slice(start, endAfter)))
  for (let i = endBefore; i < before.length; i++) ops.push({ kind: ' ', text: before[i] as string })
  return ops
}

/** 只数增删行(不构造渲染行,给「保存成功」提示用)。 */
export function countLineChanges(before: string | null, after: string): DiffCounts {
  if (before === null) return { added: splitLines(after).length, deleted: 0 }
  const ops = computeOps(splitLines(before), splitLines(after))
  let added = 0
  let deleted = 0
  for (const op of ops) {
    if (op.kind === '+') added++
    else if (op.kind === '-') deleted++
  }
  return { added, deleted }
}

/** 把相邻改动合并成 hunk:间隔不超过 `2 * context` 的改动共用一个 hunk。 */
function hunkRanges(ops: readonly Op[], context: number): Array<readonly [number, number]> {
  const ranges: Array<readonly [number, number]> = []
  let from = -1
  let to = -1
  for (let index = 0; index < ops.length; index++) {
    if (ops[index]?.kind === ' ') continue
    if (from === -1) {
      from = Math.max(0, index - context)
      to = Math.min(ops.length - 1, index + context)
      continue
    }
    if (index - to <= 2 * context) {
      to = Math.min(ops.length - 1, index + context)
      continue
    }
    ranges.push([from, to])
    from = Math.max(0, index - context)
    to = Math.min(ops.length - 1, index + context)
  }
  if (from !== -1) ranges.push([from, to])
  return ranges
}

/** 生成一条 hunk 头文本(unified 约定:数量为 1 时省略 `,1`)。 */
function hunkHeader(oldStart: number, oldCount: number, newStart: number, newCount: number): string {
  const count = (value: number): string => (value === 1 ? '' : `,${value}`)
  return `@@ -${oldStart}${count(oldCount)} +${newStart}${count(newCount)} @@`
}

/**
 * 生成 unified diff 渲染行(带上下文与 hunk 头),按 `maxLines` 截断。
 *
 * @param before - 保存前内容;`null` 表示新文件(只有新增行)。
 * @param after - 保存后内容。
 * @param options - 上下文行数与渲染上限。
 * @returns 渲染行、增删行数与截断信息。
 */
export function unifiedDiff(before: string | null, after: string, options: UnifiedDiffOptions = {}): UnifiedDiff {
  const context = Math.max(0, Math.trunc(options.context ?? DIFF_CONTEXT))
  const maxLines = Math.max(1, Math.trunc(options.maxLines ?? DIFF_MAX_LINES))
  const beforeLines = before === null ? [] : splitLines(before)
  const afterLines = splitLines(after)
  const ops: Op[] = before === null
    ? afterLines.map((text) => ({ kind: '+', text } as const))
    : computeOps(beforeLines, afterLines)

  let oldLine = 0
  let newLine = 0
  // 每条 op 在旧/新文件里的行号(不消费该侧时为 null)
  const oldNumbers: Array<number | null> = []
  const newNumbers: Array<number | null> = []
  for (const op of ops) {
    if (op.kind === ' ') {
      oldLine++
      newLine++
      oldNumbers.push(oldLine)
      newNumbers.push(newLine)
    } else if (op.kind === '-') {
      oldLine++
      oldNumbers.push(oldLine)
      newNumbers.push(null)
    } else {
      newLine++
      oldNumbers.push(null)
      newNumbers.push(newLine)
    }
  }

  let added = 0
  let deleted = 0
  for (const op of ops) {
    if (op.kind === '+') added++
    else if (op.kind === '-') deleted++
  }

  const rendered: DiffLine[] = []
  for (const [from, to] of hunkRanges(ops, context)) {
    let oldCount = 0
    let newCount = 0
    for (let index = from; index <= to; index++) {
      if (ops[index]?.kind !== '+') oldCount++
      if (ops[index]?.kind !== '-') newCount++
    }
    const oldBefore = oldNumbers.slice(0, from).filter((value) => value !== null).length
    const newBefore = newNumbers.slice(0, from).filter((value) => value !== null).length
    rendered.push({
      kind: '@',
      text: hunkHeader(
        oldCount === 0 ? oldBefore : oldBefore + 1,
        oldCount,
        newCount === 0 ? newBefore : newBefore + 1,
        newCount,
      ),
      oldLine: null,
      newLine: null,
    })
    for (let index = from; index <= to; index++) {
      const op = ops[index]
      if (op === undefined) continue
      rendered.push({
        kind: op.kind,
        text: op.text,
        oldLine: oldNumbers[index] ?? null,
        newLine: newNumbers[index] ?? null,
      })
    }
  }

  const totalLines = rendered.length
  const lines = rendered.slice(0, maxLines)
  return {
    added,
    deleted,
    lines,
    totalLines,
    omitted: Math.max(0, totalLines - lines.length),
    truncated: totalLines > lines.length,
  }
}

/**
 * 预览头部的紧凑增删标记:`+N −M`(U+2212,负数不适用)。
 * 一侧为 0 时只显示另一侧;两侧都为 0(无改动)时返回空串。
 * @param counts - 增删行数。
 * @returns 供头部/提示展示的紧凑文本。
 */
export function formatChangeStat(counts: DiffCounts): string {
  const clamp = (value: number): number => (Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0)
  const added = clamp(counts.added)
  const deleted = clamp(counts.deleted)
  if (added === 0 && deleted === 0) return ''
  if (deleted === 0) return `+${added}`
  if (added === 0) return `\u2212${deleted}`
  return `+${added} \u2212${deleted}`
}
