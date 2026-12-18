/**
 * 可复现构建校验(dev-only,不随包发布)。
 *
 * 「同一份源码 → 同一份产物」不是口号,得能验证:这个脚本在干净临时目录里
 * (与仓库完全不同的绝对路径)再构建一次,然后逐文件比对 `lib/` 的字节。
 *
 * 0.19.0 之前这里会失败:CSS module 作用域名用 `[hash]_[local]`,而交给
 * lightningcss 的 filename 是带构建路径的绝对路径,换个 checkout 目录类名就变;
 * 虚拟模块 id 里的绝对路径还会被写进产物注释。现在虚拟模块 id 与 lightningcss
 * 的 filename 都用仓库相对路径,`[hash]_[local]` 因此只随仓库内文件路径变化,
 * 与 checkout 位置无关(CI 与本地构建出的 npm 包字节一致)。0.21.3 从
 * `[content-hash]_[local]` 改回 `[hash]_[local]`,是为了热更新时类名不随 CSS
 * 内容变化(见 tsdown.config.ts);这个检查继续守住路径无关性。
 *
 * Usage: `npm run repro`
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const SKIPPED = new Set(['node_modules', '.git', 'lib', '.playwright-mcp'])

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex')

/** 递归列出目录下所有文件的仓库相对路径(排序,保证报告稳定)。 */
async function listFiles(dir, base = dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const absolute = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (SKIPPED.has(entry.name)) continue
      files.push(...(await listFiles(absolute, base)))
    } else if (entry.isFile()) {
      files.push(relative(base, absolute).split(sep).join('/'))
    }
  }
  return files
}

async function hashTree(dir) {
  const map = new Map()
  for (const file of await listFiles(dir)) {
    map.set(file, sha256(await readFile(join(dir, file))))
  }
  return map
}

function build(cwd, label) {
  process.stdout.write(`building ${label} … `)
  execFileSync('npm', ['run', 'build'], { cwd, stdio: 'pipe' })
  process.stdout.write('ok\n')
}

const temporary = await mkdtemp(join(tmpdir(), 'dsh-we-repro-'))
try {
  // 1. 仓库里先构建一次(用户看到的产物就是这一份)。
  build(ROOT, 'in the repo')

  // 2. 把源码复制到另一个绝对路径,共用同一份 node_modules,再构建一次。
  await cp(ROOT, temporary, {
    recursive: true,
    filter: (source) => {
      const rel = relative(ROOT, source)
      if (rel === '') return true
      const head = rel.split(sep)[0]
      if (SKIPPED.has(head)) return false
      return true
    },
  })
  await symlink(join(ROOT, 'node_modules'), join(temporary, 'node_modules'), 'dir')
  build(temporary, `in ${temporary}`)

  // 3. 逐文件比对。
  const expected = await hashTree(join(ROOT, 'lib'))
  const actual = await hashTree(join(temporary, 'lib'))
  const all = [...new Set([...expected.keys(), ...actual.keys()])].sort()

  const differences = []
  for (const file of all) {
    const a = expected.get(file)
    const b = actual.get(file)
    if (a === b) continue
    differences.push({ file, repo: a ?? 'missing', copy: b ?? 'missing' })
  }

  // 4. 额外守卫:产物里不能出现本机的绝对路径(否则换台机器字节必然不同)。
  const leaks = []
  for (const [file, hash] of expected) {
    if (!file.endsWith('.js')) continue
    const text = await readFile(join(ROOT, 'lib', file), 'utf8')
    if (text.includes(ROOT)) leaks.push({ file, hash })
  }

  console.log(`\ncompared ${all.length} files under lib/`)
  if (differences.length === 0) {
    console.log(`  ✓ byte-identical from two different checkout paths`)
  } else {
    for (const item of differences) {
      console.log(`  ✗ ${item.file}\n      repo ${item.repo}\n      copy ${item.copy}`)
    }
  }
  if (leaks.length === 0) {
    console.log(`  ✓ no absolute build path leaked into the bundle`)
  } else {
    for (const item of leaks) console.log(`  ✗ ${item.file} contains the checkout path`)
  }

  const failed = differences.length > 0 || leaks.length > 0
  if (failed) {
    const report = join(ROOT, 'tools/repro/failure.json')
    await writeFile(report, JSON.stringify({ temporary, differences, leaks }, null, 2))
    console.error(`\nbuild is not reproducible — report: ${report}`)
    process.exitCode = 1
  }
} finally {
  await rm(temporary, { recursive: true, force: true })
}
