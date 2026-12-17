import { readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * 展示元数据清单守卫(插件管理器读取的资源)。
 *
 * 这些文件不参与运行时逻辑,而是 Plugin Manager / 设置页在**不激活插件**的情况下
 * 读取的展示资源:icon、locale 的 meta、详情文档与配图。缺少或格式错误时界面会
 * 静默回退到 npm 包名 / 默认图形 / README,单测与构建都不会报错 —— 所以这里
 * 按 `host-plugin.md` / `plugin-details.md` / `artwork.md` 的清单逐项钉死。
 */

const ROOT = new URL('..', import.meta.url)
const read = (path: string): string => readFileSync(new URL(path, ROOT), 'utf8')
const pkg = JSON.parse(read('package.json')) as {
  exports: Record<string, unknown>
  files: string[]
  dsh: { bundle?: { patch?: string } }
}

describe('package.json display resources', () => {
  it('exports the icon and locale JSON while keeping the runtime exports', () => {
    expect(pkg.exports['./icon']).toBe('./icon.svg')
    expect(pkg.exports['./locale/*.json']).toBe('./locale/*.json')
    // 既有运行时导出不能丢
    expect(pkg.exports['.']).toBeDefined()
    expect(pkg.exports['./client']).toBeDefined()
    expect(pkg.exports['./package.json']).toBe('./package.json')
  })

  it('ships the icon, locale and docs directories in files', () => {
    expect(pkg.files).toContain('icon.svg')
    expect(pkg.files).toContain('locale')
    expect(pkg.files).toContain('docs')
    // 运行时文件仍在 files 里
    expect(pkg.files).toContain('lib')
    expect(pkg.files).toContain('cordis.patch.yml')
    expect(pkg.dsh.bundle?.patch).toBe('./cordis.patch.yml')
  })
})

describe('locale metadata', () => {
  const en = JSON.parse(read('locale/en.json')).meta as { title: string; description: string; detail: string }
  const zh = JSON.parse(read('locale/zh.json')).meta as { title: string; description: string; detail: string }

  it('uses the agreed titles', () => {
    expect(en.title).toBe('Workspace explorer')
    expect(zh.title).toBe('工作区资源管理器')
  })

  it('keeps the description lengths inside the agreed ranges', () => {
    // 英文 120–260 字符;中文 90–200 字(按 Unicode 字符计)
    expect([...en.description].length).toBeGreaterThanOrEqual(120)
    expect([...en.description].length).toBeLessThanOrEqual(260)
    expect([...zh.description].length).toBeGreaterThanOrEqual(90)
    expect([...zh.description].length).toBeLessThanOrEqual(200)
  })

  it('describes the capability, where to find it and the data boundary', () => {
    for (const text of [en.description, zh.description]) {
      // 不含 Markdown 语法与常见营销词
      expect(text).not.toMatch(/[*_`#>[\]]/u)
    }
    expect(en.description).toMatch(/right sidebar/i)
    expect(en.description).toMatch(/workspaceFiles/)
    expect(en.description).toMatch(/no network/i)
    expect(zh.description).toContain('右侧栏')
    expect(zh.description).toContain('workspaceFiles')
    expect(zh.description).toContain('不联网')
  })

  it('points at the localized detail documents that exist', () => {
    expect(en.detail).toBe('docs/DETAIL.md')
    expect(zh.detail).toBe('docs/DETAIL.zh.md')
    expect(statSync(new URL(en.detail, ROOT)).isFile()).toBe(true)
    expect(statSync(new URL(zh.detail, ROOT)).isFile()).toBe(true)
  })

  it('keeps each detail document to exactly one image line', () => {
    for (const path of [en.detail, zh.detail]) {
      const lines = read(path).split(/\r?\n/u).filter((line) => line.trim() !== '')
      expect(lines, path).toHaveLength(1)
      expect(lines[0], path).toMatch(/^!\[[^\]]+\]\(preview\.svg\)$/u)
    }
  })
})

describe('SVG artwork', () => {
  const FORBIDDEN = /<(style|script|text|image|foreignObject|animate)\b|on[a-z]+\s*=/iu

  it('ships a 36×36 icon in the family palette with one blue accent', () => {
    const svg = read('icon.svg')
    expect(svg).not.toMatch(FORBIDDEN)
    expect(svg).toMatch(/<svg[^>]*width="36"[^>]*height="36"[^>]*viewBox="0 0 36 36"/u)
    expect(svg).toContain('#7C8698')
    expect(svg).toContain('#247BBF')
    // 除蓝色强调外不再出现别的彩色
    const colors = [...svg.matchAll(/#[0-9a-fA-F]{6}/gu)].map((match) => match[0].toUpperCase())
    expect(new Set(colors)).toEqual(new Set(['#7C8698', '#247BBF']))
    expect(statSync(new URL('icon.svg', ROOT)).size).toBeLessThanOrEqual(256 * 1024)
  })

  it('ships a self-contained 640×300 detail preview under 1 MiB', () => {
    const svg = read('docs/preview.svg')
    expect(svg).not.toMatch(FORBIDDEN)
    expect(svg).toMatch(/<svg[^>]*width="640"[^>]*height="300"[^>]*viewBox="0 0 640 300"/u)
    expect(statSync(new URL('docs/preview.svg', ROOT)).size).toBeLessThanOrEqual(1024 * 1024)
  })
})
