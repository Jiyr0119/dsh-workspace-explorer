/**
 * Deterministic fixture data for the screenshot harness.
 *
 * Everything here feeds the *real* panel components through the same
 * `workspaceFiles` / `workspaceExplorer` Remote faces the plugin talks to in
 * production:
 *
 * - `listings`   → `workspaceFiles.list(sessionId, absDir)`
 * - `nameSearch` → `workspaceFiles.search(sessionId, { query })`
 * - `contentHits`→ `workspaceExplorer.contentSearch({ query })`
 * - `changes`    → `workspaceExplorer.changesSummary({ sessionId, seq })`
 * - `files`      → `workspaceFiles.read(sessionId, absPath)` (editor)
 *
 * The workspace path is a neutral `/Users/dev/my-app`; no host path, user name
 * or random id is involved, so the screenshots are reproducible anywhere.
 */
(function () {
  'use strict'

  /** Fake session id (stable). */
  var SESSION = 'sess_8f2c1a3e'
  /** Fake workspace root: deliberately a /Users/dev/... style path, never this machine's. */
  var ROOT = '/Users/dev/my-app'

  var DIR = function (children) { return { type: 'directory', children: children } }
  var FILE = function (size) { return { type: 'file', size: size } }

  /* A small but realistic Next.js + TypeScript app. */
  var TREE = {
    '.github': DIR({
      workflows: DIR({
        'ci.yml': FILE(1842),
      }),
    }),
    public: DIR({
      'favicon.svg': FILE(2104),
      'logo.png': FILE(18936),
    }),
    src: DIR({
      app: DIR({
        '(marketing)': DIR({
          'page.tsx': FILE(3110),
          pricing: DIR({ 'page.tsx': FILE(2740) }),
        }),
        api: DIR({
          auth: DIR({ '[...nextauth]': DIR({ 'route.ts': FILE(2286) }) }),
          chat: DIR({ 'route.ts': FILE(4102) }),
        }),
        dashboard: DIR({
          'layout.tsx': FILE(1890),
          'page.tsx': FILE(5230),
        }),
        'globals.css': FILE(1640),
        'layout.tsx': FILE(1420),
      }),
      components: DIR({
        chat: DIR({
          'Composer.tsx': FILE(6420),
          'MessageList.tsx': FILE(4870),
        }),
        'AppShell.tsx': FILE(2310),
        'Sidebar.tsx': FILE(4030),
      }),
      lib: DIR({
        'auth.ts': FILE(3180),
        'db.ts': FILE(2740),
        'rate-limit.ts': FILE(1960),
      }),
      'env.ts': FILE(880),
    }),
    tests: DIR({
      'auth.test.ts': FILE(3960),
      'chat.test.ts': FILE(2410),
    }),
    'package.json': FILE(2456),
    'README.md': FILE(6870),
    'tsconfig.json': FILE(742),
  }

  /** absolute directory path -> [entry] (sorted dirs first, like the Host listing). */
  var listings = {}
  ;(function build(node, rel) {
    var abs = rel === '' ? ROOT : ROOT + '/' + rel
    var entries = []
    Object.keys(node).forEach(function (name) {
      var child = node[name]
      var childRel = rel === '' ? name : rel + '/' + name
      if (child.type === 'directory') {
        entries.push({ name: name, type: 'directory', size: null })
        build(child.children, childRel)
      } else {
        entries.push({ name: name, type: 'file', size: child.size })
      }
    })
    entries.sort(function (a, b) {
      if (a.type !== b.type) return a.type === 'directory' ? -1 : 1
      return a.name.localeCompare(b.name)
    })
    listings[abs] = entries
  })(TREE, '')

  /** Name-search results for the "auth" query (platform search semantics: workspace-relative). */
  var NAME_SEARCH = {
    auth: [
      { path: 'src/app/api/auth', type: 'directory' },
      { path: 'src/app/api/auth/[...nextauth]/route.ts', type: 'file' },
      { path: 'src/lib/auth.ts', type: 'file' },
      { path: 'tests/auth.test.ts', type: 'file' },
    ],
  }

  /** Build one content hit with an exact highlight range. */
  function hit(rel, line, text, needle) {
    var start = text.indexOf(needle)
    if (start < 0) throw new Error('fixture needle not in line: ' + needle)
    return { rel: rel, name: rel.split('/').pop(), line: line, text: text, start: start, end: start + needle.length }
  }

  /** Content-search hits for the "auth" query. */
  var CONTENT_HITS = {
    auth: [
      hit('src/lib/auth.ts', 1, "import { authSecret } from './env'", 'auth'),
      hit('src/lib/auth.ts', 23, '  const authSecret = process.env.AUTH_SECRET', 'auth'),
      hit('src/app/api/auth/[...nextauth]/route.ts', 11, '  const session = await auth()', 'auth'),
      hit('src/app/api/auth/[...nextauth]/route.ts', 18, '  return unauthorized(session)', 'auth'),
      hit('src/app/api/chat/route.ts', 8, '  const user = await requireAuth(request)', 'Auth'),
      hit('tests/auth.test.ts', 14, "describe('auth: session lifecycle', () => {", 'auth'),
    ],
  }

  /** `workspace/changes` announcement + summary served for the changes scene. */
  var CHANGES = {
    turn: 6,
    entries: [
      { type: 'event', event: { type: 'workspace/changes', seq: 41, data: { turn: 6 } } },
    ],
    summary: {
      turn: 6,
      total: 4,
      added: 69,
      deleted: 19,
      files: [
        { path: 'src/lib/auth.ts', display: 'src/lib/auth.ts', added: 18, deleted: 4 },
        { path: 'src/components/chat/Composer.tsx', display: 'src/components/chat/Composer.tsx', added: 42, deleted: 12 },
        { path: 'src/app/api/chat/route.ts', display: 'src/app/api/chat/route.ts', added: 9, deleted: 3 },
        { path: 'public/logo.png', display: 'public/logo.png', binary: true },
      ],
    },
  }

  /* ------------------------------------------------------------------ */
  /* Editor fixture: `auth.ts` before/after the edit in the screenshot.  */
  /* ------------------------------------------------------------------ */

  var AUTH_BEFORE = [
    "import { cookies } from 'next/headers'",
    "import { SignJWT, jwtVerify } from 'jose'",
    '',
    'const SECRET = new TextEncoder().encode(process.env.AUTH_SECRET)',
    '',
    'export interface SessionUser {',
    '  id: string',
    '  email: string',
    '  name: string',
    '}',
    '',
    'export async function createSession(user: SessionUser): Promise<string> {',
    '  return await new SignJWT({ sub: user.id, email: user.email, name: user.name })',
    "    .setProtectedHeader({ alg: 'HS256' })",
    '    .setIssuedAt()',
    "    .setExpirationTime('30d')",
    '    .sign(SECRET)',
    '}',
    '',
    'export async function readSession(): Promise<SessionUser | null> {',
    "  const token = (await cookies()).get('session')?.value",
    '  if (!token) return null',
    '  try {',
    '    const { payload } = await jwtVerify(token, SECRET)',
    '    return { id: String(payload.sub), email: String(payload.email), name: String(payload.name) }',
    '  } catch {',
    '    return null',
    '  }',
    '}',
    '',
  ].join('\n')

  var AUTH_AFTER = AUTH_BEFORE
    .replace("    .setExpirationTime('30d')", "    .setExpirationTime('7d')")
    .replace(
      '    return null\n  }\n}\n',
      [
        '    return null',
        '  }',
        '}',
        '',
        'export async function verifySession(request: Request): Promise<SessionUser | null> {',
        '  const user = await readSession()',
        "  if (user === null) return null",
        "  if (!request.headers.get('cookie')?.includes('session=')) return null",
        '  return user',
        '}',
        '',
      ].join('\n'),
    )

  /** Full text contents available through `workspaceFiles.read` (editor only). */
  var FILES = {
    'src/lib/auth.ts': AUTH_BEFORE,
  }

  window.__FIXTURES = {
    sessionId: SESSION,
    root: ROOT,
    listings: listings,
    nameSearch: NAME_SEARCH,
    contentHits: CONTENT_HITS,
    changes: CHANGES,
    files: FILES,
    editor: {
      rel: 'src/lib/auth.ts',
      before: AUTH_BEFORE,
      after: AUTH_AFTER,
    },
  }
})()
