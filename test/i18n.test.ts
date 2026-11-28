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
