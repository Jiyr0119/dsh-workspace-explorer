import { defineConfig } from 'vitest/config'
import ts from 'typescript'

/**
 * 下放标准 TS 装饰器(与 `tsdown.config.ts` 里的构建期插件同一份转换)。
 *
 * Vitest 的 TS 转换走 esbuild,而 esbuild 不认识 ES 装饰器语法;`@Remote` 是
 * 标准装饰器,所以测试里也必须在 esbuild 之前用 TypeScript 自己降级,
 * 否则导入 `src/host/remote.ts` 会直接语法错误。
 */
const standardDecorators = {
  name: 'dsh-standard-decorators',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (!id.endsWith('.ts') || !/^\s*@[A-Za-z_$][\w$]*/mu.test(code)) return undefined
    const result = ts.transpileModule(code, {
      fileName: id,
      compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.ESNext, sourceMap: true },
    })
    return { code: result.outputText.replace(/\n?\/\/# sourceMappingURL=.*$/mu, '\n'), map: result.sourceMapText }
  },
}

export default defineConfig({
  plugins: [standardDecorators],
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
})
