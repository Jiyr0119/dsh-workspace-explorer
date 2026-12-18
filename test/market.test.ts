/**
 * 市场物料与发布包内容守卫(0.21.2):
 * - `screenshots.json` 按仓库约定列出真实存在的截图,前两张 = 市场图;
 * - `files` 不再发布 legacy `dynamic/`,旧入口在源码里明确标注 deprecated;
 * - awesome 草稿与 README 描述对齐 0.21.x 实际形态,截图链接不指向不存在的文件;
 * - README 图片使用 GitHub raw 绝对地址(npm 包页相对路径会裂图)。
 */
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const ROOT = new URL('..', import.meta.url)
const read = (path: string): string => readFileSync(new URL(path, ROOT), 'utf8')
const pkg = JSON.parse(read('package.json')) as {
  version: string
  main: string
  files: string[]
  description: string
}

describe('marketplace screenshots.json', () => {
  const list = JSON.parse(read('screenshots.json')) as unknown

  it('is a non-empty relative-path string array using real screenshots', () => {
    expect(Array.isArray(list)).toBe(true)
    const shots = list as string[]
    expect(shots.length).toBeGreaterThanOrEqual(2)
    expect(shots.length).toBeLessThanOrEqual(8)
    for (const shot of shots) {
      expect(typeof shot).toBe('string')
      expect(shot.startsWith('/')).toBe(false)
      expect(shot.includes('..')).toBe(false)
      expect(existsSync(new URL(shot, ROOT)), shot).toBe(true)
    }
    // 既有约定:前两张是市场图(入口全景 + 能力证据),不引用不存在的 insert.png
    expect(shots.slice(0, 2)).toEqual(['assets/screenshots/panel.png', 'assets/screenshots/search.png'])
    expect(shots.join('\n')).not.toContain('insert')
  })

  it('matches the raw image URLs listed in the awesome submission draft', () => {
    const awesome = read('docs/awesome-submission.yml')
    for (const shot of list as string[]) {
      expect(awesome).toContain(`https://raw.githubusercontent.com/Jiyr0119/dsh-workspace-explorer/main/${shot}`)
    }
    expect(awesome).not.toContain('insert.png')
  })
})

describe('published package contents and legacy entry points (L7)', () => {
  it('ships the native halves and keeps legacy dynamic/ out of files', () => {
    expect(pkg.main).toBe('lib/index.js')
    expect(pkg.files).toContain('lib')
    expect(pkg.files).toContain('cordis.patch.yml')
    expect(pkg.files).toContain('docs')
    expect(pkg.files).not.toContain('dynamic')
    expect(pkg.files).not.toContain('index.js')
    // 截图顺序文件由市场从仓库根读取,不随 npm 包发布(与 starter / write-gate 一致)
    expect(pkg.files).not.toContain('screenshots.json')
  })

  it('marks index.js and dynamic/* as deprecated non-Host entries in source', () => {
    for (const path of ['index.js', 'dynamic/host.js', 'dynamic/client.js']) {
      const source = read(path)
      expect(source, path).toMatch(/DEPRECATED/u)
      expect(source, path).toMatch(/NOT a Host entry|NOT the Host entry|not a Host/i)
    }
    // 旧文件仍在源码仓库里(不删除,降低对旧环境用户的影响)
    expect(existsSync(new URL('dynamic/host.js', ROOT))).toBe(true)
  })
})

describe('README / awesome description is 0.21.x shape', () => {
  it('describes the native right-sidebar tab and the data boundary', () => {
    const awesome = read('docs/awesome-submission.yml')
    expect(awesome).toMatch(/native DSH right-sidebar tab/u)
    expect(awesome).toMatch(/workspaceFiles/u)
    expect(awesome).toMatch(/no network/u)
    expect(pkg.description).toMatch(/workspaceFiles/u)
    expect(pkg.description).toMatch(/right-sidebar/u)
  })

  it('uses raw GitHub URLs for README images so the npm page does not break', () => {
    for (const file of ['README.md', 'README.zh.md']) {
      const text = read(file)
      // 徽章是 shields.io 动态图;这里只约束 README 自己展示的 demo / 截图
      const images = [...text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)]
        .map((match) => match[1] as string)
        .filter((src) => !src.startsWith('https://img.shields.io/') && !src.includes('/badge.svg'))
      expect(images.length, file).toBeGreaterThanOrEqual(7)
      for (const src of images) {
        expect(src, `${file}: ${src}`).toMatch(
          /^https:\/\/raw\.githubusercontent\.com\/Jiyr0119\/dsh-workspace-explorer\/main\//u,
        )
      }
      expect(text, file).not.toContain('assets/screenshots/insert.png')
    }
  })
})
