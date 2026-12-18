// DEPRECATED — legacy zero-build dynamic-paste Client half (0.2/0.3 era).
// NOT a Host entry and NOT the package's browser entry: the native bundle is `lib/client.js`
// (declared by `dsh.client`), and the npm package no longer ships `dynamic/`.
// Kept in git only for old environments; do not paste it into new deployments.
//
// dsh-workspace-explorer — Client 半区 v2(顶部 Tab + 设置页)
//
// 交互对标 dsh-better-sidebar:面板顶部 Tab 栏(文件/设置)切换页面;
// 设置页逐项开关/下拉,实时生效;并注册 DSH 设置壳的 settings.section 页。
// 注意:动态插件要求纯 JavaScript + React.createElement,禁止 import / TypeScript / JSX。
return {
  apply(ctx) {
    const slots = ctx.get('slots')
    if (slots === undefined) return
    const locale = ctx.get('locale')

    // DSH 0.2.0 适配:pickDirectory 迁到 uiWorkspace,当前会话 id 迁到 uiSession.adapter.current。
    // 这些服务不在本插件 inject 列表里,apply() 时可能尚未创建,故统一延迟到调用时解析。
    const svc = (name) => {
      try {
        const s = ctx.get(name)
        return s === undefined ? null : s
      } catch (err) {
        return null
      }
    }
    ;['workspaces', 'uiWorkspace'].forEach((name) => {
      try {
        ctx.inject([name], () => {
          console.info('[dsh-workspace-explorer] service', name, 'ready, ctx.get =', svc(name) !== null)
          return () => {}
        })
      } catch (err) {
        console.info('[dsh-workspace-explorer] service', name, 'inject failed', String(err))
      }
    })
    const readCurrentSessionId = () => {
      const uiSession = svc('uiSession')
      const cur = uiSession && uiSession.adapter && uiSession.adapter.current
      if (!cur || typeof cur.getSnapshot !== 'function') return undefined
      const snap = cur.getSnapshot()
      return snap ? snap.key : undefined
    }
    const pickDirectory = async () => {
      try {
        const ui = svc('uiWorkspace')
        if (ui) return await ui.pickDirectory()
        const ws = svc('workspaces')
        if (ws && typeof ws.pickDirectory === 'function') return await ws.pickDirectory()
        console.warn('[dsh-workspace-explorer] no directory picker service available')
      } catch (err) {
        console.warn('[dsh-workspace-explorer] pickDirectory failed', String(err))
      }
      return null
    }

    const MARKER = 'application/x-dsh-ws-file'
    const el = React.createElement

    // ---- 国际化:注册 zh/en 词典,跟随 DSH 界面语言 ----
    const NS = 'dsh-workspace-explorer'
    const DICTS = {
      zh: {
        'panel.title': '工作区文件',
        'ws.current': '当前目录',
        'search.ph': '搜索文件(仅已加载目录)…',
        'hint': '点击/拖拽插入;Shift 或 ⌘ 点击可多选批量插入',
        'empty.title': '还没有可浏览的工作区。选择一个项目文件夹,即可在这里查看目录文件。',
        'empty.add': '+ 选择文件夹作为工作区',
        'loading.ws': '正在加载工作区…',
        'hit': '匹配 {n} 项',
        'hit.none': '没有匹配「{q}」的文件(搜索范围:已加载目录)',
        'truncated': '已截断,仅显示前 {n} 项',
        'loading': '加载中…',
        'load.fail': '加载失败: ',
        'read': '读取中…',
        'read.fail': '读取失败: ',
        'too.large': '文件过大({s}),仅支持插入引用',
        'binary': '二进制文件,仅支持插入引用',
        'btn.ref': '插入引用',
        'btn.content': '插入内容',
        'btn.content.tip': '把文件内容插入输入框',
        'btn.content.no': '文件过大或二进制,无法内联',
        'sidebar.tooltip': '工作区文件',
        'sidebar.label': '文件',
        'refresh': '刷新',
        'close': '关闭',
        'close.preview': '关闭预览',
        'row.tip': '点击或拖拽到输入框',
        'preview.tip': '预览 (P)',
        'insert.tip': '插入引用',
        'drop.hint': '松开以插入文件引用到输入框',
        'drop.hint.dir': '松开以插入目录树',
        'add.ws': '添加工作区',
        'dir.tree.fail': '目录树生成失败: ',
        'sel.count': '已选 {n} 项',
        'sel.insert': '插入所选',
        'sel.clear': '清除',
        'preview.page': '第 {n} 页',
        'preview.lines': '{n} 行',
        'preview.prev': '上一页',
        'preview.next': '下一页',
        'tab.files': '文件',
        'tab.settings': '设置',
        'settings.title': '面板设置',
        'settings.general': '通用',
        'settings.hideNoise': '隐藏噪声目录',
        'settings.hideNoise.desc': '.git · node_modules · dist 等',
        'settings.showSize': '显示文件大小',
        'settings.refStyle': '文件引用格式',
        'settings.refStyle.rel': '相对路径',
        'settings.refStyle.abs': '绝对路径',
        'settings.peekLines': '预览行数',
        'settings.width': '面板宽度',
        'settings.width.narrow': '紧凑',
        'settings.width.std': '标准',
        'settings.width.wide': '宽松',
        'settings.restore': '恢复默认',
        'settings.note': '配置在本次会话内生效,重启插件后恢复默认。',
        'settings.nav': '工作区文件',
        'resize.tip': '拖动调整宽度',
        'drawer.tip': '文件目录',
        'drawer.open': '打开文件浏览',
        'drawer.label': '工作区文件',
      },
      en: {
        'panel.title': 'Workspace Files',
        'ws.current': 'Current dir',
        'search.ph': 'Search files (loaded dirs only)…',
        'hint': 'Click / drag to insert; Shift or ⌘ click to select multiple',
        'empty.title': 'No browsable workspace yet. Pick a project folder to view its files.',
        'empty.add': '+ Choose a folder as workspace',
        'loading.ws': 'Loading workspaces…',
        'hit': '{n} match(es)',
        'hit.none': 'No files match "{q}" (search covers loaded dirs)',
        'truncated': 'Truncated: showing the first {n}',
        'loading': 'Loading…',
        'load.fail': 'Load failed: ',
        'read': 'Reading…',
        'read.fail': 'Read failed: ',
        'too.large': 'File too large ({s}); reference only',
        'binary': 'Binary file; reference only',
        'btn.ref': 'Insert reference',
        'btn.content': 'Insert content',
        'btn.content.tip': 'Insert the file content into the composer',
        'btn.content.no': 'Too large or binary — cannot inline',
        'sidebar.tooltip': 'Workspace Files',
        'sidebar.label': 'Files',
        'refresh': 'Refresh',
        'close': 'Close',
        'close.preview': 'Close preview',
        'row.tip': 'click or drag to the composer',
        'preview.tip': 'Preview (P)',
        'insert.tip': 'Insert reference',
        'drop.hint': 'Release to insert the file reference into the composer',
        'drop.hint.dir': 'Release to insert the folder tree',
        'add.ws': 'Add workspace',
        'dir.tree.fail': 'Folder tree failed: ',
        'sel.count': '{n} selected',
        'sel.insert': 'Insert',
        'sel.clear': 'Clear',
        'preview.page': 'Page {n}',
        'preview.lines': '{n} lines',
        'preview.prev': 'Previous page',
        'preview.next': 'Next page',
        'tab.files': 'Files',
        'tab.settings': 'Settings',
        'settings.title': 'Panel settings',
        'settings.general': 'General',
        'settings.hideNoise': 'Hide noise dirs',
        'settings.hideNoise.desc': '.git · node_modules · dist …',
        'settings.showSize': 'Show file sizes',
        'settings.refStyle': 'File reference format',
        'settings.refStyle.rel': 'Relative path',
        'settings.refStyle.abs': 'Absolute path',
        'settings.peekLines': 'Preview lines',
        'settings.width': 'Panel width',
        'settings.width.narrow': 'Narrow',
        'settings.width.std': 'Standard',
        'settings.width.wide': 'Wide',
        'settings.restore': 'Reset to defaults',
        'settings.note': 'Settings apply for this run; they reset when the plugin restarts.',
        'settings.nav': 'Workspace Explorer',
        'resize.tip': 'Drag to resize',
        'drawer.tip': 'Files',
        'drawer.open': 'Open file explorer',
        'drawer.label': 'Workspace Files',
      },
    }
    let tr = (k, vars) => { let s = DICTS.zh[k] || k; if (vars) for (const key in vars) s = s.split('{' + key + '}').join(String(vars[key])); return s }
    if (locale !== undefined) {
      try {
        ctx.effect(() => {
          const d1 = locale.register(NS, 'zh', DICTS.zh)
          const d2 = locale.register(NS, 'en', DICTS.en)
          return () => { d1(); d2() }
        })
        const t = locale.bind(NS)
        tr = (k, vars) => {
          let s = t(k)
          if (typeof s !== 'string' || s === k) s = DICTS.zh[k] || k
          if (vars) for (const key in vars) s = s.split('{' + key + '}').join(String(vars[key]))
          return s
        }
      } catch (err) {
        console.warn('locale init failed, fallback zh', String(err && err.message ? err.message : err))
      }
    }

    styles.insert(`
.dshwe-layer { position: fixed; inset: 0; z-index: 100; pointer-events: none; }
.dshwe-popup {
  position: fixed; right: 16px;
  display: flex; flex-direction: column;
  width: 384px;
  background: var(--dsw-alias-bg-layer-2, #262626);
  border: 1px solid var(--dsw-alias-border-inverted, rgba(128,128,128,.28));
  border-radius: 16px;
  box-shadow: var(--dsw-shadow-lv3, 0 12px 32px rgba(0,0,0,.35));
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #e8e8e8);
  font: 13px/1.45 -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2, rgba(128,128,128,.4));
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2, rgba(128,128,128,.6));
  pointer-events: auto;
  opacity: 0;
  transform: translateY(-8px) scale(.98);
  transform-origin: top right;
  transition: opacity .18s ease, transform .18s ease;
}
.dshwe-popup-on { opacity: 1; transform: translateY(0) scale(1); }
@media (prefers-reduced-motion: reduce) { .dshwe-popup { transition: none } }
.dshwe-popup .dshwe-panel {
  position: static; top: auto; right: auto; bottom: auto;
  width: auto; height: auto; min-height: 0;
  flex: 1;
  border: 0; border-left: 0; border-radius: 0; box-shadow: none;
  pointer-events: auto;
}
/* 会话头部入口:功能名称 + 图标胶囊(对标 DSH 原生 session log 下载按钮) */
.dshwe-hicon {
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35));
  height: 32px;
  color: var(--dsw-alias-label-primary, #e8e8e8);
  cursor: pointer;
  background: transparent;
  border-radius: 18px;
  justify-content: center;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  display: inline-flex;
  flex: none;
}
.dshwe-hicon span, .dshwe-hicon svg { flex: none; }
.dshwe-hicon span { white-space: nowrap; }
.dshwe-hicon:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.12)); }
.dshwe-hicon-on { color: var(--dsw-alias-state-business-primary, #4176e6); border-color: rgba(65,118,230,.5); }
.dshwe-panel {
  position: fixed; top: 0; right: 0; bottom: auto;
  width: 384px; height: calc(100dvh - 96px); min-height: 320px;
  pointer-events: auto;
  display: flex; flex-direction: column;
  background: var(--dsw-alias-bg-layer-2, #262626);
  border: 0;
  border-left: 1px solid var(--dsw-alias-border-inverted, rgba(128,128,128,.28));
  border-radius: 0 0 0 20px;
  box-shadow: var(--dsw-shadow-lv3, 0 12px 32px rgba(0,0,0,.25));
  color: var(--dsw-alias-label-primary, #e8e8e8);
  font: 13px/1.45 -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  overflow: hidden;
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2, rgba(128,128,128,.4));
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2, rgba(128,128,128,.6));
}
.dshwe-resize {
  position: absolute; left: 0; top: 0; bottom: 0; width: 6px; z-index: 6;
  cursor: ew-resize; touch-action: none;
}
.dshwe-resize:hover { background: var(--dsw-alias-state-business-primary, #4176e6); opacity: .3; }
.dshwe-head {
  display: flex; align-items: center; gap: 8px; flex: none;
  padding: 14px 16px 12px 18px;
  border-bottom: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.2));
}
.dshwe-head-ico { color: var(--dsw-alias-state-business-primary, #4176e6); display: inline-flex; flex: none; }
.dshwe-title { font-size: 15px; font-weight: 600; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshwe-icobtn { border: 0; background: transparent; color: var(--dsw-alias-label-secondary, #9a9a9a); width: 28px; height: 28px; border-radius: 8px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex: none; }
.dshwe-icobtn:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.14)); color: var(--dsw-alias-label-primary, #e8e8e8); }
.dshwe-tabs { display: flex; gap: 2px; padding: 0 14px; flex: none; border-bottom: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.2)); }
.dshwe-tab {
  flex: 1; position: relative; height: 36px;
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  border: 0; background: transparent; color: var(--dsw-alias-label-secondary, #9a9a9a);
  font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer;
  border-radius: 10px 10px 0 0;
}
.dshwe-tab:hover { color: var(--dsw-alias-label-primary, #e8e8e8); background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.08)); }
.dshwe-tab-on { color: var(--dsw-alias-label-primary, #e8e8e8); }
.dshwe-tab-ind {
  position: absolute; left: 24%; right: 24%; bottom: -1px; height: 2px; border-radius: 999px;
  background: var(--dsw-alias-state-business-primary, #4176e6);
  opacity: 0; transform: scaleX(.4);
  transition: opacity .16s ease, transform .16s ease;
}
.dshwe-tab-on .dshwe-tab-ind { opacity: 1; transform: scaleX(1); }
@media (prefers-reduced-motion: reduce) { .dshwe-tab-ind { transition: none } }
.dshwe-selrow { display: flex; gap: 8px; padding: 12px 16px 4px; align-items: center; }
.dshwe-sel, .dshwe-filter {
  flex: 1; min-width: 0; height: 30px;
  background: transparent; color: var(--dsw-alias-label-primary, #e8e8e8);
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35));
  border-radius: 8px; padding: 0 8px; font: inherit; font-size: 12.5px; outline: none;
}
.dshwe-sel:focus-visible, .dshwe-filter:focus-visible { border-color: var(--dsw-alias-state-business-primary, #4176e6); }
.dshwe-filter::placeholder { color: var(--dsw-alias-label-caption, #8a8a8a); }
.dshwe-filterrow { display: flex; gap: 6px; padding: 0 16px 6px; align-items: center; }
.dshwe-filter-clear { flex: none; border: 0; background: transparent; color: var(--dsw-alias-label-secondary, #9a9a9a); width: 26px; height: 26px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.dshwe-filter-clear:hover { color: var(--dsw-alias-label-primary, #e8e8e8); background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.12)); }
.dshwe-addbtn {
  flex: none; height: 30px; padding: 0 10px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35));
  background: transparent; color: var(--dsw-alias-label-secondary, #9a9a9a);
  border-radius: 8px; font: inherit; font-size: 12.5px; cursor: pointer;
  display: inline-flex; align-items: center; gap: 3px;
}
.dshwe-addbtn:hover { color: var(--dsw-alias-label-primary, #e8e8e8); background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.12)); }
.dshwe-hintline { display: flex; align-items: center; gap: 6px; padding: 0 18px 8px; color: var(--dsw-alias-label-caption, #8a8a8a); font-size: 11px; }
.dshwe-tree { flex: 1; overflow: auto; padding: 2px 6px 10px; }
.dshwe-row {
  display: flex; align-items: center; gap: 7px; padding: 4.5px 10px;
  cursor: pointer; user-select: none; white-space: nowrap;
  border: 0; width: 100%; text-align: left; background: transparent; color: inherit; font: inherit;
  border-radius: 10px;
}
.dshwe-row:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.12)); }
.dshwe-row-file { cursor: grab; }
.dshwe-row-file:active { cursor: grabbing; }
.dshwe-chev-slot { width: 14px; flex: none; display: inline-flex; align-items: center; justify-content: center; }
.dshwe-chev { color: var(--dsw-alias-label-dimmed, #777); transition: transform .16s ease; display: inline-flex; }
.dshwe-chev-on { transform: rotate(90deg); }
@media (prefers-reduced-motion: reduce) { .dshwe-chev { transition: none } }
.dshwe-ico { flex: none; display: inline-flex; align-items: center; justify-content: center; }
.dshwe-folder-svg { color: #dcb67a; }
.dshwe-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-size: 12.5px; }
.dshwe-row-dir .dshwe-name { font-weight: 600; }
.dshwe-size { flex: none; color: var(--dsw-alias-label-caption, #8a8a8a); font-size: 11px; font-variant-numeric: tabular-nums; padding-left: 6px; }
.dshwe-eye, .dshwe-insert { flex: none; display: inline-flex; align-items: center; justify-content: center; opacity: 0; transition: opacity .12s ease; color: var(--dsw-alias-label-secondary, #9a9a9a); cursor: pointer; }
.dshwe-eye:hover { color: var(--dsw-alias-state-business-primary, #4176e6); }
.dshwe-insert { color: var(--dsw-alias-state-business-primary, #4176e6); }
.dshwe-row:hover .dshwe-eye, .dshwe-row:hover .dshwe-insert, .dshwe-row:focus-visible .dshwe-insert { opacity: 1; }
.dshwe-note { padding: 6px 16px; color: var(--dsw-alias-label-caption, #8a8a8a); font-size: 12px; display: flex; align-items: center; gap: 8px; }
.dshwe-note-err { color: var(--dsw-alias-state-error-primary, #e5484d); }
.dshwe-spin { width: 13px; height: 13px; flex: none; border: 2px solid var(--dsw-alias-border-l2, rgba(128,128,128,.4)); border-top-color: var(--dsw-alias-state-business-primary, #4176e6); border-radius: 50%; animation: dshwe-spin .7s linear infinite; }
@keyframes dshwe-spin { to { transform: rotate(360deg) } }
@media (prefers-reduced-motion: reduce) { .dshwe-spin { animation-duration: 1.6s } }
.dshwe-empty { padding: 20px 18px; color: var(--dsw-alias-label-secondary, #9a9a9a); font-size: 12.5px; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
.dshwe-empty-ico { color: var(--dsw-alias-label-dimmed, #777); opacity: .8; }
.dshwe-preview {
  flex: none; max-height: 46%; display: flex; flex-direction: column;
  border-top: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.2));
  background: var(--dsw-alias-bg-layer-1, #222);
}
.dshwe-preview-head { display: flex; align-items: center; gap: 8px; padding: 10px 14px 6px; }
.dshwe-preview-name { font-size: 12.5px; font-weight: 600; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshwe-preview-meta { font-size: 11px; color: var(--dsw-alias-label-caption, #8a8a8a); flex: none; }
.dshwe-preview-pre {
  flex: 1; overflow: auto; margin: 0; padding: 4px 14px 10px;
  font: 11.5px/1.6 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--dsw-alias-label-primary, #e8e8e8); white-space: pre;
}
.dshwe-preview-actions { display: flex; align-items: center; gap: 8px; padding: 0 14px 10px; }
.dshwe-prevbtn {
  flex: none; border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35)); background: transparent;
  color: var(--dsw-alias-label-secondary, #9a9a9a); border-radius: 8px; padding: 4px 10px;
  font: inherit; font-size: 12px; cursor: pointer;
}
.dshwe-prevbtn:hover { color: var(--dsw-alias-label-primary, #e8e8e8); background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.12)); }
.dshwe-prevbtn.primary { color: #fff; background: var(--dsw-alias-state-business-primary, #4176e6); border-color: transparent; }
.dshwe-prevbtn.primary:hover { opacity: .9; }
.dshwe-prevbtn:disabled { opacity: .45; cursor: not-allowed; }
.dshwe-row-sel { background: rgba(65, 118, 230, .16); box-shadow: inset 2px 0 0 var(--dsw-alias-state-business-primary, #4176e6); }
.dshwe-row-sel:hover { background: rgba(65, 118, 230, .24); }
.dshwe-selbar { display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-top: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.2)); background: var(--dsw-alias-bg-layer-1, #222); flex: none; }
.dshwe-selbar-count { flex: 1; min-width: 0; font-size: 12px; color: var(--dsw-alias-label-primary, #e8e8e8); font-variant-numeric: tabular-nums; }
.dshwe-pager-btn { flex: none; width: 24px; height: 24px; border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35)); background: transparent; color: var(--dsw-alias-label-secondary, #9a9a9a); border-radius: 7px; font: inherit; font-size: 14px; line-height: 1; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.dshwe-pager-btn:hover:not(:disabled) { color: var(--dsw-alias-label-primary, #e8e8e8); background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.12)); }
.dshwe-pager-btn:disabled { opacity: .4; cursor: not-allowed; }
.dshwe-hint { position: absolute; inset: 10px; border: 1.5px dashed var(--dsw-alias-state-business-primary, #4176e6); border-radius: 20px; display: flex; align-items: center; justify-content: center; pointer-events: none; }
.dshwe-hint-chip { display: flex; align-items: center; gap: 7px; background: var(--dsw-alias-bg-layer-2, #262626); color: var(--dsw-alias-label-primary, #e8e8e8); padding: 9px 15px; border-radius: 999px; font-size: 13px; box-shadow: var(--dsw-shadow-lv2, 0 4px 12px rgba(0,0,0,.25)); }
.dshwe-hint-chip svg { color: var(--dsw-alias-state-business-primary, #4176e6); }
.dshwe-act { display: inline-flex; align-items: center; gap: 6px; border: 0; background: transparent; color: var(--dsw-alias-label-secondary, #9a9a9a); padding: 5px 8px; border-radius: 8px; cursor: pointer; font: inherit; }
.dshwe-act:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.12)); color: var(--dsw-alias-label-primary, #e8e8e8); }
.dshwe-act-on { color: var(--dsw-alias-state-business-primary, #4176e6); }
.dshwe-row:focus-visible, .dshwe-icobtn:focus-visible, .dshwe-act:focus-visible, .dshwe-addbtn:focus-visible, .dshwe-prevbtn:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary, #4176e6); outline-offset: -2px; }
.dshwe-tab:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary, #4176e6); outline-offset: -2px; }
.dshwe-tabbody { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.dshwe-set { display: flex; flex-direction: column; gap: 2px; padding: 8px 16px 14px; overflow: auto; flex: 1; }
.dshwe-setsec { font-size: 11px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--dsw-alias-label-caption, #8a8a8a); padding: 10px 4px 6px; }
.dshwe-setrow { display: flex; align-items: center; gap: 12px; padding: 9px 10px; border-radius: 12px; }
.dshwe-setrow:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.06)); }
.dshwe-setinfo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.dshwe-setlabel { font-size: 12.5px; color: var(--dsw-alias-label-primary, #e8e8e8); }
.dshwe-setcap { font-size: 11px; color: var(--dsw-alias-label-caption, #8a8a8a); }
.dshwe-switch {
  flex: none; width: 34px; height: 20px; border-radius: 999px; padding: 0;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.4));
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.18));
  position: relative; cursor: pointer; transition: background .15s ease, border-color .15s ease;
}
.dshwe-switch::after {
  content: ''; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%;
  background: var(--dsw-alias-label-secondary, #9a9a9a);
  transition: transform .15s ease;
}
.dshwe-switch[aria-checked='true'] { background: var(--dsw-alias-state-business-primary, #4176e6); border-color: transparent; }
.dshwe-switch[aria-checked='true']::after { transform: translateX(14px); background: #fff; }
@media (prefers-reduced-motion: reduce) { .dshwe-switch, .dshwe-switch::after { transition: none } }
.dshwe-setselect {
  flex: none; height: 28px; min-width: 118px;
  background: transparent; color: var(--dsw-alias-label-primary, #e8e8e8);
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35));
  border-radius: 8px; padding: 0 8px; font: inherit; font-size: 12px; outline: none;
}
.dshwe-setselect:focus-visible { border-color: var(--dsw-alias-state-business-primary, #4176e6); }
.dshwe-setfoot { display: flex; justify-content: flex-end; padding: 8px 4px 2px; }
.dshwe-setnote { font-size: 11px; color: var(--dsw-alias-label-dimmed, #777); padding: 2px 10px 8px; }
.dshwe-setpage { padding: 8px 8px 28px; max-width: 640px; }
`)

    // ---- 配置存储(内存级;面板设置 Tab 与 DSH 设置页共享) ----
    const NOISE = ['.git', 'node_modules', '__pycache__', '.venv', 'venv', '.pytest_cache', '.ruff_cache', '.mypy_cache', 'dist', 'build', '.next', '.nuxt', 'coverage', '.idea', 'target']
    const CFG_DEFAULTS = { hideNoise: true, showSize: true, refStyle: 'relative', peekLines: 60, width: 384 }
    let cfg = Object.assign({}, CFG_DEFAULTS)
    const cfgListeners = new Set()
    const getCfg = () => cfg
    const notifyCfg = () => { cfgListeners.forEach((fn) => fn(cfg)) }
    const syncHostCfg = () => {
      host.call('ws-tree.config', {
        ignore: cfg.hideNoise ? NOISE.slice() : [],
        peekMaxLines: cfg.peekLines,
      }).catch(() => {})
    }
    const setCfg = (patch) => { cfg = Object.assign({}, cfg, patch); notifyCfg(); syncHostCfg() }
    const resetCfg = () => { cfg = Object.assign({}, CFG_DEFAULTS); notifyCfg(); syncHostCfg() }
    const subscribeCfg = (fn) => { cfgListeners.add(fn); return () => { cfgListeners.delete(fn) } }
    syncHostCfg()

    // ---- 面板开关的共享状态(侧边栏按钮 <-> 浮层面板) ----
    const openListeners = new Set()
    let open = false
    const getOpen = () => open
    const setOpen = (v) => { open = v; openListeners.forEach((fn) => fn(open)) }
    const subscribeOpen = (fn) => { openListeners.add(fn); return () => { openListeners.delete(fn) } }

    // 打开/关闭右侧文件弹窗(纯 UI 状态,不驱动壳的 details 列)
    const toggleDrawer = () => setOpen(!getOpen())
    // 关闭弹窗
    const closeDrawer = () => setOpen(false)

    // 动态测量弹窗区域:顶部 = 会话 header 底部,底部 = 输入框(composer)顶部
    // 即"对话框上方、顶部下方"这段区域,窗口/header/composer 变化时实时更新
    const measurePopup = () => {
      const vh = window.innerHeight
      const header = document.querySelector('[data-slot="conversation.session.header"]')
      const composer = document.querySelector('[data-composer-card]')
      const top = header ? Math.round(header.getBoundingClientRect().bottom) + 8 : 48
      const bottomLimit = composer ? Math.round(composer.getBoundingClientRect().top) - 8 : vh - 48
      return { top, height: Math.max(200, bottomLimit - top) }
    }

    // ---- 输入桥:由 conversation.input.dock 槽位捕获 inputActions ----
    let bridge = null
    const setBridge = (b) => { bridge = b }
    const getBridge = () => bridge

    const fmtSize = (n) => {
      if (n == null) return ''
      if (n < 1024) return n + ' B'
      if (n < 1048576) return (n / 1024).toFixed(1) + ' KB'
      return (n / 1048576).toFixed(1) + ' MB'
    }
    const basename = (p) => { const s = String(p).replace(/\/+$/, ''); const i = s.lastIndexOf('/'); return i >= 0 ? s.slice(i + 1) : s }
    const extOf = (name) => { const i = String(name).lastIndexOf('.'); return i <= 0 ? '' : String(name).slice(i + 1).toLowerCase() }

    // ---- 目录树文本(目录拖拽 / 多选批量插入共用) ----
    const formatTreeBlock = (name, entries, truncated) => {
      const root = { name, type: 'directory', children: [] }
      const map = new Map([['', root]])
      for (const e of entries) {
        const segs = String(e.rel).split('/')
        const node = { name: e.name, type: e.type, children: [] }
        map.set(e.rel, node)
        const parent = segs.length > 1 ? segs.slice(0, -1).join('/') : ''
        const pn = map.get(parent)
        if (pn) pn.children.push(node)
      }
      const out = []
      const walk = (node, prefix, isLast, isRoot) => {
        if (isRoot) {
          out.push(node.name + '/')
        } else {
          out.push(prefix + (isLast ? '└── ' : '├── ') + node.name + (node.type === 'directory' ? '/' : ''))
          prefix += isLast ? '    ' : '│   '
        }
        node.children.forEach((child, i) => walk(child, prefix, i === node.children.length - 1, false))
      }
      walk(root, '', true, true)
      if (truncated) out.push('…')
      return out.join('\n')
    }
    const fetchTreeText = async (path, depth) => {
      try {
        const res = await host.call('ws-tree.tree', { path, depth: depth || 3 })
        if (!res || res.ok !== true || !res.entries) {
          console.warn('ws-tree.tree failed', res && res.error)
          return null
        }
        return formatTreeBlock(res.name || basename(path), res.entries, res.truncated === true)
      } catch (err) {
        console.warn('ws-tree.tree failed', String((err && err.message) || err))
        return null
      }
    }

    // ---- 图标系统 ----
    const FOLDER_D = 'M1.5 2.5A1.5 1.5 0 0 1 3 1h3.2l1.6 2H13a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 13 13H3a1.5 1.5 0 0 1-1.5-1.5v-9z'
    const DOC_BODY = 'M4.3 1.7h5.3l2.7 2.7v8.9a1 1 0 0 1-1 1H4.3a1 1 0 0 1-1-1V2.7a1 1 0 0 1 1-1z'
    const DOC_FOLD = 'M9.6 1.7L12.3 4.4H9.6z'
    const GLYPHS = {
      code: 'M6.4 6.1L4.9 8l1.5 1.9M9.6 6.1l1.5 1.9L9.6 9.9',
      image: 'M3.6 12.4l2.7-2.7 1.8 1.8 1.5-1.5 2.8 2.4M5.4 6.4a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2z',
      markdown: 'M5.1 11.2l1.9-2.9 1.9 2.9M5.1 8.4h3.8',
      config: 'M3.2 5.6h3.6M9 5.6h3.8M3.2 10.4h3.6M9 10.4h3.8M7.4 3.8v3.6M7.4 8.6v3.6',
      css: 'M6.2 4.4v7.2M9.8 4.4v7.2M4.9 6.9h6.2M4.9 9.1h6.2',
      shell: 'M3.6 5.4l2.4 2.6L3.6 10.6M8.1 10.6h4.3',
      plain: '',
    }
    const FILE_META = {
      ts: ['#3178c6', 'code'], tsx: ['#3178c6', 'code'], mts: ['#3178c6', 'code'], cts: ['#3178c6', 'code'],
      js: ['#d4a72c', 'code'], jsx: ['#d4a72c', 'code'], mjs: ['#d4a72c', 'code'], cjs: ['#d4a72c', 'code'],
      py: ['#3572a5', 'code'], pyi: ['#3572a5', 'code'], rs: ['#e0a15e', 'code'], go: ['#00add8', 'code'],
      java: ['#b07219', 'code'], rb: ['#cc342d', 'code'], php: ['#777bb4', 'code'], swift: ['#f05138', 'code'], kt: ['#7f52ff', 'code'],
      sh: ['#4c9a4a', 'shell'], bash: ['#4c9a4a', 'shell'], zsh: ['#4c9a4a', 'shell'],
      json: ['#c9a227', 'config'], yml: ['#5b7c99', 'config'], yaml: ['#5b7c99', 'config'], toml: ['#5b7c99', 'config'], ini: ['#5b7c99', 'config'], env: ['#5b7c99', 'config'], cfg: ['#5b7c99', 'config'], conf: ['#5b7c99', 'config'],
      md: ['#4f8ac9', 'markdown'], mdx: ['#4f8ac9', 'markdown'], txt: ['#8a919c', 'plain'], rst: ['#4f8ac9', 'markdown'],
      css: ['#2965f1', 'css'], scss: ['#c6538c', 'css'], less: ['#1d70b8', 'css'],
      html: ['#e34c26', 'code'], htm: ['#e34c26', 'code'], xml: ['#e34c26', 'code'],
      svg: ['#5a67d8', 'image'], png: ['#5a67d8', 'image'], jpg: ['#5a67d8', 'image'], jpeg: ['#5a67d8', 'image'], gif: ['#5a67d8', 'image'], webp: ['#5a67d8', 'image'], ico: ['#5a67d8', 'image'], avif: ['#5a67d8', 'image'],
      sql: ['#c98a1b', 'config'],
    }
    const DEFAULT_META = ['#8a919c', 'plain']

    const fileSvg = (color, glyph) => {
      const kids = [
        el('path', { key: 'body', d: DOC_BODY, fill: color }),
        el('path', { key: 'fold', d: DOC_FOLD, fill: 'rgba(255,255,255,.92)' }),
      ]
      if (glyph) kids.push(el('path', { key: 'g', d: glyph, fill: 'none', stroke: '#fff', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }))
      return el('svg', { viewBox: '0 0 16 16', width: 16, height: 16, className: 'dshwe-ico', 'aria-hidden': true }, kids)
    }
    const folderSvg = (open) => el('svg', { viewBox: '0 0 16 16', width: 16, height: 16, className: 'dshwe-ico dshwe-folder-svg', 'aria-hidden': true },
      el('path', { d: FOLDER_D, fill: open ? '#e8c47c' : '#dcb67a' }))
    const iconFor = (entry, open) => {
      if (entry.type === 'directory') return folderSvg(open)
      const meta = FILE_META[extOf(entry.name)] || DEFAULT_META
      return fileSvg(meta[0], meta[1])
    }
    const chevronSvg = (expanded) => el('svg', {
      viewBox: '0 0 16 16', width: 14, height: 14,
      className: 'dshwe-chev' + (expanded ? ' dshwe-chev-on' : ''),
      'aria-hidden': true,
    }, el('path', { d: 'M6 4l4 4-4 4', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    const headFolderSvg = el('svg', { viewBox: '0 0 16 16', width: 17, height: 17, 'aria-hidden': true },
      el('path', { d: FOLDER_D, fill: 'currentColor' }))
    const tabFolderIcon = el('svg', { viewBox: '0 0 16 16', width: 13, height: 13, 'aria-hidden': true },
      el('path', { d: FOLDER_D, fill: 'currentColor' }))
    const GEAR_D = 'M8 9.9a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8zM8 4.3V2.9M8 13.1v-1.4M4.3 8H2.9M13.1 8h-1.4M5.2 5.2L4.1 4.1M11.9 11.9l-1.1-1.1M5.2 10.8L4.1 11.9M11.9 4.1l-1.1 1.1'
    const gearIcon = el('svg', { viewBox: '0 0 16 16', width: 13, height: 13, 'aria-hidden': true },
      el('path', { d: GEAR_D, fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    const insertSvg = el('svg', { viewBox: '0 0 16 16', width: 13, height: 13, 'aria-hidden': true },
      el('path', { d: 'M8 2.5v7.5M5.7 7.5L8 9.8l2.3-2.3M3.5 12.5h9', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    const eyeSvg = el('svg', { viewBox: '0 0 16 16', width: 13, height: 13, 'aria-hidden': true },
      el('path', { d: 'M1.5 8s2.6-4.5 6.5-4.5S14.5 8 14.5 8 11.9 12.5 8 12.5 1.5 8 1.5 8zM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round' }))
    const dropSvg = el('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true },
      el('path', { d: 'M8 3.5v6M5.7 7.2L8 9.5l2.3-2.3M3.5 12.5h9', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }))

    // ---- 会话头部工具区按钮(与 session log 同排:功能名称 + 图标胶囊) ----
    function HeaderAction(props) {
      const [on, setOn] = React.useState(getOpen())
      React.useEffect(() => subscribeOpen(setOn), [])
      return el('button', {
        type: 'button',
        className: 'dshwe-hicon' + (on ? ' dshwe-hicon-on' : ''),
        onClick: toggleDrawer,
        title: tr('drawer.tip'),
        'aria-label': tr('drawer.open'),
      },
        el('span', null, tr('drawer.label')),
        el('svg', { viewBox: '0 0 16 16', width: 13, height: 13, 'aria-hidden': true },
          el('path', { d: FOLDER_D, fill: 'currentColor' })))
    }

    // ---- 输入桥组件:仅捕获最新的 draft 与 setDraft ----
    function DockBridge(props) {
      const input = props.useInput ? props.useInput((s) => s) : undefined
      const actions = props.inputActions
      const draftRef = React.useRef(input ? input.draft : '')
      draftRef.current = input ? input.draft : ''
      React.useEffect(() => {
        if (!actions) return
        setBridge({
          insert(text) {
            const draft = draftRef.current
            const sep = draft === '' || draft.endsWith('\n') ? '' : '\n'
            actions.setDraft(draft + sep + text)
          },
        })
      }, [actions])
      return null
    }

    // ---- 设置控件 ----
    function SwitchRow(props) {
      return el('div', { className: 'dshwe-setrow' },
        el('div', { className: 'dshwe-setinfo' },
          el('div', { className: 'dshwe-setlabel' }, props.label),
          props.caption ? el('div', { className: 'dshwe-setcap' }, props.caption) : null,
        ),
        el('button', {
          type: 'button', role: 'switch', 'aria-checked': props.checked === true,
          className: 'dshwe-switch', onClick: () => props.onChange(!props.checked),
          'aria-label': props.label,
        }),
      )
    }
    function SelectRow(props) {
      return el('div', { className: 'dshwe-setrow' },
        el('div', { className: 'dshwe-setinfo' },
          el('div', { className: 'dshwe-setlabel' }, props.label),
          props.caption ? el('div', { className: 'dshwe-setcap' }, props.caption) : null,
        ),
        el('select', { className: 'dshwe-setselect', value: props.value, onChange: (e) => props.onChange(e.target.value) },
          props.options.map((o) => el('option', { key: o.value, value: o.value }, o.label))),
      )
    }
    function SettingsView() {
      const [c, setC] = React.useState(getCfg())
      React.useEffect(() => subscribeCfg(setC), [])
      const widthOpts = [
        { value: '320', label: tr('settings.width.narrow') + ' · 320' },
        { value: '384', label: tr('settings.width.std') + ' · 384' },
        { value: '480', label: tr('settings.width.wide') + ' · 480' },
      ]
      const refOpts = [
        { value: 'relative', label: tr('settings.refStyle.rel') },
        { value: 'absolute', label: tr('settings.refStyle.abs') },
      ]
      const lineOpts = [
        { value: '30', label: '30' },
        { value: '60', label: '60' },
        { value: '120', label: '120' },
      ]
      return el('div', { className: 'dshwe-set' },
        el('div', { className: 'dshwe-setsec' }, tr('settings.general')),
        el(SwitchRow, { label: tr('settings.hideNoise'), caption: tr('settings.hideNoise.desc'), checked: c.hideNoise, onChange: (v) => setCfg({ hideNoise: v }) }),
        el(SwitchRow, { label: tr('settings.showSize'), checked: c.showSize, onChange: (v) => setCfg({ showSize: v }) }),
        el(SelectRow, { label: tr('settings.refStyle'), value: c.refStyle, options: refOpts, onChange: (v) => setCfg({ refStyle: v }) }),
        el(SelectRow, { label: tr('settings.peekLines'), value: String(c.peekLines), options: lineOpts, onChange: (v) => setCfg({ peekLines: Number(v) }) }),
        el(SelectRow, { label: tr('settings.width'), value: String(c.width), options: widthOpts, onChange: (v) => setCfg({ width: Number(v) }) }),
        el('div', { className: 'dshwe-setfoot' },
          el('button', { type: 'button', className: 'dshwe-prevbtn', onClick: resetCfg }, tr('settings.restore')),
        ),
        el('div', { className: 'dshwe-setnote' }, tr('settings.note')),
      )
    }

    // ---- 右侧面板(顶部 Tab:文件 / 设置) ----
    function Panel(props) {
      const wsState = props.useWorkspaces((s) => s)
      const sessions = props.useSessions((s) => s)
      const workspaces = wsState.items || []
      // DSH 0.2.0 的 sessions 快照已无 current:改由 uiSession.adapter 派生当前会话
      const currentId = readCurrentSessionId ? readCurrentSessionId() : undefined
      const currentSummary = currentId && sessions.byId ? sessions.byId[currentId] : undefined
      const cwd = currentSummary ? currentSummary.cwd : undefined

      const [root, setRoot] = React.useState(null)
      const [dirs, setDirs] = React.useState({})
      const [expanded, setExpanded] = React.useState({})
      const [filter, setFilter] = React.useState('')
      const [preview, setPreview] = React.useState(null)
      const [selected, setSelected] = React.useState(new Set())
      const [selAnchor, setSelAnchor] = React.useState(null)
      const [tab, setTab] = React.useState('files')
      const [c, setC] = React.useState(getCfg())
      React.useEffect(() => subscribeCfg(setC), [])

      const recentItem = workspaces.find((w) => w.workspaceId === wsState.recentWorkspaceId)
      const firstItem = workspaces[0]

      React.useEffect(() => {
        if (root !== null) return
        const cand = cwd || (recentItem && recentItem.path) || (firstItem && firstItem.path)
        if (cand) setRoot(cand)
      }, [root, cwd, wsState.state, recentItem, firstItem])

      const loadDir = React.useCallback(async (r, rel) => {
        setDirs((d) => ({ ...d, [rel]: { loading: true, error: null, entries: (d[rel] && d[rel].entries) || [], truncated: false } }))
        try {
          const res = await host.call('ws-tree.list', { path: r, rel })
          if (!res || res.ok !== true) throw new Error((res && res.error) || 'unknown')
          setDirs((d) => ({ ...d, [rel]: { loading: false, error: null, entries: res.entries, truncated: res.truncated === true } }))
        } catch (err) {
          setDirs((d) => ({ ...d, [rel]: { loading: false, error: String((err && err.message) || err), entries: [], truncated: false } }))
        }
      }, [])

      React.useEffect(() => {
        if (root === null) return
        setDirs({})
        setExpanded({})
        setPreview(null)
        setSelected(new Set())
        setSelAnchor(null)
        loadDir(root, '')
      }, [root, loadDir])

      // 噪声目录开关变化时,重新加载已展开的目录
      React.useEffect(() => {
        if (root === null) return
        loadDir(root, '')
        Object.keys(expanded).forEach((rel) => { if (rel !== '') loadDir(root, rel) })
      }, [c.hideNoise])

      const toggle = (rel) => {
        const willExpand = !expanded[rel]
        setExpanded((e) => { const n = { ...e }; if (willExpand) n[rel] = true; else delete n[rel]; return n })
        if (willExpand && root) loadDir(root, rel)
      }

      const refresh = () => {
        if (root === null) return
        loadDir(root, '')
        Object.keys(expanded).forEach((rel) => { if (rel !== '') loadDir(root, rel) })
      }

      const markerFor = (entry) => (c.refStyle === 'relative' && root === cwd) ? '[file: ' + entry.rel + ']' : '[file: ' + entry.path + ']'

      const insertMarker = (entry) => {
        const b = getBridge()
        if (b) b.insert(markerFor(entry))
      }

      // 分页预览:按行加载第 page 页(每页 c.peekLines 行)
      const loadPreviewPage = React.useCallback(async (entry, page) => {
        setPreview({ entry, loading: true, data: null, error: null, page })
        try {
          const res = await host.call('ws-tree.peek', { path: entry.path, offset: page * c.peekLines, limit: c.peekLines })
          if (!res || res.ok !== true) throw new Error((res && res.error) || 'unknown')
          setPreview({ entry, loading: false, data: res, error: null, page })
        } catch (err) {
          setPreview({ entry, loading: false, data: null, error: String((err && err.message) || err), page })
        }
      }, [c.peekLines])
      const openPreview = (entry) => { loadPreviewPage(entry, 0) }
      const previewPrev = () => { if (preview && preview.page > 0 && !preview.loading) loadPreviewPage(preview.entry, preview.page - 1) }
      const previewNext = () => { if (preview && preview.data && preview.data.hasMore && !preview.loading) loadPreviewPage(preview.entry, preview.page + 1) }

      // 「插入内容」:小文件(≤32KB)整文件取回
      const insertContent = async () => {
        if (!preview || preview.loading || preview.error || !preview.data) return
        const d = preview.data
        if (d.tooLarge || d.binary || d.size > 32768) return
        const res = await host.call('ws-tree.peek', { path: preview.entry.path, whole: true })
        if (!res || res.ok !== true || res.content == null) return
        const b = getBridge()
        if (b) b.insert('\n' + res.content + '\n')
      }

      // 拖拽:文件 → 引用标记;目录 → 目录树文本(落点处异步生成)
      const onDragStart = (ev, entry) => {
        ev.dataTransfer.setData('text/plain', entry.type === 'directory' ? entry.name : markerFor(entry))
        ev.dataTransfer.setData(MARKER, JSON.stringify({ path: entry.path, rel: entry.rel, name: entry.name, type: entry.type }))
        ev.dataTransfer.effectAllowed = 'copy'
        props.onDraggingChange(entry.type === 'directory' ? 'dir' : 'file')
      }

      const addWorkspace = async () => {
        const ws = svc('workspaces')
        if (!ws) {
          console.warn('[dsh-workspace-explorer] workspaces service unavailable')
          return
        }
        try {
          const p = await pickDirectory()
          if (p) {
            const v = await ws.create({ path: p })
            setRoot(v.path)
          }
        } catch (err) {
          console.warn('addWorkspace failed', String(err))
        }
      }

      const q = filter.trim().toLowerCase()
      const collectMatches = (rel, out) => {
        const data = dirs[rel]
        if (!data) return
        for (const entry of data.entries) {
          if (entry.name.toLowerCase().indexOf(q) >= 0) out.push(entry)
          if (entry.type === 'directory') collectMatches(entry.rel, out)
        }
      }
      // 当前可见条目(平铺):搜索模式取匹配,否则按展开树顺序
      const flatVisible = () => {
        if (q !== '') {
          const hits = []
          collectMatches('', hits)
          return hits
        }
        const out = []
        const walk = (rel) => {
          const data = dirs[rel]
          if (!data) return
          for (const entry of data.entries) {
            out.push(entry)
            if (entry.type === 'directory' && expanded[entry.rel]) walk(entry.rel)
          }
        }
        walk('')
        return out
      }
      // 行点击:Shift 扩展选择区间,⌘/Ctrl 切换选择;普通点击保持原行为(目录展开 / 文件插入引用)
      const onRowClick = (ev, entry) => {
        const isDir = entry.type === 'directory'
        if (ev.shiftKey || ev.metaKey || ev.ctrlKey) {
          ev.preventDefault()
          if (ev.shiftKey && selAnchor !== null) {
            const list = flatVisible()
            const a = list.findIndex((e) => e.rel === selAnchor)
            const b = list.findIndex((e) => e.rel === entry.rel)
            if (a >= 0 && b >= 0) {
              const lo = a < b ? a : b
              const hi = a < b ? b : a
              const range = list.slice(lo, hi + 1).map((e) => e.rel)
              setSelected((prev) => new Set(Array.from(prev).concat(range)))
            }
          } else {
            setSelected((prev) => {
              const n = new Set(prev)
              if (n.has(entry.rel)) n.delete(entry.rel); else n.add(entry.rel)
              return n
            })
          }
          setSelAnchor(entry.rel)
        } else if (isDir) {
          toggle(entry.rel)
        } else {
          insertMarker(entry)
        }
      }
      // 批量插入所选:文件 → 引用;目录 → 目录树文本
      const insertSelected = async () => {
        const b = getBridge()
        if (!b) return
        const rels = new Set(selected)
        const list = flatVisible().filter((e) => rels.has(e.rel))
        const parts = []
        for (const e of list) {
          if (e.type === 'directory') {
            const text = await fetchTreeText(e.path)
            if (text) parts.push(text)
          } else {
            parts.push(markerFor(e))
          }
        }
        if (parts.length > 0) b.insert(parts.join('\n'))
        setSelected(new Set())
        setSelAnchor(null)
      }

      const rowFor = (entry, depth, isExp) => {
        const isDir = entry.type === 'directory'
        const isSel = selected.has(entry.rel)
        return el('button', {
          key: entry.rel,
          type: 'button',
          className: 'dshwe-row' + (isDir ? ' dshwe-row-dir' : ' dshwe-row-file') + (isSel ? ' dshwe-row-sel' : ''),
          style: { paddingLeft: 10 + depth * 16 },
          title: entry.path + (isDir ? '' : ' · ' + tr('row.tip')),
          draggable: true,
          onDragStart: (ev) => onDragStart(ev, entry),
          onClick: (ev) => onRowClick(ev, entry),
          onKeyDown: (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); if (isDir) toggle(entry.rel); else insertMarker(entry) }
            else if (ev.key === 'p' && !isDir) { ev.preventDefault(); openPreview(entry) }
          },
        },
          el('span', { className: 'dshwe-chev-slot' }, isDir ? chevronSvg(isExp) : null),
          iconFor(entry, isExp),
          el('span', { className: 'dshwe-name' }, entry.name),
          !isDir && c.showSize && entry.size != null ? el('span', { className: 'dshwe-size' }, fmtSize(entry.size)) : null,
          !isDir ? el('span', {
            className: 'dshwe-eye', title: tr('preview.tip'), role: 'button',
            onMouseDown: (e) => { e.preventDefault(); e.stopPropagation(); openPreview(entry) },
            onClick: (e) => { e.stopPropagation() },
          }, eyeSvg) : null,
          !isDir ? el('span', { className: 'dshwe-insert', title: tr('insert.tip') }, insertSvg) : null,
        )
      }

      const renderTree = (rel, depth) => {
        const data = dirs[rel]
        if (!data) return []
        const rows = []
        for (const entry of data.entries) {
          const isDir = entry.type === 'directory'
          const isExp = isDir && !!expanded[entry.rel]
          rows.push(rowFor(entry, depth, isExp))
          if (isExp) rows.push(...renderTree(entry.rel, depth + 1))
        }
        if (data.truncated) rows.push(el('div', { key: 'trunc', className: 'dshwe-note' }, tr('truncated', { n: data.entries.length })))
        if (data.loading) rows.push(el('div', { key: 'load', className: 'dshwe-note' }, el('span', { className: 'dshwe-spin' }), tr('loading')))
        if (data.error) rows.push(el('div', { key: 'err', className: 'dshwe-note dshwe-note-err' }, tr('load.fail') + data.error))
        return rows
      }

      const options = []
      if (cwd) options.push({ value: cwd, label: tr('ws.current') + ' · ' + basename(cwd) })
      for (const w of workspaces) options.push({ value: w.path, label: w.title + ' · ' + w.path })
      const seen = new Set()
      const uniqOptions = options.filter((o) => { if (seen.has(o.value)) return false; seen.add(o.value); return true })

      const rootLabel = root ? basename(root) : ''
      let body
      if (q !== '') {
        const hits = []
        collectMatches('', hits)
        const hitRows = hits.length
          ? hits.map((h) => rowFor(h, 0, false))
          : el('div', { className: 'dshwe-empty' }, tr('hit.none', { q: filter }))
        body = [el('div', { key: 'hit-note', className: 'dshwe-note' }, tr('hit', { n: hits.length })), hitRows]
      } else if (wsState.state === 'loading' && (workspaces.length === 0)) {
        body = el('div', { className: 'dshwe-empty' },
          el('div', { className: 'dshwe-note' }, el('span', { className: 'dshwe-spin' }), tr('loading.ws')))
      } else if (root === null) {
        body = el('div', { className: 'dshwe-empty' },
          el('div', { className: 'dshwe-empty-ico' }, headFolderSvg),
          el('div', null, tr('empty.title')),
          el('button', { type: 'button', className: 'dshwe-addbtn', onClick: addWorkspace }, tr('empty.add')),
        )
      } else {
        body = renderTree('', 0)
      }

      let pv = null
      if (preview) {
        const d = preview.data
        let contentArea
        if (preview.loading) {
          contentArea = el('div', { className: 'dshwe-note' }, el('span', { className: 'dshwe-spin' }), tr('read'))
        } else if (preview.error) {
          contentArea = el('div', { className: 'dshwe-note dshwe-note-err' }, tr('read.fail') + preview.error)
        } else if (d.tooLarge) {
          contentArea = el('div', { className: 'dshwe-note' }, tr('too.large', { s: fmtSize(d.size) }))
        } else if (d.binary) {
          contentArea = el('div', { className: 'dshwe-note' }, tr('binary'))
        } else {
          contentArea = el('pre', { className: 'dshwe-preview-pre' }, d.content || '')
        }
        const canInline = !preview.loading && !preview.error && d && !d.tooLarge && !d.binary && d.size <= 32768
        const metaBits = []
        if (preview.entry.size != null) metaBits.push(fmtSize(preview.entry.size))
        if (d && d.lineCount != null && d.lineCount > 0) metaBits.push(tr('preview.lines', { n: d.lineCount }))
        if (preview.page > 0 || (d && d.hasMore === true)) metaBits.push(tr('preview.page', { n: preview.page + 1 }))
        pv = el('div', { className: 'dshwe-preview' },
          el('div', { className: 'dshwe-preview-head' },
            el('div', { className: 'dshwe-preview-name' }, preview.entry.name),
            el('div', { className: 'dshwe-preview-meta' }, metaBits.join(' · ')),
            el('button', { type: 'button', className: 'dshwe-pager-btn', disabled: preview.page === 0 || preview.loading, onClick: previewPrev, title: tr('preview.prev'), 'aria-label': tr('preview.prev') }, '‹'),
            el('button', { type: 'button', className: 'dshwe-pager-btn', disabled: !(d && d.hasMore === true) || preview.loading, onClick: previewNext, title: tr('preview.next'), 'aria-label': tr('preview.next') }, '›'),
            el('button', { type: 'button', className: 'dshwe-icobtn', onClick: () => setPreview(null), title: tr('close.preview'), 'aria-label': tr('close.preview') },
              el('svg', { viewBox: '0 0 16 16', width: 13, height: 13, 'aria-hidden': true },
                el('path', { d: 'M4 4l8 8M12 4l-8 8', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))),
          ),
          contentArea,
          el('div', { className: 'dshwe-preview-actions' },
            el('button', { type: 'button', className: 'dshwe-prevbtn', onClick: () => insertMarker(preview.entry) }, tr('btn.ref')),
            el('button', { type: 'button', className: 'dshwe-prevbtn primary', disabled: !canInline, title: canInline ? tr('btn.content.tip') : tr('btn.content.no'), onClick: insertContent }, tr('btn.content')),
          ),
        )
      }

      const filesBody = el(React.Fragment, null,
        el('div', { className: 'dshwe-selrow' },
          el('select', { className: 'dshwe-sel', value: root || '', onChange: (e) => setRoot(e.target.value) },
            uniqOptions.map((o) => el('option', { key: o.value, value: o.value }, o.label))),
          el('button', { type: 'button', className: 'dshwe-addbtn', onClick: addWorkspace, title: tr('add.ws') }, '+'),
        ),
        el('div', { className: 'dshwe-filterrow' },
          el('input', {
            className: 'dshwe-filter', type: 'text', value: filter, placeholder: tr('search.ph'),
            onChange: (e) => setFilter(e.target.value),
          }),
          filter !== '' ? el('button', { type: 'button', className: 'dshwe-filter-clear', onClick: () => setFilter(''), title: tr('close'), 'aria-label': tr('close') },
            el('svg', { viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true },
              el('path', { d: 'M4 4l8 8M12 4l-8 8', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))) : null,
        ),
        el('div', { className: 'dshwe-hintline' }, el('span', null, '↩'), tr('hint')),
        el('div', { className: 'dshwe-tree' }, body),
        selected.size > 0 ? el('div', { className: 'dshwe-selbar' },
          el('span', { className: 'dshwe-selbar-count' }, tr('sel.count', { n: selected.size })),
          el('button', { type: 'button', className: 'dshwe-prevbtn', onClick: insertSelected }, tr('sel.insert')),
          el('button', { type: 'button', className: 'dshwe-prevbtn', onClick: () => { setSelected(new Set()); setSelAnchor(null) } }, tr('sel.clear')),
        ) : null,
        pv,
      )

      return el('div', { className: 'dshwe-panel' },
        el('div', { className: 'dshwe-head' },
          el('span', { className: 'dshwe-head-ico' }, headFolderSvg),
          el('div', { className: 'dshwe-title' }, tr('panel.title') + (rootLabel ? ' · ' + rootLabel : '')),
          el('button', { type: 'button', className: 'dshwe-icobtn', onClick: refresh, title: tr('refresh'), 'aria-label': tr('refresh') },
            el('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true },
              el('path', { d: 'M13.5 8a5.5 5.5 0 1 1-1.61-3.89M13.5 1.5v3h-3', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))),
          el('button', { type: 'button', className: 'dshwe-icobtn', onClick: closeDrawer, title: tr('close'), 'aria-label': tr('close') },
            el('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true },
              el('path', { d: 'M4 4l8 8M12 4l-8 8', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))),
        ),
        el('div', { className: 'dshwe-tabs', role: 'tablist' },
          el('button', {
            type: 'button', role: 'tab', 'aria-selected': tab === 'files',
            className: 'dshwe-tab' + (tab === 'files' ? ' dshwe-tab-on' : ''),
            onClick: () => setTab('files'),
          }, tabFolderIcon, el('span', null, tr('tab.files')), el('span', { className: 'dshwe-tab-ind' })),
          el('button', {
            type: 'button', role: 'tab', 'aria-selected': tab === 'settings',
            className: 'dshwe-tab' + (tab === 'settings' ? ' dshwe-tab-on' : ''),
            onClick: () => setTab('settings'),
          }, gearIcon, el('span', null, tr('tab.settings')), el('span', { className: 'dshwe-tab-ind' })),
        ),
        tab === 'files' ? filesBody : el('div', { className: 'dshwe-tabbody' }, el(SettingsView)),
      )
    }

    // ---- 弹窗根:浮动面板,位于顶部 header 与输入框之间,带展开/收起动画 ----
    function DrawerRoot(props) {
      const [on, setOn] = React.useState(getOpen())
      const [shown, setShown] = React.useState(false)
      const [rect, setRect] = React.useState({ top: 48, height: 480 })
      const [dragKind, setDragKind] = React.useState(null)
      React.useEffect(() => subscribeOpen(setOn), [])

      // 打开时先挂载再置 shown,触发 CSS 过渡动画
      React.useEffect(() => {
        if (on) {
          setShown(false)
          const raf = requestAnimationFrame(() => setShown(true))
          return () => cancelAnimationFrame(raf)
        }
        setShown(false)
      }, [on])

      // 动态测量弹窗区域:header 底部 → composer 顶部;窗口尺寸/布局变化时实时更新
      React.useEffect(() => {
        const update = () => setRect(measurePopup())
        update()
        const ro = new ResizeObserver(update)
        const header = document.querySelector('[data-slot="conversation.session.header"]')
        const composer = document.querySelector('[data-composer-card]')
        if (header) ro.observe(header)
        if (composer) ro.observe(composer)
        window.addEventListener('resize', update)
        return () => { ro.disconnect(); window.removeEventListener('resize', update) }
      }, [])

      // 拖放处理:目录 → 生成目录树文本后插入(输入框内也会拦截);文件 → 输入框内原生插入,其他位置追加引用
      React.useEffect(() => {
        const hasMarker = (e) => e.dataTransfer != null && Array.from(e.dataTransfer.types || []).indexOf(MARKER) >= 0
        const readPayload = (e) => {
          const raw = e.dataTransfer ? e.dataTransfer.getData(MARKER) : ''
          try { return raw ? JSON.parse(raw) : null } catch (err) { return null }
        }
        const onDragOver = (e) => {
          if (!hasMarker(e)) return
          e.preventDefault()
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
        }
        const onDrop = (e) => {
          if (!hasMarker(e)) return
          const payload = readPayload(e)
          const target = e.target instanceof HTMLElement ? e.target : null
          const ta = target ? target.closest('[data-composer-card] textarea') : null
          if (payload && payload.type === 'directory') {
            e.preventDefault()
            e.stopPropagation()
            setDragKind(null)
            if (payload.path) {
              fetchTreeText(payload.path).then((text) => {
                if (text) {
                  const b = getBridge()
                  if (b) b.insert(text)
                }
              })
            }
            return
          }
          const dt = e.dataTransfer
          const markerText = dt ? dt.getData('text/plain') : ''
          if (ta != null) {
            setDragKind(null)
            return
          }
          e.preventDefault()
          e.stopPropagation()
          setDragKind(null)
          if (markerText !== '') {
            const b = getBridge()
            if (b) b.insert(markerText)
          }
        }
        const onDragEnd = () => setDragKind(null)
        document.addEventListener('dragover', onDragOver, true)
        document.addEventListener('drop', onDrop, true)
        document.addEventListener('dragend', onDragEnd)
        return () => {
          document.removeEventListener('dragover', onDragOver, true)
          document.removeEventListener('drop', onDrop, true)
          document.removeEventListener('dragend', onDragEnd)
        }
      }, [])

      return el('div', { className: 'dshwe-layer' },
        dragKind != null ? el('div', { className: 'dshwe-hint' }, el('div', { className: 'dshwe-hint-chip' }, dropSvg, dragKind === 'dir' ? tr('drop.hint.dir') : tr('drop.hint'))) : null,
        on ? el('div', {
          className: 'dshwe-popup' + (shown ? ' dshwe-popup-on' : ''),
          style: { top: rect.top, height: rect.height },
        },
          el(Panel, { ...props, onDraggingChange: setDragKind })) : null,
      )
    }

    slots.inject('conversation.session.header.utilities', () => slots.register(
      { name: 'conversation.session.header.utilities', id: 'workspace-explorer-drawer', order: 20, label: () => tr('drawer.tip') },
      (props) => el(HeaderAction, props),
    ))
    // 占位注册:顶掉旧版原生包在侧边栏底部的「文件」按钮(用户要求仅保留会话头部入口)
    slots.inject('sidebar.footer.action', () => slots.register(
      { name: 'sidebar.footer.action', id: 'workspace-explorer' },
      () => null,
    ))
    slots.inject('shell.overlay', () => slots.register(
      { name: 'shell.overlay', id: 'workspace-explorer-panel' },
      (props) => el(DrawerRoot, props),
    ))
    slots.inject('conversation.input.dock', () => slots.register(
      { name: 'conversation.input.dock', id: 'workspace-explorer-bridge' },
      (props) => el(DockBridge, props),
    ))
    slots.inject('settings.section', () => slots.register(
      { name: 'settings.section', id: 'workspace-explorer', order: 30, label: () => tr('settings.nav') },
      () => el('div', { className: 'dshwe-setpage' }, el(SettingsView)),
    ))
  },
}
