/**
 * Browser smoke test for the panel (dev-only, never shipped).
 *
 * Why this exists: unit tests (vitest, jsdom) prove behaviour but have no layout
 * engine, so a deleted CSS rule can ship silently — that is exactly how 0.17.0
 * lost `.dshwe-body` / `.dshwe-tree-col` and the tree stopped scrolling while
 * every test stayed green. This runs the **built** client bundle in real Chrome
 * through the same harness the screenshots use, then asserts the things jsdom
 * cannot see: the computed layout chain, real scrolling, ARIA/keyboard wiring,
 * and that a row activation still hands the file to the platform preview.
 *
 * Usage:  npm run build && npm run smoke
 * Browser: the locally installed Google Chrome (`channel: 'chrome'`), no
 * download. Override with `SMOKE_CHANNEL=chromium` if Chrome is not available.
 */
import { chromium } from 'playwright'
import { access, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { startServer } from '../screenshot/serve.mjs'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const BUNDLE = fileURLToPath(new URL('../../lib/client.js', import.meta.url))
const CHANNEL = process.env.SMOKE_CHANNEL ?? 'chrome'
const VIEWPORT = { width: 1280, height: 560 }

const results = []
let current = null

function assert(condition, message, details) {
  if (condition) return
  const suffix = details === undefined ? '' : ` (${JSON.stringify(details)})`
  throw new Error(message + suffix)
}

async function check(name, run) {
  current = name
  try {
    const detail = await run()
    results.push({ name, ok: true, detail: typeof detail === 'string' ? detail : '' })
    console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    results.push({ name, ok: false, detail })
    console.log(`  ✗ ${name}\n      ${detail}`)
  } finally {
    current = null
  }
}

/** Read the layout facts the CSS regression used to break. */
const layoutFacts = () => {
  const tree = document.querySelector('#panel-host [role="tree"]')
  if (tree === null) throw new Error('no [role="tree"] inside #panel-host')
  const column = tree.parentElement
  const body = column.parentElement
  const panel = body.parentElement
  const style = (el) => getComputedStyle(el)
  return {
    panelDisplay: style(panel).display,
    panelDirection: style(panel).flexDirection,
    bodyDisplay: style(body).display,
    bodyOverflow: style(body).overflow,
    bodyMinHeight: style(body).minHeight,
    columnDisplay: style(column).display,
    columnDirection: style(column).flexDirection,
    treeOverflowY: style(tree).overflowY,
    treeClientHeight: tree.clientHeight,
  }
}

const scrollFacts = () => {
  const tree = document.querySelector('#panel-host [role="tree"]')
  const rows = Array.from(tree.querySelectorAll('[role="treeitem"]'))
  const before = { clientHeight: tree.clientHeight, scrollHeight: tree.scrollHeight }
  tree.scrollTop = 1e9
  const last = rows[rows.length - 1]
  const treeRect = tree.getBoundingClientRect()
  const lastRect = last.getBoundingClientRect()
  return {
    rows: rows.length,
    clientHeight: before.clientHeight,
    scrollHeight: before.scrollHeight,
    scrollTop: Math.round(tree.scrollTop),
    overscroll: before.scrollHeight - before.clientHeight,
    lastRowVisible: lastRect.top >= treeRect.top - 1 && lastRect.bottom <= treeRect.bottom + 1,
  }
}

async function main() {
  try {
    await access(BUNDLE)
  } catch {
    console.error('lib/client.js is missing — run `npm run build` first.')
    process.exit(2)
  }

  const { server, origin } = await startServer(0)
  let browser
  try {
    browser = await chromium.launch({ channel: CHANNEL })
  } catch (error) {
    await new Promise((resolvePromise) => server.close(resolvePromise))
    console.error(
      `could not launch Chrome (channel: ${CHANNEL}): ${error instanceof Error ? error.message : String(error)}\n` +
        'Install Google Chrome, or run `npx playwright install chromium` and set SMOKE_CHANNEL=chromium.',
    )
    process.exit(2)
  }
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 })
  const page = await context.newPage()

  const consoleErrors = []
  const pageErrors = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => pageErrors.push(error.message))

  let failureShot = null
  try {
    await page.goto(`${origin}/tools/screenshot/harness.html?scene=panel`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => document.body.dataset.ready === 'true' || Boolean(document.body.dataset.error),
      undefined,
      { timeout: 30000 },
    )

    console.log('\nBrowser smoke (real Chrome, built bundle)\n')

    await check('boots the built client bundle through the module loader', async () => {
      const info = await page.evaluate(() => ({
        ready: document.body.dataset.ready,
        error: document.body.dataset.error ?? '',
        scene: document.body.dataset.scene,
        modules: (window.__harness && window.__harness.requiredModules) || [],
      }))
      assert(info.error === '', `harness failed: ${info.error}`)
      assert(info.ready === 'true', 'harness never reached ready state')
      assert(info.modules.includes('react'), 'platform modules were not injected', info.modules)
      return `scene=${info.scene}, modules=${info.modules.join(', ')}`
    })

    await check('renders without console or runtime errors', async () => {
      assert(pageErrors.length === 0, 'page errors', pageErrors)
      assert(consoleErrors.length === 0, 'console errors', consoleErrors)
      return '0 errors'
    })

    await check('applies the CSS module to the panel layout chain', async () => {
      const facts = await page.evaluate(layoutFacts)
      assert(facts.panelDisplay === 'flex', 'panel is not a flex column', facts)
      assert(facts.panelDirection === 'column', 'panel flex-direction changed', facts)
      assert(facts.bodyDisplay === 'flex', '.dshwe-body lost display:flex — stylesheet or rule missing', facts)
      assert(facts.bodyOverflow === 'hidden', '.dshwe-body lost overflow:hidden', facts)
      assert(facts.columnDisplay === 'flex', '.dshwe-tree-col lost display:flex', facts)
      assert(facts.columnDirection === 'column', '.dshwe-tree-col lost flex-direction:column', facts)
      assert(facts.treeOverflowY === 'auto', 'the tree is not a scroll container', facts)
      assert(facts.treeClientHeight > 0, 'the tree has no height', facts)
      return `body=${facts.bodyDisplay}, column=${facts.columnDisplay}, tree.overflow-y=${facts.treeOverflowY}`
    })

    await check('leaks no unscoped CSS-module class names into the DOM', async () => {
      const leaked = await page.evaluate(() =>
        Array.from(document.querySelectorAll('#panel-host [class]'))
          .flatMap((element) => Array.from(element.classList))
          .filter((token) => /^dshwe-/.test(token)),
      )
      assert(leaked.length === 0, 'class names fell back to the raw CSS-module key', leaked.slice(0, 5))
      return 'all class names scoped'
    })

    await check('exposes ARIA tree semantics with a roving tabindex', async () => {
      const facts = await page.evaluate(() => {
        const tree = document.querySelector('#panel-host [role="tree"]')
        const items = Array.from(tree.querySelectorAll('[role="treeitem"]'))
        const dirs = items.filter((item) => item.hasAttribute('aria-expanded'))
        const tabbable = items.filter((item) => item.getAttribute('tabindex') === '0')
        return {
          items: items.length,
          withLevel: items.filter((item) => Number(item.getAttribute('aria-level')) >= 1).length,
          dirs: dirs.length,
          tabbable: tabbable.length,
          label: tree.getAttribute('aria-label'),
        }
      })
      assert(facts.items >= 16, 'too few rows rendered', facts)
      assert(facts.withLevel === facts.items, 'some rows have no aria-level', facts)
      assert(facts.dirs > 0, 'no expandable directory rows', facts)
      assert(facts.tabbable === 1, 'roving tabindex expects exactly one tabbable row', facts)
      assert(Boolean(facts.label), 'the tree has no accessible name', facts)
      return `${facts.items} rows, ${facts.dirs} dirs, aria-label="${facts.label}"`
    })

    await check('scrolls the tree inside the panel to the last row', async () => {
      const facts = await page.evaluate(scrollFacts)
      assert(facts.overscroll > 40, 'nothing to scroll — the layout check above already failed', facts)
      assert(facts.scrollTop > 0, 'setting scrollTop had no effect: the tree is not the scroll container', facts)
      assert(facts.lastRowVisible, 'the last row never became visible', facts)
      return `${facts.rows} rows, ${facts.scrollHeight}px content in ${facts.clientHeight}px viewport, scrolled to ${facts.scrollTop}`
    })

    await check('moves focus with the arrow and End keys', async () => {
      const activeKey = () =>
        page.evaluate(() => {
          const active = document.activeElement
          return active instanceof HTMLElement ? active.dataset.navKey ?? null : null
        })
      /** 轮询等焦点落到期望的行(方向键的 focus() 走 rAF,不能同步断言)。 */
      const waitForActiveKey = async (predicate, label, timeout = 4000) => {
        const deadline = Date.now() + timeout
        while (Date.now() < deadline) {
          if (predicate(await activeKey())) return
          await page.waitForTimeout(50)
        }
        throw new Error(`${label} did not move focus (still on ${await activeKey()})`)
      }

      const start = await page.evaluate(() => {
        const row = document.querySelector('#panel-host [role="treeitem"][tabindex="0"]')
        if (row === null) throw new Error('no tabbable row')
        row.focus()
        return row.dataset.navKey
      })
      // 聚焦会触发 onFocus → setFocusedKey → 重渲染;等这次提交落地再按键,否则方向键会读到旧焦点。
      await page.waitForTimeout(120)

      await page.keyboard.press('ArrowDown')
      await waitForActiveKey((key) => key !== null && key !== start, 'ArrowDown')
      const moved = await activeKey()

      const last = await page.evaluate(() => {
        const rows = Array.from(document.querySelectorAll('#panel-host [role="treeitem"]'))
        return rows[rows.length - 1].dataset.navKey
      })
      await page.keyboard.press('End')
      await waitForActiveKey((key) => key === last, 'End')

      return `${start} → ${moved} → ${last}`
    })

    await check('filters by file name and content', async () => {
      const input = page.locator('#panel-host input[type="text"]').first()
      await input.fill('auth')
      await page.waitForFunction(() => document.querySelector('#panel-host mark') !== null, undefined, {
        timeout: 10000,
      })
      const text = await page.evaluate(() => document.getElementById('panel-host').textContent ?? '')
      assert(text.includes('内容匹配'), 'content-search group is missing', text.slice(0, 120))
      assert(/文件名匹配|name match|ファイル名/.test(text), 'name-search group is missing', text.slice(0, 120))
      await input.fill('')
      await page.waitForFunction(
        () => document.querySelectorAll('#panel-host [role="treeitem"]').length >= 16,
        undefined,
        { timeout: 10000 },
      )
      return 'name + content hits, then cleared'
    })

    await check('switches to the settings tab and back', async () => {
      await page.getByRole('tab', { name: '设置' }).click()
      await page.waitForFunction(
        () => document.querySelectorAll('#panel-host [role="switch"]').length >= 2,
        undefined,
        { timeout: 10000 },
      )
      const switches = await page.evaluate(() => document.querySelectorAll('#panel-host [role="switch"]').length)
      await page.getByRole('tab', { name: '文件' }).click()
      await page.waitForFunction(() => document.querySelector('#panel-host [role="tree"]') !== null, undefined, {
        timeout: 10000,
      })
      return `${switches} settings switches`
    })

    await check('hands an activated file to the platform preview', async () => {
      const key = await page.evaluate(() => {
        window.__harness.calls.openResource.length = 0
        const tree = document.querySelector('#panel-host [role="tree"]')
        tree.scrollTop = 0
        const row = Array.from(tree.querySelectorAll('[role="treeitem"]')).find(
          (item) => !item.hasAttribute('aria-expanded') && String(item.dataset.navKey).includes('.'),
        )
        row.click()
        return row.dataset.navKey
      })
      await page.waitForFunction(() => window.__harness.calls.openResource.length > 0, undefined, {
        timeout: 5000,
      })
      const calls = await page.evaluate(() => window.__harness.calls.openResource)
      const address = calls[0].address
      assert(address.startsWith('dsh-resource://file/'), 'not a platform file resource', address)
      assert(!address.includes('undefined'), 'resource address is malformed', address)
      return `${key} → ${address.slice(0, 60)}…`
    })

    await check('opens the editor modal and closes it with Escape', async () => {
      await page.evaluate(() => window.__harness.openEditor('src/lib/auth.ts'))
      const dialog = page.locator('#overlay-host [role="dialog"]')
      await dialog.waitFor({ state: 'visible', timeout: 10000 })
      const lines = await page.evaluate(() => {
        const field = document.querySelector('#overlay-host [role="dialog"] textarea')
        return field instanceof HTMLTextAreaElement ? field.value.split('\n').length : 0
      })
      assert(lines > 5, 'the editor did not load the file', lines)
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'detached', timeout: 10000 })
      return `${lines} lines loaded, dialog closed`
    })
  } finally {
    const failed = results.filter((result) => !result.ok)
    if (failed.length > 0) {
      await mkdir(HERE, { recursive: true })
      failureShot = `${HERE}failure.png`
      await page.screenshot({ path: failureShot, fullPage: true }).catch(() => {})
      await writeFile(`${HERE}failure.json`, JSON.stringify({ results, consoleErrors, pageErrors, current }, null, 2))
    }
    await browser.close()
    await new Promise((resolvePromise) => server.close(resolvePromise))
  }

  const failed = results.filter((result) => !result.ok)
  if (failed.length > 0) {
    console.error(`\n${failed.length}/${results.length} browser checks failed.`)
    if (failureShot !== null) console.error(`Screenshot: ${failureShot}`)
    process.exit(1)
  }
  console.log(`\n${results.length}/${results.length} browser checks passed.`)
}

await main()
