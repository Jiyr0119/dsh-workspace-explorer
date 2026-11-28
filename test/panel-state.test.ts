import { describe, expect, it } from 'vitest'
import {
  isRestorableRel, loadPanelState, PANEL_STATE_KEY_PREFIX, panelStateKey, parsePanelState, savePanelState,
} from '../src/client/panel-state'
import type { PanelStateSnapshot, PanelStateStorage } from '../src/client/panel-state'

/** 内存存储替身。 */
function memoryStorage(initial: Record<string, string> = {}): PanelStateStorage & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    getItem: (key) => (key in data ? data[key] as string : null),
    setItem: (key, value) => { data[key] = value },
    removeItem: (key) => { delete data[key] },
  }
}

describe('isRestorableRel', () => {
  it('accepts plain relative paths', () => {
    for (const value of ['a', 'a/b', 'src/client/index.tsx', '.hidden', 'a b/c']) {
      expect(isRestorableRel(value), value).toBe(true)
    }
  })

  it('rejects traversal, absolute, backslash and empty segments', () => {
    for (const value of ['', '/abs', '../x', 'a/../b', './a', 'a//b', 'a\\b', 0, null, undefined]) {
      expect(isRestorableRel(value), String(value)).toBe(false)
    }
  })
})

describe('parsePanelState', () => {
  it('keeps a well-formed snapshot', () => {
    expect(parsePanelState({ root: '/ws', expanded: ['src', 'src/client'], filter: 'ind', tab: 'settings' }))
      .toEqual({ root: '/ws', expanded: ['src', 'src/client'], filter: 'ind', tab: 'settings' })
  })

  it('defaults missing pieces and drops unknown tab values', () => {
    expect(parsePanelState({ root: null })).toEqual({ root: null, expanded: [], filter: '', tab: 'files' })
    expect(parsePanelState({ root: '/ws', tab: 'nope' })?.tab).toBe('files')
  })

  it('rejects a snapshot without a usable root', () => {
    expect(parsePanelState({ expanded: [] })).toBeNull()
    expect(parsePanelState({ root: 42 })).toBeNull()
    expect(parsePanelState(null)).toBeNull()
    expect(parsePanelState('x')).toBeNull()
  })

  it('filters out traversal and duplicate expanded entries', () => {
    const parsed = parsePanelState({ root: '/ws', expanded: ['src', '../etc', 'src', '/abs', 'lib'] })
    expect(parsed?.expanded).toEqual(['src', 'lib'])
  })

  it('caps oversized values', () => {
    const expanded = Array.from({ length: 500 }, (_, index) => `dir${index}`)
    expect(parsePanelState({ root: '/ws', expanded })?.expanded.length).toBeLessThanOrEqual(400)
    expect(parsePanelState({ root: '/ws', filter: 'x'.repeat(500) })?.filter).toBe('')
  })
})

describe('load/save round trip', () => {
  const session = 'session-1'
  const state: PanelStateSnapshot = { root: '/ws', expanded: ['src'], filter: 'read', tab: 'files' }

  it('writes under a versioned, session-scoped key', () => {
    const storage = memoryStorage()
    expect(savePanelState(session, state, storage)).toBe(true)
    expect(Object.keys(storage.data)).toEqual([`${PANEL_STATE_KEY_PREFIX}${session}`])
    expect(panelStateKey(session)).toBe(`${PANEL_STATE_KEY_PREFIX}${session}`)
    expect(loadPanelState(session, storage)).toEqual(state)
  })

  it('returns null for missing, corrupt or tampered data', () => {
    expect(loadPanelState(session, memoryStorage())).toBeNull()
    expect(loadPanelState(session, memoryStorage({ [panelStateKey(session)]: '{not json' }))).toBeNull()
    expect(loadPanelState(session, memoryStorage({ [panelStateKey(session)]: '{"root":7}' }))).toBeNull()
  })

  it('never throws when the storage itself fails', () => {
    const broken: PanelStateStorage = {
      getItem: () => { throw new Error('denied') },
      setItem: () => { throw new Error('denied') },
    }
    expect(loadPanelState(session, broken)).toBeNull()
    expect(savePanelState(session, state, broken)).toBe(false)
  })

  it('does nothing without a session id or storage', () => {
    expect(savePanelState(undefined, state, memoryStorage())).toBe(false)
    expect(savePanelState('', state, memoryStorage())).toBe(false)
    expect(savePanelState(session, state, null)).toBe(false)
    expect(loadPanelState(undefined, memoryStorage())).toBeNull()
    expect(loadPanelState(session, null)).toBeNull()
  })

  it('sanitises on write, so a tampered snapshot cannot be persisted', () => {
    const storage = memoryStorage()
    expect(savePanelState(session, { root: '/ws', expanded: ['../x'], filter: '', tab: 'files' }, storage)).toBe(true)
    expect(loadPanelState(session, storage)?.expanded).toEqual([])
  })
})
