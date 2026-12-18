import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * 焦点可见性与主题 token 的静态守卫。
 *
 * jsdom 不计算 CSS,所以「编辑框 outline:none」「输入框只改 1px 边框色」
 * 「硬编码主题色」这类回归只能对样式表做断言。这些是 a11y B2/W8 与
 * design-system 主改 2 的验收点。
 */
const ROOT = new URL('..', import.meta.url)
const CSS = readFileSync(new URL('src/client/panel.module.css', ROOT), 'utf8')
const INDEX = readFileSync(new URL('src/client/index.tsx', ROOT), 'utf8')
const INDEX_CODE = INDEX.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

/** 收集某个选择器(精确包含该类名)的规则体。 */
function bodies(className: string): string[] {
  const out: string[] = []
  const selectorPattern = new RegExp(`\\.${className}(?![\\w-])`)
  for (const block of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selectorPattern.test(block[1] as string)) out.push(block[2] as string)
  }
  return out
}

/** 去掉注释,避免注释里的示例文本干扰断言。 */
const CSS_CODE = CSS.replace(/\/\*[\s\S]*?\*\//g, '')

describe('focus visibility (B2 / W8)', () => {
  it('gives the editor textarea a visible :focus-visible outline instead of outline:none', () => {
    const focusRule = CSS_CODE.match(/\.dshwe-editor:focus-visible\s*\{([^}]*)\}/)
    expect(focusRule, '缺少 .dshwe-editor:focus-visible').not.toBeNull()
    expect(focusRule?.[1]).toMatch(/outline:\s*2px solid/)
    expect(focusRule?.[1]).toMatch(/outline-offset:\s*-2px/)
    // 旧的 :focus { outline: none } 必须删除(焦点完全不可见的根因)
    expect(CSS_CODE).not.toMatch(/\.dshwe-editor:focus\s*\{[^}]*outline:\s*none/)
    expect(bodies('dshwe-editor').join('\n')).not.toMatch(/outline:\s*none/)
  })

  it('uses the same 2px brand outline for the search/select inputs', () => {
    for (const name of ['dshwe-sel', 'dshwe-filter', 'dshwe-setselect']) {
      const block = [...CSS_CODE.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .find((match) => new RegExp(`\\.${name}:focus-visible(?![\\w-])`).test(match[1] as string))
      expect(block, `缺少 .${name}:focus-visible`).toBeDefined()
      expect(block?.[2], name).toMatch(/outline:\s*2px solid/)
    }
    expect(bodies('dshwe-sel').join('\n')).not.toMatch(/outline:\s*none/)
    expect(bodies('dshwe-setselect').join('\n')).not.toMatch(/outline:\s*none/)
  })
})

describe('theme tokens (design-system main change 2)', () => {
  it('drops the hardcoded @reference color and host :global override', () => {
    expect(CSS_CODE).not.toContain('#5a9e6f')
    expect(CSS_CODE).not.toContain('dsw-text-ref')
    expect(CSS_CODE).not.toContain('data-text-ref')
  })

  it('has no hardcoded folder amber left in CSS or TSX', () => {
    expect(CSS_CODE).not.toContain('#dcb67a')
    expect(INDEX_CODE).not.toContain('#dcb67a')
    // 文件夹图标交给 token(currentColor)
    expect(bodies('dshwe-folder-svg').join('\n')).toMatch(/var\(--dsw-alias-state-warn-label/)
    expect(INDEX_CODE).toMatch(/fill="currentColor"/)
  })

  it('builds selection/active/mark tints with color-mix + business/warn tokens', () => {
    expect(bodies('dshwe-row-sel').join('\n')).toMatch(/color-mix\(in srgb, var\(--dsw-alias-state-business-primary/)
    expect(bodies('dshwe-row-active').join('\n')).toMatch(/color-mix\(in srgb, var\(--dsw-alias-state-business-primary/)
    expect(bodies('dshwe-mark').join('\n')).toMatch(/color-mix\(in srgb, var\(--dsw-alias-state-warn-primary/)
    expect(CSS_CODE).not.toContain('rgba(65, 118, 230')
    expect(CSS_CODE).not.toContain('rgba(255, 196, 0')
  })
})

describe('narrow viewport and touch targets', () => {
  it('caps the fixed popup/panel width to the viewport', () => {
    expect(bodies('dshwe-popup').join('\n')).toMatch(/width:\s*min\(384px, calc\(100vw - 32px\)\)/)
    expect(bodies('dshwe-panel').join('\n')).toMatch(/width:\s*min\(384px, calc\(100vw - 32px\)\)/)
    // 浮层宽度由 inline style 覆盖,也必须收敛
    expect(INDEX).toContain('min(var(--dshwe-base-w, 384px), calc(100vw - 32px))')
  })

  it('gives the row menu and recent clear at least a 24px hit area', () => {
    expect(bodies('dshwe-row-menu').join('\n')).toMatch(/width:\s*24px/)
    expect(bodies('dshwe-row-menu').join('\n')).toMatch(/height:\s*24px/)
    expect(bodies('dshwe-changes-clear').join('\n')).toMatch(/width:\s*24px/)
    expect(bodies('dshwe-changes-clear').join('\n')).toMatch(/height:\s*24px/)
  })
})

/**
 * AA 1.4.3:11–12px 的信息性文本在浅色主题下必须达到 4.5:1。
 *
 * 平台 token `--dsw-alias-label-secondary` 浅色为 #61666b(约 5.8:1),而
 * `label-caption` / `label-tertiary` / `label-dimmed` 约 3.7:1。这里把本仓
 * 所有信息性文本的选择器钉在 `label-secondary`;`label-dimmed` 只允许留给
 * 纯装饰图标(chevron / empty 图标)。
 */
describe('AA contrast for informational text', () => {
  const INFORMATIONAL = [
    'dshwe-filter', 'dshwe-hintline', 'dshwe-row-menu', 'dshwe-size', 'dshwe-note',
    'dshwe-diff-mark', 'dshwe-diff-note', 'dshwe-setsec', 'dshwe-setcap', 'dshwe-setnote',
    'dshwe-docactions-status', 'dshwe-modal-meta', 'dshwe-crow-line', 'dshwe-changes-clear',
    'dshwe-modal-note', 'dshwe-crow-snippet', 'dshwe-empty', 'dshwe-prevbtn', 'dshwe-act',
  ]

  it('uses label-secondary for all informational 11–12px text', () => {
    expect(CSS_CODE).not.toContain('--dsw-alias-label-caption')
    expect(CSS_CODE).not.toContain('--dsw-alias-label-tertiary')
    for (const name of INFORMATIONAL) {
      const text = bodies(name).join('\n')
      expect(text, name).not.toMatch(/--dsw-alias-label-(?:caption|tertiary|dimmed)/)
      expect(text, name).toMatch(/--dsw-alias-label-secondary/)
    }
  })

  it('keeps label-dimmed only on decorative icons (chevron / empty glyph)', () => {
    const dimmed = [...CSS_CODE.matchAll(/\.([\w-]+)[^{}]*\{[^{}]*--dsw-alias-label-dimmed[^{}]*\}/g)]
      .map((match) => match[1])
    expect(new Set(dimmed)).toEqual(new Set(['dshwe-chev', 'dshwe-empty-ico']))
  })
})
