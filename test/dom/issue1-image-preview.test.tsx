// @vitest-environment jsdom
/**
 * Issue #1(图片文件无法预览)回归:
 *
 * 图片不能再被旧版 `sniffBinary` 判成二进制、只给「Binary file; reference only」
 * 提示;点击图片行必须走 DSH 原生文档预览入口(`sidebarRight.openResource`)。
 * 覆盖 issue 要求的全部常见图片扩展名:png / jpg / jpeg / gif / webp / bmp / ico / svg。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { createHarness, rowByText, withListing, ROOT, SESSION } from './harness'
import type { DomHarness } from './harness'

/**
 * 扩展名 → 文件名。每个文件名使用独立词干,避免一个名字是另一个的前缀
 * (`rowByText` 按 `textContent.includes` 匹配,前缀相同会点错行)。
 */
const IMAGE_FILES = [
  { ext: 'png', name: 'photo.png' },
  { ext: 'jpg', name: 'snapshot.jpg' },
  { ext: 'jpeg', name: 'camera.jpeg' },
  { ext: 'gif', name: 'anim.gif' },
  { ext: 'webp', name: 'pic.webp' },
  { ext: 'bmp', name: 'diagram.bmp' },
  { ext: 'ico', name: 'icon.ico' },
  { ext: 'svg', name: 'vector.svg' },
] as const

/** 旧版二进制嗅探的提示文案:图片走原生预览后不应再出现在面板页面里。 */
const LEGACY_BINARY_COPY = ['Binary file; reference only', '二进制文件'] as const

let h: DomHarness

beforeEach(() => {
  h = createHarness()
  withListing(h, ROOT, IMAGE_FILES.map(({ name }) => ({ name, type: 'file' as const, size: 4096 })))
})

describe('issue #1: image files use the platform-native preview', () => {
  it('opens png / jpg / jpeg / gif / webp / bmp / ico / svg through openResource with no binary fallback copy', async () => {
    h.mountPanel()
    await screen.findByText(IMAGE_FILES[0].name)

    // 初始列表里就不应出现旧版「二进制文件，仅支持插入引用」提示
    for (const legacy of LEGACY_BINARY_COPY) {
      expect(screen.queryByText(legacy)).not.toBeInTheDocument()
      expect(document.body.textContent ?? '').not.toContain(legacy)
    }

    for (const [index, { ext, name }] of IMAGE_FILES.entries()) {
      // 先确认点到的确实是目标文件行,而不是恰好包含同名子串的别的行
      const row = rowByText(document.body, name)
      expect(row).toHaveAttribute('data-nav-key', name)
      expect(name.endsWith(`.${ext}`)).toBe(true)

      fireEvent.click(row)

      // 每次点击都应新增一次原生预览调用:不附加 options,地址是规范资源地址
      expect(h.recorded.opens).toHaveLength(index + 1)
      const opened = h.recorded.opens[index]
      expect(opened?.address).toBe(`dsh-resource://file/session/${SESSION}/${ROOT}/${name}`)
      expect(opened?.options).toBeUndefined()

      // 不再回退到旧版二进制提示(英文 / 中文文案都不应出现)
      for (const legacy of LEGACY_BINARY_COPY) {
        expect(screen.queryByText(legacy)).not.toBeInTheDocument()
        expect(document.body.textContent ?? '').not.toContain(legacy)
      }
    }

    // 全程没有「无法预览」之类的错误提示
    expect(h.recorded.notices).toEqual([])
  })

  it('renders bmp with the same image badge as the other bitmap formats', async () => {
    h.mountPanel()
    await screen.findByText(IMAGE_FILES[0].name)

    /** 文件行里的图标是第二个 svg(第一个是行尾「插入引用」按钮的箭头)。 */
    const fileIcon = (name: string): string => {
      const row = rowByText(document.body, name)
      const icons = row.querySelectorAll('svg')
      return icons[1]?.innerHTML ?? ''
    }

    const pngIcon = fileIcon('photo.png')
    expect(pngIcon).not.toBe('')
    // bmp 曾经不在 FILE_META 里而落回默认文档徽标;它应与 png 等位图共用图片图标
    expect(fileIcon('diagram.bmp')).toBe(pngIcon)
    expect(fileIcon('icon.ico')).toBe(pngIcon)
    expect(fileIcon('pic.webp')).toBe(pngIcon)
  })
})
