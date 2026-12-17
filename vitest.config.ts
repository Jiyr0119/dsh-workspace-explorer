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

/**
 * 两个项目,彼此隔离:
 * - `node`:现有的纯单元 / 接线测试(test/**\/*.test.ts),环境 node,不变;
 * - `dom`:新增的 DOM 集成测试(test/dom/**\/*.test.tsx),环境 jsdom,
 *   用 React Testing Library 渲染真实组件,并加载 jest-dom / DOM shim 的 setup。
 *
 * 分开是为了让 265 个既有测试继续跑在 node 里(快、无 DOM),只有新 UI
 * 门禁付 jsdom 的成本。
 */
export default defineConfig({
  // 注意:`test.projects` 下根级 plugins 不会下发给子项目,装饰器转换必须
  // 在每个项目里各注册一次(见下),否则 node 项目导入 src/host 会语法错误。
  test: {
    projects: [
      {
        plugins: [standardDecorators],
        test: {
          name: 'node',
          environment: 'node',
          include: ['test/**/*.test.ts'],
          exclude: ['test/dom/**'],
        },
      },
      {
        plugins: [standardDecorators],
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['test/dom/**/*.test.tsx'],
          setupFiles: ['./test/dom/setup.ts'],
          // 默认 5s 超时保留:全局放宽会让真正卡死的 effect 15s 才失败(D4)。
          // 单例的 800 行渲染预算用例在本机实测约 5.2s,只在对应用例上显式
          // 放宽到 15s(见 test/dom/render-budget.test.tsx),不放宽整个项目。
        },
      },
    ],
  },
})
