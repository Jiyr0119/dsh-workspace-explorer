import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * CSS 模块守卫。
 *
 * 背景:组件通过 `C('dshwe-x')` 取类名,而 `C = (k) => styles[k] ?? k` —— 一旦 CSS 里删掉了某个
 * 规则、TSX 还在用,它不会报错,只会把原始 key 当成类名输出,样式静默失效。
 * 0.17 删除自绘预览时就是这样误删了 `.dshwe-body` / `.dshwe-tree-col`,结果是面板高度约束消失、
 * 文件树按内容撑高被面板裁掉 —— 界面上表现为「没有滚动条、滚不动」。
 *
 * 所以这里钉两件事:
 * 1. TSX 里出现的每个 `C('…')` 必须在 panel.module.css 里有对应规则(防"删规则忘删用法");
 * 2. 承载滚动的那三层(.dshwe-body → .dshwe-tree-col → .dshwe-tree)必须保留高度约束声明
 *    (防"规则还在但关键声明被删")。
 */

const TREE_VIEW_SRC = readFileSync(new URL('../src/client/index.tsx', import.meta.url), 'utf8')
const PANEL_CSS = readFileSync(new URL('../src/client/panel.module.css', import.meta.url), 'utf8')

/** TSX 里所有静态类名引用(带单引号的字面量;动态拼接的片段不在此列)。 */
function classRefs(source: string): string[] {
  return [...source.matchAll(/\bC\('([a-zA-Z][\w-]*)'\)/g)].map((match) => match[1] as string)
}

/** 收集所有选择器里出现该类名的规则体(合并,便于断言声明)。 */
function ruleBodies(css: string, className: string): string[] {
  const bodies: string[] = []
  const selectorPattern = new RegExp(`\\.${className}(?![\\w-])`)
  for (const block of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = block[1] as string
    const body = block[2] as string
    if (selectorPattern.test(selector)) bodies.push(body)
  }
  return bodies
}

const USED = [...new Set(classRefs(TREE_VIEW_SRC))].sort()

describe('css module coverage', () => {
  it('finds the class references it is meant to guard', () => {
    expect(USED.length).toBeGreaterThan(50)
    expect(USED).toContain('dshwe-tree')
  })

  it('never passes a multi-class string to C()', () => {
    // C(k) 是 `styles[k] ?? k`:传「a b」这种多类名串会整串落空,拿到原始 key,样式静默失效。
    // (FolderSvg 的文件夹色、载入失败提示此前就是这么失效的。)
    const multi = [...TREE_VIEW_SRC.matchAll(/\bC\('([^']*)'\)/g)]
      .map((match) => match[1] as string)
      .filter((key) => /\s/.test(key))
    expect(multi, '请拆成多个 C():`${C("a")} ${C("b")}`').toEqual([])
  })

  it('defines every class the tree view asks for', () => {
    const missing = USED.filter((name) => ruleBodies(PANEL_CSS, name).length === 0)
    expect(missing, '这些类名在 panel.module.css 里没有规则,样式会静默失效').toEqual([])
  })

  it('keeps the scroll chain constrained (panel → body → tree-col → tree)', () => {
    // 面板本身:固定高度的 flex 列,并裁掉溢出(圆角)。
    const panel = ruleBodies(PANEL_CSS, 'dshwe-panel').join('\n')
    expect(panel).toMatch(/display:\s*flex/)
    expect(panel).toMatch(/flex-direction:\s*column/)
    expect(panel).toMatch(/overflow:\s*hidden/)

    // 中间两层只负责传递高度:必须能收缩(min-height: 0),否则内容撑高、滚动条永远不出现。
    const body = ruleBodies(PANEL_CSS, 'dshwe-body').join('\n')
    expect(body).toMatch(/display:\s*flex/)
    expect(body).toMatch(/min-height:\s*0/)

    const column = ruleBodies(PANEL_CSS, 'dshwe-tree-col').join('\n')
    expect(column).toMatch(/display:\s*flex/)
    expect(column).toMatch(/flex-direction:\s*column/)
    expect(column).toMatch(/min-height:\s*0|overflow:\s*hidden/)

    // 真正的滚动容器:占满剩余高度并自己滚。
    const tree = ruleBodies(PANEL_CSS, 'dshwe-tree').join('\n')
    expect(tree).toMatch(/flex:\s*1/)
    expect(tree).toMatch(/overflow(-y)?:\s*(auto|scroll)/)
  })
})
