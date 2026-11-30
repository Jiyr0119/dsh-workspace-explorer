import { describe, expect, it } from 'vitest'
import { DICTS, LOCALE_IDS } from '../src/client/locales'

/**
 * 词典一致性:支持 8 种语言后最容易犯的错是"某种语言少一句"或"占位符写错"。
 * 这里把三类问题全部钉死:
 * 1. key 集合必须与 zh(基准)完全相同;
 * 2. 每个字符串里的 `{name}` 占位符集合必须与基准一致;
 * 3. 值非空、且不是 key 本身(否则界面会显示英文点号键名)。
 */

/** 提取一句话里的占位符集合。 */
function placeholders(value: string): string[] {
  return [...value.matchAll(/\{([a-zA-Z]+)\}/g)].map((match) => match[1] as string).sort()
}

const BASE = DICTS.zh
const BASE_KEYS = Object.keys(BASE).sort()

describe('locale dictionaries', () => {
  it('ships the eight ids DSH knows, including its built-in six', () => {
    expect([...LOCALE_IDS]).toEqual(['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt'])
  })

  for (const id of LOCALE_IDS) {
    describe(id, () => {
      it('has exactly the base key set', () => {
        expect(Object.keys(DICTS[id]).sort()).toEqual(BASE_KEYS)
      })

      it('keeps every placeholder of the base string', () => {
        for (const key of BASE_KEYS) {
          expect(placeholders(DICTS[id][key] ?? ''), `${id}/${key}`).toEqual(placeholders(BASE[key] ?? ''))
        }
      })

      it('has non-empty values that are not the raw key', () => {
        for (const key of BASE_KEYS) {
          const value = DICTS[id][key] ?? ''
          expect(value.trim(), `${id}/${key}`).not.toBe('')
          expect(value, `${id}/${key}`).not.toBe(key)
        }
      })

      it('uses the same placeholder vocabulary only (no stray braces)', () => {
        for (const key of BASE_KEYS) {
          const value = DICTS[id][key] ?? ''
          // 去掉合法占位符后不应再出现未配对的括号
          expect(value.replace(/\{[a-zA-Z]+\}/g, ''), `${id}/${key}`).not.toMatch(/[{}]/)
        }
      })
    })
  }

  it('does not leave a non-English locale identical to English', () => {
    // 抽样:标题与几个高频词必须和英文不同,否则说明漏翻
    for (const id of ['ja', 'es', 'fr', 'de', 'ru', 'pt'] as const) {
      expect(DICTS[id]['panel.title'], id).not.toBe(DICTS.en['panel.title'])
      expect(DICTS[id]['tab.settings'], id).not.toBe(DICTS.en['tab.settings'])
      expect(DICTS[id]['refresh'], id).not.toBe(DICTS.en['refresh'])
    }
  })
})

describe('dictionary coverage', () => {
  it('defines every key the client code actually asks for', async () => {
    // 回归守卫:0.15 的「本轮改动」分组曾因漏键而在界面上显示原始 key。
    // 这里扫描客户端源码里的 tr('...') 调用,断言每个 key 都在基准词典里。
    const { readFile } = await import('node:fs/promises')
    const { readdir } = await import('node:fs/promises')
    const { join } = await import('node:path')
    const root = join(process.cwd(), 'src/client')
    const files = (await readdir(root)).filter((file) => file.endsWith('.ts') || file.endsWith('.tsx'))
    const used = new Set<string>()
    for (const file of files) {
      const source = await readFile(join(root, file), 'utf8')
      for (const match of source.matchAll(/\btr\('([^']+)'/g)) {
        const key = match[1]
        if (key !== undefined) used.add(key)
      }
    }
    expect(used.size).toBeGreaterThan(50)
    const missing = [...used].filter((key) => !(key in BASE)).sort()
    expect(missing).toEqual([])
  })
})
