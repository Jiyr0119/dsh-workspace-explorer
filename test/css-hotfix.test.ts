import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { transform } from 'lightningcss'
import { describe, expect, it } from 'vitest'
import configs from '../tsdown.config'

/**
 * 0.21.3 P0 热修回归:面板热更新后「完全没样式」。
 *
 * 两个根因,各有守卫:
 * 1. 注入代码只在 `document.querySelector(...) === null` 时创建 style 标签。热更新
 *    后旧标签(同 `data-plugin-css` tagId)还在,新 JS 跳过注入 → 新类名没有规则。
 *    这里在「页面已有旧 style 标签」的模拟文档里执行构建插件 `load()` 的代码与
 *    构建产物 `lib/client.js` 的注入片段,断言 textContent 被换成新 CSS、标签仍只有 1 个,
 *    且内容相同时不再写第二次。
 * 2. 类名用 `[content-hash]_[local]` 派生,任何 CSS 内容改动都会换类名。这里断言
 *    tsdown 配置改为 `[hash]_[local]`(按 CSS 文件路径派生),并用 lightningcss 对
 *    同一文件名改内容前后各 transform 一次,类名不变且与构建出的 `client.js` 一致。
 *
 * 先红(0.21.2:注入跳过 + content-hash)后绿(0.21.3)。
 */

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const BUNDLE = readFileSync(resolve(ROOT, 'lib/client.js'), 'utf8')
const PANEL_CSS = readFileSync(resolve(ROOT, 'src/client/panel.module.css'), 'utf8')
const CONFIG_SRC = readFileSync(resolve(ROOT, 'tsdown.config.ts'), 'utf8')
const PLUGIN_ID = '@jiyr0119/dsh-workspace-explorer'
const TAG_ID = `${PLUGIN_ID}/panel.module.css`
const CSS_PATH = 'src/client/panel.module.css'
const STALE_CSS = '.STALEHASH_dshwe-title{color:red}'

type ClassMap = Record<string, string>

interface CssInlinePlugin {
  name: string
  load?: (this: { addWatchFile(file: string): void }, id: string) => Promise<string | null>
}

interface BrowserDom {
  window: {
    document: Document
    Node: { prototype: Node }
  }
}

// jsdom 不自带类型声明;用 createRequire 拿运行时构造器并补一份最小类型。
const { JSDOM } = createRequire(import.meta.url)('jsdom') as {
  JSDOM: new (html: string) => BrowserDom
}

function createDom(): BrowserDom {
  return new JSDOM('<!doctype html><html><head></head><body></body></html>')
}

/** 构建插件 `dsh-css-modules-inline` 对真实 panel CSS 生成的虚拟模块代码。 */
let pluginCodePromise: Promise<string> | undefined
function loadPluginCode(): Promise<string> {
  pluginCodePromise ??= (async () => {
    const client = configs.find((config) => config.name === `${PLUGIN_ID}/client`)
    const plugins = (client?.plugins ?? []) as unknown as CssInlinePlugin[]
    const plugin = plugins.find((candidate) => candidate.name === 'dsh-css-modules-inline')
    if (plugin?.load === undefined) throw new Error('tsdown client config is missing dsh-css-modules-inline')
    const watched: string[] = []
    const code = await plugin.load.call(
      { addWatchFile: (file: string) => watched.push(file) },
      `\0dsh-css:${CSS_PATH}.mjs`,
    )
    if (typeof code !== 'string') throw new Error('dsh-css-modules-inline did not handle the module.css virtual id')
    expect(watched).toEqual([resolve(ROOT, CSS_PATH)])
    return code
  })()
  return pluginCodePromise
}

/** 执行虚拟模块代码里的注入片段,返回其导出的 class map。 */
function runModuleCode(code: string, document: Document): ClassMap {
  const executable = code.replace(/^export default /m, 'return ')
  const run = new Function('document', executable) as (document: Document) => ClassMap
  return run(document)
}

/** 从 `lib/client.js` 中截出 `const css = …` 到 class map 之前的注入片段。 */
function bundleInjectionSnippet(): string {
  const tagStart = BUNDLE.indexOf('const tagId = ')
  const cssStart = BUNDLE.lastIndexOf('const css = ', tagStart)
  const end = BUNDLE.indexOf('var panel_module_css_default = ', tagStart)
  if (tagStart < 0 || cssStart < 0 || end <= tagStart) {
    throw new Error('could not locate the CSS injection block in lib/client.js — run `npm run build`')
  }
  return BUNDLE.slice(cssStart, end)
}

/** 构建产物 `lib/client.js` 里的 class map(`dshwe-x` → 实际类名)。 */
function bundleClassMap(): ClassMap {
  const match = BUNDLE.match(/var panel_module_css_default = (\{[\s\S]*?\});/)
  if (match?.[1] === undefined) {
    throw new Error('could not locate the CSS class map in lib/client.js — run `npm run build`')
  }
  return JSON.parse(match[1]) as ClassMap
}

function runBundleSnippet(document: Document): ClassMap {
  const run = new Function('document', bundleInjectionSnippet()) as (document: Document) => void
  run(document)
  return bundleClassMap()
}

function seedStyleTag(document: Document, textContent: string): HTMLStyleElement {
  const tag = document.createElement('style')
  tag.dataset.plugin = PLUGIN_ID
  tag.dataset.pluginCss = TAG_ID
  tag.textContent = textContent
  document.head.appendChild(tag)
  return tag
}

/** 统计 style.textContent 被写入的次数,验证「内容不同才写」。 */
function countTextContentWrites(dom: BrowserDom): { writes: () => number; reset: () => void } {
  const prototype = dom.window.Node.prototype
  const original = Object.getOwnPropertyDescriptor(prototype, 'textContent')
  const get = original?.get
  const set = original?.set
  if (get === undefined || set === undefined) throw new Error('jsdom textContent accessor is unavailable')
  let writes = 0
  Object.defineProperty(prototype, 'textContent', {
    configurable: true,
    get(this: Node) {
      return get.call(this)
    },
    set(this: Node, value: string) {
      writes += 1
      set.call(this, value)
    },
  })
  return { writes: () => writes, reset: () => { writes = 0 } }
}

const injectors: Array<{ name: string; run: (document: Document) => Promise<ClassMap> | ClassMap }> = [
  {
    name: 'build plugin load() output',
    run: async (document) => runModuleCode(await loadPluginCode(), document),
  },
  {
    name: 'built lib/client.js injection snippet',
    run: (document) => runBundleSnippet(document),
  },
]

describe.each(injectors)('CSS injection — $name', (injector) => {
  it('replaces stale CSS in an existing style tag with the same tagId instead of skipping injection', async () => {
    const { window } = createDom()
    const document = window.document
    const existing = seedStyleTag(document, STALE_CSS)

    const classMap = await injector.run(document)

    const styles = document.head.querySelectorAll('style')
    expect(styles).toHaveLength(1)
    expect(styles[0]).toBe(existing)
    // 0.21.2 在这里保持旧内容(旧标签还在 → 跳过注入),新类名没有规则 → 整页无样式。
    expect(existing.textContent).not.toContain('STALEHASH')
    expect(existing.textContent).not.toBe(STALE_CSS)
    expect(existing.textContent).toContain(`.${classMap['dshwe-title']}`)
    expect(existing.textContent).toContain(`.${classMap['dshwe-panel']}`)
    expect(existing.dataset.plugin).toBe(PLUGIN_ID)
    expect(existing.dataset.pluginCss).toBe(TAG_ID)
  })

  it('creates exactly one style tag with plugin dataset attributes when none exists', async () => {
    const { window } = createDom()
    const document = window.document

    const classMap = await injector.run(document)

    const styles = document.head.querySelectorAll('style')
    expect(styles).toHaveLength(1)
    const tag = styles[0] as HTMLStyleElement
    expect(tag.parentElement).toBe(document.head)
    expect(tag.dataset.plugin).toBe(PLUGIN_ID)
    expect(tag.dataset.pluginCss).toBe(TAG_ID)
    expect(tag.textContent).toContain(`.${classMap['dshwe-title']}`)
  })

  it('only rewrites textContent when the CSS content actually differs', async () => {
    const dom = createDom()
    const document = dom.window.document
    const existing = seedStyleTag(document, STALE_CSS)
    const counter = countTextContentWrites(dom)

    await injector.run(document)
    expect(counter.writes()).toBe(1)
    expect(existing.textContent).not.toContain('STALEHASH')
    const updated = existing.textContent

    // 同一份 CSS 再执行一次(例如同一 bundle 重复装载):内容相同 → 不再写。
    await injector.run(document)
    expect(counter.writes()).toBe(1)
    expect(existing.textContent).toBe(updated)
    expect(document.head.querySelectorAll('style')).toHaveLength(1)
  })
})

/** 读取 tsdown 配置里实际生效的 cssModules pattern。 */
function configuredPattern(): string {
  const match = CONFIG_SRC.match(/cssModules:\s*\{[^}]*pattern:\s*['"]([^'"]+)['"]/s)
  if (match?.[1] === undefined) throw new Error('could not find cssModules.pattern in tsdown.config.ts')
  return match[1]
}

function classMapFor(css: string): ClassMap {
  const result = transform({
    filename: CSS_PATH,
    code: Buffer.from(css),
    minify: true,
    cssModules: { pattern: configuredPattern() },
  })
  const classes: ClassMap = {}
  for (const local of Object.keys(result.exports ?? {}).sort()) {
    classes[local] = result.exports![local].name
  }
  return classes
}

describe('CSS class names are stable across CSS content changes', () => {
  it('uses the path-based [hash]_[local] pattern, never [content-hash]', () => {
    const pattern = configuredPattern()
    expect(pattern).toBe('[hash]_[local]')
    expect(pattern).not.toContain('content-hash')
  })

  it('keeps identical class names when the same CSS file content changes, matching lib/client.js', () => {
    // 模拟 0.21.1→0.21.2 的 token 改动:同一文件、不同内容。
    const changedCss = `${PANEL_CSS}\n.dshwe-title{color:#123456;background:transparent}\n`
    expect(changedCss).not.toBe(PANEL_CSS)
    const original = classMapFor(PANEL_CSS)
    const changed = classMapFor(changedCss)
    const built = bundleClassMap()

    expect(changed).toEqual(original)
    for (const local of ['dshwe-title', 'dshwe-panel', 'dshwe-tree', 'dshwe-row']) {
      expect(original[local], local).toMatch(/^[A-Za-z0-9_-]+_dshwe-/)
      expect(changed[local], local).toBe(original[local])
      expect(built[local], local).toBe(original[local])
    }
  })
})
