/**
 * Capture the README screenshots from the real plugin components.
 *
 * Usage: `npm run screenshots`
 *
 * - starts the tiny static server from serve.mjs (repo root),
 * - drives the harness in Google Chrome via Playwright (`channel: 'chrome'`,
 *   i.e. the locally installed browser — nothing is downloaded),
 * - waits for the harness readiness flag (and, for the editor, performs the
 *   real edit + save flow),
 * - writes `assets/screenshots/*.png` at 2× device scale.
 *
 * Deterministic: fixed fixture data, fixed viewport, no random ids, no host
 * paths. Only the locally installed Chrome is required.
 */
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startServer } from './serve.mjs'

const OUT_DIR = fileURLToPath(new URL('../../assets/screenshots/', import.meta.url))
const VIEWPORT = { width: 1200, height: 800 }
const DEVICE_SCALE_FACTOR = 2

/**
 * One entry per generated file.
 * - `target` is the element captured (the panel column, or the editor dialog).
 * - `focus` seeds a roving-tabindex row so the keyboard focus ring is visible.
 */
const SCENES = [
  { scene: 'panel', file: 'panel.png', target: '#rightbar' },
  { scene: 'tree', file: 'tree.png', target: '#rightbar', focus: 'src/components/chat/Composer.tsx' },
  { scene: 'search', file: 'search.png', target: '#rightbar' },
  { scene: 'changes', file: 'changes.png', target: '#rightbar' },
  { scene: 'edit', file: 'edit.png', target: '#overlay-host [role="dialog"]', edit: 'src/lib/auth.ts' },
  { scene: 'settings', file: 'settings.png', target: '#rightbar' },
]

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms))

/** Read the IHDR width/height of a PNG buffer. */
function pngSize(buffer) {
  if (buffer.length < 24 || buffer.toString('ascii', 12, 16) !== 'IHDR') {
    throw new Error('captured file is not a PNG')
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

/** Wait until the harness either signals readiness or reports an error. */
async function waitForHarness(page) {
  await page.waitForFunction(
    () => document.body.dataset.ready === 'true' || Boolean(document.body.dataset.error),
    undefined,
    { timeout: 30000 },
  )
  const error = await page.evaluate(() => document.body.dataset.error ?? '')
  if (error !== '') throw new Error(`harness failed:\n${error}`)
}

/** Exercise the real editor: open it from the file context menu, edit, save, show the diff. */
async function driveEditor(page, rel) {
  await page.evaluate((path) => window.__harness.openEditor(path), rel)
  const textarea = page.locator('#overlay-host [role="dialog"] textarea')
  await textarea.waitFor({ state: 'visible', timeout: 10000 })
  await page.waitForFunction(
    () => {
      const field = document.querySelector('#overlay-host [role="dialog"] textarea')
      return field instanceof HTMLTextAreaElement && field.value.length > 500
    },
    undefined,
    { timeout: 10000 },
  )
  const after = await page.evaluate(() => window.__harness.editorData().after)
  await textarea.fill(after)
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await page.waitForFunction(
    () => {
      const dialog = document.querySelector('#overlay-host [role="dialog"]')
      return dialog !== null && (dialog.textContent ?? '').includes('已保存')
    },
    undefined,
    { timeout: 10000 },
  )
  const diff = page.locator('#overlay-host [role="dialog"] [role="group"][aria-label="差异"]')
  await diff.waitFor({ state: 'visible', timeout: 5000 })
  const lines = await diff.locator('div').allTextContents()
  if (!lines.some((line) => line.includes('verifySession')) || !lines.some((line) => line.startsWith('+'))) {
    throw new Error('the rendered diff does not show the saved change')
  }
}

async function captureScene(browser, origin, config) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
  })
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  try {
    await page.goto(`${origin}/tools/screenshot/harness.html?scene=${config.scene}`, { waitUntil: 'load' })
    await waitForHarness(page)

    if (config.focus !== undefined) {
      const focused = await page.evaluate((key) => window.__harness.focusNavKey(key), config.focus)
      if (!focused) throw new Error(`could not focus the tree row ${config.focus}`)
      await sleep(80)
      // Two real key presses: arrow navigation moves the roving focus, which makes
      // the browser paint the `:focus-visible` ring (programmatic focus alone may not).
      await page.keyboard.press('ArrowUp')
      await sleep(80)
      await page.keyboard.press('ArrowDown')
      await sleep(140)
      const ring = await page.evaluate(() => {
        const row = document.activeElement
        return row instanceof HTMLElement && row.getAttribute('role') === 'treeitem' && row.matches(':focus-visible')
      })
      if (!ring) throw new Error('the focused tree row is not in :focus-visible state')
    }

    if (config.edit !== undefined) await driveEditor(page, config.edit)

    if (pageErrors.length > 0) throw new Error('page errors:\n' + pageErrors.join('\n'))

    const target = page.locator(config.target)
    await target.waitFor({ state: 'visible', timeout: 10000 })
    await sleep(120)
    const box = await target.boundingBox()
    const buffer = await target.screenshot({ animations: 'disabled', caret: 'hide' })
    const { width, height } = pngSize(buffer)
    const expectedWidth = Math.round((box?.width ?? 0) * DEVICE_SCALE_FACTOR)
    const expectedHeight = Math.round((box?.height ?? 0) * DEVICE_SCALE_FACTOR)
    if (width !== expectedWidth || height !== expectedHeight) {
      throw new Error(
        `unexpected PNG size for ${config.file}: ${width}x${height} (element ${expectedWidth}x${expectedHeight})`,
      )
    }
    const path = resolve(OUT_DIR, config.file)
    await writeFile(path, buffer)
    const digest = createHash('sha256').update(buffer).digest('hex').slice(0, 12)
    console.log(`[screenshot] ${config.file.padEnd(12)} ${width}x${height}  ${String(buffer.length).padStart(7)} B  sha256:${digest}`)
    return { file: config.file, width, height, bytes: buffer.length, sha256: digest }
  } finally {
    await context.close()
  }
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true })
  const { server, origin } = await startServer(0)
  let browser
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true })
    console.log(`[screenshot] chrome ${browser.version()} · ${origin}`)
    const results = []
    for (const config of SCENES) results.push(await captureScene(browser, origin, config))
    console.log(`[screenshot] wrote ${results.length} files to assets/screenshots/`)
  } finally {
    if (browser !== undefined) await browser.close()
    server.close()
  }
}

main().catch((error) => {
  console.error('[screenshot] failed:', error && error.stack ? error.stack : error)
  process.exitCode = 1
})
