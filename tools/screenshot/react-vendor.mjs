/**
 * Vendor bundle for the dev-only browser harness (never shipped).
 *
 * React 19 no longer publishes UMD builds, so the harness cannot load
 * `node_modules/react/umd/*.js` the way the React 18 harness did. This module
 * builds the two globals the harness page expects — `window.React`,
 * `window.ReactDOM` (with `createRoot` from `react-dom/client`) and the real
 * `react/jsx-runtime` — from the installed packages with rolldown (already a
 * tsdown dependency), and caches the output under `.vendor/` keyed by the
 * installed React version.
 *
 * The bundle is built on first server start; both `npm run smoke` and
 * `npm run screenshots` go through `serve.mjs`, so neither needs an extra step.
 */
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'rolldown'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const ENTRY = join(HERE, 'react-vendor-entry.js')
const OUT_DIR = join(HERE, '.vendor')
const OUT_FILE = join(OUT_DIR, 'react.js')
const STAMP_FILE = join(OUT_DIR, 'react.version')

/**
 * Build the React globals bundle unless the cached one matches the installed
 * React version.
 * @returns {Promise<string>} absolute path of the generated script.
 */
export async function ensureReactVendor() {
  const require = createRequire(import.meta.url)
  const version = require('react/package.json').version
  const stamp = await readFile(STAMP_FILE, 'utf8').catch(() => '')
  if (stamp.trim() === version) {
    const cached = await stat(OUT_FILE).catch(() => null)
    if (cached !== null && cached.size > 0) return OUT_FILE
  }

  await mkdir(OUT_DIR, { recursive: true })
  await build({
    input: ENTRY,
    platform: 'browser',
    transform: { define: { 'process.env.NODE_ENV': JSON.stringify('production') } },
    output: {
      dir: OUT_DIR,
      format: 'iife',
      entryFileNames: 'react.js',
      name: 'DshHarnessReact',
      sourcemap: false,
    },
  })
  await writeFile(STAMP_FILE, `${version}\n`)
  return OUT_FILE
}
