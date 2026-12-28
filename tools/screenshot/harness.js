/**
 * Screenshot harness for dsh-workspace-explorer (dev-only, never shipped).
 *
 * It loads the *built* browser bundle (`/lib/client.js`) exactly like DSH does —
 * through a `window.__ModuleLoader__` that resolves platform modules from the
 * React 18 UMD globals — then drives the real `apply(ctx)` with a fake Cordis
 * context and mounts the real registered components:
 *
 *   - `sidebar.right.pane.tab`            → TabBody   (the explorer tab body)
 *   - `conversation.session.header.utilities` → the header capsule button
 *   - `shell.overlay` (editor)            → EditorHost (the edit dialog)
 *
 * Data arrives through the same `ctx.remote.workspaceFiles` /
 * `ctx.remote.workspaceExplorer` faces the production code calls; see
 * fixtures.js. Nothing about the panel is re-implemented here.
 *
 * `?scene=` selects the fixture state (panel / tree / search / changes /
 * settings / edit). When done the page sets `body[data-ready]`.
 */
(function () {
  'use strict'

  var ID = '@jiyr0119/dsh-workspace-explorer'
  var F = window.__FIXTURES
  var params = new URLSearchParams(location.search)
  var scene = params.get('scene') || 'panel'
  document.body.dataset.scene = scene

  /** Per-scene panel state: expanded dirs / search text / active tab. */
  var SCENES = {
    panel: { expanded: ['', 'src', 'src/app'], filter: '', tab: 'files', minRows: 16 },
    tree: { expanded: ['', 'src', 'src/components', 'src/components/chat'], filter: '', tab: 'files', minRows: 16 },
    search: { expanded: ['', 'src'], filter: 'auth', tab: 'files', minRows: 1 },
    changes: { expanded: ['', 'src'], filter: '', tab: 'files', minRows: 14 },
    settings: { expanded: [''], filter: '', tab: 'settings', minRows: 0 },
    edit: { expanded: ['', 'src', 'src/lib'], filter: '', tab: 'files', minRows: 8 },
  }
  var sceneCfg = SCENES[scene] || SCENES.panel

  var diagnostics = { errors: [], requiredModules: [] }

  window.addEventListener('error', function (event) {
    diagnostics.errors.push(String((event.error && event.error.stack) || event.message))
  })
  window.addEventListener('unhandledrejection', function (event) {
    diagnostics.errors.push('unhandledrejection: ' + String(event.reason))
  })

  // ------------------------------------------------------------------
  // `__ModuleLoader__` + `react/jsx-runtime` shim
  // ------------------------------------------------------------------

  /** React 19 has no UMD build; serve.mjs bundles the real runtime as a global. */
  var jsxRuntime = window.__DSH_JSX_RUNTIME || (function () {
    function jsxImpl(type, props, key) {
      var config = {}
      if (props !== null && props !== undefined) {
        for (var name in props) {
          if (name === 'key') continue
          config[name] = props[name]
        }
      }
      if (key !== undefined) config.key = key
      return window.React.createElement(type, config)
    }
    return { Fragment: window.React.Fragment, jsx: jsxImpl, jsxs: jsxImpl, jsxDEV: jsxImpl }
  })()

  var bundles = new Map()

  window.__ModuleLoader__ = {
    load: function (entry) {
      var exports = entry.factory(function require(name) {
        diagnostics.requiredModules.push(name)
        if (name === 'react') return window.React
        if (name === 'react/jsx-runtime') return jsxRuntime
        throw new Error('harness: platform module is not shimmed: ' + name)
      })
      bundles.set(entry.id, exports)
    },
  }

  var script = document.createElement('script')
  script.src = '/lib/client.js'
  script.async = false
  script.onload = function () {
    boot().catch(fail)
  }
  script.onerror = function () {
    fail(new Error('could not load /lib/client.js (did you run `npm run build`?)'))
  }
  document.head.appendChild(script)

  function fail(error) {
    var message = String((error && error.stack) || error)
    diagnostics.errors.push(message)
    document.body.dataset.error = message
    console.error('[harness]', error)
  }

  // ------------------------------------------------------------------
  // Fake Cordis context (same shape as test/dom/harness.tsx)
  // ------------------------------------------------------------------

  function utf8Bytes(text) {
    return new TextEncoder().encode(text).length
  }

  function remoteFailure(code) {
    return { ok: false, error: { code: code, message: code } }
  }

  /**
   * DSH 0.4 workspaceFiles methods take a WorkspaceLocation ({ path, hostId? })
   * rather than a bare path. Accept both spellings so the static harness keeps
   * working with fixtures written against either release.
   */
  function locationPath(location) {
    return typeof location === 'string' ? location : String(location && location.path)
  }

  /** `ctx.remote.workspaceFiles` (official platform face). */
  function makeWorkspaceFilesFace() {
    return {
      list: function (sessionId, location) {
        var abs = locationPath(location).replace(/\/+$/, '')
        var entries = F.listings[abs]
        if (entries === undefined) return Promise.resolve(remoteFailure('workspace-file/not-found'))
        var rel = abs === F.root ? '' : abs.slice(F.root.length + 1)
        return Promise.resolve({ ok: true, value: { path: rel, entries: entries, truncated: false } })
      },
      read: function (sessionId, location) {
        var absPath = locationPath(location)
        var rel = String(absPath).indexOf(F.root + '/') === 0 ? String(absPath).slice(F.root.length + 1) : ''
        var text = F.files[rel]
        if (typeof text !== 'string') return Promise.resolve(remoteFailure('workspace-file/not-found'))
        return Promise.resolve({
          ok: true,
          value: {
            absolutePath: absPath,
            version: 'v1-3f9c',
            bytes: utf8Bytes(text),
            offset: 1,
            text: text,
            lines: text.split('\n').length,
            eof: true,
          },
        })
      },
      stat: function () {
        return Promise.resolve(remoteFailure('workspace-file/not-found'))
      },
      search: function (sessionId, location, request) {
        var matches = F.nameSearch[request.query] || []
        return Promise.resolve({ ok: true, value: { matches: matches, truncated: false, incomplete: false } })
      },
      // Watchers only need to be well-formed async iterables; static shots have no live frames.
      changes: async function* () {},
    }
  }

  /** `ctx.remote.workspaceExplorer` (this plugin's own Host face). */
  function makeExplorerFace() {
    return {
      write: function (request) {
        return Promise.resolve({
          ok: true,
          value: { size: utf8Bytes(String(request.content)), version: 'v2-8a41', path: F.root + '/' + request.rel },
        })
      },
      contentSearch: function (request) {
        var hits = F.contentHits[request.query] || []
        return Promise.resolve({ ok: true, value: { hits: hits, scanned: 12, truncated: false } })
      },
      changesSummary: function () {
        return Promise.resolve({ ok: true, value: F.changes.summary })
      },
    }
  }

  function createServices(registered, contributions, calls) {
    var eventSource = {
      entries: scene === 'changes' ? F.changes.entries : [],
      getSnapshot: function () {
        return { entries: eventSource.entries }
      },
      subscribe: function () {
        return function () {}
      },
    }

    var sessions = {
      list: {
        getSnapshot: function () {
          return { byId: { [F.sessionId]: { cwd: F.root } } }
        },
        subscribe: function () {
          return function () {}
        },
      },
      scope: function (id) {
        return { id: id }
      },
      binding: function () {
        return { eventSource: eventSource }
      },
    }

    var slots = {
      inject: function (name, callback) {
        callback()
        return function () {}
      },
      register: function (options, component) {
        registered.push({ options: options, component: component })
        return function () {}
      },
    }

    var remote = {
      workspaceFiles: makeWorkspaceFilesFace(),
      workspaceExplorer: makeExplorerFace(),
      // The plugin mounts its own Host-for-Client contribution; the fake resolves immediately.
      $mount: function (contribution) {
        return Promise.resolve(async function () {})
      },
    }

    return {
      slots: slots,
      // No locale service: `apply()` then leaves `tr` on its zh default dictionary.
      locale: undefined,
      sidebarRight: {
        openResource: function (address, options) {
          // 记录调用:冒烟测试断言「点一行文件 = 交给平台预览」,而不是插件自绘。
          calls.openResource.push({ address: String(address), options: options || null })
        },
        openTab: function (kind, options) {
          calls.openTab.push({ kind: kind, options: options || null })
        },
        commandTarget: function () {
          return {}
        },
      },
      sidebarRightTabs: {
        register: function (definition) {
          return function () {}
        },
      },
      shortcuts: {
        register: function () {
          return function () {}
        },
      },
      contextMenus: {
        register: function (contribution) {
          contributions.push(contribution)
          return function () {}
        },
        notify: function () {},
        open: function (target, point) {},
      },
      remote: remote,
      sessions: sessions,
      uiSession: {
        adapter: {
          current: {
            getSnapshot: function () {
              return { key: F.sessionId }
            },
            subscribe: function () {
              return function () {}
            },
          },
        },
      },
      conversation: {
        input: {
          for: function () {
            return {
              setDraft: function () {},
              notify: function () {},
            }
          },
        },
      },
      commandUi: {
        register: function () {
          return function () {}
        },
      },
      inputTriggers: undefined,
      configForms: undefined,
      workspaces: undefined,
      fileDrag: undefined,
    }
  }

  function createContext(services, recordedInjections) {
    var scope = new Proxy(
      {},
      {
        get: function (_target, key) {
          if (key === 'get') {
            return function (name) {
              return services[name]
            }
          }
          if (key === 'effect') {
            return function (callback) {
              callback()
            }
          }
          if (key === 'inject') {
            return function (deps, callback) {
              recordedInjections.push(deps)
              return callback(scope)
            }
          }
          return services[String(key)]
        },
      },
    )
    return scope
  }

  // ------------------------------------------------------------------
  // Boot
  // ------------------------------------------------------------------

  async function boot() {
    var exports = bundles.get(ID)
    if (exports === undefined) throw new Error('the client bundle registered under ' + ID + ' was not found')

    var required = Array.from(new Set(diagnostics.requiredModules)).sort()
    if (required.join(',') !== 'react,react/jsx-runtime') {
      throw new Error('unexpected platform module set required by the bundle: ' + required.join(', '))
    }

    // 1. Per-session panel state (same localStorage key the panel itself uses).
    localStorage.setItem(
      'dsh.workspace-explorer.v1.' + F.sessionId,
      JSON.stringify({ root: F.root, expanded: sceneCfg.expanded, filter: sceneCfg.filter, tab: sceneCfg.tab }),
    )

    // 2. Real apply() against the fake context.
    var registered = []
    var contributions = []
    var injections = []
    /** Platform calls recorded for the browser smoke test (tools/smoke). */
    var calls = { openResource: [], openTab: [] }
    var services = createServices(registered, contributions, calls)
    var ctx = createContext(services, injections)
    exports.apply(ctx)

    var componentOf = function (name, keyOrId) {
      for (var i = 0; i < registered.length; i++) {
        var entry = registered[i]
        var key = entry.options.key !== undefined ? entry.options.key : entry.options.id
        if (entry.options.name === name && key === keyOrId) return entry.component
      }
      return undefined
    }

    var TabBody = componentOf('sidebar.right.pane.tab', ID)
    var HeaderAction = componentOf('conversation.session.header.utilities', 'workspace-explorer-drawer')
    var EditorHost = componentOf('shell.overlay', 'workspace-explorer-editor')
    if (TabBody === undefined || HeaderAction === undefined || EditorHost === undefined) {
      throw new Error(
        'expected slots missing; registered = ' +
          registered
            .map(function (entry) {
              return entry.options.name + ':' + (entry.options.key || entry.options.id)
            })
            .join(', '),
      )
    }

    // 3. Real components, with the standard hook props DSH injects.
    var React = window.React
    var mainRoot = window.ReactDOM.createRoot(document.getElementById('panel-host'))
    var headerRoot = window.ReactDOM.createRoot(document.getElementById('header-widget'))
    var overlayRoot = window.ReactDOM.createRoot(document.getElementById('overlay-host'))

    var workspacesSnapshot = {
      items: [{ workspaceId: 'ws-1', path: F.root, title: 'my-app' }],
      recentWorkspaceId: 'ws-1',
      state: 'ready',
    }
    var sessionsSnapshot = { byId: { [F.sessionId]: { cwd: F.root } } }

    mainRoot.render(
      React.createElement(TabBody, {
        sessionId: F.sessionId,
        useSessions: function (selector) {
          return selector(sessionsSnapshot)
        },
        useWorkspaces: function (selector) {
          return selector(workspacesSnapshot)
        },
        useContextMenu: function () {
          return {
            getTriggerProps: function (target, handlers) {
              return {
                onContextMenu: function () {},
                onKeyDown: function (event) {
                  if (handlers && typeof handlers.onKeyDown === 'function') handlers.onKeyDown(event)
                },
              }
            },
          }
        },
      }),
    )
    headerRoot.render(React.createElement(HeaderAction))
    overlayRoot.render(React.createElement(EditorHost))

    // 4. Wait for the (deterministic) async data to land, then settle.
    await waitScene()
    await settlePanel()
    if (document.fonts && document.fonts.ready) await document.fonts.ready
    await nextFrame()
    await nextFrame()

    if (diagnostics.errors.length > 0) {
      throw new Error('runtime errors during render: ' + diagnostics.errors.join('\n'))
    }

    // 5. Public API for capture.mjs.
    window.__harness = {
      scene: scene,
      calls: calls,
      requiredModules: required,
      injections: injections,
      contributions: contributions,
      navKeys: function () {
        return Array.from(document.querySelectorAll('#panel-host [data-nav-key]')).map(function (el) {
          return el.dataset.navKey
        })
      },
      focusNavKey: function (key) {
        var rows = Array.from(document.querySelectorAll('#panel-host [data-nav-key]'))
        var row = rows.find(function (el) {
          return el.dataset.navKey === key
        })
        if (row === undefined) return false
        // Keep the scroll position: the seeded scenes already fit, and letting
        // scrollIntoView walk up the ancestors scrolls the panel's own
        // `overflow: hidden` box, which shifts the panel header under the chrome.
        var tree = row.closest('[role="tree"]')
        if (tree !== null) {
          var rowRect = row.getBoundingClientRect()
          var treeRect = tree.getBoundingClientRect()
          if (rowRect.top < treeRect.top || rowRect.bottom > treeRect.bottom) {
            tree.scrollTop += rowRect.top - treeRect.top - (tree.clientHeight - rowRect.height) / 2
          }
        }
        row.focus({ preventScroll: true })
        return true
      },
      openEditor: async function (rel) {
        var contribution = contributions.find(function (item) {
          return item.id === ID + '/file'
        })
        if (contribution === undefined) throw new Error('no file context-menu contribution')
        var actions = await contribution.resolve({ sessionId: F.sessionId, path: F.root + '/' + rel }, new AbortController().signal)
        var edit = actions.find(function (action) {
          return action.id === 'edit'
        })
        if (edit === undefined) throw new Error('the file context menu has no edit action')
        edit.run()
        await waitUntil(function () {
          return document.querySelector('#overlay-host [role="dialog"]') !== null
        }, 'editor dialog')
      },
      editorData: function () {
        return F.editor
      },
    }

    document.body.dataset.ready = 'true'
    console.log('[harness] ready · scene=' + scene + ' · platform modules=' + required.join(','))
  }

  // ------------------------------------------------------------------
  // Readiness helpers
  // ------------------------------------------------------------------

  function panelText() {
    var host = document.getElementById('panel-host')
    return host === null ? '' : host.textContent || ''
  }

  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms)
    })
  }

  function nextFrame() {
    return new Promise(function (resolve) {
      requestAnimationFrame(function () {
        resolve()
      })
    })
  }

  async function waitUntil(predicate, label, timeout) {
    var limit = timeout === undefined ? 12000 : timeout
    var started = performance.now()
    while (performance.now() - started < limit) {
      if (predicate()) return
      await sleep(25)
    }
    throw new Error('timed out waiting for ' + label)
  }

  /** Resolve once the panel DOM has been quiet for a while (data settled). */
  async function settlePanel() {
    var host = document.getElementById('panel-host')
    var lastMutation = performance.now()
    var observer = new MutationObserver(function () {
      lastMutation = performance.now()
    })
    observer.observe(host, { subtree: true, childList: true, attributes: true, characterData: true })
    await sleep(120)
    var deadline = performance.now() + 8000
    while (performance.now() < deadline) {
      if (performance.now() - lastMutation > 220) break
      await sleep(40)
    }
    observer.disconnect()
  }

  async function waitScene() {
    if (scene === 'settings') {
      await waitUntil(function () {
        return document.querySelectorAll('#panel-host [role="switch"]').length >= 2
      }, 'settings switches')
      return
    }
    if (scene === 'search') {
      await waitUntil(function () {
        var text = panelText()
        return text.indexOf('文件名匹配') >= 0 && text.indexOf('内容匹配') >= 0
      }, 'search name + content results')
      await waitUntil(function () {
        return document.querySelector('#panel-host mark') !== null
      }, 'highlighted content snippet')
      return
    }
    if (scene === 'changes') {
      await waitUntil(function () {
        return panelText().indexOf('本轮改动') >= 0 && panelText().indexOf('+18') >= 0
      }, 'changes-this-turn group')
      return
    }
    // panel / tree / edit: wait until the seeded expansions are all rendered and loaded.
    var minRows = sceneCfg.minRows
    await waitUntil(function () {
      return document.querySelectorAll('#panel-host [role="treeitem"]').length >= minRows
    }, 'tree rows (' + minRows + ')')
    await waitUntil(function () {
      var text = panelText()
      return text.indexOf('加载中') < 0 && text.indexOf('加载失败') < 0
    }, 'directory loads to finish')
  }
})()
