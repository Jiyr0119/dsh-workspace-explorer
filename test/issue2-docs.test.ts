/**
 * Issue #2(在 README 推荐用 DrawEdit 编辑 .drawio)的静态文档回归。
 *
 * 只读取 README.md / README.zh.md,不启动 DOM 或网络:
 * 1. 两份 README 都推荐 DrawEdit,并给出包名、仓库链接与 `.drawio`;
 * 2. 两份 README 都写清两个入口的区别:
 *    - 原生「在右侧栏打开预览」会把 `.drawio` 交给 DSH 文件类型注册表 / DrawEdit;
 *    - Workspace Explorer 自带的文本编辑(右键「编辑文件」)不会加载 DrawEdit 画布;
 * 3. 两份 README 都在图片预览语境下列出 png / jpg / jpeg / gif / webp / bmp / ico / svg。
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

interface ReadmeCase {
  file: string
  text: string
  /** 原生预览入口在 README 里的菜单文案。 */
  previewPhrase: string
  /** 自带编辑入口在 README 里的菜单文案。 */
  editPhrase: string
  /** 原生预览入口的语义(交给平台 / 注册表)。 */
  nativeRoute: RegExp
  /** 自带编辑入口的语义(本插件自己的文本编辑器)。 */
  builtinRoute: RegExp
  /** 自带编辑入口明确不加载 DrawEdit 画布。 */
  noDrawEditCanvas: RegExp
  /** 图片相关语境。 */
  imageCue: RegExp
}

const readme = (name: string): string =>
  readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')

const READMES: ReadmeCase[] = [
  {
    file: 'README.md',
    text: readme('README.md'),
    previewPhrase: 'Open preview in the sidebar',
    editPhrase: 'Edit file',
    nativeRoute: /native|registry|file-type|openResource/i,
    builtinRoute: /built-in|this plugin's own|Workspace Explorer's own/i,
    noDrawEditCanvas: /(?:do(?:es)? not|doesn't|won't|will not|never|without)\s+(?:load|loading|open|opening|use|using)\b[^.;]{0,80}\bDrawEdit\b/i,
    imageCue: /\bimages?\b/i,
  },
  {
    file: 'README.zh.md',
    text: readme('README.zh.md'),
    previewPhrase: '在右侧栏打开预览',
    editPhrase: '编辑文件',
    nativeRoute: /原生|注册表|文件类型|openResource|平台/,
    builtinRoute: /自带|本插件|自己的/,
    noDrawEditCanvas: /不(?:会)?(?:加载|打开|使用)[^。;；]{0,40}DrawEdit|DrawEdit[^。;；]{0,20}不(?:会)?(?:加载|打开)/,
    imageCue: /图片/,
  },
]

const REQUIRED_IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'svg'] as const

/** 取出短语在文档中的所有出现位置,各返回前后 `radius` 字符的上下文。 */
function contextsFor(text: string, phrase: string, radius: number): string[] {
  const haystack = text.toLowerCase()
  const needle = phrase.toLowerCase()
  const contexts: string[] = []
  let from = 0
  for (;;) {
    const at = haystack.indexOf(needle, from)
    if (at === -1) return contexts
    contexts.push(text.slice(Math.max(0, at - radius), at + needle.length + radius))
    from = at + needle.length
  }
}

/** 按空行切分 Markdown 段落(README 的每条特性列表项是一个独立段落)。 */
function paragraphs(text: string): string[] {
  return text.replace(/\r\n/gu, '\n').split(/\n\s*\n/u).map((part) => part.trim()).filter((part) => part !== '')
}

describe('issue #2: README recommends DrawEdit for .drawio', () => {
  it('mentions DrawEdit, its package, .drawio and the repository link in both READMEs', () => {
    for (const doc of READMES) {
      expect(doc.text.length, `${doc.file} should not be empty`).toBeGreaterThan(500)
      for (const required of [
        'DrawEdit',
        '@guowenzhang/dsh-drawioedit',
        '.drawio',
        'https://github.com/zhang-guo-wen/dsh-drawioedit',
      ]) {
        expect(doc.text, `${doc.file} should contain ${required}`).toContain(required)
      }
    }
  })

  it('contrasts the native preview hand-off with the built-in text editor', () => {
    for (const doc of READMES) {
      const previewContexts = contextsFor(doc.text, doc.previewPhrase, 320)
      const editContexts = contextsFor(doc.text, doc.editPhrase, 400)

      expect(
        previewContexts.length,
        `${doc.file} should document the "${doc.previewPhrase}" entry`,
      ).toBeGreaterThan(0)
      expect(
        editContexts.length,
        `${doc.file} should document the "${doc.editPhrase}" entry`,
      ).toBeGreaterThan(0)

      // 原生入口:把 .drawio 交给 DSH 文件类型注册表 / 原生预览,可交给 DrawEdit 打开画布
      const nativeHandOff = previewContexts.some((ctx) =>
        doc.nativeRoute.test(ctx) && /drawedit/i.test(ctx) && /\.drawio/u.test(ctx),
      )
      expect(
        nativeHandOff,
        `${doc.file}: "${doc.previewPhrase}" should send .drawio through the native registry / DrawEdit`,
      ).toBe(true)

      // 自带编辑入口:是 Workspace Explorer 自己的文本编辑,明确不加载 DrawEdit 画布
      const builtinEditor = editContexts.some((ctx) =>
        doc.builtinRoute.test(ctx)
        && doc.noDrawEditCanvas.test(ctx)
        && /canvas|画布/iu.test(ctx)
        && /\.drawio/u.test(ctx),
      )
      expect(
        builtinEditor,
        `${doc.file}: "${doc.editPhrase}" should describe the built-in editor that does not load the DrawEdit canvas`,
      ).toBe(true)
    }
  })

  it('lists png / jpg / jpeg / gif / webp / bmp / ico / svg in the image-preview context of both READMEs', () => {
    for (const doc of READMES) {
      const imageParagraphs = paragraphs(doc.text).filter((paragraph) => {
        if (!doc.imageCue.test(paragraph)) return false
        return REQUIRED_IMAGE_EXTENSIONS.every((ext) =>
          new RegExp(`(?:^|[^a-z0-9])${ext}(?:$|[^a-z0-9])`, 'iu').test(paragraph),
        )
      })
      expect(
        imageParagraphs,
        `${doc.file} should list all required image extensions together in an image-preview paragraph`,
      ).not.toHaveLength(0)
    }
  })
})
