/**
 * DSH 0.4 适配的清单与文档守卫(v0.21.8)。
 *
 * 独立包没有构建期平台契约生成,清单(engines / peer / devDeps / dsh.client.inject)
 * 与 README / CHANGELOG 的兼容声明是安装与升级判定的唯一入口;这里把 0.4.0-rc.1
 * 的对齐结果钉死,避免后续依赖改动悄悄退回 0.3 线。
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const ROOT = new URL('..', import.meta.url)
const read = (path: string): string => readFileSync(new URL(path, ROOT), 'utf8')
const pkg = JSON.parse(read('package.json')) as {
  version: string
  engines: Record<string, string>
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  peerDependencies: Record<string, string>
  dsh: { client: { inject: string[] } }
}

describe('DSH 0.4 compatibility manifest', () => {
  it('bumps the package to 0.21.8', () => {
    expect(pkg.version).toBe('0.21.8')
  })

  it('accepts DSH 0.4.0-rc.1 (and only the 0.4 line) through engines.dsh', () => {
    // 0.4 起采用同一写法 `>=0.4.0-rc.1 <0.5.0-0`:接受 0.4.0-rc.1,排除 0.5.0-0。
    expect(pkg.engines.dsh).toBe('>=0.4.0-rc.1 <0.5.0-0')
    expect(pkg.engines.dsh).toContain('>=0.4.0-rc.1')
    expect(pkg.engines.dsh).toContain('<0.5.0-0')
  })

  it('aligns cordis to ~4.3.0 in both peer and dev dependencies', () => {
    expect(pkg.peerDependencies['@deepseek-ai/cordis']).toBe('~4.3.0')
    expect(pkg.devDependencies['@deepseek-ai/cordis']).toBe('~4.3.0')
  })

  it('pins every @deepseek-ai/dsh-* devDependency to 0.4.0-rc.1', () => {
    const dshDeps = Object.entries(pkg.devDependencies)
      .filter(([name]) => name.startsWith('@deepseek-ai/dsh-'))
    expect(dshDeps.length).toBeGreaterThanOrEqual(13)
    for (const [name, version] of dshDeps) {
      expect(version, name).toBe('0.4.0-rc.1')
    }
    // inputTriggers 服务在 0.4 移入独立包;类型从它的 /client 导入。
    expect(pkg.devDependencies['@deepseek-ai/dsh-client-input-trigger']).toBe('0.4.0-rc.1')
  })

  it('lists the new input trigger service row while keeping the menu row', () => {
    // 0.4:inputTriggers 由 dsh-client-input-trigger 提供,ui-input-trigger 仍负责菜单。
    expect(pkg.dsh.client.inject).toContain('@deepseek-ai/dsh-client-input-trigger')
    expect(pkg.dsh.client.inject).toContain('@deepseek-ai/dsh-client-ui-input-trigger')
    // commandUi 的服务定义由标准 Web 组合里的 dsh-client-commands 提供;本包只注入服务。
    expect(pkg.dsh.client.inject).toContain('@deepseek-ai/dsh-client-ui-commands')
  })
})

describe('0.4 compatibility documentation', () => {
  it('updates both READMEs and the changelog for the 0.4 line', () => {
    for (const file of ['README.md', 'README.zh.md']) {
      const text = read(file)
      expect(text, file).toContain('DSH-0.4.0--rc.x')
      expect(text, file).toContain('v0.21.8')
      expect(text, file).toContain('0.4.0-rc.1')
    }
    const changelog = read('CHANGELOG.md')
    expect(changelog).toMatch(/^## 0\.21\.8 \(2026-12-28\)/m)
    expect(changelog).toContain('0.4.0-rc.1')
  })
})
