import { describe, expect, it } from 'vitest'
import {
  loadRecentFiles, normalizeRecentPaths, recentEntries, RECENT_KEY_PREFIX, RECENT_MAX,
  recentFilesKey, recordRecentPath, saveRecentFiles,
} from '../src/client/recent'
import type { RecentStorage } from '../src/client/recent'

/** 内存存储替身(与 panel-state 测试同款)。 */
function memoryStorage(initial: Record<string, string> = {}): RecentStorage & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    getItem: (key) => (key in data ? data[key] as string : null),
    setItem: (key, value) => { data[key] = value },
    removeItem: (key) => { delete data[key] },
  }
}

const ROOT = '/ws/proj'
const SESSION = 'session-1'

describe('normalizeRecentPaths', () => {
  it('keeps absolute paths and removes duplicates in order', () => {
    expect(normalizeRecentPaths(['/a/b.ts', '/a/b.ts', '/a/c.ts'])).toEqual(['/a/b.ts', '/a/c.ts'])
    expect(normalizeRecentPaths(['C:\\ws\\a.ts', '/ws/a.ts'])).toEqual(['C:/ws/a.ts', '/ws/a.ts'])
  })

  it('rejects relative, empty, control-character and non-string values', () => {
    expect(normalizeRecentPaths(['a/b.ts', '', '  ', null, 42, './x', '/a/\u0000b'])).toEqual([])
    expect(normalizeRecentPaths('not-an-array')).toEqual([])
    expect(normalizeRecentPaths(undefined)).toEqual([])
  })

  it('caps the list at the documented maximum', () => {
    const raw = Array.from({ length: RECENT_MAX + 5 }, (_, index) => `/ws/f${index}.ts`)
    expect(normalizeRecentPaths(raw)).toHaveLength(RECENT_MAX)
    expect(normalizeRecentPaths(raw)[0]).toBe('/ws/f0.ts')
  })
})

describe('recordRecentPath', () => {
  it('prepends the newest path and moves a repeat to the front', () => {
    let list = recordRecentPath([], '/ws/a.ts')
    list = recordRecentPath(list, '/ws/b.ts')
    expect(list).toEqual(['/ws/b.ts', '/ws/a.ts'])
    list = recordRecentPath(list, '/ws/a.ts')
    expect(list).toEqual(['/ws/a.ts', '/ws/b.ts'])
  })

  it('evicts the oldest entry when full and ignores invalid paths', () => {
    let list: string[] = []
    for (let index = 0; index < RECENT_MAX + 1; index++) list = recordRecentPath(list, `/ws/f${index}.ts`)
    expect(list).toHaveLength(RECENT_MAX)
    expect(list).toContain(`/ws/f${RECENT_MAX}.ts`)
    expect(list).not.toContain('/ws/f0.ts')
    expect(recordRecentPath(['/ws/a.ts'], 'relative/path')).toEqual(['/ws/a.ts'])
  })
})

describe('recentEntries', () => {
  it('maps stored absolute paths onto the current root and skips other roots', () => {
    expect(recentEntries(ROOT, [`${ROOT}/src/a.ts`, '/elsewhere/b.ts', ROOT])).toEqual([
      { path: `${ROOT}/src/a.ts`, rel: 'src/a.ts', name: 'a.ts' },
    ])
  })

  it('returns nothing without a root and tolerates trailing slashes', () => {
    expect(recentEntries(null, [`${ROOT}/a.ts`])).toEqual([])
    expect(recentEntries(`${ROOT}/`, [`${ROOT}/a.ts`])).toEqual([
      { path: `${ROOT}/a.ts`, rel: 'a.ts', name: 'a.ts' },
    ])
  })

  it('keeps the filesystem root working (D6)', () => {
    // root='/' 曾因 normalizeRoot('/') === '' 而永远返回空列表
    expect(recentEntries('/', ['/src/a.ts', '/README.md'])).toEqual([
      { path: '/src/a.ts', rel: 'src/a.ts', name: 'a.ts' },
      { path: '/README.md', rel: 'README.md', name: 'README.md' },
    ])
  })
})

describe('load/save round trip', () => {
  it('writes under a versioned, session-scoped key', () => {
    const storage = memoryStorage()
    expect(saveRecentFiles(SESSION, [`${ROOT}/a.ts`], storage)).toBe(true)
    expect(Object.keys(storage.data)).toEqual([`${RECENT_KEY_PREFIX}${SESSION}`])
    expect(recentFilesKey(SESSION)).toBe(`${RECENT_KEY_PREFIX}${SESSION}`)
    expect(loadRecentFiles(SESSION, storage)).toEqual([`${ROOT}/a.ts`])
  })

  it('sanitises on write so tampered values cannot be persisted', () => {
    const storage = memoryStorage()
    expect(saveRecentFiles(SESSION, ['../etc/passwd', `${ROOT}/ok.ts`], storage)).toBe(true)
    expect(loadRecentFiles(SESSION, storage)).toEqual([`${ROOT}/ok.ts`])
  })

  it('returns an empty list for missing or corrupt data', () => {
    expect(loadRecentFiles(SESSION, memoryStorage())).toEqual([])
    expect(loadRecentFiles(SESSION, memoryStorage({ [recentFilesKey(SESSION)]: '{not json' }))).toEqual([])
    expect(loadRecentFiles(SESSION, memoryStorage({ [recentFilesKey(SESSION)]: '{"root":7}' }))).toEqual([])
  })

  it('never throws when the storage itself fails', () => {
    const broken: RecentStorage = {
      getItem: () => { throw new Error('denied') },
      setItem: () => { throw new Error('denied') },
    }
    expect(loadRecentFiles(SESSION, broken)).toEqual([])
    expect(saveRecentFiles(SESSION, [`${ROOT}/a.ts`], broken)).toBe(false)
  })

  it('does nothing without a session id or storage', () => {
    expect(saveRecentFiles(undefined, [`${ROOT}/a.ts`], memoryStorage())).toBe(false)
    expect(saveRecentFiles('', [`${ROOT}/a.ts`], memoryStorage())).toBe(false)
    expect(saveRecentFiles(SESSION, [`${ROOT}/a.ts`], null)).toBe(false)
    expect(loadRecentFiles(undefined, memoryStorage())).toEqual([])
    expect(loadRecentFiles(SESSION, null)).toEqual([])
  })
})
