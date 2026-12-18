/**
 * tsdown build: host half (lib/index.js, ESM node) + browser client bundle
 * (lib/client.js, CJS closure factory via window.__ModuleLoader__.load).
 * Mirrors the official DSH client-bundle preset (packages/client/tsdown.client.ts):
 * externals resolve through the loader module table; CSS modules compile
 * inline via lightningcss and inject <style data-plugin> tags; everything
 * else inlines.
 */
import { readFile } from 'node:fs/promises'
import { basename, dirname, relative as relativePath, resolve as resolvePath, sep } from 'node:path'
import type { UserConfig } from 'tsdown'
import { transform } from 'lightningcss'
import ts from 'typescript'

const ID = '@jiyr0119/dsh-workspace-explorer'

/** Loader module-table seed (mirror of apps/web platform.ts in DSH 0.2.0). */
const PLATFORM_MODULES = [
  'react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', '@deepseek-ai/cordis',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-dockkit',
] as const
const CLIENT_EXTERNALS: readonly string[] = [...PLATFORM_MODULES]

/**
 * 下放标准 TypeScript 装饰器(平台 `TypertRemoteService` 的 `@Remote`)。
 *
 * rolldown/oxc 不会替我们降级 ES 装饰器语法,而 DSH 的 Host 半区必须能在普通
 * Node 里执行:这里在打包前用 TypeScript 自己的 transpileModule 做与官方
 * `@deepseek-ai/dsh-typert-generator/tsdown` 的 `decoratorPlugin()` 相同的转换
 * (官方包不适用于本仓的独立包布局,见 ROADMAP 0.14 spike)。
 */
const TYPESCRIPT_MODULE = /^[^?]*\.[cm]?tsx?(?:\?|$)/
const DECORATOR_SYNTAX = /^\s*@[A-Za-z_$][\w$]*/mu
const standardDecorators = {
  name: 'dsh-standard-decorators',
  transform: {
    filter: { id: TYPESCRIPT_MODULE },
    handler(code: string, id: string) {
      if (!TYPESCRIPT_MODULE.test(id) || !DECORATOR_SYNTAX.test(code)) return
      const file = id.replace(/\?.*$/su, '')
      const result = ts.transpileModule(code, {
        fileName: file,
        compilerOptions: {
          target: ts.ScriptTarget.ES2024,
          module: ts.ModuleKind.ESNext,
          ...file.endsWith('x') ? { jsx: ts.JsxEmit.ReactJSX } : {},
          sourceMap: true,
        },
      })
      return {
        code: result.outputText.replace(/\n?\/\/# sourceMappingURL=.*$/mu, '\n'),
        map: result.sourceMapText,
      }
    },
  },
}

const CSS_PREFIX = '\0dsh-css:'
const CSS_SUFFIX = '.mjs'

/** 仓库相对路径(统一用 `/`),用于虚拟模块 id 与产物注释:跨 checkout 目录稳定。 */
function toProjectPath(abs: string): string {
  return relativePath(process.cwd(), abs).split(sep).join('/')
}

/** Browser-safe wire layers a client bundle may inline. */
const INLINE_SAFE = /^@deepseek-ai\/dsh-(host-apiproxy|session|llm|tools|brand)(\/|$)/

const nodeLib: UserConfig = {
  name: ID,
  entry: ['src/index.ts'],
  outDir: 'lib',
  format: ['esm'],
  platform: 'node',
  target: 'es2022',
  fixedExtension: false,
  dts: false,
  // 平台包由 DSH 运行时解析(安装树供给 profile 插件,见 `dsh-app-boot` 的
  // `createRuntimeResolution`),所以它们不是本包的运行时依赖,构建期显式外置:
  // 打进产物会绕过平台的单实例保证(尤其是 `cordis`/Typert 协议对象身份)。
  deps: {
    neverBundle: [
      '@deepseek-ai/dsh-atomic-write',
      '@deepseek-ai/dsh-typert-protocol',
      '@deepseek-ai/dsh-util-ripgrep',
    ],
  },
  // 标准装饰器降级:Host 产物必须是普通 Node 可执行的 ESM。
  plugins: [standardDecorators],
  // 不清空 lib:声明文件由 `tsc -p tsconfig.build.json` 生成,单独跑 tsdown 时
  // 清空会把 lib/types 一起删掉(CI 走 `npm run build` 才顺序正确)。
  clean: false,
}

const client: UserConfig = {
  name: `${ID}/client`,
  entry: { client: 'src/client/index.tsx' },
  outDir: 'lib',
  format: 'cjs',
  platform: 'browser',
  dts: false,
  sourcemap: false,
  clean: false,
  external: [...CLIENT_EXTERNALS],
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env.MODE': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env': JSON.stringify({ MODE: process.env.NODE_ENV ?? 'production' }),
  },
  noExternal: (id: string) => (CLIENT_EXTERNALS.includes(id) ? undefined : true),
  plugins: [
    {
      name: 'dsh-client-bundle-purity',
      resolveId(source: string) {
        if (!source.startsWith('@deepseek-ai/')) return null
        if (CLIENT_EXTERNALS.includes(source)) return null
        if (INLINE_SAFE.test(source)) return null
        throw new Error(`client bundle purity: "${source}" is not a platform module — collaborate through cordis services`)
      },
    },
    {
      name: 'dsh-css-modules-inline',
      resolveId(source: string, importer: string | undefined) {
        if (!source.endsWith('.module.css')) return null
        const abs = importer !== undefined ? resolvePath(dirname(importer), source) : source
        // 虚拟 id 用「仓库相对路径」而不是绝对路径:它会被 rolldown 原样写进产物注释,
        // 绝对路径会让同一份源码在不同机器/不同 checkout 目录下产出不同字节(破坏可复现构建)。
        return CSS_PREFIX + toProjectPath(abs) + CSS_SUFFIX
      },
      async load(virtualId: string) {
        if (!virtualId.startsWith(CSS_PREFIX)) return null
        const projectPath = virtualId.slice(CSS_PREFIX.length, -CSS_SUFFIX.length)
        const fileId = resolvePath(process.cwd(), projectPath)
        this.addWatchFile(fileId)
        const source = await readFile(fileId)
        const { code, exports: cssExports } = transform({
          filename: projectPath,
          code: source,
          // 类名必须跨版本稳定:热更新时旧 DOM(已渲染的 `dshwe-*` 类)不会重渲染,
          // 若用 `[content-hash]` 让类名随 CSS 内容变化,新 JS 的类名在旧 style 标签里
          // 找不到规则 → 整页无样式(0.21.1→0.21.2 对比度 token 改动即必现)。
          // `[hash]` 只由上面的仓库相对 `projectPath` 派生:改内容不改类名,换 checkout
          // 目录也不改(可复现);类本身已有 `dshwe-` 前缀,无需内容哈希做隔离。
          cssModules: { pattern: '[hash]_[local]' },
          minify: true,
        })
        // 排序后的键让产物可复现:lightningcss 的 exports 遍历顺序不稳定,
        // 未排序时同一份源码每次构建都会产生 key 顺序不同的 class map(内容等价但 diff 噪声大)。
        const classMap: Record<string, string> = {}
        const exported: Record<string, { name: string }> = cssExports ?? {}
        for (const local of Object.keys(exported).sort()) classMap[local] = exported[local].name
        const tagId = `${ID}/${basename(fileId)}`
        return [
          `const css = ${JSON.stringify(code.toString())};`,
          `const tagId = ${JSON.stringify(tagId)};`,
          `if (typeof document !== 'undefined') {`,
          `  const existing = document.querySelector('style[data-plugin-css=' + JSON.stringify(tagId) + ']');`,
          `  if (existing !== null) {`,
          // 热更新:旧 style 标签还在,但 CSS 内容可能已变。更新其内容而不是跳过注入,
          // 否则旧标签里的旧规则/旧类名会让整个面板失去样式。内容相同则不写,避免无谓重排。
          `    if (existing.textContent !== css) existing.textContent = css;`,
          `  } else {`,
          `    const tag = document.createElement('style');`,
          `    tag.dataset.plugin = ${JSON.stringify(ID)};`,
          '    tag.dataset.pluginCss = tagId;',
          '    tag.textContent = css;',
          '    document.head.appendChild(tag);',
          '  }',
          '}',
          `export default ${JSON.stringify(classMap)};`,
        ].join('\n')
      },
    },
  ],
  outputOptions: {
    entryFileNames: 'client.js',
    banner: `window.__ModuleLoader__.load({ id: ${JSON.stringify(ID)}, factory: (require) => {`,
    footer: 'return module.exports; } });',
    intro: 'var module = { exports: {} }; var exports = module.exports;',
  },
}

export default [nodeLib, client]
