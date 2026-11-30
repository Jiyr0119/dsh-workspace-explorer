window.__ModuleLoader__.load({
	id: "@jiyr0119/dsh-workspace-explorer",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		// \0dsh-css:/Users/jonathan/workspaceforme/dsh-workspace-explorer/src/client/panel.module.css.mjs
		const css = "._54xtAa_dshwe-layer{z-index:100;pointer-events:none;position:fixed;inset:0}._54xtAa_dshwe-popup{background:var(--dsw-alias-bg-layer-2,#262626);border:1px solid var(--dsw-alias-border-inverted,#80808047);width:384px;box-shadow:var(--dsw-shadow-lv3,0 12px 32px #00000059);color:var(--dsw-alias-label-primary,#e8e8e8);--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2,#80808066);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2,#80808099);pointer-events:auto;opacity:0;transform-origin:100% 0;border-radius:16px;flex-direction:column;font:13px/1.45 -apple-system,BlinkMacSystemFont,Segoe UI,PingFang SC,Microsoft YaHei,sans-serif;transition:opacity .18s,transform .18s,width .22s;display:flex;position:fixed;right:16px;overflow:hidden;transform:translateY(-8px)scale(.98)}._54xtAa_dshwe-popup-on{opacity:1;transform:translateY(0)scale(1)}@media (prefers-reduced-motion:reduce){._54xtAa_dshwe-popup{transition:none}}._54xtAa_dshwe-popup ._54xtAa_dshwe-panel{width:auto;height:auto;min-height:0;box-shadow:none;pointer-events:auto;border:0;border-radius:0;flex:1;position:static;top:auto;bottom:auto;right:auto}._54xtAa_dshwe-tabwrap{flex-direction:column;height:100%;min-height:0;display:flex;position:relative}._54xtAa_dshwe-panel._54xtAa_dshwe-panel-tab{width:auto;height:100%;min-height:0;box-shadow:none;pointer-events:auto;background:0 0;border:0;border-radius:0;position:static;inset:auto}._54xtAa_dshwe-panel._54xtAa_dshwe-panel-tab ._54xtAa_dshwe-tree{min-height:0}._54xtAa_dshwe-hicon{border:1px solid var(--dsw-alias-border-l2,#80808059);height:32px;color:var(--dsw-alias-label-primary,#e8e8e8);cursor:pointer;background:0 0;border-radius:18px;flex:none;justify-content:center;align-items:center;gap:4px;padding:6px 12px;font-size:13px;font-weight:400;line-height:20px;display:inline-flex}._54xtAa_dshwe-hicon span,._54xtAa_dshwe-hicon svg{flex:none}._54xtAa_dshwe-hicon span{white-space:nowrap}._54xtAa_dshwe-hicon:hover{background:var(--dsw-alias-interactive-bg-hover,#8080801f)}._54xtAa_dshwe-hicon-on{color:var(--dsw-alias-state-business-primary,#4176e6);border-color:#4176e680}._54xtAa_dshwe-panel{pointer-events:auto;background:var(--dsw-alias-bg-layer-2,#262626);border:0;border-left:1px solid var(--dsw-alias-border-inverted,#80808047);width:384px;height:calc(100dvh - 96px);min-height:320px;box-shadow:var(--dsw-shadow-lv3,0 12px 32px #00000040);color:var(--dsw-alias-label-primary,#e8e8e8);--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2,#80808066);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2,#80808099);border-radius:0 0 0 20px;flex-direction:column;font:13px/1.45 -apple-system,BlinkMacSystemFont,Segoe UI,PingFang SC,Microsoft YaHei,sans-serif;display:flex;position:fixed;top:0;bottom:auto;right:0;overflow:hidden}._54xtAa_dshwe-head{border-bottom:1px solid var(--dsw-alias-border-l3,#80808033);flex:none;align-items:center;gap:8px;padding:14px 16px 12px 18px;display:flex}._54xtAa_dshwe-head-ico{color:var(--dsw-alias-state-business-primary,#4176e6);flex:none;display:inline-flex}._54xtAa_dshwe-title{text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;font-size:15px;font-weight:600;overflow:hidden}._54xtAa_dshwe-icobtn{color:var(--dsw-alias-label-secondary,#9a9a9a);cursor:pointer;background:0 0;border:0;border-radius:8px;flex:none;justify-content:center;align-items:center;width:28px;height:28px;display:inline-flex}._54xtAa_dshwe-icobtn:hover{background:var(--dsw-alias-interactive-bg-hover,#80808024);color:var(--dsw-alias-label-primary,#e8e8e8)}._54xtAa_dshwe-selrow{align-items:center;gap:8px;padding:12px 16px 4px;display:flex}._54xtAa_dshwe-sel,._54xtAa_dshwe-filter{min-width:0;height:30px;color:var(--dsw-alias-label-primary,#e8e8e8);border:1px solid var(--dsw-alias-border-l2,#80808059);font:inherit;background:0 0;border-radius:8px;outline:none;flex:1;padding:0 8px;font-size:12.5px}._54xtAa_dshwe-sel:focus-visible,._54xtAa_dshwe-filter:focus-visible{border-color:var(--dsw-alias-state-business-primary,#4176e6)}._54xtAa_dshwe-filter::placeholder{color:var(--dsw-alias-label-caption,#8a8a8a)}._54xtAa_dshwe-filterrow{align-items:center;gap:6px;padding:0 16px 6px;display:flex}._54xtAa_dshwe-filter-clear{color:var(--dsw-alias-label-secondary,#9a9a9a);cursor:pointer;background:0 0;border:0;border-radius:6px;flex:none;justify-content:center;align-items:center;width:26px;height:26px;display:inline-flex}._54xtAa_dshwe-filter-clear:hover{color:var(--dsw-alias-label-primary,#e8e8e8);background:var(--dsw-alias-interactive-bg-hover,#8080801f)}._54xtAa_dshwe-addbtn{border:1px solid var(--dsw-alias-border-l2,#80808059);height:30px;color:var(--dsw-alias-label-secondary,#9a9a9a);font:inherit;cursor:pointer;background:0 0;border-radius:8px;flex:none;align-items:center;gap:3px;padding:0 10px;font-size:12.5px;display:inline-flex}._54xtAa_dshwe-addbtn:hover{color:var(--dsw-alias-label-primary,#e8e8e8);background:var(--dsw-alias-interactive-bg-hover,#8080801f)}._54xtAa_dshwe-hintline{color:var(--dsw-alias-label-caption,#8a8a8a);align-items:center;gap:6px;padding:0 18px 8px;font-size:11px;display:flex}._54xtAa_dshwe-tree{flex:1;padding:2px 6px 10px;overflow:auto}._54xtAa_dshwe-row{cursor:pointer;user-select:none;white-space:nowrap;text-align:left;width:100%;color:inherit;font:inherit;box-sizing:border-box;content-visibility:auto;contain-intrinsic-size:auto 28px;background:0 0;border:0;border-radius:10px;align-items:center;gap:7px;min-height:28px;padding:4.5px 10px;display:flex}._54xtAa_dshwe-row:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:-2px}._54xtAa_dshwe-row-menu{width:18px;height:18px;color:var(--dsw-alias-label-caption,#8a8a8a);cursor:pointer;opacity:0;border-radius:6px;flex:none;justify-content:center;align-items:center;margin-left:auto;transition:opacity .12s;display:inline-flex}._54xtAa_dshwe-row:hover ._54xtAa_dshwe-row-menu,._54xtAa_dshwe-row:focus-visible ._54xtAa_dshwe-row-menu{opacity:1}._54xtAa_dshwe-row-menu:hover{background:var(--dsw-alias-interactive-bg-hover,#80808029);color:inherit}@media (prefers-reduced-motion:reduce){._54xtAa_dshwe-row-menu{transition:none}}._54xtAa_dshwe-preview-btn,._54xtAa_dshwe-crow-line{cursor:pointer}._54xtAa_dshwe-row:hover{background:var(--dsw-alias-interactive-bg-hover,#8080801f)}._54xtAa_dshwe-row-file{cursor:grab}._54xtAa_dshwe-row-file:active{cursor:grabbing}._54xtAa_dshwe-chev-slot{flex:none;justify-content:center;align-items:center;width:14px;display:inline-flex}._54xtAa_dshwe-chev{color:var(--dsw-alias-label-dimmed,#777);transition:transform .16s;display:inline-flex}._54xtAa_dshwe-chev-on{transform:rotate(90deg)}@media (prefers-reduced-motion:reduce){._54xtAa_dshwe-chev{transition:none}}._54xtAa_dshwe-ico{flex:none;justify-content:center;align-items:center;display:inline-flex}._54xtAa_dshwe-folder-svg{color:#dcb67a}._54xtAa_dshwe-name{text-overflow:ellipsis;flex:1;min-width:0;font-size:12.5px;overflow:hidden}._54xtAa_dshwe-row-dir ._54xtAa_dshwe-name{font-weight:600}._54xtAa_dshwe-row-sel{box-shadow:inset 2px 0 0 var(--dsw-alias-state-business-primary,#4176e6);background:#4176e629}._54xtAa_dshwe-row-sel:hover{background:#4176e63d}._54xtAa_dshwe-selbar{border-top:1px solid var(--dsw-alias-border-l3,#80808033);background:var(--dsw-alias-bg-layer-1,#222);flex:none;align-items:center;gap:8px;padding:8px 14px;display:flex}._54xtAa_dshwe-selbar-count{min-width:0;color:var(--dsw-alias-label-primary,#e8e8e8);font-variant-numeric:tabular-nums;flex:1;font-size:12px}._54xtAa_dshwe-pager-btn{border:1px solid var(--dsw-alias-border-l2,#80808059);width:24px;height:24px;color:var(--dsw-alias-label-secondary,#9a9a9a);font:inherit;cursor:pointer;background:0 0;border-radius:8px;flex:none;justify-content:center;align-items:center;font-size:14px;line-height:1;display:inline-flex}._54xtAa_dshwe-pager-btn:hover:not(:disabled){color:var(--dsw-alias-label-primary,#e8e8e8);background:var(--dsw-alias-interactive-bg-hover,#8080801f)}._54xtAa_dshwe-pager-btn:disabled{opacity:.4;cursor:not-allowed}._54xtAa_dshwe-size{color:var(--dsw-alias-label-caption,#8a8a8a);font-variant-numeric:tabular-nums;flex:none;padding-left:6px;font-size:11px}._54xtAa_dshwe-file-ico-btn{cursor:pointer;color:inherit;background:0 0;border:0;border-radius:6px;flex:none;justify-content:center;align-items:center;padding:2px;transition:background .12s;display:inline-flex}._54xtAa_dshwe-file-ico-btn:hover{background:var(--dsw-alias-interactive-bg-hover,#8080801f)}._54xtAa_dshwe-file-ico-btn:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:-2px}._54xtAa_dshwe-preview-btn{cursor:pointer;width:26px;height:26px;color:var(--dsw-alias-label-secondary,#9a9a9a);background:0 0;border:0;border-radius:6px;flex:none;justify-content:center;align-items:center;transition:background .12s,color .12s;display:inline-flex}._54xtAa_dshwe-preview-btn:hover{background:var(--dsw-alias-interactive-bg-hover,#8080801f);color:var(--dsw-alias-state-business-primary,#4176e6)}._54xtAa_dshwe-preview-btn-on{color:var(--dsw-alias-state-business-primary,#4176e6)}._54xtAa_dshwe-preview-btn:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:-2px}._54xtAa_dshwe-row-active{background:#4176e614}._54xtAa_dshwe-row-active:hover{background:#4176e624}._54xtAa_dshwe-row-preview-dot{background:var(--dsw-alias-state-business-primary,#4176e6);border-radius:50%;flex:none;width:6px;height:6px;margin-left:4px}._54xtAa_dshwe-note{color:var(--dsw-alias-label-caption,#8a8a8a);align-items:center;gap:8px;padding:6px 16px;font-size:12px;display:flex}._54xtAa_dshwe-note-err{color:var(--dsw-alias-state-error-primary,#e5484d)}._54xtAa_dshwe-spin{border:2px solid var(--dsw-alias-border-l2,#80808066);border-top-color:var(--dsw-alias-state-business-primary,#4176e6);border-radius:50%;flex:none;width:13px;height:13px;animation:.7s linear infinite _54xtAa_dshwe-spin}@keyframes _54xtAa_dshwe-spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){._54xtAa_dshwe-spin{animation-duration:1.6s}}._54xtAa_dshwe-empty{color:var(--dsw-alias-label-secondary,#9a9a9a);flex-direction:column;align-items:flex-start;gap:12px;padding:20px 18px;font-size:12.5px;display:flex}._54xtAa_dshwe-empty-ico{color:var(--dsw-alias-label-dimmed,#777);opacity:.8}._54xtAa_dshwe-body{flex:1;min-height:0;display:flex;overflow:hidden}._54xtAa_dshwe-tree-col{flex-direction:column;flex:1;min-width:0;display:flex;overflow:hidden}._54xtAa_dshwe-preview-slot{border-right:1px solid var(--dsw-alias-border-l3,#80808033);background:var(--dsw-alias-bg-layer-1,#222);flex-direction:column;flex:none;width:340px;animation:.2s _54xtAa_dshwe-slide-in;display:flex}@keyframes _54xtAa_dshwe-slide-in{0%{opacity:0;width:0}to{opacity:1;width:340px}}@media (prefers-reduced-motion:reduce){._54xtAa_dshwe-preview-slot{animation:none}}._54xtAa_dshwe-preview-panel{flex-direction:column;flex:1;min-width:0;display:flex;overflow:hidden}._54xtAa_dshwe-preview-head{flex-wrap:wrap;flex:none;align-items:center;gap:6px;padding:10px 12px 6px;display:flex}._54xtAa_dshwe-preview-name{text-overflow:ellipsis;white-space:nowrap;min-width:0;font-size:12.5px;font-weight:600;overflow:hidden}._54xtAa_dshwe-preview-meta{color:var(--dsw-alias-label-caption,#8a8a8a);flex:none;font-size:11px}._54xtAa_dshwe-preview-pre{color:var(--dsw-alias-label-primary,#e8e8e8);white-space:pre;flex:1;margin:0;padding:4px 12px 10px;font:11.5px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:auto}._54xtAa_dshwe-diffstat{white-space:nowrap;color:var(--dsw-alias-state-success-primary,#3fb950);flex:none;font-size:11px;font-weight:600}._54xtAa_dshwe-diff{color:var(--dsw-alias-label-primary,#e8e8e8);flex:1;margin:0;padding:4px 12px 10px;font:11.5px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:auto}._54xtAa_dshwe-diff-line{white-space:pre;gap:6px;display:flex}._54xtAa_dshwe-diff-mark{text-align:center;width:10px;color:var(--dsw-alias-label-caption,#8a8a8a);user-select:none;flex:none}._54xtAa_dshwe-diff-text{white-space:pre}._54xtAa_dshwe-diff-add{color:var(--dsw-alias-state-success-primary,#3fb950)}._54xtAa_dshwe-diff-add ._54xtAa_dshwe-diff-mark{color:inherit}._54xtAa_dshwe-diff-del{color:var(--dsw-alias-state-error-primary,#e5484d)}._54xtAa_dshwe-diff-del ._54xtAa_dshwe-diff-mark{color:inherit}._54xtAa_dshwe-diff-hunk{white-space:pre;color:var(--dsw-alias-state-business-primary,#4176e6)}._54xtAa_dshwe-diff-note{color:var(--dsw-alias-label-caption,#8a8a8a);padding-top:6px;font-size:11px}._54xtAa_dshwe-preview-actions{flex:none;align-items:center;gap:8px;padding:0 12px 10px;display:flex}._54xtAa_dshwe-editor{resize:none;color:var(--dsw-alias-label-primary,#e8e8e8);white-space:pre;tab-size:2;background:0 0;border:0;outline:none;flex:1;padding:4px 12px 10px;font:11.5px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:auto}._54xtAa_dshwe-editor:focus{outline:none}._54xtAa_dshwe-edit-saving{color:var(--dsw-alias-label-caption,#8a8a8a);font-size:11px}._54xtAa_dshwe-edit-saveerr{color:var(--dsw-alias-state-error-primary,#e5484d);text-overflow:ellipsis;white-space:nowrap;max-width:120px;font-size:11px;overflow:hidden}._54xtAa_dshwe-prevbtn{border:1px solid var(--dsw-alias-border-l2,#80808059);height:28px;color:var(--dsw-alias-label-secondary,#9a9a9a);font:inherit;cursor:pointer;background:0 0;border-radius:8px;flex:none;justify-content:center;align-items:center;padding:0 10px;font-size:12px;display:inline-flex}._54xtAa_dshwe-prevbtn:hover{color:var(--dsw-alias-label-primary,#e8e8e8);background:var(--dsw-alias-interactive-bg-hover,#8080801f)}._54xtAa_dshwe-prevbtn:disabled{opacity:.45;cursor:not-allowed}._54xtAa_dshwe-hint{border:1.5px dashed var(--dsw-alias-state-business-primary,#4176e6);pointer-events:none;border-radius:20px;justify-content:center;align-items:center;display:flex;position:absolute;inset:10px}._54xtAa_dshwe-hint-chip{background:var(--dsw-alias-bg-layer-2,#262626);color:var(--dsw-alias-label-primary,#e8e8e8);box-shadow:var(--dsw-shadow-lv2,0 4px 12px #00000040);border-radius:999px;align-items:center;gap:7px;padding:9px 15px;font-size:13px;display:flex}._54xtAa_dshwe-hint-chip svg{color:var(--dsw-alias-state-business-primary,#4176e6)}._54xtAa_dshwe-act{color:var(--dsw-alias-label-secondary,#9a9a9a);cursor:pointer;font:inherit;background:0 0;border:0;border-radius:8px;align-items:center;gap:6px;padding:5px 8px;display:inline-flex}._54xtAa_dshwe-act:hover{background:var(--dsw-alias-interactive-bg-hover,#8080801f);color:var(--dsw-alias-label-primary,#e8e8e8)}._54xtAa_dshwe-act-on{color:var(--dsw-alias-state-business-primary,#4176e6)}._54xtAa_dshwe-row:focus-visible,._54xtAa_dshwe-hicon:focus-visible,._54xtAa_dshwe-icobtn:focus-visible,._54xtAa_dshwe-act:focus-visible,._54xtAa_dshwe-addbtn:focus-visible,._54xtAa_dshwe-prevbtn:focus-visible,._54xtAa_dshwe-file-ico-btn:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:-2px}._54xtAa_dshwe-tabs{border-bottom:1px solid var(--dsw-alias-border-l3,#80808033);flex:none;gap:2px;padding:0 14px;display:flex}._54xtAa_dshwe-tab{height:36px;color:var(--dsw-alias-label-secondary,#9a9a9a);font:inherit;cursor:pointer;background:0 0;border:0;border-radius:10px 10px 0 0;flex:1;justify-content:center;align-items:center;gap:6px;font-size:12.5px;font-weight:500;display:inline-flex;position:relative}._54xtAa_dshwe-tab:hover{color:var(--dsw-alias-label-primary,#e8e8e8);background:var(--dsw-alias-interactive-bg-hover,#80808014)}._54xtAa_dshwe-tab-on{color:var(--dsw-alias-label-primary,#e8e8e8)}._54xtAa_dshwe-tab-ind{background:var(--dsw-alias-state-business-primary,#4176e6);opacity:0;border-radius:999px;height:2px;transition:opacity .16s,transform .16s;position:absolute;bottom:-1px;left:24%;right:24%;transform:scaleX(.4)}._54xtAa_dshwe-tab-on ._54xtAa_dshwe-tab-ind{opacity:1;transform:scaleX(1)}._54xtAa_dshwe-tab:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:-2px}@media (prefers-reduced-motion:reduce){._54xtAa_dshwe-tab-ind{transition:none}}._54xtAa_dshwe-tabbody{flex-direction:column;flex:1;min-height:0;display:flex}._54xtAa_dshwe-set{flex-direction:column;flex:1;gap:2px;padding:8px 16px 14px;display:flex;overflow:auto}._54xtAa_dshwe-setsec{letter-spacing:.05em;text-transform:uppercase;color:var(--dsw-alias-label-caption,#8a8a8a);padding:10px 4px 6px;font-size:11px;font-weight:600}._54xtAa_dshwe-setrow{border-radius:12px;align-items:center;gap:12px;padding:9px 10px;display:flex}._54xtAa_dshwe-setrow:hover{background:var(--dsw-alias-interactive-bg-hover,#8080800f)}._54xtAa_dshwe-setinfo{flex-direction:column;flex:1;gap:2px;min-width:0;display:flex}._54xtAa_dshwe-setlabel{color:var(--dsw-alias-label-primary,#e8e8e8);font-size:12.5px}._54xtAa_dshwe-setcap{color:var(--dsw-alias-label-caption,#8a8a8a);font-size:11px}._54xtAa_dshwe-switch{border:1px solid var(--dsw-alias-border-l2,#80808066);background:var(--dsw-alias-interactive-bg-hover,#8080802e);cursor:pointer;border-radius:999px;flex:none;width:34px;height:20px;padding:0;transition:background .15s,border-color .15s;position:relative}._54xtAa_dshwe-switch:after{content:\"\";background:var(--dsw-alias-label-secondary,#9a9a9a);border-radius:50%;width:14px;height:14px;transition:transform .15s;position:absolute;top:2px;left:2px}._54xtAa_dshwe-switch[aria-checked=true]{background:var(--dsw-alias-state-business-primary,#4176e6);border-color:#0000}._54xtAa_dshwe-switch[aria-checked=true]:after{background:#fff;transform:translate(14px)}@media (prefers-reduced-motion:reduce){._54xtAa_dshwe-switch,._54xtAa_dshwe-switch:after{transition:none}}._54xtAa_dshwe-setselect{min-width:118px;height:28px;color:var(--dsw-alias-label-primary,#e8e8e8);border:1px solid var(--dsw-alias-border-l2,#80808059);font:inherit;background:0 0;border-radius:8px;outline:none;flex:none;padding:0 8px;font-size:12px}._54xtAa_dshwe-setselect:focus-visible{border-color:var(--dsw-alias-state-business-primary,#4176e6)}._54xtAa_dshwe-setfoot{justify-content:flex-end;padding:8px 4px 2px;display:flex}._54xtAa_dshwe-setnote{color:var(--dsw-alias-label-dimmed,#777);padding:2px 10px 8px;font-size:11px}._54xtAa_dshwe-setpage{max-width:640px;padding:8px 8px 28px}._54xtAa_dshwe-star-section{border-top:1px solid var(--dsw-alias-border-l3,#80808033);padding:12px 10px 0}._54xtAa_dshwe-star-row{align-items:center;gap:12px;display:flex}._54xtAa_dshwe-star-info{flex-direction:column;flex:1;gap:2px;min-width:0;display:flex}._54xtAa_dshwe-star-label{color:var(--dsw-alias-label-primary,#e8e8e8);font-size:12.5px}._54xtAa_dshwe-star-link{border:1px solid var(--dsw-alias-border-l2,#80808059);height:28px;color:var(--dsw-alias-state-business-primary,#4176e6);font:inherit;cursor:pointer;white-space:nowrap;background:0 0;border-radius:8px;flex:none;justify-content:center;align-items:center;padding:0 12px;font-size:12px;text-decoration:none;transition:background .12s,color .12s;display:inline-flex}._54xtAa_dshwe-star-link:hover{background:var(--dsw-alias-interactive-bg-hover,#8080801f)}.dsw-text-ref,[data-text-ref]{background:#5a9e6f1f;border-radius:3px;padding:1px 3px;font-weight:500;transition:background .15s;color:#5a9e6f!important}.dsw-text-ref:hover,[data-text-ref]:hover{background:#5a9e6f38}._54xtAa_dshwe-crow ._54xtAa_dshwe-name{flex:0 auto;max-width:40%;font-weight:600}._54xtAa_dshwe-crow-line{color:var(--dsw-alias-label-caption,#8a8a8a);font-variant-numeric:tabular-nums;flex:none;font-size:11px}._54xtAa_dshwe-crow-snippet{text-overflow:ellipsis;white-space:nowrap;min-width:0;color:var(--dsw-alias-label-secondary,#9a9a9a);flex:1;font-size:11.5px;overflow:hidden}._54xtAa_dshwe-mark{color:inherit;background:#ffc40040;border-radius:3px;padding:0 1px}._54xtAa_dshwe-chiptitle{align-items:center;gap:6px;min-width:0;display:inline-flex}._54xtAa_dshwe-chiplabel{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}._54xtAa_dshwe-changes-head{cursor:pointer;color:var(--dsw-alias-label-primary,#e8e8e8);border-radius:6px;align-items:center;gap:6px;margin:2px 4px 0;padding:6px 10px;font-weight:500;display:flex}._54xtAa_dshwe-changes-head:hover{background:var(--dsw-alias-interactive-bg-hover,#8080801f)}._54xtAa_dshwe-changes-head:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:-2px}._54xtAa_dshwe-changes-head ._54xtAa_dshwe-name{text-overflow:ellipsis;flex:1;min-width:0;overflow:hidden}._54xtAa_dshwe-changes-body{padding-bottom:4px}._54xtAa_dshwe-changes-added{color:var(--dsw-alias-state-success-primary,#3fb950);font-variant-numeric:tabular-nums;font-size:12px}._54xtAa_dshwe-changes-deleted{color:var(--dsw-alias-state-error-primary,#e5484d);font-variant-numeric:tabular-nums;font-size:12px}";
		const tagId = "@jiyr0119/dsh-workspace-explorer/panel.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "@jiyr0119/dsh-workspace-explorer";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		var panel_module_css_default = {
			"dshwe-act": "_54xtAa_dshwe-act",
			"dshwe-act-on": "_54xtAa_dshwe-act-on",
			"dshwe-addbtn": "_54xtAa_dshwe-addbtn",
			"dshwe-body": "_54xtAa_dshwe-body",
			"dshwe-changes-added": "_54xtAa_dshwe-changes-added",
			"dshwe-changes-body": "_54xtAa_dshwe-changes-body",
			"dshwe-changes-deleted": "_54xtAa_dshwe-changes-deleted",
			"dshwe-changes-head": "_54xtAa_dshwe-changes-head",
			"dshwe-chev": "_54xtAa_dshwe-chev",
			"dshwe-chev-on": "_54xtAa_dshwe-chev-on",
			"dshwe-chev-slot": "_54xtAa_dshwe-chev-slot",
			"dshwe-chiplabel": "_54xtAa_dshwe-chiplabel",
			"dshwe-chiptitle": "_54xtAa_dshwe-chiptitle",
			"dshwe-crow": "_54xtAa_dshwe-crow",
			"dshwe-crow-line": "_54xtAa_dshwe-crow-line",
			"dshwe-crow-snippet": "_54xtAa_dshwe-crow-snippet",
			"dshwe-diff": "_54xtAa_dshwe-diff",
			"dshwe-diff-add": "_54xtAa_dshwe-diff-add",
			"dshwe-diff-del": "_54xtAa_dshwe-diff-del",
			"dshwe-diff-hunk": "_54xtAa_dshwe-diff-hunk",
			"dshwe-diff-line": "_54xtAa_dshwe-diff-line",
			"dshwe-diff-mark": "_54xtAa_dshwe-diff-mark",
			"dshwe-diff-note": "_54xtAa_dshwe-diff-note",
			"dshwe-diff-text": "_54xtAa_dshwe-diff-text",
			"dshwe-diffstat": "_54xtAa_dshwe-diffstat",
			"dshwe-edit-saveerr": "_54xtAa_dshwe-edit-saveerr",
			"dshwe-edit-saving": "_54xtAa_dshwe-edit-saving",
			"dshwe-editor": "_54xtAa_dshwe-editor",
			"dshwe-empty": "_54xtAa_dshwe-empty",
			"dshwe-empty-ico": "_54xtAa_dshwe-empty-ico",
			"dshwe-file-ico-btn": "_54xtAa_dshwe-file-ico-btn",
			"dshwe-filter": "_54xtAa_dshwe-filter",
			"dshwe-filter-clear": "_54xtAa_dshwe-filter-clear",
			"dshwe-filterrow": "_54xtAa_dshwe-filterrow",
			"dshwe-folder-svg": "_54xtAa_dshwe-folder-svg",
			"dshwe-head": "_54xtAa_dshwe-head",
			"dshwe-head-ico": "_54xtAa_dshwe-head-ico",
			"dshwe-hicon": "_54xtAa_dshwe-hicon",
			"dshwe-hicon-on": "_54xtAa_dshwe-hicon-on",
			"dshwe-hint": "_54xtAa_dshwe-hint",
			"dshwe-hint-chip": "_54xtAa_dshwe-hint-chip",
			"dshwe-hintline": "_54xtAa_dshwe-hintline",
			"dshwe-ico": "_54xtAa_dshwe-ico",
			"dshwe-icobtn": "_54xtAa_dshwe-icobtn",
			"dshwe-layer": "_54xtAa_dshwe-layer",
			"dshwe-mark": "_54xtAa_dshwe-mark",
			"dshwe-name": "_54xtAa_dshwe-name",
			"dshwe-note": "_54xtAa_dshwe-note",
			"dshwe-note-err": "_54xtAa_dshwe-note-err",
			"dshwe-pager-btn": "_54xtAa_dshwe-pager-btn",
			"dshwe-panel": "_54xtAa_dshwe-panel",
			"dshwe-panel-tab": "_54xtAa_dshwe-panel-tab",
			"dshwe-popup": "_54xtAa_dshwe-popup",
			"dshwe-popup-on": "_54xtAa_dshwe-popup-on",
			"dshwe-prevbtn": "_54xtAa_dshwe-prevbtn",
			"dshwe-preview-actions": "_54xtAa_dshwe-preview-actions",
			"dshwe-preview-btn": "_54xtAa_dshwe-preview-btn",
			"dshwe-preview-btn-on": "_54xtAa_dshwe-preview-btn-on",
			"dshwe-preview-head": "_54xtAa_dshwe-preview-head",
			"dshwe-preview-meta": "_54xtAa_dshwe-preview-meta",
			"dshwe-preview-name": "_54xtAa_dshwe-preview-name",
			"dshwe-preview-panel": "_54xtAa_dshwe-preview-panel",
			"dshwe-preview-pre": "_54xtAa_dshwe-preview-pre",
			"dshwe-preview-slot": "_54xtAa_dshwe-preview-slot",
			"dshwe-row": "_54xtAa_dshwe-row",
			"dshwe-row-active": "_54xtAa_dshwe-row-active",
			"dshwe-row-dir": "_54xtAa_dshwe-row-dir",
			"dshwe-row-file": "_54xtAa_dshwe-row-file",
			"dshwe-row-menu": "_54xtAa_dshwe-row-menu",
			"dshwe-row-preview-dot": "_54xtAa_dshwe-row-preview-dot",
			"dshwe-row-sel": "_54xtAa_dshwe-row-sel",
			"dshwe-sel": "_54xtAa_dshwe-sel",
			"dshwe-selbar": "_54xtAa_dshwe-selbar",
			"dshwe-selbar-count": "_54xtAa_dshwe-selbar-count",
			"dshwe-selrow": "_54xtAa_dshwe-selrow",
			"dshwe-set": "_54xtAa_dshwe-set",
			"dshwe-setcap": "_54xtAa_dshwe-setcap",
			"dshwe-setfoot": "_54xtAa_dshwe-setfoot",
			"dshwe-setinfo": "_54xtAa_dshwe-setinfo",
			"dshwe-setlabel": "_54xtAa_dshwe-setlabel",
			"dshwe-setnote": "_54xtAa_dshwe-setnote",
			"dshwe-setpage": "_54xtAa_dshwe-setpage",
			"dshwe-setrow": "_54xtAa_dshwe-setrow",
			"dshwe-setsec": "_54xtAa_dshwe-setsec",
			"dshwe-setselect": "_54xtAa_dshwe-setselect",
			"dshwe-size": "_54xtAa_dshwe-size",
			"dshwe-slide-in": "_54xtAa_dshwe-slide-in",
			"dshwe-spin": "_54xtAa_dshwe-spin",
			"dshwe-star-info": "_54xtAa_dshwe-star-info",
			"dshwe-star-label": "_54xtAa_dshwe-star-label",
			"dshwe-star-link": "_54xtAa_dshwe-star-link",
			"dshwe-star-row": "_54xtAa_dshwe-star-row",
			"dshwe-star-section": "_54xtAa_dshwe-star-section",
			"dshwe-switch": "_54xtAa_dshwe-switch",
			"dshwe-tab": "_54xtAa_dshwe-tab",
			"dshwe-tab-ind": "_54xtAa_dshwe-tab-ind",
			"dshwe-tab-on": "_54xtAa_dshwe-tab-on",
			"dshwe-tabbody": "_54xtAa_dshwe-tabbody",
			"dshwe-tabs": "_54xtAa_dshwe-tabs",
			"dshwe-tabwrap": "_54xtAa_dshwe-tabwrap",
			"dshwe-title": "_54xtAa_dshwe-title",
			"dshwe-tree": "_54xtAa_dshwe-tree",
			"dshwe-tree-col": "_54xtAa_dshwe-tree-col"
		};
		// src/client/format.ts
		/**
		* 纯格式化工具(浏览器端,无 DOM / 无副作用),供面板与单元测试复用。
		*/
		/** 人类可读文件大小(空值返回空串)。 */
		const fmtSize = (n) => {
			if (n == null) return "";
			if (n < 1024) return `${n} B`;
			if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
			return `${(n / 1048576).toFixed(1)} MB`;
		};
		/** 浏览器安全的 basename(兼容正斜杠结尾;DSH 内不依赖 node:path)。 */
		const basename = (p) => {
			const s = p.replace(/\/+$/, "");
			const i = s.lastIndexOf("/");
			return i >= 0 ? s.slice(i + 1) : s;
		};
		/** 取小写扩展名;点开头(隐藏文件)或无扩展名返回空串。 */
		const extOf = (name) => {
			const i = name.lastIndexOf(".");
			return i <= 0 ? "" : name.slice(i + 1).toLowerCase();
		};
		// src/client/platform.ts
		/** 「不是可解码 UTF-8 文本」的失败码:面板据此按二进制处理。 */
		const NOT_TEXT_CODE = "workspace-file/not-text";
		/** 由 Remote 失败构造统一失败值。 */
		function failureOf(error, fallback) {
			if (error === void 0) return {
				ok: false,
				code: fallback,
				error: fallback
			};
			const code = typeof error.code === "string" && error.code !== "" ? error.code : fallback;
			return {
				ok: false,
				code,
				error: typeof error.message === "string" && error.message !== "" ? error.message : code
			};
		}
		let face = null;
		/** 注册/注销平台面(`ctx.remote.workspaceFiles`);null 表示平台面不可用。 */
		function setWorkspaceFilesFace(value) {
			face = value;
		}
		/** 当前平台面;null 表示宿主没有官方工作区文件服务。 */
		function workspaceFilesFace() {
			return face;
		}
		/** 规范化工作区根:去掉尾部分隔符,保留根自身。 */
		function normalizeRoot(root) {
			return root.replace(/\/+$/, "");
		}
		/** 拼接相对路径:`''` 根下的子项就是名字本身。 */
		function childRel(dirRel, name) {
			return dirRel === "" ? name : `${dirRel}/${name}`;
		}
		/** 判断绝对路径是否位于根目录内(含根自身);用于决定能否交给平台面。 */
		function isInsideRoot(root, absPath) {
			const base = normalizeRoot(root);
			if (base === "") return false;
			switch (absPath) {
				case base: return true;
				default: return absPath.startsWith(`${base}/`);
			}
		}
		/** 面板的目录排序:目录在前,再按名字的自然顺序。 */
		function compareEntries(a, b) {
			if (a.type !== b.type) return a.type === "directory" ? -1 : 1;
			return a.name.localeCompare(b.name);
		}
		/** 总是忽略的条目:与目录树的噪声过滤保持一致。 */
		const ALWAYS_IGNORED = /* @__PURE__ */ new Set([".DS_Store"]);
		/**
		* 把平台目录列举映射为面板条目。
		*
		* 平台的条目顺序是后端顺序、且不做噪声过滤(它只负责列目录),因此这里补上
		* 面板既有语义:去掉 `.DS_Store` 与调用方给出的忽略名单、目录优先排序。
		* @param listing - 平台返回的直接子项。
		* @param rootAbs - 面板当前根目录(用于拼绝对路径)。
		* @param ignore - 需要隐藏的目录名(对应面板「隐藏噪声目录」设置)。
		*/
		function toPlatformEntries(listing, rootAbs, ignore = []) {
			const base = normalizeRoot(rootAbs);
			const hidden = new Set(ignore);
			const entries = [];
			for (const entry of listing.entries) {
				if (ALWAYS_IGNORED.has(entry.name)) continue;
				const isDirectory = entry.type === "directory";
				if (isDirectory && hidden.has(entry.name)) continue;
				const rel = childRel(listing.path, entry.name);
				const size = typeof entry.size === "number" ? entry.size : null;
				entries.push({
					name: entry.name,
					type: isDirectory ? "directory" : "file",
					path: base === "" ? rel : `${base}/${rel}`,
					rel,
					size
				});
			}
			return entries.sort(compareEntries);
		}
		/** 把平台文本页映射为面板预览结果;`offset` 是 1 起算的行号。 */
		function pageOf(text) {
			const startLine = Number.isFinite(text.offset) ? Math.max(1, Math.trunc(text.offset)) - 1 : 0;
			return {
				ok: true,
				binary: false,
				size: typeof text.bytes === "number" ? text.bytes : null,
				lineCount: null,
				startLine,
				content: text.text,
				hasMore: text.eof !== true
			};
		}
		/** UTF-8 字节数(浏览器与 Node 都有 TextEncoder)。 */
		function utf8Bytes(text) {
			return typeof TextEncoder === "undefined" ? text.length : new TextEncoder().encode(text).length;
		}
		/**
		* 多页合并为整文件文本(用于「插入内容」与编辑模式)。
		* 预算按 UTF-8 字节计算;超过预算返回 null,调用方不得把部分内容当成全文。
		*/
		function joinPages(pages, maxBytes) {
			let total = 0;
			const lines = [];
			for (const page of pages) {
				total += utf8Bytes(page.text) + 1;
				if (total > maxBytes) return null;
				if (page.text !== "" || page.lines > 0) lines.push(page.text);
			}
			return lines.join("\n");
		}
		/** 失败是否表示「内容不是可解码文本」,面板据此按二进制展示。 */
		function isNotTextCode(code) {
			return code === NOT_TEXT_CODE;
		}
		/**
		* 列一个目录。
		* @param path 绝对路径或工作区相对路径;平台面按 Session 工作区解析。
		*/
		async function remoteList(sessionId, root, rel, signal, ignore = []) {
			const current = face;
			if (current === null) return {
				ok: false,
				code: "no-remote",
				error: "no-remote"
			};
			const target = rel === "" ? normalizeRoot(root) : `${normalizeRoot(root)}/${rel}`;
			try {
				const result = await current.list(sessionId, target, signal);
				if (!result.ok) return failureOf(result.error, "list-failed");
				return {
					ok: true,
					entries: toPlatformEntries(result.value, root, ignore),
					truncated: result.value.truncated === true
				};
			} catch (err) {
				return {
					ok: false,
					code: "local-error",
					error: String(err?.message ?? err)
				};
			}
		}
		/** 读一页文本(`offset` 为面板内的 0 起算行偏移)。 */
		async function remotePage(sessionId, absPath, offset, limit, signal) {
			const current = face;
			if (current === null) return {
				ok: false,
				code: "no-remote",
				error: "no-remote"
			};
			try {
				const result = await current.read(sessionId, absPath, {
					offset: Math.max(0, Math.trunc(offset)) + 1,
					limit: Math.max(1, Math.trunc(limit))
				}, signal);
				if (!result.ok) return failureOf(result.error, "read-failed");
				return pageOf(result.value);
			} catch (err) {
				return {
					ok: false,
					code: "local-error",
					error: String(err?.message ?? err)
				};
			}
		}
		/**
		* 读整个文件(逐页),受 `maxBytes` 预算约束。
		*
		* 失败必须带码返回,不能折叠成 null:调用方要靠码区分「平台面不可用」与
		* 「平台拒绝(超限/非文本/取消)」——后者绝不能拿半份内容当全文。
		* @returns 全文文本,或结构化失败。
		*/
		async function remoteWholeText(sessionId, absPath, maxBytes, signal) {
			const current = face;
			if (current === null) return {
				ok: false,
				code: "no-remote",
				error: "no-remote"
			};
			const pages = [];
			let offset = 1;
			for (let guard = 0; guard < 64; guard++) {
				if (signal?.aborted === true) return {
					ok: false,
					code: "gateway/cancelled",
					error: "cancelled"
				};
				let result;
				try {
					result = await current.read(sessionId, absPath, {
						offset,
						limit: 2e3
					}, signal);
				} catch (err) {
					return {
						ok: false,
						code: "local-error",
						error: String(err?.message ?? err)
					};
				}
				if (!result.ok) return failureOf(result.error, "read-failed");
				const page = result.value;
				pages.push(page);
				if (typeof page.bytes === "number" && page.bytes > maxBytes) return {
					ok: false,
					code: "workspace-file/too-large",
					error: "too-large"
				};
				if (page.eof === true || page.lines <= 0) break;
				offset += Math.max(1, page.lines);
			}
			const last = pages[pages.length - 1];
			if (last === void 0 || last.eof !== true) return {
				ok: false,
				code: "workspace-file/too-large",
				error: "too-large"
			};
			const text = joinPages(pages, maxBytes);
			if (text === null) return {
				ok: false,
				code: "workspace-file/too-large",
				error: "too-large"
			};
			return {
				ok: true,
				text
			};
		}
		/**
		* 读一个文件的原始字节(拖拽真附件用)。
		*
		* 只读一次完整文件(平台按自身 `maxFileBytes` 上限拒绝超限);返回前要求
		* `eof` 为真,否则按超限处理——绝不把半份字节当附件。
		* 平台面不可用 / 该组合没有 `readBytes` 时返回 `no-remote`,调用方退回
		* `@引用` 文本(0.14 行为)。
		*/
		async function remoteReadBytes(sessionId, absPath, maxBytes, signal) {
			const current = face;
			if (current === null) return {
				ok: false,
				code: "no-remote",
				error: "no-remote"
			};
			if (typeof current.readBytes !== "function") return {
				ok: false,
				code: "no-binary-face",
				error: "no-binary-face"
			};
			try {
				const result = await current.readBytes(sessionId, absPath, {}, signal);
				if (!result.ok) return failureOf(result.error, "read-failed");
				const value = result.value;
				const size = typeof value.bytes === "number" ? value.bytes : null;
				if (size !== null && size > maxBytes) return {
					ok: false,
					code: "workspace-file/too-large",
					error: "too-large"
				};
				if (value.eof !== true) return {
					ok: false,
					code: "workspace-file/too-large",
					error: "too-large"
				};
				const data = value.data;
				if (!(data instanceof Uint8Array)) return {
					ok: false,
					code: "bad-response",
					error: "bad-response"
				};
				if (data.byteLength > maxBytes) return {
					ok: false,
					code: "workspace-file/too-large",
					error: "too-large"
				};
				return {
					ok: true,
					data,
					size,
					absolutePath: typeof value.absolutePath === "string" && value.absolutePath !== "" ? value.absolutePath : null,
					eof: true
				};
			} catch (err) {
				return {
					ok: false,
					code: "local-error",
					error: String(err?.message ?? err)
				};
			}
		}
		/** 按名称/路径搜索工作区条目(平台面走 ripgrep,支持 .gitignore 与排除规则)。 */
		async function remoteSearchNames(sessionId, query, options = {}, signal) {
			const current = face;
			if (current === null) return {
				ok: false,
				code: "no-remote",
				error: "no-remote"
			};
			const request = {
				query,
				excludedPaths: options.excludedPaths ?? [],
				includeHidden: options.includeHidden !== false,
				respectGitignore: options.respectGitignore !== false
			};
			try {
				const result = await current.search(sessionId, request, signal);
				if (!result.ok) return failureOf(result.error, "search-failed");
				return {
					ok: true,
					matches: result.value.matches.map((match) => ({
						path: match.path,
						type: match.type === "directory" ? "directory" : "file"
					})),
					truncated: result.value.truncated === true
				};
			} catch (err) {
				return {
					ok: false,
					code: "local-error",
					error: String(err?.message ?? err)
				};
			}
		}
		/**
		* 观察一个目录(或文件)的变化。
		*
		* 一次 `changes()` 只覆盖一条连接代际:连接异常中断时迭代会抛出。这里在
		* signal 未中止时按 250ms / 1s / 3s 退避重连,最多 3 次;正常结束(通常是目标
		* 被删除)不再重连。全部失败后静默结束,调用方仍保留手动刷新能力。
		* @returns `ready` 到达后每次失效产出一个 `change`。
		*/
		async function* remoteWatch(sessionId, absPath, signal) {
			const backoff = [
				250,
				1e3,
				3e3
			];
			for (let attempt = 0;; attempt++) {
				const current = face;
				if (current === null || signal.aborted) return;
				let handle = null;
				try {
					handle = current.changes(sessionId, absPath, signal);
				} catch {
					handle = null;
				}
				let threw = false;
				if (handle !== null) try {
					for await (const frame of handle) {
						if (signal.aborted) return;
						yield frame.kind === "ready" ? "ready" : "change";
					}
				} catch {
					threw = true;
				}
				else threw = true;
				if (signal.aborted) return;
				if (!threw) return;
				if (attempt >= backoff.length) return;
				await sleepAbortable(backoff[attempt] ?? 3e3, signal);
			}
		}
		/** 可被 AbortSignal 打断的 sleep。 */
		function sleepAbortable(ms, signal) {
			return new Promise((resolve) => {
				const timer = setTimeout(done, ms);
				function done() {
					clearTimeout(timer);
					signal.removeEventListener("abort", done);
					resolve();
				}
				signal.addEventListener("abort", done, { once: true });
			});
		}
		/** 本插件贡献的 Remote 命名空间名(与 Host 侧 `EXPLORER_NAMESPACE` 一致)。 */
		const EXPLORER_NAMESPACE = "workspaceExplorer";
		/** 本包名:作为 contribution 的 owner 标识与 invocation id 前缀。 */
		const PACKAGE_NAME = "@jiyr0119/dsh-workspace-explorer";
		/** 构造一个只做显式断言的严格 codec(SRC 的 Host 侧不校验业务类型,客户端也不解析,
		* 因此这里只保证描述符形状合法并留下可读的校验逻辑)。 */
		function strictCodec(typeSymbol, parse, description) {
			return {
				mode: "strict",
				typeSymbol,
				create: () => ({ parse }),
				...description === void 0 ? {} : { description }
			};
		}
		/** 校验字段是对象。 */
		function asRecord(value, field) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) throw new TypeError(`${field} must be an object`);
			return value;
		}
		/** 校验字段是字符串。 */
		function asString(value, field) {
			if (typeof value !== "string") throw new TypeError(`${field} must be a string`);
			return value;
		}
		/** 校验可选字段是有限数字。 */
		function optionalFiniteNumber(value, field) {
			if (value === void 0) return void 0;
			if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${field} must be a finite number`);
			return value;
		}
		/** write 请求 codec。 */
		const WRITE_REQUEST_CODEC = strictCodec(`${PACKAGE_NAME}#workspaceExplorer/write:request`, (value) => {
			const raw = asRecord(value, "write.request");
			return {
				root: asString(raw.root, "write.request.root"),
				rel: asString(raw.rel, "write.request.rel"),
				content: asString(raw.content, "write.request.content"),
				...optionalFiniteNumber(raw.expectedSize, "write.request.expectedSize") === void 0 ? {} : { expectedSize: raw.expectedSize },
				...raw.sessionId === void 0 ? {} : { sessionId: asString(raw.sessionId, "write.request.sessionId") }
			};
		}, "the file to save: workspace root, relative path, full content and the freshness probe.");
		/** write 结果 codec(客户端不解析,仅供 input()/工具投影使用)。 */
		const WRITE_RESULT_CODEC = strictCodec(`${PACKAGE_NAME}#workspaceExplorer/write:result`, (value) => {
			const raw = asRecord(value, "write.result");
			if (typeof raw.size !== "number" || !Number.isFinite(raw.size)) throw new TypeError("write.result.size must be a finite number");
			return {
				size: raw.size,
				version: asString(raw.version, "write.result.version"),
				path: asString(raw.path, "write.result.path")
			};
		}, "size, freshness token and absolute path after the atomic replace.");
		/** contentSearch 请求 codec。 */
		const SEARCH_REQUEST_CODEC = strictCodec(`${PACKAGE_NAME}#workspaceExplorer/contentSearch:request`, (value) => {
			const raw = asRecord(value, "contentSearch.request");
			const ignore = raw.ignore;
			if (ignore !== void 0 && (!Array.isArray(ignore) || ignore.some((entry) => typeof entry !== "string"))) throw new TypeError("contentSearch.request.ignore must be a string array");
			return {
				root: asString(raw.root, "contentSearch.request.root"),
				query: asString(raw.query, "contentSearch.request.query"),
				...ignore === void 0 ? {} : { ignore },
				...raw.sessionId === void 0 ? {} : { sessionId: asString(raw.sessionId, "contentSearch.request.sessionId") }
			};
		}, "workspace root, literal query and optional noise directories to skip.");
		/** contentSearch 结果 codec。 */
		const SEARCH_RESULT_CODEC = strictCodec(`${PACKAGE_NAME}#workspaceExplorer/contentSearch:result`, (value) => {
			const raw = asRecord(value, "contentSearch.result");
			return {
				hits: Array.isArray(raw.hits) ? raw.hits.map((hit) => {
					const entry = asRecord(hit, "contentSearch.result.hits[]");
					return {
						rel: asString(entry.rel, "hit.rel"),
						name: asString(entry.name, "hit.name"),
						line: Number(entry.line),
						text: asString(entry.text, "hit.text"),
						start: Number(entry.start),
						end: Number(entry.end)
					};
				}) : [],
				scanned: Number(raw.scanned ?? 0),
				truncated: raw.truncated === true
			};
		});
		/** changesSummary 请求 codec。 */
		const CHANGES_REQUEST_CODEC = strictCodec(`${PACKAGE_NAME}#workspaceExplorer/changesSummary:request`, (value) => {
			const raw = asRecord(value, "changesSummary.request");
			const seq = raw.seq;
			if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 0) throw new TypeError("changesSummary.request.seq must be a finite non-negative integer");
			return {
				sessionId: asString(raw.sessionId, "changesSummary.request.sessionId"),
				seq
			};
		}, "the Session and the workspace/changes event sequence whose summary is requested.");
		/** changesSummary 结果 codec。 */
		const CHANGES_RESULT_CODEC = strictCodec(`${PACKAGE_NAME}#workspaceExplorer/changesSummary:result`, (value) => {
			const raw = asRecord(value, "changesSummary.result");
			const files = Array.isArray(raw.files) ? raw.files.map((file) => {
				const entry = asRecord(file, "changesSummary.result.files[]");
				return {
					path: asString(entry.path, "changed.path"),
					display: asString(entry.display, "changed.display"),
					added: Number(entry.added ?? 0),
					deleted: Number(entry.deleted ?? 0),
					...entry.binary === true ? { binary: true } : {},
					...entry.oversized === true ? { oversized: true } : {}
				};
			}) : [];
			return {
				turn: Number(raw.turn ?? 0),
				files,
				total: Number(raw.total ?? files.length),
				added: Number(raw.added ?? 0),
				deleted: Number(raw.deleted ?? 0)
			};
		});
		/**
		* 本包手动维护的 Host-for-Client contribution。
		*
		* 为什么手写而不是生成:官方 `@deepseek-ai/dsh-typert-generator` 只支持 DSH
		* 单仓布局(`tsconfig.host.json` + `packages/`),本仓是独立包,无法运行它。
		* `$mount` 只要求描述符形状(每个输入 codec 必须是 `mode: 'strict'` 且带
		* `create()`),因此这里按生成产物的同一形状手写两个 direct 方法;Host 侧
		* 走网关的 SRC 反射回退,由业务方法自己校验参数(见 `host/remote.ts`)。
		*/
		const EXPLORER_CONTRIBUTION = {
			package: PACKAGE_NAME,
			descriptors: [
				{
					id: `${PACKAGE_NAME}#${EXPLORER_NAMESPACE}/write`,
					service: EXPLORER_NAMESPACE,
					namespace: EXPLORER_NAMESPACE,
					method: "write",
					invocation: { kind: "direct" },
					parameters: [{
						name: "request",
						wire: "request",
						source: "json",
						codec: WRITE_REQUEST_CODEC
					}],
					cancellation: { parameter: "signal" },
					result: WRITE_RESULT_CODEC,
					description: "Save one workspace text file atomically, refusing paths outside the workspace and symlink targets."
				},
				{
					id: `${PACKAGE_NAME}#${EXPLORER_NAMESPACE}/contentSearch`,
					service: EXPLORER_NAMESPACE,
					namespace: EXPLORER_NAMESPACE,
					method: "contentSearch",
					invocation: { kind: "direct" },
					parameters: [{
						name: "request",
						wire: "request",
						source: "json",
						codec: SEARCH_REQUEST_CODEC
					}],
					cancellation: { parameter: "signal" },
					result: SEARCH_RESULT_CODEC,
					description: "Search workspace text content with packaged ripgrep: bounded, cancellable, snippet windows."
				},
				{
					id: `${PACKAGE_NAME}#${EXPLORER_NAMESPACE}/changesSummary`,
					service: EXPLORER_NAMESPACE,
					namespace: EXPLORER_NAMESPACE,
					method: "changesSummary",
					invocation: { kind: "direct" },
					parameters: [{
						name: "request",
						wire: "request",
						source: "json",
						codec: CHANGES_REQUEST_CODEC
					}],
					cancellation: { parameter: "signal" },
					result: CHANGES_RESULT_CODEC,
					description: "The files one workspace/changes event announced this turn, served while its Session lives."
				}
			]
		};
		let explorerFace = null;
		/** 注册/注销本插件的 `workspaceExplorer` 命名空间面(null = Remote 不可用)。 */
		function setExplorerFace(value) {
			explorerFace = value;
		}
		/** 当前 `workspaceExplorer` 命名空间面;null 表示本组合里拿不到(旧版 DSH / 挂载失败)。 */
		function explorerHostFace() {
			return explorerFace;
		}
		/** 把 Remote 失败折叠为统一失败值。 */
		function explorerFailure(error, fallback) {
			return failureOf(error, fallback);
		}
		/**
		* 保存一个文件(经 `workspaceExplorer.write`)。
		* @returns 成功时给出新的大小与版本;失败带稳定错误码(`file-changed` 等)。
		*/
		async function remoteWrite(request, signal) {
			const face = explorerFace;
			if (face === null) return {
				ok: false,
				code: "no-remote",
				error: "no-remote"
			};
			try {
				const result = await face.write(request, signal);
				if (!result.ok) return explorerFailure(result.error, "write-failed");
				const value = result.value;
				const size = typeof value?.size === "number" && Number.isFinite(value.size) ? value.size : null;
				if (size === null) return {
					ok: false,
					code: "bad-response",
					error: "bad-response"
				};
				return {
					ok: true,
					size,
					version: typeof value.version === "string" ? value.version : ""
				};
			} catch (err) {
				return {
					ok: false,
					code: "local-error",
					error: String(err?.message ?? err)
				};
			}
		}
		/**
		* 工作区内容搜索(经 `workspaceExplorer.contentSearch`)。
		* @returns 与 0.13 相同的结果形状,调用方无需区分通道。
		*/
		async function remoteContentSearch(request, signal) {
			const face = explorerFace;
			if (face === null) return {
				ok: false,
				code: "no-remote",
				error: "no-remote"
			};
			try {
				const result = await face.contentSearch(request, signal);
				if (!result.ok) return explorerFailure(result.error, "search-failed");
				const value = result.value;
				if (value === null || typeof value !== "object" || !Array.isArray(value.hits)) return {
					ok: false,
					code: "bad-response",
					error: "bad-response"
				};
				return {
					ok: true,
					hits: value.hits,
					scanned: typeof value.scanned === "number" ? value.scanned : 0,
					truncated: value.truncated === true
				};
			} catch (err) {
				return {
					ok: false,
					code: "local-error",
					error: String(err?.message ?? err)
				};
			}
		}
		/**
		* 读取一条 `workspace/changes` 事件对应的改动摘要(经 `workspaceExplorer.changesSummary`)。
		*
		* 摘要只在其 Session 存活期间可读(Host 侧 `workspaceChanges` 服务);组合里没有
		* `dsh-workspace-changes` 时方法返回 `changes-unavailable`,调用方把「本轮改动」
		* 分组视为空(按设计隐藏,而不是报错)。
		*/
		async function remoteChangesSummary(request, signal) {
			const face = explorerFace;
			if (face === null) return {
				ok: false,
				code: "no-remote",
				error: "no-remote"
			};
			if (typeof face.changesSummary !== "function") return {
				ok: false,
				code: "no-remote",
				error: "no-remote"
			};
			try {
				const result = await face.changesSummary(request, signal);
				if (!result.ok) return explorerFailure(result.error, "changes-failed");
				const value = result.value;
				if (value === null || typeof value !== "object" || !Array.isArray(value.files)) return {
					ok: false,
					code: "bad-response",
					error: "bad-response"
				};
				return {
					ok: true,
					summary: value
				};
			} catch (err) {
				return {
					ok: false,
					code: "local-error",
					error: String(err?.message ?? err)
				};
			}
		}
		let fileDragFace = null;
		/** 注册/注销 `fileDrag` 服务面(null = 组合未挂载附件通道)。 */
		function setFileDragFace(value) {
			fileDragFace = value;
		}
		/** 当前 `fileDrag` 面;null 表示拖拽只能退化为 `@引用` 文本(0.14 行为)。 */
		function currentFileDragFace() {
			return fileDragFace;
		}
		// src/client/panel-state.ts
		/** 快照键前缀(带版本,方便以后迁移)。 */
		const PANEL_STATE_KEY_PREFIX = "dsh.workspace-explorer.v1.";
		/** 搜索词上限:超长视为脏数据。 */
		const MAX_FILTER_LENGTH = 400;
		/** 展开项上限:超长视为脏数据。 */
		const MAX_EXPANDED = 400;
		/** 单个相对路径长度上限。 */
		const MAX_REL_LENGTH = 1024;
		/** 该 Session 的快照键。 */
		function panelStateKey(sessionId) {
			return `${PANEL_STATE_KEY_PREFIX}${sessionId}`;
		}
		/**
		* 校验持久化的根目录:只接受 `null`(跟随会话 cwd)或**绝对路径**。
		* 相对路径/空串/怪值一律视为脏数据(否则被篡改的键会把面板指向任意目录)。
		* @returns 规范化后的值;非法时为 undefined。
		*/
		function normalizeStoredRoot(value) {
			if (value === null) return null;
			if (typeof value !== "string") return void 0;
			const candidate = value.trim();
			if (candidate === "" || candidate.length > MAX_REL_LENGTH * 4) return void 0;
			return candidate.startsWith("/") || /^[A-Za-z]:[\\/]/.test(candidate) || candidate.startsWith("\\\\") ? candidate : void 0;
		}
		/** 判断一个相对路径是否可以安全恢复(不接受空段、`.`、`..` 与绝对路径)。 */
		function isRestorableRel(value) {
			if (typeof value !== "string" || value === "" || value.length > MAX_REL_LENGTH) return false;
			if (value.startsWith("/") || value.includes("\\")) return false;
			return value.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");
		}
		/**
		* 把任意值收紧为合法快照。
		* @param raw - 来自存储的未知值。
		* @returns 合法快照,或 null(整体不可用时调用方应忽略)。
		*/
		function parsePanelState(raw) {
			if (typeof raw !== "object" || raw === null) return null;
			const value = raw;
			const root = normalizeStoredRoot(value.root);
			if (root === void 0) return null;
			const filter = typeof value.filter === "string" && value.filter.length <= MAX_FILTER_LENGTH ? value.filter : "";
			const tab = value.tab === "settings" ? "settings" : "files";
			const expandedRaw = Array.isArray(value.expanded) ? value.expanded : [];
			const seen = /* @__PURE__ */ new Set();
			const expanded = [];
			for (const candidate of expandedRaw) {
				if (!isRestorableRel(candidate) || seen.has(candidate)) continue;
				seen.add(candidate);
				expanded.push(candidate);
				if (expanded.length >= MAX_EXPANDED) break;
			}
			return {
				root,
				expanded,
				filter,
				tab
			};
		}
		/** 默认存储:浏览器 localStorage;不可用(隐私模式 / node)时为 null。 */
		function defaultStorage() {
			try {
				if (typeof localStorage === "undefined") return null;
				return localStorage;
			} catch {
				return null;
			}
		}
		/**
		* 读取该 Session 的面板状态。
		* @returns 合法快照;没有、损坏或不可读时为 null。
		*/
		function loadPanelState(sessionId, storage = defaultStorage()) {
			if (sessionId === void 0 || sessionId === "" || storage === null) return null;
			try {
				const raw = storage.getItem(panelStateKey(sessionId));
				if (raw === null) return null;
				return parsePanelState(JSON.parse(raw));
			} catch {
				return null;
			}
		}
		/**
		* 保存该 Session 的面板状态(整体覆盖)。
		* @returns 是否写入成功;存储不可用或抛错时为 false(不影响面板继续工作)。
		*/
		function savePanelState(sessionId, state, storage = defaultStorage()) {
			if (sessionId === void 0 || sessionId === "" || storage === null) return false;
			const parsed = parsePanelState(state);
			if (parsed === null) return false;
			try {
				storage.setItem(panelStateKey(sessionId), JSON.stringify(parsed));
				return true;
			} catch {
				return false;
			}
		}
		// src/client/mention.ts
		/**
		* dsh-workspace-explorer — 引用文本的规范格式(canonical @mention)
		*
		* 平台把用户消息里的 `@path` 解析成可点击的文件 chip:规则在
		* `@deepseek-ai/dsh-client-ui-reference` 的 `user-text-rules.ts`
		* (token = `(?<!\S)(@"[^"\n]+"|@[^\s]+)`),渲染在 `FileReference.tsx`,
		* 点击后走 `sidebarRight.openResource(fileAddressFor(...))`——与面板行右键
		* 「预览」是同一个原生预览。因此本插件只要**发出语法合法的提及文本**,
		* 发送后的引用就会成为可点击的文件卡片,而不是纯文本。
		*
		* 该语法的三个要点(都有单元测试覆盖):
		* 1. token 前必须是行首或空白;
		* 2. 含空白的路径必须写成 `@"path"`(目录写成 `@"dir/"`,结尾斜杠决定它被
		*    识别为目录引用);
		* 3. 行号不属于 token(`@path:12` 会被当成文件名 `path:12`),不要拼进去。
		*
		* 本模块是纯函数(无 DOM、无平台运行时 import),便于 vitest 直接覆盖。
		*
		* @module @deepseek-ai/dsh-workspace-explorer/client/mention
		*/
		/** 反斜杠转正斜杠,并去掉开头的 `./` 前缀(与平台 address 规范一致)。 */
		function normalizeSlashes(path) {
			return path.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "");
		}
		/** 路径里是否含会打断 `@` token 的空白字符。 */
		function hasWhitespace(path) {
			return /\s/u.test(path);
		}
		/** 路径里是否含无法安全引号包裹的双引号。 */
		function hasQuote(path) {
			return path.includes("\"");
		}
		/** 路径里是否含控制字符(换行/制表等会让 token 断开)。 */
		function hasControl(path) {
			return /[\u0000-\u001f\u007f-\u009f]/u.test(path);
		}
		/**
		* 把一条路径格式化为 **单个** `@` token。
		*
		* - 无空白:`@path`;
		* - 有空白但无引号:`@"path"`(目录保留结尾 `/`,仍能命中目录规则);
		* - 含控制字符或"空白 + 引号":语法无法表达,退回 `@path` 的尽力形式
		*   (调用方仍会插入,只是平台可能只解析出前半段——这是语法本身的限制)。
		*
		* @param path - 已规范化的 `/` 分隔路径;目录需自带结尾 `/`。
		* @returns 可直接写进输入框的提及文本。
		*/
		function mentionToken(path) {
			if (path === "" || hasControl(path)) return `@${path}`;
			if (!hasWhitespace(path)) return `@${path}`;
			if (hasQuote(path)) return `@${path}`;
			return `@"${path}"`;
		}
		/**
		* 决定使用相对路径还是绝对路径。
		*
		* 只有"引用风格 = 相对"且"面板根 === 当前 Session cwd"且"目标确实在根内"
		* 时才用相对路径:否则相对路径会指到别的工作区(平台按 Session cwd 解析)。
		*/
		function preferRelativePath(context, target) {
			if (context.refStyle !== "relative") return false;
			if (context.root === null || context.cwd === null) return false;
			if (normalizeRoot(context.root) !== normalizeRoot(context.cwd)) return false;
			return isInsideRoot(context.root, normalizeSlashes(target.path));
		}
		/**
		* 目标在根目录内的相对路径;不在根内或无法确定时返回 null。
		* @param root - 绝对根目录。
		* @param absPath - 绝对路径。
		*/
		function relativeWithin(root, absPath) {
			const base = normalizeRoot(normalizeSlashes(root));
			const path = normalizeSlashes(absPath);
			if (base === "" || !isInsideRoot(base, path)) return null;
			if (path === base) return "";
			return path.slice(base.length + 1);
		}
		/**
		* 生成一条 `@` 提及(文件卡片 / 目录标签的输入形式)。
		*
		* @param context - 根目录、cwd 与引用风格。
		* @param target - 目标绝对路径、可选的根内相对路径与类型。
		* @returns 形如 `@src/a.ts`、`@"a b/c.ts"`、`@"dir/"`、`@/abs/x.ts` 的文本。
		*/
		function mentionFor(context, target) {
			const abs = normalizeSlashes(target.path);
			const relative = preferRelativePath(context, {
				...target,
				path: abs
			}) ? target.rel === void 0 ? relativeWithin(normalizeRoot(context.root ?? ""), abs) : normalizeSlashes(target.rel) : null;
			const base = relative !== null && relative !== "" ? relative : abs;
			return mentionToken(target.kind === "directory" ? base.endsWith("/") ? base : `${base}/` : base);
		}
		/**
		* 可以作为**真附件**拖进 composer 的扩展名 → MIME。
		*
		* 只收 composer 附件通道确实接受的类型:图片(受 imageLimits 约束)与 PDF
		* (走通用文件 receipt)。其余类型继续用 `@引用`(既有的文本语义)。
		*/
		const ATTACHABLE_MEDIA_TYPES = {
			png: "image/png",
			jpg: "image/jpeg",
			jpeg: "image/jpeg",
			gif: "image/gif",
			webp: "image/webp",
			pdf: "application/pdf"
		};
		/** 由文件名得到附件 MIME;不是附件类型返回 undefined。 */
		function attachMediaType(name) {
			const dot = name.lastIndexOf(".");
			if (dot <= 0) return void 0;
			return ATTACHABLE_MEDIA_TYPES[name.slice(dot + 1).toLowerCase()];
		}
		// src/client/changes.ts
		/**
		* dsh-workspace-explorer — 「本轮改动」分组的数据层(纯函数)
		*
		* 数据来源是平台 `@deepseek-ai/dsh-workspace-changes`:每个顶级 turn 结束时
		* 向 Session 日志追加一条 `workspace/changes` 事件(`data.turn`),摘要留在
		* Host 侧由 `workspaceChanges.summary(sessionId, seq)` 提供,客户端经本插件的
		* `workspaceExplorer.changesSummary` Remote 取回(见 host/remote.ts)。
		*
		* 这里只做两件没有 IO 的事:
		* 1. 从 Session 事件窗口里找**最近一条** `workspace/changes`(取 `seq`);
		* 2. 把摘要映射成面板行(绝对/相对路径、名字、行数、二进制/过大标记)。
		*
		* @module @deepseek-ai/dsh-workspace-explorer/client/changes
		*/
		/** 读取事件窗口里最近一条 `workspace/changes`;没有则 null。 */
		function latestChangesAnnouncement(entries) {
			for (let index = entries.length - 1; index >= 0; index--) {
				const entry = entries[index];
				if (entry === void 0 || entry.type !== "event") continue;
				const event = entry.event;
				if (event === void 0 || event.type !== "workspace/changes") continue;
				const seq = event.seq;
				if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 0) continue;
				const turn = readTurn(event.data);
				if (turn === null) continue;
				return {
					seq,
					turn
				};
			}
			return null;
		}
		/** 从事件 data 里读 turn(结构子集:只接受正整数)。 */
		function readTurn(data) {
			if (data === null || typeof data !== "object" || Array.isArray(data)) return null;
			const turn = data.turn;
			return typeof turn === "number" && Number.isSafeInteger(turn) && turn >= 1 ? turn : null;
		}
		/** 绝对路径判定(POSIX / Windows 盘符 / UNC)。 */
		function isAbsolutePath(path) {
			return path.startsWith("/") || /^[A-Za-z]:\//u.test(path) || path.startsWith("//");
		}
		/** 非负整数或 0(摘要里的行数). */
		function countOf(value) {
			return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
		}
		/**
		* 把 Host 摘要映射成面板行。
		*
		* `path` 是相对工作区(在根内)或绝对路径(Host 明确说"inside it relative,
		* elsewhere absolute");显示名取 basename,`rel` 优先用相对根路径,便于
		* 复用面板既有的插入/选择语义。非法条目(空路径/非字符串)直接跳过。
		*
		* @param summary - Remote 返回的摘要,或 null。
		* @param root - 面板当前根目录;未知传 null。
		* @param limit - 最多输出的行数(默认 500,与 Host `maxFiles` 对齐)。
		*/
		function changedRows(summary, root, limit = 500) {
			if (summary === null || summary === void 0 || !Array.isArray(summary.files)) return [];
			const base = root === null ? "" : normalizeSlashes(root).replace(/\/+$/u, "");
			const rows = [];
			const seen = /* @__PURE__ */ new Set();
			for (const file of summary.files) {
				if (rows.length >= Math.max(0, Math.trunc(limit))) break;
				if (file === null || typeof file !== "object") continue;
				const raw = typeof file.path === "string" ? normalizeSlashes(file.path) : "";
				if (raw === "") continue;
				const display = typeof file.display === "string" && file.display !== "" ? file.display : raw;
				const absolute = isAbsolutePath(raw) ? raw : base === "" ? raw : `${base}/${raw}`;
				const relative = base === "" ? null : relativeWithin(base, absolute);
				const rel = relative !== null && relative !== "" ? relative : display;
				const key = `change:${raw}`;
				if (seen.has(key)) continue;
				seen.add(key);
				rows.push({
					key,
					path: absolute,
					rel,
					name: basename(absolute),
					display,
					added: countOf(file.added),
					deleted: countOf(file.deleted),
					binary: file.binary === true,
					oversized: file.oversized === true
				});
			}
			return rows;
		}
		/** LCS 动态规划的单元格预算(约 16MB 的 Uint32Array 峰值)。 */
		const MAX_DP_CELLS = 4e6;
		/**
		* 把文本切成行:统一换行、去掉末尾换行带来的空行。
		* @param text - 文件文本。
		* @returns 行数组(不含换行符)。
		*/
		function splitLines(text) {
			const normalized = text.replace(/\r\n?/gu, "\n");
			if (normalized === "") return [];
			const lines = normalized.split("\n");
			if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
			return lines;
		}
		/** LCS 求最短编辑脚本(调用方已剪掉公共前后缀)。 */
		function lcsOps(before, after) {
			const n = before.length;
			const m = after.length;
			if (n === 0) return after.map((text) => ({
				kind: "+",
				text
			}));
			if (m === 0) return before.map((text) => ({
				kind: "-",
				text
			}));
			if (n * m > MAX_DP_CELLS) return [...before.map((text) => ({
				kind: "-",
				text
			})), ...after.map((text) => ({
				kind: "+",
				text
			}))];
			const width = m + 1;
			const dp = new Uint32Array((n + 1) * width);
			for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i * width + j] = before[i] === after[j] ? dp[(i + 1) * width + (j + 1)] + 1 : Math.max(dp[(i + 1) * width + j], dp[i * width + (j + 1)]);
			const ops = [];
			let i = 0;
			let j = 0;
			while (i < n && j < m) if (before[i] === after[j]) {
				ops.push({
					kind: " ",
					text: before[i]
				});
				i++;
				j++;
			} else if (dp[(i + 1) * width + j] >= dp[i * width + (j + 1)]) {
				ops.push({
					kind: "-",
					text: before[i]
				});
				i++;
			} else {
				ops.push({
					kind: "+",
					text: after[j]
				});
				j++;
			}
			while (i < n) {
				ops.push({
					kind: "-",
					text: before[i]
				});
				i++;
			}
			while (j < m) {
				ops.push({
					kind: "+",
					text: after[j]
				});
				j++;
			}
			return ops;
		}
		/** 完整文件的最短编辑脚本:剪公共前后缀 + 中间 LCS。 */
		function computeOps(before, after) {
			const limit = Math.min(before.length, after.length);
			let start = 0;
			while (start < limit && before[start] === after[start]) start++;
			let endBefore = before.length;
			let endAfter = after.length;
			while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) {
				endBefore--;
				endAfter--;
			}
			const ops = [];
			for (let i = 0; i < start; i++) ops.push({
				kind: " ",
				text: before[i]
			});
			ops.push(...lcsOps(before.slice(start, endBefore), after.slice(start, endAfter)));
			for (let i = endBefore; i < before.length; i++) ops.push({
				kind: " ",
				text: before[i]
			});
			return ops;
		}
		/** 把相邻改动合并成 hunk:间隔不超过 `2 * context` 的改动共用一个 hunk。 */
		function hunkRanges(ops, context) {
			const ranges = [];
			let from = -1;
			let to = -1;
			for (let index = 0; index < ops.length; index++) {
				if (ops[index]?.kind === " ") continue;
				if (from === -1) {
					from = Math.max(0, index - context);
					to = Math.min(ops.length - 1, index + context);
					continue;
				}
				if (index - to <= 2 * context) {
					to = Math.min(ops.length - 1, index + context);
					continue;
				}
				ranges.push([from, to]);
				from = Math.max(0, index - context);
				to = Math.min(ops.length - 1, index + context);
			}
			if (from !== -1) ranges.push([from, to]);
			return ranges;
		}
		/** 生成一条 hunk 头文本(unified 约定:数量为 1 时省略 `,1`)。 */
		function hunkHeader(oldStart, oldCount, newStart, newCount) {
			const count = (value) => value === 1 ? "" : `,${value}`;
			return `@@ -${oldStart}${count(oldCount)} +${newStart}${count(newCount)} @@`;
		}
		/**
		* 生成 unified diff 渲染行(带上下文与 hunk 头),按 `maxLines` 截断。
		*
		* @param before - 保存前内容;`null` 表示新文件(只有新增行)。
		* @param after - 保存后内容。
		* @param options - 上下文行数与渲染上限。
		* @returns 渲染行、增删行数与截断信息。
		*/
		function unifiedDiff(before, after, options = {}) {
			const context = Math.max(0, Math.trunc(options.context ?? 3));
			const maxLines = Math.max(1, Math.trunc(options.maxLines ?? 200));
			const beforeLines = before === null ? [] : splitLines(before);
			const afterLines = splitLines(after);
			const ops = before === null ? afterLines.map((text) => ({
				kind: "+",
				text
			})) : computeOps(beforeLines, afterLines);
			let oldLine = 0;
			let newLine = 0;
			const oldNumbers = [];
			const newNumbers = [];
			for (const op of ops) if (op.kind === " ") {
				oldLine++;
				newLine++;
				oldNumbers.push(oldLine);
				newNumbers.push(newLine);
			} else if (op.kind === "-") {
				oldLine++;
				oldNumbers.push(oldLine);
				newNumbers.push(null);
			} else {
				newLine++;
				oldNumbers.push(null);
				newNumbers.push(newLine);
			}
			let added = 0;
			let deleted = 0;
			for (const op of ops) if (op.kind === "+") added++;
			else if (op.kind === "-") deleted++;
			const rendered = [];
			for (const [from, to] of hunkRanges(ops, context)) {
				let oldCount = 0;
				let newCount = 0;
				for (let index = from; index <= to; index++) {
					if (ops[index]?.kind !== "+") oldCount++;
					if (ops[index]?.kind !== "-") newCount++;
				}
				const oldBefore = oldNumbers.slice(0, from).filter((value) => value !== null).length;
				const newBefore = newNumbers.slice(0, from).filter((value) => value !== null).length;
				rendered.push({
					kind: "@",
					text: hunkHeader(oldCount === 0 ? oldBefore : oldBefore + 1, oldCount, newCount === 0 ? newBefore : newBefore + 1, newCount),
					oldLine: null,
					newLine: null
				});
				for (let index = from; index <= to; index++) {
					const op = ops[index];
					if (op === void 0) continue;
					rendered.push({
						kind: op.kind,
						text: op.text,
						oldLine: oldNumbers[index] ?? null,
						newLine: newNumbers[index] ?? null
					});
				}
			}
			const totalLines = rendered.length;
			const lines = rendered.slice(0, maxLines);
			return {
				added,
				deleted,
				lines,
				totalLines,
				omitted: Math.max(0, totalLines - lines.length),
				truncated: totalLines > lines.length
			};
		}
		/**
		* 预览头部的紧凑增删标记:`+N −M`(U+2212,负数不适用)。
		* 一侧为 0 时只显示另一侧;两侧都为 0(无改动)时返回空串。
		* @param counts - 增删行数。
		* @returns 供头部/提示展示的紧凑文本。
		*/
		function formatChangeStat(counts) {
			const clamp = (value) => Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
			const added = clamp(counts.added);
			const deleted = clamp(counts.deleted);
			if (added === 0 && deleted === 0) return "";
			if (deleted === 0) return `+${added}`;
			if (added === 0) return `\u2212${deleted}`;
			return `+${added} \u2212${deleted}`;
		}
		// src/client/locales.ts
		/** 与 DSH 内置语言 id 对齐的受支持语言。 */
		const LOCALE_IDS = [
			"zh",
			"en",
			"ja",
			"es",
			"fr",
			"de",
			"ru",
			"pt"
		];
		/** 全部语言的面板词典。 */
		const DICTS = {
			zh: {
				"panel.title": "工作区文件",
				"ws.current": "当前目录",
				"search.ph": "搜索文件名或内容…",
				hint: "点击/拖拽插入;Shift 或 ⌘ 点击可多选批量插入",
				"empty.title": "还没有可浏览的工作区。选择一个项目文件夹,即可在这里查看目录文件。",
				"empty.add": "+ 选择文件夹作为工作区",
				"loading.ws": "正在加载工作区…",
				"hit.name": "文件名匹配 {n} 项",
				"hit.content": "内容匹配 {n} 行",
				"hit.content.load": "正在搜索内容…",
				"hit.none": "没有匹配「{q}」的文件名或内容",
				truncated: "已截断,仅显示前 {n} 项",
				loading: "加载中…",
				"load.fail": "加载失败: ",
				read: "读取中…",
				"read.fail": "读取失败: ",
				"too.large": "文件过大({s}),仅支持插入引用",
				binary: "二进制文件,仅支持插入引用",
				"btn.ref": "插入引用",
				"btn.content": "插入内容",
				"btn.content.tip": "把文件内容插入输入框",
				"btn.content.no": "文件过大或二进制,无法内联",
				"sidebar.tooltip": "工作区文件",
				"sidebar.label": "文件",
				refresh: "刷新",
				close: "关闭",
				"close.preview": "关闭预览",
				"row.tip": "点击或拖拽到输入框",
				"preview.tip": "预览 (P)",
				"row.menu.copy": "复制路径",
				"row.jump": "在侧栏跳到该行",
				"menu.insertRef": "插入文件引用",
				"menu.insertContent": "插入文件内容",
				"menu.insertFail": "插入失败:输入框不可用",
				"menu.insertContentFail": "插入内容失败:文件过大或读取失败",
				"path.copied": "已复制路径",
				"copy.fail": "复制失败: ",
				"preview.fail": "无法预览: ",
				"preview.noSession": "无法预览: 当前没有活动会话",
				"preview.unavailable": "无法预览: 右侧栏不可用",
				"insert.tip": "插入引用",
				"drop.hint": "松开以插入文件引用到输入框",
				"drop.hint.dir": "松开以插入目录树",
				"add.ws": "添加工作区",
				"dir.tree.fail": "目录树生成失败: ",
				"sel.count": "已选 {n} 项",
				"sel.insert": "插入所选",
				"sel.clear": "清除",
				"preview.page": "第 {n} 页",
				"preview.lines": "{n} 行",
				"preview.prev": "上一页",
				"preview.next": "下一页",
				"edit": "编辑",
				"edit.save": "保存",
				"edit.discard": "放弃",
				"edit.cancel": "取消",
				"edit.dirty": "已修改",
				"edit.saving": "保存中…",
				"edit.save.fail": "保存失败: ",
				"edit.save.changed": "文件已被外部修改，请重新打开。",
				"edit.save.ok": "已保存",
				"edit.confirm.discard": "放弃修改？",
				"edit.readonly": "只读文件",
				"edit.too.large": "无法进入编辑:文件过大或读不到全文",
				"edit.preview.tip": "预览 / 编辑 (P)",
				"tab.files": "文件",
				"tab.settings": "设置",
				"guide.title": "工作区文件",
				"guide.description": "浏览工作区目录树、搜索内容并插入文件引用",
				"settings.title": "面板设置",
				"settings.general": "通用",
				"settings.hideNoise": "隐藏噪声目录",
				"settings.hideNoise.desc": ".git · node_modules · dist 等",
				"settings.showSize": "显示文件大小",
				"settings.refStyle": "文件引用格式",
				"settings.refStyle.rel": "相对路径",
				"settings.refStyle.abs": "绝对路径",
				"settings.peekLines": "预览行数",
				"settings.width": "面板宽度",
				"settings.width.narrow": "紧凑",
				"settings.width.std": "标准",
				"settings.width.wide": "宽松",
				"settings.restore": "恢复默认",
				"settings.note": "设置会持久保存到当前 Profile,重启后依然生效。",
				"settings.nav": "工作区文件",
				"star.ask": "⭐ 顺手留颗 Star，作者能高兴一整天",
				"star.cta": "★ 给一颗 Star",
				"drawer.tip": "文件目录",
				"drawer.open": "打开文件抽屉",
				"drawer.label": "工作区文件",
				"shortcut.label": "打开工作区文件面板",
				"row.menu": "更多操作",
				"render.more": "显示更多",
				"shortcut.noSession": "当前没有可用的会话面",
				"command.files.label": "打开工作区文件面板",
				"command.files.description": "在右侧栏打开工作区文件资源管理器",
				"command.files.noSession": "当前没有可用的会话面",
				"diff.toggle": "差异",
				"diff.show": "显示保存前后的差异",
				"diff.hide": "隐藏差异,回到文件内容",
				"diff.stat": "{added} 行新增,{deleted} 行删除",
				"diff.truncated": "还有 {n} 行差异未显示"
			},
			en: {
				"panel.title": "Workspace Files",
				"ws.current": "Current dir",
				"search.ph": "Search file names or contents…",
				hint: "Click / drag to insert; Shift or ⌘ click to select multiple",
				"empty.title": "No browsable workspace yet. Pick a project folder to view its files.",
				"empty.add": "+ Choose a folder as workspace",
				"loading.ws": "Loading workspaces…",
				"hit.name": "File name matches: {n}",
				"hit.content": "Content matches: {n} lines",
				"hit.content.load": "Searching contents…",
				"hit.none": "No file names or contents match \"{q}\"",
				truncated: "Truncated: showing the first {n}",
				loading: "Loading…",
				"load.fail": "Load failed: ",
				read: "Reading…",
				"read.fail": "Read failed: ",
				"too.large": "File too large ({s}); reference only",
				binary: "Binary file; reference only",
				"btn.ref": "Insert reference",
				"btn.content": "Insert content",
				"btn.content.tip": "Insert the file content into the composer",
				"btn.content.no": "Too large or binary — cannot inline",
				"sidebar.tooltip": "Workspace Files",
				"sidebar.label": "Files",
				refresh: "Refresh",
				close: "Close",
				"close.preview": "Close preview",
				"row.tip": "click or drag to the composer",
				"preview.tip": "Preview (P)",
				"row.menu.copy": "Copy path",
				"row.jump": "Open at this line in the sidebar",
				"menu.insertRef": "Insert file reference",
				"menu.insertContent": "Insert file content",
				"menu.insertFail": "Insert failed: composer unavailable",
				"menu.insertContentFail": "Insert failed: file too large or unreadable",
				"path.copied": "Path copied",
				"copy.fail": "Copy failed: ",
				"preview.fail": "Cannot preview: ",
				"preview.noSession": "Cannot preview: no active session",
				"preview.unavailable": "Cannot preview: right sidebar unavailable",
				"insert.tip": "Insert reference",
				"drop.hint": "Release to insert the file reference into the composer",
				"drop.hint.dir": "Release to insert the folder tree",
				"add.ws": "Add workspace",
				"dir.tree.fail": "Folder tree failed: ",
				"sel.count": "{n} selected",
				"sel.insert": "Insert",
				"sel.clear": "Clear",
				"preview.page": "Page {n}",
				"preview.lines": "{n} lines",
				"preview.prev": "Previous page",
				"preview.next": "Next page",
				"edit": "Edit",
				"edit.save": "Save",
				"edit.discard": "Discard",
				"edit.cancel": "Cancel",
				"edit.dirty": "Modified",
				"edit.saving": "Saving…",
				"edit.save.fail": "Save failed: ",
				"edit.save.changed": "The file changed on disk; reopen it and retry.",
				"edit.save.ok": "Saved",
				"edit.confirm.discard": "Discard changes?",
				"edit.readonly": "Read-only",
				"edit.too.large": "Cannot edit: the file is too large or its full content is unavailable",
				"edit.preview.tip": "Preview / Edit (P)",
				"tab.files": "Files",
				"tab.settings": "Settings",
				"guide.title": "Workspace files",
				"guide.description": "Browse the workspace tree, search contents and insert file references",
				"settings.title": "Panel settings",
				"settings.general": "General",
				"settings.hideNoise": "Hide noise dirs",
				"settings.hideNoise.desc": ".git · node_modules · dist …",
				"settings.showSize": "Show file sizes",
				"settings.refStyle": "File reference format",
				"settings.refStyle.rel": "Relative path",
				"settings.refStyle.abs": "Absolute path",
				"settings.peekLines": "Preview lines",
				"settings.width": "Panel width",
				"settings.width.narrow": "Narrow",
				"settings.width.std": "Standard",
				"settings.width.wide": "Wide",
				"settings.restore": "Reset to defaults",
				"settings.note": "Settings persist in this profile and survive restarts.",
				"settings.nav": "Workspace Explorer",
				"star.ask": "⭐ Drop a Star if it helped — it makes the author's day",
				"star.cta": "★ Give a Star",
				"drawer.tip": "Files",
				"drawer.open": "Open files drawer",
				"drawer.label": "Workspace Files",
				"shortcut.label": "Open workspace files panel",
				"row.menu": "More actions",
				"render.more": "Show more",
				"shortcut.noSession": "No session surface is available",
				"command.files.label": "Open workspace files panel",
				"command.files.description": "Open the workspace file explorer in the right sidebar",
				"command.files.noSession": "No session surface is available",
				"diff.toggle": "Diff",
				"diff.show": "Show the changes that were saved",
				"diff.hide": "Hide the diff and show the file content",
				"diff.stat": "{added} lines added, {deleted} lines deleted",
				"diff.truncated": "{n} more diff lines are not shown"
			},
			ja: {
				"panel.title": "ワークスペースのファイル",
				"ws.current": "現在のディレクトリ",
				"search.ph": "ファイル名または内容を検索…",
				"hint": "クリック / ドラッグで挿入。Shift または ⌘ クリックで複数選択",
				"empty.title": "閲覧できるワークスペースがまだありません。プロジェクトのフォルダーを選ぶと、ここにファイルが表示されます。",
				"empty.add": "+ ワークスペースとしてフォルダーを選択",
				"loading.ws": "ワークスペースを読み込み中…",
				"hit.name": "ファイル名の一致 {n} 件",
				"hit.content": "内容の一致 {n} 行",
				"hit.content.load": "内容を検索中…",
				"hit.none": "「{q}」に一致するファイル名も内容もありません",
				"truncated": "切り詰めました。先頭 {n} 件のみ表示",
				"loading": "読み込み中…",
				"load.fail": "読み込みに失敗: ",
				"read": "読み取り中…",
				"read.fail": "読み取りに失敗: ",
				"too.large": "ファイルが大きすぎます({s})。参照の挿入のみ可能",
				"binary": "バイナリファイル。参照の挿入のみ可能",
				"btn.ref": "参照を挿入",
				"btn.content": "内容を挿入",
				"btn.content.tip": "ファイルの内容を入力欄に挿入します",
				"btn.content.no": "大きすぎるかバイナリのため、内容は挿入できません",
				"sidebar.tooltip": "ワークスペースのファイル",
				"sidebar.label": "ファイル",
				"refresh": "更新",
				"close": "閉じる",
				"close.preview": "プレビューを閉じる",
				"row.tip": "クリックまたは入力欄へドラッグ",
				"preview.tip": "プレビュー (P)",
				"row.menu.copy": "パスをコピー",
				"row.jump": "サイドバーでこの行を開く",
				"menu.insertRef": "ファイル参照を挿入",
				"menu.insertContent": "ファイルの内容を挿入",
				"menu.insertFail": "挿入に失敗: 入力欄が使えません",
				"menu.insertContentFail": "内容の挿入に失敗: ファイルが大きすぎるか読み取れません",
				"path.copied": "パスをコピーしました",
				"copy.fail": "コピーに失敗: ",
				"preview.fail": "プレビューできません: ",
				"preview.noSession": "プレビューできません: アクティブなセッションがありません",
				"preview.unavailable": "プレビューできません: 右サイドバーが使えません",
				"insert.tip": "参照を挿入",
				"drop.hint": "離すとファイル参照を入力欄に挿入します",
				"drop.hint.dir": "離すとフォルダーツリーを挿入します",
				"add.ws": "ワークスペースを追加",
				"dir.tree.fail": "フォルダーツリーの生成に失敗: ",
				"sel.count": "{n} 件選択中",
				"sel.insert": "選択を挿入",
				"sel.clear": "クリア",
				"preview.page": "{n} ページ",
				"preview.lines": "{n} 行",
				"preview.prev": "前のページ",
				"preview.next": "次のページ",
				"edit": "編集",
				"edit.save": "保存",
				"edit.discard": "破棄",
				"edit.cancel": "キャンセル",
				"edit.dirty": "変更あり",
				"edit.saving": "保存中…",
				"edit.save.fail": "保存に失敗: ",
				"edit.save.changed": "ファイルが外部で変更されました。開き直してください。",
				"edit.save.ok": "保存しました",
				"edit.confirm.discard": "変更を破棄しますか？",
				"edit.readonly": "読み取り専用",
				"edit.too.large": "編集できません: ファイルが大きすぎるか全文を読み取れません",
				"edit.preview.tip": "プレビュー / 編集 (P)",
				"tab.files": "ファイル",
				"tab.settings": "設定",
				"guide.title": "ワークスペースのファイル",
				"guide.description": "ワークスペースのツリーを閲覧し、内容を検索してファイル参照を挿入します",
				"settings.title": "パネル設定",
				"settings.general": "一般",
				"settings.hideNoise": "ノイズディレクトリを隠す",
				"settings.hideNoise.desc": ".git · node_modules · dist など",
				"settings.showSize": "ファイルサイズを表示",
				"settings.refStyle": "ファイル参照の形式",
				"settings.refStyle.rel": "相対パス",
				"settings.refStyle.abs": "絶対パス",
				"settings.peekLines": "プレビューの行数",
				"settings.width": "パネル幅",
				"settings.width.narrow": "狭い",
				"settings.width.std": "標準",
				"settings.width.wide": "広い",
				"settings.restore": "既定値に戻す",
				"settings.note": "設定は現在のプロファイルに保存され、再起動後も有効です。",
				"settings.nav": "ワークスペースのファイル",
				"star.ask": "⭐ お役に立ったら Star を。作者の励みになります",
				"star.cta": "★ Star を付ける",
				"drawer.tip": "ファイル一覧",
				"drawer.open": "ファイル一覧を開く",
				"drawer.label": "ワークスペースのファイル",
				"shortcut.label": "ワークスペースファイルパネルを開く",
				"row.menu": "その他の操作",
				"render.more": "さらに表示",
				"shortcut.noSession": "利用できるセッションがありません",
				"command.files.label": "ワークスペースファイルパネルを開く",
				"command.files.description": "右サイドバーでワークスペースのファイルエクスプローラーを開く",
				"command.files.noSession": "利用できるセッションがありません",
				"diff.toggle": "差分",
				"diff.show": "保存前後の差分を表示",
				"diff.hide": "差分を隠してファイル内容に戻す",
				"diff.stat": "{added} 行追加、{deleted} 行削除",
				"diff.truncated": "差分の残り {n} 行は表示されていません"
			},
			es: {
				"panel.title": "Archivos del espacio de trabajo",
				"ws.current": "Directorio actual",
				"search.ph": "Buscar nombres de archivo o contenido…",
				"hint": "Haz clic / arrastra para insertar; Shift o ⌘ clic para seleccionar varios",
				"empty.title": "Aún no hay un espacio de trabajo navegable. Elige una carpeta de proyecto para ver sus archivos.",
				"empty.add": "+ Elegir una carpeta como espacio de trabajo",
				"loading.ws": "Cargando espacios de trabajo…",
				"hit.name": "Coincidencias de nombre: {n}",
				"hit.content": "Coincidencias de contenido: {n} líneas",
				"hit.content.load": "Buscando en el contenido…",
				"hit.none": "Ningún nombre ni contenido coincide con «{q}»",
				"truncated": "Truncado: se muestran los primeros {n}",
				"loading": "Cargando…",
				"load.fail": "Error al cargar: ",
				"read": "Leyendo…",
				"read.fail": "Error al leer: ",
				"too.large": "Archivo demasiado grande ({s}); solo se puede insertar la referencia",
				"binary": "Archivo binario; solo se puede insertar la referencia",
				"btn.ref": "Insertar referencia",
				"btn.content": "Insertar contenido",
				"btn.content.tip": "Insertar el contenido del archivo en el editor",
				"btn.content.no": "Demasiado grande o binario: no se puede insertar",
				"sidebar.tooltip": "Archivos del espacio de trabajo",
				"sidebar.label": "Archivos",
				"refresh": "Actualizar",
				"close": "Cerrar",
				"close.preview": "Cerrar vista previa",
				"row.tip": "haz clic o arrastra al editor",
				"preview.tip": "Vista previa (P)",
				"row.menu.copy": "Copiar ruta",
				"row.jump": "Abrir en esta línea en la barra lateral",
				"menu.insertRef": "Insertar referencia de archivo",
				"menu.insertContent": "Insertar contenido del archivo",
				"menu.insertFail": "Error al insertar: editor no disponible",
				"menu.insertContentFail": "Error al insertar: archivo demasiado grande o ilegible",
				"path.copied": "Ruta copiada",
				"copy.fail": "Error al copiar: ",
				"preview.fail": "No se puede previsualizar: ",
				"preview.noSession": "No se puede previsualizar: no hay sesión activa",
				"preview.unavailable": "No se puede previsualizar: barra lateral derecha no disponible",
				"insert.tip": "Insertar referencia",
				"drop.hint": "Suelta para insertar la referencia del archivo en el editor",
				"drop.hint.dir": "Suelta para insertar el árbol de carpetas",
				"add.ws": "Añadir espacio de trabajo",
				"dir.tree.fail": "Error al generar el árbol de carpetas: ",
				"sel.count": "{n} seleccionados",
				"sel.insert": "Insertar",
				"sel.clear": "Limpiar",
				"preview.page": "Página {n}",
				"preview.lines": "{n} líneas",
				"preview.prev": "Página anterior",
				"preview.next": "Página siguiente",
				"edit": "Editar",
				"edit.save": "Guardar",
				"edit.discard": "Descartar",
				"edit.cancel": "Cancelar",
				"edit.dirty": "Modificado",
				"edit.saving": "Guardando…",
				"edit.save.fail": "Error al guardar: ",
				"edit.save.changed": "El archivo cambió en el disco; vuelve a abrirlo e inténtalo de nuevo.",
				"edit.save.ok": "Guardado",
				"edit.confirm.discard": "¿Descartar los cambios?",
				"edit.readonly": "Solo lectura",
				"edit.too.large": "No se puede editar: el archivo es demasiado grande o no se puede leer completo",
				"edit.preview.tip": "Vista previa / Editar (P)",
				"tab.files": "Archivos",
				"tab.settings": "Ajustes",
				"guide.title": "Archivos del espacio de trabajo",
				"guide.description": "Explora el árbol del espacio de trabajo, busca en el contenido e inserta referencias",
				"settings.title": "Ajustes del panel",
				"settings.general": "General",
				"settings.hideNoise": "Ocultar carpetas ruidosas",
				"settings.hideNoise.desc": ".git · node_modules · dist, etc.",
				"settings.showSize": "Mostrar tamaños",
				"settings.refStyle": "Formato de referencia",
				"settings.refStyle.rel": "Ruta relativa",
				"settings.refStyle.abs": "Ruta absoluta",
				"settings.peekLines": "Líneas de vista previa",
				"settings.width": "Ancho del panel",
				"settings.width.narrow": "Estrecho",
				"settings.width.std": "Estándar",
				"settings.width.wide": "Ancho",
				"settings.restore": "Restablecer",
				"settings.note": "Los ajustes se guardan en el perfil actual y se mantienen tras reiniciar.",
				"settings.nav": "Archivos del espacio de trabajo",
				"star.ask": "⭐ Si te ha servido, deja una Star: alegra el día del autor",
				"star.cta": "★ Dar una Star",
				"drawer.tip": "Archivos",
				"drawer.open": "Abrir el panel de archivos",
				"drawer.label": "Archivos del espacio de trabajo",
				"shortcut.label": "Abrir el panel de archivos del espacio de trabajo",
				"row.menu": "Más acciones",
				"render.more": "Mostrar más",
				"shortcut.noSession": "No hay ninguna sesión disponible",
				"command.files.label": "Abrir el panel de archivos del espacio de trabajo",
				"command.files.description": "Abre el explorador de archivos del espacio de trabajo en la barra lateral derecha",
				"command.files.noSession": "No hay ninguna sesión disponible",
				"diff.toggle": "Diferencias",
				"diff.show": "Mostrar los cambios guardados",
				"diff.hide": "Ocultar las diferencias y volver al contenido del archivo",
				"diff.stat": "{added} líneas añadidas, {deleted} líneas eliminadas",
				"diff.truncated": "No se muestran {n} líneas de diferencias más"
			},
			fr: {
				"panel.title": "Fichiers de l'espace de travail",
				"ws.current": "Répertoire actuel",
				"search.ph": "Rechercher des noms de fichiers ou du contenu…",
				"hint": "Cliquez / glissez pour insérer ; Maj ou ⌘ clic pour sélectionner plusieurs fichiers",
				"empty.title": "Aucun espace de travail à parcourir. Choisissez un dossier de projet pour afficher ses fichiers.",
				"empty.add": "+ Choisir un dossier comme espace de travail",
				"loading.ws": "Chargement des espaces de travail…",
				"hit.name": "Correspondances de nom : {n}",
				"hit.content": "Correspondances de contenu : {n} lignes",
				"hit.content.load": "Recherche dans le contenu…",
				"hit.none": "Aucun nom ni contenu ne correspond à « {q} »",
				"truncated": "Tronqué : les {n} premiers résultats sont affichés",
				"loading": "Chargement…",
				"load.fail": "Échec du chargement : ",
				"read": "Lecture…",
				"read.fail": "Échec de la lecture : ",
				"too.large": "Fichier trop volumineux ({s}) ; seule la référence peut être insérée",
				"binary": "Fichier binaire ; seule la référence peut être insérée",
				"btn.ref": "Insérer la référence",
				"btn.content": "Insérer le contenu",
				"btn.content.tip": "Insérer le contenu du fichier dans l'éditeur",
				"btn.content.no": "Trop volumineux ou binaire — insertion impossible",
				"sidebar.tooltip": "Fichiers de l'espace de travail",
				"sidebar.label": "Fichiers",
				"refresh": "Actualiser",
				"close": "Fermer",
				"close.preview": "Fermer l'aperçu",
				"row.tip": "cliquez ou glissez vers l'éditeur",
				"preview.tip": "Aperçu (P)",
				"row.menu.copy": "Copier le chemin",
				"row.jump": "Ouvrir à cette ligne dans la barre latérale",
				"menu.insertRef": "Insérer une référence de fichier",
				"menu.insertContent": "Insérer le contenu du fichier",
				"menu.insertFail": "Échec de l'insertion : éditeur indisponible",
				"menu.insertContentFail": "Échec de l'insertion : fichier trop volumineux ou illisible",
				"path.copied": "Chemin copié",
				"copy.fail": "Échec de la copie : ",
				"preview.fail": "Aperçu impossible : ",
				"preview.noSession": "Aperçu impossible : aucune session active",
				"preview.unavailable": "Aperçu impossible : barre latérale droite indisponible",
				"insert.tip": "Insérer la référence",
				"drop.hint": "Relâchez pour insérer la référence du fichier dans l'éditeur",
				"drop.hint.dir": "Relâchez pour insérer l'arborescence du dossier",
				"add.ws": "Ajouter un espace de travail",
				"dir.tree.fail": "Échec de génération de l'arborescence : ",
				"sel.count": "{n} sélectionnés",
				"sel.insert": "Insérer",
				"sel.clear": "Effacer",
				"preview.page": "Page {n}",
				"preview.lines": "{n} lignes",
				"preview.prev": "Page précédente",
				"preview.next": "Page suivante",
				"edit": "Modifier",
				"edit.save": "Enregistrer",
				"edit.discard": "Abandonner",
				"edit.cancel": "Annuler",
				"edit.dirty": "Modifié",
				"edit.saving": "Enregistrement…",
				"edit.save.fail": "Échec de l'enregistrement : ",
				"edit.save.changed": "Le fichier a changé sur le disque ; rouvrez-le et réessayez.",
				"edit.save.ok": "Enregistré",
				"edit.confirm.discard": "Abandonner les modifications ?",
				"edit.readonly": "Lecture seule",
				"edit.too.large": "Modification impossible : fichier trop volumineux ou contenu complet illisible",
				"edit.preview.tip": "Aperçu / Modifier (P)",
				"tab.files": "Fichiers",
				"tab.settings": "Réglages",
				"guide.title": "Fichiers de l'espace de travail",
				"guide.description": "Parcourir l'arborescence, rechercher dans le contenu et insérer des références",
				"settings.title": "Réglages du panneau",
				"settings.general": "Général",
				"settings.hideNoise": "Masquer les dossiers parasites",
				"settings.hideNoise.desc": ".git · node_modules · dist, etc.",
				"settings.showSize": "Afficher les tailles",
				"settings.refStyle": "Format des références",
				"settings.refStyle.rel": "Chemin relatif",
				"settings.refStyle.abs": "Chemin absolu",
				"settings.peekLines": "Lignes d'aperçu",
				"settings.width": "Largeur du panneau",
				"settings.width.narrow": "Étroit",
				"settings.width.std": "Standard",
				"settings.width.wide": "Large",
				"settings.restore": "Réinitialiser",
				"settings.note": "Les réglages sont enregistrés dans le profil actuel et persistent après redémarrage.",
				"settings.nav": "Fichiers de l'espace de travail",
				"star.ask": "⭐ Une Star si ça vous aide — cela fait plaisir à l'auteur",
				"star.cta": "★ Donner une Star",
				"drawer.tip": "Fichiers",
				"drawer.open": "Ouvrir le panneau des fichiers",
				"drawer.label": "Fichiers de l'espace de travail",
				"shortcut.label": "Ouvrir le panneau des fichiers de l'espace de travail",
				"row.menu": "Plus d'actions",
				"render.more": "Afficher plus",
				"shortcut.noSession": "Aucune session disponible",
				"command.files.label": "Ouvrir le panneau des fichiers de l'espace de travail",
				"command.files.description": "Ouvre l'explorateur de fichiers de l'espace de travail dans la barre latérale droite",
				"command.files.noSession": "Aucune session disponible",
				"diff.toggle": "Diff",
				"diff.show": "Afficher les modifications enregistrées",
				"diff.hide": "Masquer le diff et revenir au contenu du fichier",
				"diff.stat": "{added} lignes ajoutées, {deleted} lignes supprimées",
				"diff.truncated": "Encore {n} lignes de diff non affichées"
			},
			de: {
				"panel.title": "Arbeitsbereich-Dateien",
				"ws.current": "Aktuelles Verzeichnis",
				"search.ph": "Dateinamen oder Inhalte durchsuchen…",
				"hint": "Klicken / ziehen zum Einfügen; Shift- oder ⌘-Klick für Mehrfachauswahl",
				"empty.title": "Noch kein durchsuchbarer Arbeitsbereich. Wähle einen Projektordner, um seine Dateien zu sehen.",
				"empty.add": "+ Ordner als Arbeitsbereich wählen",
				"loading.ws": "Arbeitsbereiche werden geladen…",
				"hit.name": "Dateinamen-Treffer: {n}",
				"hit.content": "Inhalts-Treffer: {n} Zeilen",
				"hit.content.load": "Inhalte werden durchsucht…",
				"hit.none": "Keine Dateinamen oder Inhalte passen zu „{q}\"",
				"truncated": "Gekürzt: die ersten {n} werden angezeigt",
				"loading": "Wird geladen…",
				"load.fail": "Laden fehlgeschlagen: ",
				"read": "Wird gelesen…",
				"read.fail": "Lesen fehlgeschlagen: ",
				"too.large": "Datei zu groß ({s}); nur Referenz einfügen möglich",
				"binary": "Binärdatei; nur Referenz einfügen möglich",
				"btn.ref": "Referenz einfügen",
				"btn.content": "Inhalt einfügen",
				"btn.content.tip": "Dateiinhalt in das Eingabefeld einfügen",
				"btn.content.no": "Zu groß oder binär — kein Einfügen möglich",
				"sidebar.tooltip": "Arbeitsbereich-Dateien",
				"sidebar.label": "Dateien",
				"refresh": "Aktualisieren",
				"close": "Schließen",
				"close.preview": "Vorschau schließen",
				"row.tip": "klicken oder ins Eingabefeld ziehen",
				"preview.tip": "Vorschau (P)",
				"row.menu.copy": "Pfad kopieren",
				"row.jump": "In der Seitenleiste zu dieser Zeile springen",
				"menu.insertRef": "Dateireferenz einfügen",
				"menu.insertContent": "Dateiinhalt einfügen",
				"menu.insertFail": "Einfügen fehlgeschlagen: Eingabefeld nicht verfügbar",
				"menu.insertContentFail": "Einfügen fehlgeschlagen: Datei zu groß oder nicht lesbar",
				"path.copied": "Pfad kopiert",
				"copy.fail": "Kopieren fehlgeschlagen: ",
				"preview.fail": "Vorschau nicht möglich: ",
				"preview.noSession": "Vorschau nicht möglich: keine aktive Sitzung",
				"preview.unavailable": "Vorschau nicht möglich: rechte Seitenleiste nicht verfügbar",
				"insert.tip": "Referenz einfügen",
				"drop.hint": "Loslassen, um die Dateireferenz ins Eingabefeld einzufügen",
				"drop.hint.dir": "Loslassen, um den Ordnerbaum einzufügen",
				"add.ws": "Arbeitsbereich hinzufügen",
				"dir.tree.fail": "Ordnerbaum fehlgeschlagen: ",
				"sel.count": "{n} ausgewählt",
				"sel.insert": "Auswahl einfügen",
				"sel.clear": "Aufheben",
				"preview.page": "Seite {n}",
				"preview.lines": "{n} Zeilen",
				"preview.prev": "Vorherige Seite",
				"preview.next": "Nächste Seite",
				"edit": "Bearbeiten",
				"edit.save": "Speichern",
				"edit.discard": "Verwerfen",
				"edit.cancel": "Abbrechen",
				"edit.dirty": "Geändert",
				"edit.saving": "Wird gespeichert…",
				"edit.save.fail": "Speichern fehlgeschlagen: ",
				"edit.save.changed": "Die Datei wurde extern geändert; bitte erneut öffnen.",
				"edit.save.ok": "Gespeichert",
				"edit.confirm.discard": "Änderungen verwerfen?",
				"edit.readonly": "Schreibgeschützt",
				"edit.too.large": "Bearbeiten nicht möglich: Datei zu groß oder vollständiger Inhalt nicht lesbar",
				"edit.preview.tip": "Vorschau / Bearbeiten (P)",
				"tab.files": "Dateien",
				"tab.settings": "Einstellungen",
				"guide.title": "Arbeitsbereich-Dateien",
				"guide.description": "Arbeitsbereich durchsuchen, Inhalte finden und Dateireferenzen einfügen",
				"settings.title": "Panel-Einstellungen",
				"settings.general": "Allgemein",
				"settings.hideNoise": "Störende Ordner ausblenden",
				"settings.hideNoise.desc": ".git · node_modules · dist usw.",
				"settings.showSize": "Dateigrößen anzeigen",
				"settings.refStyle": "Referenzformat",
				"settings.refStyle.rel": "Relativer Pfad",
				"settings.refStyle.abs": "Absoluter Pfad",
				"settings.peekLines": "Vorschauzeilen",
				"settings.width": "Panelbreite",
				"settings.width.narrow": "Schmal",
				"settings.width.std": "Standard",
				"settings.width.wide": "Breit",
				"settings.restore": "Zurücksetzen",
				"settings.note": "Einstellungen werden im aktuellen Profil gespeichert und überstehen Neustarts.",
				"settings.nav": "Arbeitsbereich-Dateien",
				"star.ask": "⭐ Eine Star, wenn es hilft — das freut den Autor",
				"star.cta": "★ Star geben",
				"drawer.tip": "Dateien",
				"drawer.open": "Dateipanel öffnen",
				"drawer.label": "Arbeitsbereich-Dateien",
				"shortcut.label": "Arbeitsbereich-Dateipanel öffnen",
				"row.menu": "Weitere Aktionen",
				"render.more": "Mehr anzeigen",
				"shortcut.noSession": "Keine Sitzung verfügbar",
				"command.files.label": "Arbeitsbereichsdateien-Panel öffnen",
				"command.files.description": "Öffnet den Datei-Explorer des Arbeitsbereichs in der rechten Seitenleiste",
				"command.files.noSession": "Keine Sitzung verfügbar",
				"diff.toggle": "Diff",
				"diff.show": "Gespeicherte Änderungen anzeigen",
				"diff.hide": "Diff ausblenden und Dateiinhalt anzeigen",
				"diff.stat": "{added} Zeilen hinzugefügt, {deleted} Zeilen entfernt",
				"diff.truncated": "{n} weitere Diff-Zeilen werden nicht angezeigt"
			},
			ru: {
				"panel.title": "Файлы рабочей области",
				"ws.current": "Текущий каталог",
				"search.ph": "Поиск по именам файлов или содержимому…",
				"hint": "Нажмите / перетащите, чтобы вставить; Shift или ⌘ + клик — выбор нескольких",
				"empty.title": "Рабочей области для просмотра пока нет. Выберите папку проекта, чтобы увидеть её файлы.",
				"empty.add": "+ Выбрать папку как рабочую область",
				"loading.ws": "Загрузка рабочих областей…",
				"hit.name": "Совпадений по имени: {n}",
				"hit.content": "Совпадений по содержимому: {n} строк",
				"hit.content.load": "Поиск по содержимому…",
				"hit.none": "Ни имена файлов, ни содержимое не совпадают с «{q}»",
				"truncated": "Сокращено: показаны первые {n}",
				"loading": "Загрузка…",
				"load.fail": "Ошибка загрузки: ",
				"read": "Чтение…",
				"read.fail": "Ошибка чтения: ",
				"too.large": "Файл слишком большой ({s}); можно вставить только ссылку",
				"binary": "Двоичный файл; можно вставить только ссылку",
				"btn.ref": "Вставить ссылку",
				"btn.content": "Вставить содержимое",
				"btn.content.tip": "Вставить содержимое файла в поле ввода",
				"btn.content.no": "Слишком большой или двоичный — вставка невозможна",
				"sidebar.tooltip": "Файлы рабочей области",
				"sidebar.label": "Файлы",
				"refresh": "Обновить",
				"close": "Закрыть",
				"close.preview": "Закрыть предпросмотр",
				"row.tip": "нажмите или перетащите в поле ввода",
				"preview.tip": "Предпросмотр (P)",
				"row.menu.copy": "Копировать путь",
				"row.jump": "Открыть эту строку на боковой панели",
				"menu.insertRef": "Вставить ссылку на файл",
				"menu.insertContent": "Вставить содержимое файла",
				"menu.insertFail": "Не удалось вставить: поле ввода недоступно",
				"menu.insertContentFail": "Не удалось вставить: файл слишком большой или недоступен для чтения",
				"path.copied": "Путь скопирован",
				"copy.fail": "Ошибка копирования: ",
				"preview.fail": "Не удалось открыть предпросмотр: ",
				"preview.noSession": "Не удалось открыть предпросмотр: нет активной сессии",
				"preview.unavailable": "Не удалось открыть предпросмотр: правая панель недоступна",
				"insert.tip": "Вставить ссылку",
				"drop.hint": "Отпустите, чтобы вставить ссылку на файл в поле ввода",
				"drop.hint.dir": "Отпустите, чтобы вставить дерево папки",
				"add.ws": "Добавить рабочую область",
				"dir.tree.fail": "Не удалось построить дерево папки: ",
				"sel.count": "Выбрано: {n}",
				"sel.insert": "Вставить выбранное",
				"sel.clear": "Сбросить",
				"preview.page": "Страница {n}",
				"preview.lines": "{n} строк",
				"preview.prev": "Предыдущая страница",
				"preview.next": "Следующая страница",
				"edit": "Изменить",
				"edit.save": "Сохранить",
				"edit.discard": "Отменить",
				"edit.cancel": "Закрыть",
				"edit.dirty": "Изменено",
				"edit.saving": "Сохранение…",
				"edit.save.fail": "Ошибка сохранения: ",
				"edit.save.changed": "Файл изменён на диске; откройте его заново.",
				"edit.save.ok": "Сохранено",
				"edit.confirm.discard": "Отменить изменения?",
				"edit.readonly": "Только чтение",
				"edit.too.large": "Нельзя редактировать: файл слишком большой или не читается целиком",
				"edit.preview.tip": "Предпросмотр / Изменение (P)",
				"tab.files": "Файлы",
				"tab.settings": "Настройки",
				"guide.title": "Файлы рабочей области",
				"guide.description": "Просматривайте дерево рабочей области, ищите по содержимому и вставляйте ссылки",
				"settings.title": "Настройки панели",
				"settings.general": "Общие",
				"settings.hideNoise": "Скрывать служебные папки",
				"settings.hideNoise.desc": ".git · node_modules · dist и др.",
				"settings.showSize": "Показывать размеры",
				"settings.refStyle": "Формат ссылки",
				"settings.refStyle.rel": "Относительный путь",
				"settings.refStyle.abs": "Абсолютный путь",
				"settings.peekLines": "Строк в предпросмотре",
				"settings.width": "Ширина панели",
				"settings.width.narrow": "Узкая",
				"settings.width.std": "Стандартная",
				"settings.width.wide": "Широкая",
				"settings.restore": "Сбросить настройки",
				"settings.note": "Настройки сохраняются в текущем профиле и не теряются после перезапуска.",
				"settings.nav": "Файлы рабочей области",
				"star.ask": "⭐ Поставьте Star, если помогло — автор будет рад",
				"star.cta": "★ Поставить Star",
				"drawer.tip": "Файлы",
				"drawer.open": "Открыть панель файлов",
				"drawer.label": "Файлы рабочей области",
				"shortcut.label": "Открыть панель файлов рабочей области",
				"row.menu": "Другие действия",
				"render.more": "Показать больше",
				"shortcut.noSession": "Нет доступной сессии",
				"command.files.label": "Открыть панель файлов рабочей области",
				"command.files.description": "Открывает проводник файлов рабочей области в правой боковой панели",
				"command.files.noSession": "Нет доступной сессии",
				"diff.toggle": "Дифф",
				"diff.show": "Показать сохранённые изменения",
				"diff.hide": "Скрыть дифф и вернуть содержимое файла",
				"diff.stat": "Добавлено строк: {added}; удалено строк: {deleted}",
				"diff.truncated": "Ещё {n} строк диффа не показаны"
			},
			pt: {
				"panel.title": "Arquivos do espaço de trabalho",
				"ws.current": "Diretório atual",
				"search.ph": "Pesquisar nomes de arquivo ou conteúdo…",
				"hint": "Clique / arraste para inserir; Shift ou ⌘ clique para selecionar vários",
				"empty.title": "Ainda não há um espaço de trabalho navegável. Escolha uma pasta de projeto para ver os arquivos.",
				"empty.add": "+ Escolher uma pasta como espaço de trabalho",
				"loading.ws": "Carregando espaços de trabalho…",
				"hit.name": "Correspondências de nome: {n}",
				"hit.content": "Correspondências de conteúdo: {n} linhas",
				"hit.content.load": "Pesquisando conteúdo…",
				"hit.none": "Nenhum nome ou conteúdo corresponde a \"{q}\"",
				"truncated": "Truncado: mostrando os primeiros {n}",
				"loading": "Carregando…",
				"load.fail": "Falha ao carregar: ",
				"read": "Lendo…",
				"read.fail": "Falha ao ler: ",
				"too.large": "Arquivo muito grande ({s}); apenas a referência pode ser inserida",
				"binary": "Arquivo binário; apenas a referência pode ser inserida",
				"btn.ref": "Inserir referência",
				"btn.content": "Inserir conteúdo",
				"btn.content.tip": "Inserir o conteúdo do arquivo no campo de entrada",
				"btn.content.no": "Muito grande ou binário — não é possível inserir",
				"sidebar.tooltip": "Arquivos do espaço de trabalho",
				"sidebar.label": "Arquivos",
				"refresh": "Atualizar",
				"close": "Fechar",
				"close.preview": "Fechar visualização",
				"row.tip": "clique ou arraste para o campo de entrada",
				"preview.tip": "Visualizar (P)",
				"row.menu.copy": "Copiar caminho",
				"row.jump": "Abrir nesta linha na barra lateral",
				"menu.insertRef": "Inserir referência de arquivo",
				"menu.insertContent": "Inserir conteúdo do arquivo",
				"menu.insertFail": "Falha ao inserir: campo de entrada indisponível",
				"menu.insertContentFail": "Falha ao inserir: arquivo muito grande ou ilegível",
				"path.copied": "Caminho copiado",
				"copy.fail": "Falha ao copiar: ",
				"preview.fail": "Não é possível visualizar: ",
				"preview.noSession": "Não é possível visualizar: nenhuma sessão ativa",
				"preview.unavailable": "Não é possível visualizar: barra lateral direita indisponível",
				"insert.tip": "Inserir referência",
				"drop.hint": "Solte para inserir a referência do arquivo no campo de entrada",
				"drop.hint.dir": "Solte para inserir a árvore de pastas",
				"add.ws": "Adicionar espaço de trabalho",
				"dir.tree.fail": "Falha na árvore de pastas: ",
				"sel.count": "{n} selecionados",
				"sel.insert": "Inserir",
				"sel.clear": "Limpar",
				"preview.page": "Página {n}",
				"preview.lines": "{n} linhas",
				"preview.prev": "Página anterior",
				"preview.next": "Próxima página",
				"edit": "Editar",
				"edit.save": "Salvar",
				"edit.discard": "Descartar",
				"edit.cancel": "Cancelar",
				"edit.dirty": "Modificado",
				"edit.saving": "Salvando…",
				"edit.save.fail": "Falha ao salvar: ",
				"edit.save.changed": "O arquivo mudou no disco; reabra-o e tente novamente.",
				"edit.save.ok": "Salvo",
				"edit.confirm.discard": "Descartar alterações?",
				"edit.readonly": "Somente leitura",
				"edit.too.large": "Não é possível editar: arquivo muito grande ou conteúdo completo indisponível",
				"edit.preview.tip": "Visualizar / Editar (P)",
				"tab.files": "Arquivos",
				"tab.settings": "Ajustes",
				"guide.title": "Arquivos do espaço de trabalho",
				"guide.description": "Navegue pela árvore, pesquise conteúdo e insira referências de arquivo",
				"settings.title": "Ajustes do painel",
				"settings.general": "Geral",
				"settings.hideNoise": "Ocultar pastas de ruído",
				"settings.hideNoise.desc": ".git · node_modules · dist etc.",
				"settings.showSize": "Mostrar tamanhos",
				"settings.refStyle": "Formato da referência",
				"settings.refStyle.rel": "Caminho relativo",
				"settings.refStyle.abs": "Caminho absoluto",
				"settings.peekLines": "Linhas da visualização",
				"settings.width": "Largura do painel",
				"settings.width.narrow": "Estreito",
				"settings.width.std": "Padrão",
				"settings.width.wide": "Largo",
				"settings.restore": "Restaurar padrões",
				"settings.note": "Os ajustes são salvos no perfil atual e permanecem após reiniciar.",
				"settings.nav": "Arquivos do espaço de trabalho",
				"star.ask": "⭐ Deixe uma Star se ajudou — alegra o dia do autor",
				"star.cta": "★ Dar uma Star",
				"drawer.tip": "Arquivos",
				"drawer.open": "Abrir painel de arquivos",
				"drawer.label": "Arquivos do espaço de trabalho",
				"shortcut.label": "Abrir o painel de arquivos do espaço de trabalho",
				"row.menu": "Mais ações",
				"render.more": "Mostrar mais",
				"shortcut.noSession": "Nenhuma sessão disponível",
				"command.files.label": "Abrir o painel de arquivos do espaço de trabalho",
				"command.files.description": "Abre o explorador de arquivos do espaço de trabalho na barra lateral direita",
				"command.files.noSession": "Nenhuma sessão disponível",
				"diff.toggle": "Diff",
				"diff.show": "Mostrar as alterações salvas",
				"diff.hide": "Ocultar o diff e voltar ao conteúdo do arquivo",
				"diff.stat": "{added} linhas adicionadas, {deleted} linhas removidas",
				"diff.truncated": "Mais {n} linhas de diff não exibidas"
			}
		};
		// src/client/index.tsx
		/**
		* dsh-workspace-explorer — Client 半区(原生包 v0.3)
		*
		* 交互对标 dsh-better-sidebar:面板顶部 Tab 栏(文件 / 设置)切换页面;
		* 设置页逐项开关/下拉实时生效;并注册 DSH 设置壳的 settings.section 页。
		* 数据通道全部走平台 Remote:读/列表/按名搜索/变化流用官方 `ctx.remote.workspaceFiles`,
		* 写入与内容搜索用本插件自己的 `ctx.remote.workspaceExplorer`(0.14 起不再有自建 HTTP 路由)。
		* 浏览器 bundle(src/client/index.tsx → lib/client.js,__ModuleLoader__ 格式)。
		*/
		const MARKER = "application/x-dsh-ws-file";
		/** 实时刷新最多同时监听的目录数(超出部分仍可手动刷新,避免一次开几十条流)。 */
		const MAX_DIR_WATCHES = 24;
		/** 单次渲染的最大行数;超出后由「显示更多」继续(避免上万节点一次性建 DOM)。 */
		const MAX_RENDER_ROWS = 800;
		/** 每次「显示更多」增加的行数。 */
		const RENDER_ROWS_STEP = 800;
		/** 真附件拖拽预读的字节上限;超过则退回 @引用(平台还有自己的上限)。 */
		const ATTACH_MAX_BYTES = 16777216;
		/** 恢复会话状态时最多补读的展开目录数(避免挂载瞬间的请求尖峰)。 */
		const MAX_RESTORE_DIRS = 50;
		/** 原生右侧栏 tab 的实现 id:必须是唯一值,同时是 body 注册的 key(用包名是官方惯例)。 */
		const TAB_ID = "@jiyr0119/dsh-workspace-explorer";
		/** tab 类型:页面类型(不认领资源地址),由 `ctx.sidebarRight.openTab(kind)` 打开。 */
		const TAB_KIND = "workspace-explorer";
		/** `/files` 客户端命令:斜杠名(平台菜单里的命令名)与插件命名空间内的命令 id。 */
		const FILES_COMMAND_NAME = "files";
		/** 命令 id 沿用插件命名(与快捷键 `workspace.explorer.open` 不同,不冲突)。 */
		const FILES_COMMAND_ID = "workspace.explorer.files";
		const C = (k) => panel_module_css_default[k] ?? k;
		const NS = "dsh-workspace-explorer";
		/** 插件根 Context:服务在 apply() 时可能尚未创建,故延迟解析。 */
		const root = { ctx: null };
		/** 按名取服务(0.1.5/0.2.0 通用),缺失或未就绪返回 null。 */
		const svc = (name) => {
			const ctx = root.ctx;
			if (ctx === null) return null;
			try {
				return ctx.get(name) ?? null;
			} catch {
				return null;
			}
		};
		/** 目录选择:0.2.0 走 uiWorkspace,0.1.5 走 workspaces.pickDirectory,均不可用时返回 null。 */
		const pickDirectory = async () => {
			try {
				const ui = svc("uiWorkspace");
				if (ui !== null) return await ui.pickDirectory();
				const ws = svc("workspaces");
				if (ws !== null && typeof ws.pickDirectory === "function") return await ws.pickDirectory();
				console.warn("[dsh-workspace-explorer] no directory picker service available");
			} catch (err) {
				console.warn("[dsh-workspace-explorer] pickDirectory failed", String(err?.message ?? err));
			}
			return null;
		};
		/** apply() 注入成功后保存,供 @ 触发源按 sessionId 兜底查 cwd。 */
		let sessionsList = null;
		/** 当前会话 id 读取器(uiSession.adapter.current 的 StandardSourceBinding.key)。 */
		let readCurrentSessionId = null;
		let sessionsEvents = null;
		/** sessions 服务就绪(或重新挂载)时通知面板重挂事件订阅。 */
		const sessionsReadyListeners = /* @__PURE__ */ new Set();
		const notifySessionsReady = () => {
			for (const fn of sessionsReadyListeners) fn();
		};
		const subscribeSessionsReady = (fn) => {
			sessionsReadyListeners.add(fn);
			return () => {
				sessionsReadyListeners.delete(fn);
			};
		};
		/**
		* 正在进行的「真附件」拖拽(0.15:图片/PDF 走 fileDrag 接管拖拽载荷)。
		*
		* `fileDrag` 的 `start()` 会清空 dataTransfer 并只留它自己的 token,因此本插件的
		* drop 桥不能再靠 MARKER 判断拖拽来源;这个模块级标记就是那根线。
		*/
		let activeAttachDrag = null;
		let sidebarRightSvc = null;
		/** 平台菜单服务(ctx.contextMenus):行内省略号按钮与键盘共用同一份贡献。 */
		let contextMenusSvc = null;
		/** 原生右侧栏 tab 是否已注册(DSH 0.2.2+):是则面板走 tab,浮层只作为旧版兜底。 */
		let nativeTabEnabled = false;
		/** openTab 失败过一次时强制走浮层(原生 tab 不可用的临时降级)。 */
		let overlayForced = false;
		const nativeTabListeners = /* @__PURE__ */ new Set();
		const setNativeTabEnabled = (v) => {
			if (nativeTabEnabled === v) return;
			nativeTabEnabled = v;
			nativeTabListeners.forEach((fn) => fn());
		};
		const subscribeNativeTab = (fn) => {
			nativeTabListeners.add(fn);
			return () => {
				nativeTabListeners.delete(fn);
			};
		};
		/** 面板是否走原生 tab(注册成功且没有被迫降级)。 */
		const useNativeTab = () => nativeTabEnabled && !overlayForced;
		/** 构造文件资源地址(镜像 DSH 的 fileAddressFor/sessionFileAddress 编码约定)。 */
		const FILE_ADDRESS_PREFIX = "dsh-resource://file/";
		const encodeSeg = (s) => encodeURIComponent(s).replace(/%3A/gi, ":");
		const fileAddressFor = (sessionId, path) => {
			const normalized = path.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "");
			return `${FILE_ADDRESS_PREFIX}session/${encodeSeg(sessionId)}/${normalized.split("/").map(encodeSeg).join("/")}`;
		};
		const FOLDER_D = "M1.5 2.5A1.5 1.5 0 0 1 3 1h3.2l1.6 2H13a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 13 13H3a1.5 1.5 0 0 1-1.5-1.5v-9z";
		const DOC_BODY = "M4.3 1.7h5.3l2.7 2.7v8.9a1 1 0 0 1-1 1H4.3a1 1 0 0 1-1-1V2.7a1 1 0 0 1 1-1z";
		const DOC_FOLD = "M9.6 1.7L12.3 4.4H9.6z";
		const GEAR_D = "M8 9.9a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8zM8 4.3V2.9M8 13.1v-1.4M4.3 8H2.9M13.1 8h-1.4M5.2 5.2L4.1 4.1M11.9 11.9l-1.1-1.1M5.2 10.8L4.1 11.9M11.9 4.1l-1.1 1.1";
		const GLYPHS = {
			code: "M6.4 6.1L4.9 8l1.5 1.9M9.6 6.1l1.5 1.9L9.6 9.9",
			image: "M3.6 12.4l2.7-2.7 1.8 1.8 1.5-1.5 2.8 2.4M5.4 6.4a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2z",
			markdown: "M5.1 11.2l1.9-2.9 1.9 2.9M5.1 8.4h3.8",
			config: "M3.2 5.6h3.6M9 5.6h3.8M3.2 10.4h3.6M9 10.4h3.8M7.4 3.8v3.6M7.4 8.6v3.6",
			css: "M6.2 4.4v7.2M9.8 4.4v7.2M4.9 6.9h6.2M4.9 9.1h6.2",
			shell: "M3.6 5.4l2.4 2.6L3.6 10.6M8.1 10.6h4.3",
			plain: ""
		};
		const FILE_META = {
			ts: ["#3178c6", "code"],
			tsx: ["#3178c6", "code"],
			mts: ["#3178c6", "code"],
			cts: ["#3178c6", "code"],
			js: ["#d4a72c", "code"],
			jsx: ["#d4a72c", "code"],
			mjs: ["#d4a72c", "code"],
			cjs: ["#d4a72c", "code"],
			py: ["#3572a5", "code"],
			pyi: ["#3572a5", "code"],
			rs: ["#e0a15e", "code"],
			go: ["#00add8", "code"],
			java: ["#b07219", "code"],
			rb: ["#cc342d", "code"],
			php: ["#777bb4", "code"],
			swift: ["#f05138", "code"],
			kt: ["#7f52ff", "code"],
			sh: ["#4c9a4a", "shell"],
			bash: ["#4c9a4a", "shell"],
			zsh: ["#4c9a4a", "shell"],
			json: ["#c9a227", "config"],
			yml: ["#5b7c99", "config"],
			yaml: ["#5b7c99", "config"],
			toml: ["#5b7c99", "config"],
			ini: ["#5b7c99", "config"],
			env: ["#5b7c99", "config"],
			cfg: ["#5b7c99", "config"],
			conf: ["#5b7c99", "config"],
			md: ["#4f8ac9", "markdown"],
			mdx: ["#4f8ac9", "markdown"],
			txt: ["#8a919c", "plain"],
			rst: ["#4f8ac9", "markdown"],
			css: ["#2965f1", "css"],
			scss: ["#c6538c", "css"],
			less: ["#1d70b8", "css"],
			html: ["#e34c26", "code"],
			htm: ["#e34c26", "code"],
			xml: ["#e34c26", "code"],
			svg: ["#5a67d8", "image"],
			png: ["#5a67d8", "image"],
			jpg: ["#5a67d8", "image"],
			jpeg: ["#5a67d8", "image"],
			gif: ["#5a67d8", "image"],
			webp: ["#5a67d8", "image"],
			ico: ["#5a67d8", "image"],
			avif: ["#5a67d8", "image"],
			sql: ["#c98a1b", "config"]
		};
		const DEFAULT_META = ["#8a919c", "plain"];
		const NOISE = [
			".git",
			"node_modules",
			"__pycache__",
			".venv",
			"venv",
			".pytest_cache",
			".ruff_cache",
			".mypy_cache",
			"dist",
			"build",
			".next",
			".nuxt",
			"coverage",
			".idea",
			"target"
		];
		const CFG_DEFAULTS = {
			hideNoise: true,
			showSize: true,
			refStyle: "relative",
			peekLines: 60,
			width: 384
		};
		const CFG_FIELDS = [
			"hideNoise",
			"showSize",
			"refStyle",
			"peekLines",
			"width"
		];
		/** 设置命名空间 = 组合补丁里的 entry id(cordis.patch.yml → workspace-explorer)。 */
		const SETTINGS_NS = "workspace-explorer";
		/** 备用命名空间:不同安装路径下 entry id 可能不同,按序探测。 */
		const SETTINGS_NS_CANDIDATES = [
			SETTINGS_NS,
			"dsh-workspace-explorer",
			"dsh-external/dsh-workspace-explorer",
			"@jiyr0119/dsh-workspace-explorer"
		];
		let cfg = { ...CFG_DEFAULTS };
		const cfgListeners = /* @__PURE__ */ new Set();
		const getCfg = () => cfg;
		const notifyCfg = () => {
			cfgListeners.forEach((fn) => fn(cfg));
		};
		/** 当前绑定的 settings 表单(configForms 就绪后由 apply() 接入;null = 纯内存模式)。 */
		let settingsForm = null;
		/** 表单未就绪期间累积的写入,就绪后 flush(避免丢失启动早期的用户改动)。 */
		let pendingWrites = null;
		/** 把 Host settings 快照校验为合法配置补丁(逐字段类型/范围过滤,非法字段忽略)。 */
		function sanitizeCfg(raw) {
			const out = {};
			if (raw === null || typeof raw !== "object") return out;
			const v = raw;
			if (typeof v.hideNoise === "boolean") out.hideNoise = v.hideNoise;
			if (typeof v.showSize === "boolean") out.showSize = v.showSize;
			if (v.refStyle === "relative" || v.refStyle === "absolute") out.refStyle = v.refStyle;
			if (typeof v.peekLines === "number" && Number.isFinite(v.peekLines)) out.peekLines = Math.min(500, Math.max(10, Math.floor(v.peekLines)));
			if (typeof v.width === "number" && Number.isFinite(v.width)) out.width = Math.min(640, Math.max(240, Math.floor(v.width)));
			return out;
		}
		/** 采纳外部(Host settings)值:仅应用与当前不同的字段并广播 + 同步 Host 路由;不回写 settings,避免回声循环。 */
		function adoptCfg(raw) {
			const patch = sanitizeCfg(raw);
			const changed = {};
			for (const key of CFG_FIELDS) {
				const value = patch[key];
				if (value !== void 0 && value !== cfg[key]) Object.assign(changed, { [key]: value });
			}
			if (Object.keys(changed).length === 0) return;
			cfg = {
				...cfg,
				...changed
			};
			notifyCfg();
		}
		/** 把补丁记入待写队列并尝试 flush(表单未就绪时仅入队)。 */
		function persistCfg(patch) {
			const pending = pendingWrites ?? {};
			for (const key of CFG_FIELDS) {
				const value = patch[key];
				if (value !== void 0) Object.assign(pending, { [key]: value });
			}
			pendingWrites = pending;
			flushPendingCfg();
		}
		/** 就绪时把待写队列逐字段写入 Host(相同值跳过);返回是否已派发写入(在途时调用方应跳过采纳,等 fold 回来)。 */
		function flushPendingCfg() {
			const form = settingsForm;
			const pending = pendingWrites;
			if (form === null || pending === null) return false;
			if (form.getSnapshot().status !== "ready") return false;
			pendingWrites = null;
			for (const key of CFG_FIELDS) {
				const value = pending[key];
				if (value === void 0) continue;
				if (form.getSnapshot().value?.[key] === value) continue;
				form.set(key, value).then((ok) => {
					if (!ok) console.warn("[dsh-workspace-explorer] settings write rejected:", key);
				}).catch((err) => {
					console.warn("[dsh-workspace-explorer] settings write failed:", key, String(err?.message ?? err));
				});
			}
			return true;
		}
		const setCfg = (patch) => {
			cfg = {
				...cfg,
				...patch
			};
			notifyCfg();
			persistCfg(patch);
		};
		const resetCfg = () => {
			cfg = { ...CFG_DEFAULTS };
			notifyCfg();
			persistCfg({ ...CFG_DEFAULTS });
		};
		const subscribeCfg = (fn) => {
			cfgListeners.add(fn);
			return () => {
				cfgListeners.delete(fn);
			};
		};
		function FolderSvg({ open }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				viewBox: "0 0 16 16",
				width: 16,
				height: 16,
				className: C("dshwe-ico dshwe-folder-svg"),
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: FOLDER_D,
					fill: open ? "#e8c47c" : "#dcb67a"
				})
			});
		}
		function FileSvg({ color, glyph }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				viewBox: "0 0 16 16",
				width: 16,
				height: 16,
				className: C("dshwe-ico"),
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: DOC_BODY,
						fill: color
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: DOC_FOLD,
						fill: "rgba(255,255,255,.92)"
					}),
					glyph !== "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: glyph,
						fill: "none",
						stroke: "#fff",
						strokeWidth: 1.5,
						strokeLinecap: "round",
						strokeLinejoin: "round"
					}) : null
				]
			});
		}
		function ChevronSvg({ open }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				viewBox: "0 0 16 16",
				width: 14,
				height: 14,
				className: C("dshwe-chev") + (open ? ` ${C("dshwe-chev-on")}` : ""),
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M6 4l4 4-4 4",
					fill: "none",
					stroke: "currentColor",
					strokeWidth: 1.5,
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function TabFolderSvg() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				viewBox: "0 0 16 16",
				width: 13,
				height: 13,
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: FOLDER_D,
					fill: "currentColor"
				})
			});
		}
		function GearSvg() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				viewBox: "0 0 16 16",
				width: 13,
				height: 13,
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: GEAR_D,
					fill: "none",
					stroke: "currentColor",
					strokeWidth: 1.3,
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		/** 「本轮改动」行尾的行数标记(二进制 / 过大 / +n −n)。 */
		function ChangeCounts(props) {
			const { change } = props;
			if (change.binary) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: C("dshwe-size"),
				children: tr("changes.binary")
			});
			if (change.oversized) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: C("dshwe-size"),
				children: tr("changes.oversized")
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: C("dshwe-changes-added"),
				children: tr("changes.added", { n: change.added })
			}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: C("dshwe-changes-deleted"),
				children: tr("changes.deleted", { n: change.deleted })
			})] });
		}
		/** 保存后的 unified diff 只读视图(上下文 / + / - 行;行数已由算法截断)。 */
		function DiffLines({ review, onMore }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: C("dshwe-diff"),
				role: "group",
				"aria-label": tr("diff.toggle"),
				children: [review.lines.map((line, index) => line.kind === "@" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: C("dshwe-diff-hunk"),
					children: line.text
				}, index) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: C("dshwe-diff-line") + (line.kind === "+" ? ` ${C("dshwe-diff-add")}` : line.kind === "-" ? ` ${C("dshwe-diff-del")}` : ""),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: C("dshwe-diff-mark"),
						"aria-hidden": "true",
						children: line.kind
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: C("dshwe-diff-text"),
						children: line.text
					})]
				}, index)), review.truncated ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: C("dshwe-diff-note"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tr("diff.truncated", { n: review.omitted }) }), onMore === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: C("dshwe-prevbtn"),
						onClick: onMore,
						children: tr("render.more")
					})]
				}) : null]
			});
		}
		function iconFor(entry, open) {
			if (entry.type === "directory") return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(FolderSvg, { open });
			const meta = FILE_META[extOf(entry.name)] ?? DEFAULT_META;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(FileSvg, {
				color: meta[0],
				glyph: GLYPHS[meta[1]] ?? ""
			});
		}
		const openListeners = /* @__PURE__ */ new Set();
		let open = false;
		const getOpen = () => open;
		const setOpen = (v) => {
			open = v;
			openListeners.forEach((fn) => fn(open));
		};
		const subscribeOpen = (fn) => {
			openListeners.add(fn);
			return () => {
				openListeners.delete(fn);
			};
		};
		const toggleDrawer = () => {
			setOpen(!getOpen());
		};
		const closeDrawer = () => {
			setOpen(false);
		};
		/**
		* 右侧栏是否有可作用的会话面(快捷键 `workspace.explorer.open` 与 `/files`
		* 共用同一判据):原生 tab 形态下问平台 `sidebarRight.commandTarget`;
		* 旧版 DSH / 未注册原生 tab 时没有这个约束(入口退回浮层,始终可用)。
		* @param element - 命令输入目标(快捷键传入事件元素;斜杠命令传 null = 当前屏会话)。
		*/
		const hasSidebarSessionSurface = (element = null) => {
			if (!useNativeTab() || typeof sidebarRightSvc?.commandTarget !== "function") return true;
			try {
				return sidebarRightSvc.commandTarget(element) !== void 0;
			} catch {
				return false;
			}
		};
		/**
		* 在指定会话的 composer 上显示一条本地化提示(平台 `SessionInput.notify`)。
		* 会话已关闭 / conversation 服务缺失时静默跳过,命令本身不因此抛错。
		*/
		const notifyCommandUnavailable = (sessionId, text) => {
			try {
				const sessions = svc("sessions");
				const conversation = svc("conversation");
				const actx = sessions?.scope(sessionId);
				if (actx === void 0 || conversation === null) return;
				conversation.input.for(actx)?.notify("error", text);
			} catch {}
		};
		/**
		* 入口:原生 tab 可用时打开右侧栏的「工作区文件」tab(获得停靠/浮出/全屏/分栏),
		* 旧版 DSH 没有该能力时退回浮层面板。
		*/
		const openPanel = () => {
			if (useNativeTab() && typeof sidebarRightSvc?.openTab === "function") try {
				sidebarRightSvc.openTab(TAB_KIND);
				return;
			} catch (err) {
				console.warn("[dsh-workspace-explorer] openTab failed, using the overlay:", String(err?.message ?? err));
				if (!overlayForced) {
					overlayForced = true;
					nativeTabListeners.forEach((fn) => fn());
				}
			}
			toggleDrawer();
		};
		const measurePopup = () => {
			const vh = window.innerHeight;
			const header = document.querySelector("[data-slot=\"conversation.session.header\"]");
			const composer = document.querySelector("[data-composer-card]");
			const top = header ? Math.round(header.getBoundingClientRect().bottom) + 8 : 48;
			const bottomLimit = composer ? Math.round(composer.getBoundingClientRect().top) - 8 : vh - 48;
			return {
				top,
				height: Math.max(200, bottomLimit - top)
			};
		};
		let bridge = null;
		const setBridge = (b) => {
			bridge = b;
		};
		const getBridge = () => bridge;
		/** 当前工作区根目录(Panel 打开/切换时同步;也可由 apply() 通过 sessions 服务自动推导) */
		let activeWorkspaceRoot = null;
		const rootListeners = /* @__PURE__ */ new Set();
		const setActiveRoot = (r) => {
			if (r !== activeWorkspaceRoot) {
				activeWorkspaceRoot = r;
				rootListeners.forEach((fn) => fn(r));
				lexiconPaths = [];
			}
		};
		/** 从 sessions 服务自动推导工作区根目录(面板未打开时的 fallback) */
		let sessionsCwdRoot = null;
		/** 当前会话的 cwd(用于 @ 引用格式化:判断是否可用相对路径;面板挂载时作为初始根目录) */
		let activeCwd = null;
		const cwdListeners = /* @__PURE__ */ new Set();
		const setActiveCwd = (c) => {
			if (c === activeCwd) return;
			activeCwd = c;
			cwdListeners.forEach((fn) => fn(c));
		};
		const subscribeCwd = (fn) => {
			cwdListeners.add(fn);
			return () => {
				cwdListeners.delete(fn);
			};
		};
		function getEffectiveRoot() {
			return activeWorkspaceRoot ?? sessionsCwdRoot;
		}
		/**
		* 平台工作区文件面是否可用于该根目录。
		*
		* 只有「面板根 === 当前会话工作区」时才走官方 Remote:`list`/`search` 以会话
		* 工作区为界;返回 null 表示该根目录没有可用的平台面。
		*/
		function platformScope(root, explicitSessionId, explicitCwd) {
			if (root === null || workspaceFilesFace() === null) return null;
			const sessionId = explicitSessionId ?? readCurrentSessionId?.();
			if (sessionId === void 0 || sessionId === null) return null;
			const cwd = explicitCwd === void 0 ? activeCwd : explicitCwd;
			if (cwd === null) return null;
			if (normalizeRoot(root) !== normalizeRoot(cwd)) return null;
			return {
				sessionId,
				root
			};
		}
		/**
		* @ 补全/高亮的路径缓存:由平台按名搜索的结果填充(0.14 起不再爬整棵树)。
		* 只用于「最近看到过的路径」这一 UX 细节,不参与任何数据读取。
		*/
		let lexiconPaths = [];
		let lexiconRoot = null;
		/** 记录一批平台搜索命中的路径(去重、限量),供 @ 高亮装饰使用。 */
		function rememberLexiconPaths(root, paths) {
			if (lexiconRoot !== root) {
				lexiconRoot = root;
				lexiconPaths = [];
			}
			const seen = new Set(lexiconPaths);
			for (const path of paths) {
				if (lexiconPaths.length >= 500) break;
				if (seen.has(path)) continue;
				seen.add(path);
				lexiconPaths.push(path);
			}
		}
		/**
		* 目标路径 → `@引用` 文本。
		*
		* 统一走 `mention.ts` 的规范格式(0.15 项 2):相对/绝对按设置挑选,含空白
		* 的路径写成 `@"path"`——平台 `user-text-rules` 只认这种 token,发送后的引用
		* 才会渲染成可点击的文件卡片。
		*/
		function refTextFor(path, kind) {
			return mentionFor({
				root: getEffectiveRoot(),
				cwd: activeCwd,
				refStyle: cfg.refStyle
			}, {
				path,
				kind
			});
		}
		/**
		* 右键菜单里的「插入内容」:读整个文件(平台面,预算内必须证明是全文)。
		*/
		async function readWholeForMenu(sessionId, path, maxBytes) {
			if (workspaceFilesFace() === null) throw new Error("no-remote");
			const result = await remoteWholeText(sessionId, path, maxBytes);
			if (!result.ok) throw new Error(result.error);
			return result.text;
		}
		function HeaderAction() {
			const [on, setOn] = (0, react.useState)(getOpen());
			const [native, setNative] = (0, react.useState)(useNativeTab());
			(0, react.useEffect)(() => subscribeOpen(setOn), []);
			(0, react.useEffect)(() => subscribeNativeTab(() => setNative(useNativeTab())), []);
			const active = !native && on;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
				type: "button",
				className: C("dshwe-hicon") + (active ? ` ${C("dshwe-hicon-on")}` : ""),
				onClick: openPanel,
				title: tr("drawer.tip"),
				"aria-label": tr("drawer.open"),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tr("drawer.label") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
					viewBox: "0 0 16 16",
					width: 13,
					height: 13,
					"aria-hidden": "true",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: FOLDER_D,
						fill: "currentColor"
					})
				})]
			});
		}
		function DockBridge(props) {
			const input = props.useInput ? props.useInput((s) => s) : void 0;
			const actions = props.inputActions;
			const draftRef = (0, react.useRef)(input?.draft ?? "");
			draftRef.current = input?.draft ?? "";
			(0, react.useEffect)(() => {
				if (!actions) return;
				setBridge({ insert(text) {
					const draft = draftRef.current;
					const sep = draft === "" || draft.endsWith("\n") ? "" : "\n";
					actions.setDraft(draft + sep + text);
				} });
			}, [actions]);
			return null;
		}
		function SwitchRow(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: C("dshwe-setrow"),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: C("dshwe-setinfo"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-setlabel"),
						children: props.label
					}), props.caption ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-setcap"),
						children: props.caption
					}) : null]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					role: "switch",
					"aria-checked": props.checked,
					className: C("dshwe-switch"),
					onClick: () => props.onChange(!props.checked),
					"aria-label": props.label
				})]
			});
		}
		function SelectRow(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: C("dshwe-setrow"),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: C("dshwe-setinfo"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-setlabel"),
						children: props.label
					}), props.caption ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-setcap"),
						children: props.caption
					}) : null]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
					className: C("dshwe-setselect"),
					value: props.value,
					onChange: (e) => props.onChange(e.target.value),
					children: props.options.map((o) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
						value: o.value,
						children: o.label
					}, o.value))
				})]
			});
		}
		function SettingsView() {
			const [c, setC] = (0, react.useState)(getCfg());
			(0, react.useEffect)(() => subscribeCfg(setC), []);
			const widthOpts = [
				{
					value: "320",
					label: `${tr("settings.width.narrow")} · 320`
				},
				{
					value: "384",
					label: `${tr("settings.width.std")} · 384`
				},
				{
					value: "480",
					label: `${tr("settings.width.wide")} · 480`
				}
			];
			const refOpts = [{
				value: "relative",
				label: tr("settings.refStyle.rel")
			}, {
				value: "absolute",
				label: tr("settings.refStyle.abs")
			}];
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: C("dshwe-set"),
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-star-section"),
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: C("dshwe-star-row"),
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: C("dshwe-star-info"),
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: C("dshwe-star-label"),
									children: tr("star.ask")
								})
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("a", {
								className: C("dshwe-star-link"),
								href: "https://github.com/Jiyr0119/dsh-workspace-explorer",
								target: "_blank",
								rel: "noreferrer",
								children: tr("star.cta")
							})]
						})
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-setsec"),
						children: tr("settings.general")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(SwitchRow, {
						label: tr("settings.hideNoise"),
						caption: tr("settings.hideNoise.desc"),
						checked: c.hideNoise,
						onChange: (v) => setCfg({ hideNoise: v })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(SwitchRow, {
						label: tr("settings.showSize"),
						checked: c.showSize,
						onChange: (v) => setCfg({ showSize: v })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(SelectRow, {
						label: tr("settings.refStyle"),
						value: c.refStyle,
						options: refOpts,
						onChange: (v) => setCfg({ refStyle: v })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(SelectRow, {
						label: tr("settings.peekLines"),
						value: String(c.peekLines),
						options: [
							{
								value: "30",
								label: "30"
							},
							{
								value: "60",
								label: "60"
							},
							{
								value: "120",
								label: "120"
							}
						],
						onChange: (v) => setCfg({ peekLines: Number(v) })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(SelectRow, {
						label: tr("settings.width"),
						value: String(c.width),
						options: widthOpts,
						onChange: (v) => setCfg({ width: Number(v) })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-setfoot"),
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: C("dshwe-prevbtn"),
							onClick: resetCfg,
							children: tr("settings.restore")
						})
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-setnote"),
						children: tr("settings.note")
					})
				]
			});
		}
		function Panel(props) {
			const variant = props.variant ?? "popup";
			const sessionId = props.sessionId ?? readCurrentSessionId?.();
			const menuBindings = props.useContextMenu?.();
			const wsState = props.useWorkspaces((s) => s);
			const sessionCwd = props.useSessions((s) => s.byId?.[sessionId]?.cwd ?? null);
			const workspaces = wsState.items ?? [];
			const [cwd, setCwd] = (0, react.useState)(activeCwd ?? void 0);
			(0, react.useEffect)(() => subscribeCwd((c) => setCwd(c ?? void 0)), []);
			const effectiveCwd = sessionCwd ?? cwd ?? null;
			const persistedRef = (0, react.useRef)(void 0);
			if (persistedRef.current === void 0) persistedRef.current = loadPanelState(sessionId);
			const persisted = persistedRef.current ?? null;
			const [root, setRoot] = (0, react.useState)(persisted?.root ?? null);
			const [dirs, setDirs] = (0, react.useState)({});
			const [expanded, setExpanded] = (0, react.useState)(() => {
				const initial = {};
				for (const rel of persisted?.expanded ?? []) initial[rel] = true;
				return initial;
			});
			const [filter, setFilter] = (0, react.useState)(persisted?.filter ?? "");
			const [preview, setPreview] = (0, react.useState)(null);
			const [selected, setSelected] = (0, react.useState)(/* @__PURE__ */ new Set());
			const [selAnchor, setSelAnchor] = (0, react.useState)(null);
			const [tab, setTab] = (0, react.useState)(persisted?.tab ?? "files");
			const [focusedKey, setFocusedKey] = (0, react.useState)(null);
			const [renderCap, setRenderCap] = (0, react.useState)(MAX_RENDER_ROWS);
			const treeRef = (0, react.useRef)(null);
			const [c, setC] = (0, react.useState)(getCfg());
			(0, react.useEffect)(() => subscribeCfg(setC), []);
			const [flash, setFlash] = (0, react.useState)("");
			const flashTimer = (0, react.useRef)(null);
			const showFlash = (msg) => {
				setFlash(msg);
				if (flashTimer.current !== null) clearTimeout(flashTimer.current);
				flashTimer.current = setTimeout(() => setFlash(""), 2e3);
			};
			(0, react.useEffect)(() => () => {
				if (flashTimer.current !== null) clearTimeout(flashTimer.current);
			}, []);
			/**
			* 在右侧栏原生预览中打开文件;`line` 给定时按平台的 `{ params: { line } }`
			* 约定跳到该行(内容搜索命中行使用)。
			*/
			const openInSidebarAt = (entry, line) => {
				const target = sessionId ?? readCurrentSessionId?.();
				if (target === void 0) {
					showFlash(tr("preview.noSession"));
					return;
				}
				if (sidebarRightSvc === null) {
					showFlash(tr("preview.unavailable"));
					return;
				}
				try {
					sidebarRightSvc.openResource(fileAddressFor(target, entry.path), line === void 0 ? void 0 : { params: { line } });
				} catch (err) {
					showFlash(tr("preview.fail") + String(err?.message ?? err));
				}
			};
			const recentItem = workspaces.find((w) => w.workspaceId === wsState.recentWorkspaceId);
			const firstItem = workspaces[0];
			(0, react.useEffect)(() => {
				if (root !== null) return;
				const cand = cwd ?? recentItem?.path ?? firstItem?.path;
				if (cand) setRoot(cand);
			}, [
				root,
				cwd,
				wsState.state,
				recentItem,
				firstItem
			]);
			const knownRoots = /* @__PURE__ */ new Set();
			if (cwd) knownRoots.add(cwd);
			for (const w of workspaces) knownRoots.add(w.path);
			(0, react.useEffect)(() => {
				if (root === null || knownRoots.has(root)) return;
				setRoot(cwd ?? workspaces[0]?.path ?? null);
			}, [
				root,
				cwd,
				wsState.items
			]);
			const loadDir = (0, react.useCallback)(async (r, rel, signal) => {
				setDirs((d) => ({
					...d,
					[rel]: {
						loading: true,
						error: null,
						entries: d[rel]?.entries ?? [],
						truncated: false
					}
				}));
				const scope = platformScope(r, sessionId, effectiveCwd);
				if (scope === null) {
					setDirs((d) => ({
						...d,
						[rel]: {
							loading: false,
							error: "no-remote",
							entries: [],
							truncated: false
						}
					}));
					return;
				}
				const remote = await remoteList(scope.sessionId, r, rel, signal, c.hideNoise ? NOISE : []);
				if (signal?.aborted === true) return;
				if (remote.ok) {
					setDirs((d) => ({
						...d,
						[rel]: {
							loading: false,
							error: null,
							entries: remote.entries,
							truncated: remote.truncated
						}
					}));
					return;
				}
				setDirs((d) => ({
					...d,
					[rel]: {
						loading: false,
						error: remote.error,
						entries: [],
						truncated: false
					}
				}));
			}, [
				sessionId,
				effectiveCwd,
				c.hideNoise
			]);
			const restoredRef = (0, react.useRef)(false);
			(0, react.useEffect)(() => {
				if (root === null) return;
				const restoring = !restoredRef.current && persisted !== null && persisted.root !== null && normalizeRoot(persisted.root) === normalizeRoot(root);
				restoredRef.current = true;
				setDirs({});
				setFocusedKey(null);
				setRenderCap(MAX_RENDER_ROWS);
				if (!restoring) setExpanded({});
				setPreview(null);
				setSelected(/* @__PURE__ */ new Set());
				setSelAnchor(null);
				loadDir(root, "");
				if (restoring) {
					const restore = Object.keys(expanded);
					if (restore.length > MAX_RESTORE_DIRS) console.info(`[dsh-workspace-explorer] restoring ${MAX_RESTORE_DIRS} of ${restore.length} expanded dirs`);
					const restored = restore.slice(0, MAX_RESTORE_DIRS);
					if (restored.length !== restore.length) setExpanded(Object.fromEntries(restored.map((rel) => [rel, true])));
					for (const rel of restored) loadDir(root, rel);
				}
				setActiveRoot(root);
				return () => setActiveRoot(null);
			}, [root, loadDir]);
			(0, react.useEffect)(() => {
				const snapshot = {
					root,
					expanded: Object.keys(expanded),
					filter,
					tab
				};
				const timer = setTimeout(() => {
					savePanelState(sessionId, snapshot);
				}, 250);
				return () => {
					clearTimeout(timer);
					savePanelState(sessionId, snapshot);
				};
			}, [
				root,
				expanded,
				filter,
				tab,
				sessionId
			]);
			(0, react.useEffect)(() => {
				if (root === null) return;
				loadDir(root, "");
				Object.keys(expanded).forEach((rel) => {
					if (rel !== "") loadDir(root, rel);
				});
				lexiconPaths = [];
			}, [c.hideNoise]);
			const toggle = (rel) => {
				const willExpand = !expanded[rel];
				setExpanded((e) => {
					const n = { ...e };
					if (willExpand) n[rel] = true;
					else delete n[rel];
					return n;
				});
				if (willExpand && root) loadDir(root, rel);
			};
			const refresh = () => {
				if (root === null) return;
				loadDir(root, "");
				Object.keys(expanded).forEach((rel) => {
					if (rel !== "") loadDir(root, rel);
				});
			};
			const [changes, setChanges] = (0, react.useState)(null);
			const [changesOpen, setChangesOpen] = (0, react.useState)(true);
			(0, react.useEffect)(() => {
				let source;
				let offSource = null;
				const read = () => {
					const announcement = source === void 0 ? null : latestChangesAnnouncement(source.getSnapshot().entries ?? []);
					setChanges((prev) => {
						if (announcement === null) return prev === null ? prev : null;
						if (prev !== null && prev.seq === announcement.seq) return prev;
						return {
							seq: announcement.seq,
							turn: announcement.turn,
							summary: null
						};
					});
				};
				const attach = () => {
					const next = sessionId === void 0 ? void 0 : sessionsEvents?.binding?.(sessionId)?.eventSource;
					if (next === source) {
						read();
						return;
					}
					offSource?.();
					offSource = null;
					source = next;
					if (source === void 0) {
						setChanges(null);
						return;
					}
					read();
					offSource = source.subscribe(read);
				};
				attach();
				const offReady = subscribeSessionsReady(attach);
				const offList = sessionsList?.subscribe(attach) ?? (() => {});
				return () => {
					offReady();
					offList();
					offSource?.();
				};
			}, [sessionId]);
			(0, react.useEffect)(() => {
				if (changes === null || sessionId === void 0) return;
				const seq = changes.seq;
				const ctl = new AbortController();
				remoteChangesSummary({
					sessionId,
					seq
				}, ctl.signal).then((result) => {
					if (ctl.signal.aborted) return;
					setChanges((prev) => prev === null || prev.seq !== seq ? prev : {
						...prev,
						summary: result.ok ? result.summary : null
					});
				});
				return () => ctl.abort();
			}, [changes?.seq, sessionId]);
			const changeRows = changedRows(changes?.summary ?? null, root);
			const expandedKey = Object.keys(expanded).sort().join("|");
			const dirWatchers = (0, react.useRef)(/* @__PURE__ */ new Map());
			(0, react.useEffect)(() => {
				const watchers = dirWatchers.current;
				const stop = (abs) => {
					const watcher = watchers.get(abs);
					if (watcher === void 0) return;
					watcher.ctl.abort();
					if (watcher.timer !== null) clearTimeout(watcher.timer);
					watchers.delete(abs);
				};
				const scope = platformScope(root, sessionId, effectiveCwd);
				if (scope === null) {
					for (const abs of [...watchers.keys()]) stop(abs);
					return;
				}
				const base = normalizeRoot(root ?? "");
				if (base === "") return;
				const wanted = ["", ...Object.keys(expanded).sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b)).slice(0, MAX_DIR_WATCHES)].map((rel) => rel === "" ? base : `${base}/${rel}`);
				for (const [abs, watcher] of [...watchers]) if (!wanted.includes(abs) || watcher.sessionId !== scope.sessionId) stop(abs);
				for (const abs of wanted) {
					if (watchers.has(abs)) continue;
					const ctl = new AbortController();
					const record = {
						sessionId: scope.sessionId,
						ctl,
						timer: null
					};
					watchers.set(abs, record);
					const rel = abs === base ? "" : abs.slice(base.length + 1);
					(async () => {
						for await (const frame of remoteWatch(scope.sessionId, abs, ctl.signal)) {
							if (ctl.signal.aborted) return;
							if (frame !== "change") continue;
							if (record.timer !== null) clearTimeout(record.timer);
							record.timer = setTimeout(() => {
								record.timer = null;
								if (!ctl.signal.aborted && root !== null) loadDir(root, rel, ctl.signal);
							}, 180);
						}
					})();
				}
			}, [
				root,
				expandedKey,
				loadDir
			]);
			(0, react.useEffect)(() => () => {
				for (const watcher of dirWatchers.current.values()) {
					watcher.ctl.abort();
					if (watcher.timer !== null) clearTimeout(watcher.timer);
				}
				dirWatchers.current.clear();
			}, []);
			/** 引用格式化的上下文:根目录 / 当前 Session cwd / 引用风格(0.15 项 2)。 */
			const mentionContext = () => ({
				root,
				cwd: effectiveCwd,
				refStyle: c.refStyle
			});
			/** 生成规范 `@引用` 文本(目录带 / 后缀;含空白路径自动加引号)。 */
			const refAt = (entry) => mentionFor(mentionContext(), {
				path: entry.path,
				rel: entry.rel,
				kind: entry.type
			});
			const insertMarker = (entry) => {
				getBridge()?.insert(refAt(entry));
			};
			const loadPreviewPage = (0, react.useCallback)(async (entry, page, keepMode = false) => {
				const offset = page * c.peekLines;
				setPreview((prev) => ({
					entry,
					loading: true,
					data: null,
					error: null,
					page,
					mode: keepMode && prev?.entry.rel === entry.rel ? prev.mode : "preview",
					editContent: keepMode && prev?.entry.rel === entry.rel ? prev.editContent : "",
					baseContent: keepMode && prev?.entry.rel === entry.rel ? prev.baseContent : null,
					dirty: keepMode && prev?.entry.rel === entry.rel ? prev.dirty : false,
					saving: false,
					saveError: null,
					review: keepMode && prev?.entry.rel === entry.rel ? prev.review : null,
					reviewSource: keepMode && prev?.entry.rel === entry.rel ? prev.reviewSource : null,
					diffLimit: keepMode && prev?.entry.rel === entry.rel ? prev.diffLimit : 200,
					showDiff: keepMode && prev?.entry.rel === entry.rel ? prev.showDiff : false
				}));
				let res = null;
				let failure = null;
				const scope = platformScope(root, sessionId, effectiveCwd);
				if (scope === null) failure = {
					ok: false,
					code: "no-remote",
					error: "no-remote"
				};
				else {
					const remote = await remotePage(scope.sessionId, entry.path, offset, c.peekLines);
					if (remote.ok) res = {
						ok: true,
						binary: false,
						size: remote.size ?? void 0,
						lineCount: remote.lineCount,
						startLine: remote.startLine,
						content: remote.content,
						hasMore: remote.hasMore
					};
					else if (isNotTextCode(remote.code)) res = {
						ok: true,
						binary: true,
						size: void 0,
						lineCount: null,
						startLine: offset,
						content: "",
						hasMore: false
					};
					else failure = remote;
				}
				if (res !== null) {
					const page0 = res;
					setPreview((prev) => ({
						entry,
						loading: false,
						data: page0,
						error: null,
						page,
						mode: prev?.entry.rel === entry.rel ? prev.mode : "preview",
						editContent: prev?.entry.rel === entry.rel ? prev.editContent : "",
						baseContent: prev?.entry.rel === entry.rel ? prev.baseContent : null,
						dirty: prev?.entry.rel === entry.rel ? prev.dirty : false,
						saving: false,
						saveError: null,
						review: prev?.entry.rel === entry.rel ? prev.review : null,
						reviewSource: prev?.entry.rel === entry.rel ? prev.reviewSource : null,
						diffLimit: prev?.entry.rel === entry.rel ? prev.diffLimit : 200,
						showDiff: prev?.entry.rel === entry.rel ? prev.showDiff : false
					}));
					return;
				}
				const message = failure === null ? "unknown" : failure.error;
				setPreview((prev) => ({
					entry,
					loading: false,
					data: null,
					error: message,
					page,
					mode: prev?.entry.rel === entry.rel ? prev.mode : "preview",
					editContent: prev?.entry.rel === entry.rel ? prev.editContent : "",
					baseContent: prev?.entry.rel === entry.rel ? prev.baseContent : null,
					dirty: prev?.entry.rel === entry.rel ? prev.dirty : false,
					saving: false,
					saveError: null,
					review: prev?.entry.rel === entry.rel ? prev.review : null,
					reviewSource: prev?.entry.rel === entry.rel ? prev.reviewSource : null,
					diffLimit: prev?.entry.rel === entry.rel ? prev.diffLimit : 200,
					showDiff: prev?.entry.rel === entry.rel ? prev.showDiff : false
				}));
			}, [
				root,
				c.peekLines,
				sessionId,
				effectiveCwd
			]);
			/**
			* 读整文件文本(「插入内容」与编辑模式共用),受 `maxBytes` 预算约束。
			* 平台面按页累积;超预算/非文本/取消一律返回 null,绝不拿一页当全文。
			*/
			const readWholeText = (0, react.useCallback)(async (entry, maxBytes) => {
				const scope = platformScope(root, sessionId, effectiveCwd);
				if (scope === null) return null;
				const remote = await remoteWholeText(scope.sessionId, entry.path, maxBytes);
				return remote.ok ? remote.text : null;
			}, [
				root,
				sessionId,
				effectiveCwd
			]);
			const openPreview = (entry) => {
				loadPreviewPage(entry, 0);
			};
			const previewPrev = () => {
				if (preview && preview.page > 0 && !preview.loading) loadPreviewPage(preview.entry, preview.page - 1);
			};
			const previewNext = () => {
				if (preview && preview.data?.hasMore && !preview.loading) loadPreviewPage(preview.entry, preview.page + 1);
			};
			(0, react.useEffect)(() => {
				const scope = platformScope(root);
				const entry = preview?.entry ?? null;
				const page = preview?.page ?? 0;
				const editing = preview?.mode === "edit" && preview.dirty === true;
				if (scope === null || entry === null || editing) return;
				const ctl = new AbortController();
				let timer = null;
				(async () => {
					for await (const frame of remoteWatch(scope.sessionId, entry.path, ctl.signal)) {
						if (ctl.signal.aborted) return;
						if (frame !== "change") continue;
						if (timer !== null) clearTimeout(timer);
						timer = setTimeout(() => {
							timer = null;
							if (!ctl.signal.aborted) loadPreviewPage(entry, page, true);
						}, 300);
					}
				})();
				return () => {
					ctl.abort();
					if (timer !== null) clearTimeout(timer);
				};
			}, [
				root,
				preview?.entry.path,
				preview?.page,
				preview?.mode,
				preview?.dirty,
				loadPreviewPage
			]);
			const insertContent = async () => {
				if (!preview || preview.loading || preview.error || !preview.data || root === null) return;
				const d = preview.data;
				if (d.binary || (d.size ?? 0) > 32768) return;
				const content = await readWholeText(preview.entry, 32768);
				if (content === null) return;
				const b = getBridge();
				if (b) b.insert(content);
			};
			const enterEditMode = async () => {
				if (!preview || preview.loading || preview.error || !preview.data || root === null) return;
				const d = preview.data;
				let fullContent = d.content ?? "";
				if (d.binary || (d.size ?? 0) > 4194304) return;
				if (d.lineCount != null && d.lineCount > c.peekLines || d.lineCount == null && d.hasMore === true) {
					const whole = await readWholeText(preview.entry, 4194304);
					if (whole === null) {
						showFlash(tr("edit.too.large"));
						return;
					}
					fullContent = whole;
				}
				setPreview((prev) => prev ? {
					...prev,
					mode: "edit",
					editContent: fullContent,
					baseContent: fullContent,
					dirty: false,
					saveError: null,
					review: null,
					reviewSource: null,
					diffLimit: 200,
					showDiff: false
				} : prev);
			};
			const updateEditContent = (content) => {
				setPreview((prev) => prev ? {
					...prev,
					editContent: content,
					dirty: true
				} : prev);
			};
			const saveFile = async () => {
				if (!preview || !root || preview.mode !== "edit") return;
				setPreview((prev) => prev ? {
					...prev,
					saving: true,
					saveError: null
				} : prev);
				try {
					const res = await remoteWrite({
						root,
						rel: preview.entry.rel,
						content: preview.editContent,
						...preview.entry.size === null ? {} : { expectedSize: preview.entry.size },
						...sessionId === null || sessionId === void 0 ? {} : { sessionId }
					});
					if (!res.ok) {
						if (res.code === "workspace-explorer/file-changed") setPreview((prev) => prev ? {
							...prev,
							saving: false,
							saveError: tr("edit.save.fail") + tr("edit.save.changed")
						} : prev);
						else setPreview((prev) => prev ? {
							...prev,
							saving: false,
							saveError: tr("edit.save.fail") + res.error
						} : prev);
						return;
					}
					const saved = preview.editContent;
					const review = unifiedDiff(preview.baseContent, saved);
					const stat = formatChangeStat(review);
					setPreview((prev) => prev ? {
						...prev,
						saving: false,
						saveError: null,
						dirty: false,
						mode: "preview",
						entry: {
							...prev.entry,
							size: res.size
						},
						baseContent: null,
						review,
						reviewSource: {
							before: preview.baseContent,
							after: saved
						},
						diffLimit: 200,
						showDiff: stat !== ""
					} : prev);
					showFlash(stat === "" ? tr("edit.save.ok") : `${tr("edit.save.ok")} ${stat}`);
					if (root) loadDir(root, "");
				} catch (err) {
					setPreview((prev) => prev ? {
						...prev,
						saving: false,
						saveError: tr("edit.save.fail") + String(err?.message ?? err)
					} : prev);
				}
			};
			const discardEdit = () => {
				if (preview?.dirty && !window.confirm(tr("edit.confirm.discard"))) return;
				setPreview((prev) => prev ? {
					...prev,
					mode: "preview",
					editContent: "",
					baseContent: null,
					dirty: false,
					saveError: null,
					review: null,
					reviewSource: null,
					diffLimit: 200,
					showDiff: false
				} : prev);
			};
			const cancelEdit = () => {
				setPreview((prev) => prev ? {
					...prev,
					mode: "preview",
					editContent: "",
					baseContent: null,
					dirty: false,
					saveError: null,
					review: null,
					reviewSource: null,
					diffLimit: 200,
					showDiff: false
				} : prev);
			};
			/**
			* diff 被渲染上限截断时展开下一段(每次 +DIFF_MAX_LINES 行)。
			* 用保存时留存的源文本重算,保证与首次渲染同源同算法。
			*/
			const showMoreDiff = () => {
				setPreview((prev) => {
					if (prev === null || prev.reviewSource === null) return prev;
					const diffLimit = prev.diffLimit + 200;
					return {
						...prev,
						diffLimit,
						review: unifiedDiff(prev.reviewSource.before, prev.reviewSource.after, { maxLines: diffLimit })
					};
				});
			};
			const attachDrag = (0, react.useRef)(null);
			const releaseAttachDrag = () => {
				const record = attachDrag.current;
				attachDrag.current = null;
				if (record === null) return;
				record.ctl.abort();
				record.prepared?.release();
			};
			const prepareAttachDrag = (entry) => {
				if (entry.type !== "file") return;
				const mediaType = attachMediaType(entry.name);
				const face = currentFileDragFace();
				const readSessionId = sessionId ?? readCurrentSessionId?.();
				if (mediaType === void 0 || face === null || readSessionId === void 0) return;
				if (typeof workspaceFilesFace()?.readBytes !== "function") return;
				releaseAttachDrag();
				const ctl = new AbortController();
				const record = {
					key: entry.path,
					ctl,
					prepared: null,
					started: false
				};
				attachDrag.current = record;
				remoteReadBytes(readSessionId, entry.path, ATTACH_MAX_BYTES, ctl.signal).then((bytes) => {
					if (!bytes.ok || ctl.signal.aborted || attachDrag.current !== record) return;
					const buffer = bytes.data.buffer instanceof ArrayBuffer ? bytes.data.buffer.slice(bytes.data.byteOffset, bytes.data.byteOffset + bytes.data.byteLength) : new Uint8Array(bytes.data).buffer;
					const blob = new Blob([buffer], { type: mediaType });
					return face.actions.prepare({
						kind: "blob",
						blob,
						name: entry.name,
						mediaType
					}, ctl.signal).then((prepared) => {
						if (ctl.signal.aborted || attachDrag.current !== record) {
							prepared.release();
							return;
						}
						record.prepared = prepared;
					});
				}).catch(() => {});
			};
			(0, react.useEffect)(() => () => {
				releaseAttachDrag();
			}, []);
			const onDragStart = (ev, entry) => {
				activeAttachDrag = null;
				const record = attachDrag.current;
				if (record !== null && record.key === entry.path && record.prepared !== null) {
					if (record.prepared.start(ev.dataTransfer, ev.currentTarget)) {
						record.started = true;
						activeAttachDrag = {
							path: entry.path,
							rel: entry.rel,
							name: entry.name
						};
						ev.dataTransfer.effectAllowed = "copy";
						props.onDraggingChange("attach");
						return;
					}
				}
				ev.dataTransfer.setData("text/plain", entry.type === "directory" ? entry.name : refAt(entry));
				ev.dataTransfer.setData(MARKER, JSON.stringify({
					root,
					rel: entry.rel,
					path: entry.path,
					name: entry.name,
					type: entry.type
				}));
				ev.dataTransfer.effectAllowed = "copy";
				props.onDraggingChange(entry.type === "directory" ? "dir" : "file");
			};
			const onDragFinish = () => {
				activeAttachDrag = null;
				releaseAttachDrag();
			};
			const addWorkspace = async () => {
				const ws = svc("workspaces");
				if (ws === null) {
					console.warn("[dsh-workspace-explorer] workspaces service unavailable");
					return;
				}
				try {
					const p = await pickDirectory();
					if (!p) return;
					const v = await ws.create({ path: p });
					if (v?.path) setRoot(v.path);
				} catch (err) {
					console.warn("addWorkspace failed", String(err?.message ?? err));
				}
			};
			const q = filter.trim().toLowerCase();
			const [searchFiles, setSearchFiles] = (0, react.useState)([]);
			const [searchLoading, setSearchLoading] = (0, react.useState)(false);
			(0, react.useEffect)(() => {
				if (q === "" || !root) {
					setSearchFiles([]);
					setSearchLoading(false);
					return;
				}
				const scope = platformScope(root, sessionId, effectiveCwd);
				if (scope === null) {
					setSearchFiles([]);
					setSearchLoading(false);
					return;
				}
				const ctl = new AbortController();
				setSearchLoading(true);
				const timer = setTimeout(() => {
					remoteSearchNames(scope.sessionId, q, {
						excludedPaths: NOISE,
						includeHidden: true,
						respectGitignore: false
					}, ctl.signal).then((res) => {
						if (ctl.signal.aborted) return;
						const base = normalizeRoot(root);
						setSearchFiles(res.ok ? res.matches.map((m) => ({
							rel: m.path,
							name: basename(m.path),
							type: m.type,
							path: `${base}/${m.path}`
						})) : []);
						setSearchLoading(false);
					});
				}, 200);
				return () => {
					clearTimeout(timer);
					ctl.abort();
				};
			}, [
				q,
				root,
				c.hideNoise,
				sessionId,
				effectiveCwd
			]);
			const [contentHits, setContentHits] = (0, react.useState)([]);
			const [contentLoading, setContentLoading] = (0, react.useState)(false);
			const [contentTruncated, setContentTruncated] = (0, react.useState)(false);
			const contentSeq = (0, react.useRef)(0);
			(0, react.useEffect)(() => {
				const seq = ++contentSeq.current;
				if (q === "" || !root) {
					setContentHits([]);
					setContentLoading(false);
					setContentTruncated(false);
					return;
				}
				if (explorerHostFace() === null) {
					setContentHits([]);
					setContentLoading(false);
					setContentTruncated(false);
					return;
				}
				setContentLoading(true);
				const ctl = new AbortController();
				const timer = setTimeout(() => {
					remoteContentSearch({
						root,
						query: q,
						ignore: NOISE,
						...sessionId === null || sessionId === void 0 ? {} : { sessionId }
					}, ctl.signal).then((res) => {
						if (contentSeq.current !== seq || ctl.signal.aborted) return;
						if (res.ok) {
							setContentHits(res.hits);
							setContentTruncated(res.truncated);
						} else {
							setContentHits([]);
							setContentTruncated(false);
						}
						setContentLoading(false);
					});
				}, 300);
				return () => {
					clearTimeout(timer);
					ctl.abort();
				};
			}, [
				q,
				root,
				sessionId
			]);
			const collectAllMatches = (out) => {
				for (const f of searchFiles) if (f.name.toLowerCase().includes(q) || f.rel.toLowerCase().includes(q)) out.push({
					name: f.name,
					type: f.type,
					path: f.path,
					rel: f.rel,
					size: null
				});
			};
			const flatVisible = () => {
				if (q !== "") {
					const hits = [];
					collectAllMatches(hits);
					return hits;
				}
				const out = [];
				const walk = (rel) => {
					const data = dirs[rel];
					if (!data) return;
					for (const entry of data.entries) {
						out.push(entry);
						if (entry.type === "directory" && expanded[entry.rel]) walk(entry.rel);
					}
				};
				walk("");
				return out;
			};
			const onRowClick = (ev, entry) => {
				if (attachDrag.current !== null && !attachDrag.current.started) releaseAttachDrag();
				const isDir = entry.type === "directory";
				if (ev.shiftKey || ev.metaKey || ev.ctrlKey) {
					ev.preventDefault();
					if (ev.shiftKey && selAnchor !== null) {
						const list = flatVisible();
						const a = list.findIndex((e) => e.rel === selAnchor);
						const b = list.findIndex((e) => e.rel === entry.rel);
						if (a >= 0 && b >= 0) {
							const [lo, hi] = a < b ? [a, b] : [b, a];
							const range = list.slice(lo, hi + 1).map((e) => e.rel);
							setSelected((prev) => /* @__PURE__ */ new Set([...prev, ...range]));
						}
					} else setSelected((prev) => {
						const n = new Set(prev);
						if (n.has(entry.rel)) n.delete(entry.rel);
						else n.add(entry.rel);
						return n;
					});
					setSelAnchor(entry.rel);
				} else if (isDir) toggle(entry.rel);
				else insertMarker(entry);
			};
			const insertSelected = async () => {
				const b = getBridge();
				if (!b) return;
				const rels = new Set(selected);
				const list = flatVisible().filter((e) => rels.has(e.rel));
				const parts = [];
				for (const e of list) parts.push(refAt(e));
				if (parts.length > 0) b.insert(parts.join("\n"));
				setSelected(/* @__PURE__ */ new Set());
				setSelAnchor(null);
			};
			/**
			* 平台右键菜单绑定:把行绑到内置 `file` / `directory` 目标,平台负责定位、
			* 焦点、键盘(Shift+F10 / 上下文菜单键)与动作执行;这里只保留行自身的键盘行为。
			*/
			/** 行的平台菜单目标:右键、行内省略号、键盘触发共用同一份。 */
			const targetFor = (entry, line) => {
				const sid = sessionId ?? readCurrentSessionId?.();
				if (sid === void 0) return null;
				return entry.type === "directory" ? {
					kind: "directory",
					value: {
						sessionId: sid,
						path: entry.path
					}
				} : {
					kind: "file",
					value: {
						sessionId: sid,
						path: entry.path,
						...line === void 0 ? {} : { line }
					}
				};
			};
			/** 当前可见行(展开树或搜索结果)。 */
			const visibleRows = flatVisible();
			const searchMode = q !== "";
			/** 「本轮改动」分组头 + 展开后的改动行(渲染顺序与 navRows 必须一致)。 */
			const changeGroupKey = "group:changes";
			const changeGroupRows = !searchMode && changeRows.length > 0 ? [{
				key: changeGroupKey,
				rel: "",
				type: "group",
				depth: 0
			}, ...changesOpen ? changeRows.map((row) => ({
				key: row.key,
				rel: row.rel,
				type: "file",
				depth: 1
			})) : []] : [];
			const navRows = (() => {
				if (!searchMode) {
					const treeRows = visibleRows.slice(0, renderCap).map((entry) => ({
						key: entry.rel,
						rel: entry.rel,
						type: entry.type,
						depth: Math.max(0, entry.rel.split("/").length - 1)
					}));
					return [...changeGroupRows, ...treeRows];
				}
				const rows = [];
				for (const entry of visibleRows.slice(0, renderCap)) rows.push({
					key: entry.rel,
					rel: entry.rel,
					type: entry.type,
					depth: 0
				});
				for (const hit of contentHits.slice(0, renderCap)) rows.push({
					key: `${hit.rel}:${hit.line}`,
					rel: hit.rel,
					type: "file",
					line: hit.line,
					depth: 0
				});
				return rows;
			})();
			const focusKey = navRows.some((row) => row.key === focusedKey) ? focusedKey : navRows[0]?.key ?? null;
			const rowKeyDown = (entry) => (ev) => {
				if (ev.key === "Enter" || ev.key === " ") {
					ev.preventDefault();
					if (entry.type === "directory") toggle(entry.rel);
					else insertMarker(entry);
				} else if (ev.key === "p" && entry.type !== "directory") {
					ev.preventDefault();
					openPreview(entry);
				}
			};
			const rowTrigger = (entry, navKey, line) => {
				const onKeyDown = rowKeyDown(entry);
				const tabIndex = focusKey === navKey ? 0 : -1;
				const target = targetFor(entry, line);
				if (menuBindings === void 0 || target === null) return {
					onKeyDown,
					tabIndex
				};
				const trigger = menuBindings.getTriggerProps(target, { onKeyDown });
				return {
					onContextMenu: trigger.onContextMenu,
					onKeyDown: trigger.onKeyDown ?? onKeyDown,
					tabIndex
				};
			};
			/** 把键盘焦点交给某一行(roving tabindex 的焦点移动必须显式 focus)。 */
			const focusRow = (key) => {
				setFocusedKey(key);
				if (key === null) return;
				const move = () => {
					const rows = treeRef.current?.querySelectorAll("[data-nav-key]");
					if (rows === void 0) return;
					for (const row of rows) if (row.dataset.navKey === key) {
						row.focus({ preventScroll: false });
						return;
					}
				};
				if (typeof requestAnimationFrame === "function") requestAnimationFrame(move);
				else move();
			};
			/** 树级方向键导航(ARIA tree 模式):↑↓ 移动、→ 展开/进入、← 收起/回父级、Home/End。 */
			const onTreeKeyDown = (ev) => {
				if (ev.defaultPrevented) return;
				const rows = navRows;
				if (rows.length === 0) return;
				const index = Math.max(0, rows.findIndex((row) => row.key === focusKey));
				const current = rows[index];
				const moveTo = (next) => {
					ev.preventDefault();
					focusRow(rows[Math.min(rows.length - 1, Math.max(0, next))]?.key ?? null);
				};
				switch (ev.key) {
					case "ArrowDown":
						moveTo(index + 1);
						break;
					case "ArrowUp":
						moveTo(index - 1);
						break;
					case "Home":
						moveTo(0);
						break;
					case "End":
						moveTo(rows.length - 1);
						break;
					case "ArrowRight":
						if (searchMode) return;
						if (current?.type === "group") {
							ev.preventDefault();
							if (!changesOpen) setChangesOpen(true);
							else focusRow(rows[index + 1]?.key ?? current.key);
							break;
						}
						if (current?.type !== "directory") return;
						ev.preventDefault();
						if (!expanded[current.rel]) toggle(current.rel);
						else focusRow(rows[index + 1]?.key ?? current.key);
						break;
					case "ArrowLeft": {
						if (searchMode) return;
						if (current?.type === "group") {
							if (changesOpen) {
								ev.preventDefault();
								setChangesOpen(false);
							}
							break;
						}
						if (current?.type === "directory" && expanded[current.rel]) {
							ev.preventDefault();
							toggle(current.rel);
							break;
						}
						const parent = current === void 0 ? "" : current.rel.split("/").slice(0, -1).join("/");
						if (parent !== "") {
							ev.preventDefault();
							focusRow(parent);
						}
						break;
					}
				}
			};
			/** 行内省略号按钮:在按钮下方打开平台共享菜单(与右键同一份贡献)。 */
			const openRowMenu = (entry, ev, navKey, line) => {
				ev.preventDefault();
				ev.stopPropagation();
				const target = targetFor(entry, line);
				if (target === null || contextMenusSvc === null) return;
				const rect = ev.currentTarget.getBoundingClientRect();
				setFocusedKey(navKey);
				contextMenusSvc.open(target, {
					x: rect.left,
					y: rect.bottom
				});
			};
			const rowFor = (entry, depth, isExp, extra) => {
				const isDir = entry.type === "directory";
				const navKey = extra?.navKey ?? entry.rel;
				const isSel = selected.has(entry.rel);
				const isPreviewActive = preview?.entry.rel === entry.rel;
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					role: "treeitem",
					...rowTrigger(entry, navKey),
					"aria-level": depth + 1,
					"aria-expanded": isDir ? isExp : void 0,
					"aria-selected": isSel,
					"aria-current": isPreviewActive ? "true" : void 0,
					"data-nav-key": navKey,
					onFocus: () => setFocusedKey(navKey),
					className: C("dshwe-row") + (isDir ? ` ${C("dshwe-row-dir")}` : ` ${C("dshwe-row-file")}`) + (isSel ? ` ${C("dshwe-row-sel")}` : "") + (isPreviewActive ? ` ${C("dshwe-row-active")}` : ""),
					style: { paddingLeft: 10 + depth * 16 },
					title: entry.path + (isDir ? "" : ` · ${tr("row.tip")}`),
					draggable: true,
					onPointerDown: (ev) => {
						if (ev.button === 0) prepareAttachDrag(entry);
					},
					onDragStart: (ev) => onDragStart(ev, entry),
					onDragEnd: onDragFinish,
					onClick: (ev) => onRowClick(ev, entry),
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: C("dshwe-chev-slot"),
							"aria-hidden": "true",
							children: isDir ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChevronSvg, { open: isExp }) : null
						}),
						!isDir ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							role: "presentation",
							"aria-hidden": "true",
							className: C("dshwe-preview-btn") + (isPreviewActive ? ` ${C("dshwe-preview-btn-on")}` : ""),
							title: tr("edit.preview.tip"),
							onMouseDown: (e) => {
								e.preventDefault();
								e.stopPropagation();
							},
							onClick: (e) => {
								e.stopPropagation();
								openPreview(entry);
							},
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
								viewBox: "0 0 16 16",
								width: 15,
								height: 15,
								"aria-hidden": "true",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
									d: "M1.5 8s2.6-4.5 6.5-4.5S14.5 8 14.5 8 11.9 12.5 8 12.5 1.5 8 1.5 8zM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
									fill: "none",
									stroke: "currentColor",
									strokeWidth: 1.3,
									strokeLinejoin: "round"
								})
							})
						}) : null,
						iconFor(entry, isExp),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: C("dshwe-name"),
							children: entry.name
						}),
						extra?.change !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChangeCounts, { change: extra.change }) : null,
						!isDir && c.showSize && entry.size != null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: C("dshwe-size"),
							children: fmtSize(entry.size)
						}) : null,
						!isDir && isPreviewActive ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: C("dshwe-row-preview-dot") }) : null,
						contextMenusSvc !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							role: "presentation",
							"aria-hidden": "true",
							className: C("dshwe-row-menu"),
							title: tr("row.menu"),
							onClick: (ev) => openRowMenu(entry, ev, navKey),
							children: "⋯"
						}) : null
					]
				}, navKey);
			};
			const budget = { remaining: renderCap };
			let capped = false;
			const renderTree = (rel, depth) => {
				const data = dirs[rel];
				if (!data) return [];
				const rows = [];
				for (const entry of data.entries) {
					if (budget.remaining <= 0) {
						capped = true;
						break;
					}
					budget.remaining--;
					const isExp = entry.type === "directory" && !!expanded[entry.rel];
					rows.push(rowFor(entry, depth, isExp));
					if (isExp) rows.push(...renderTree(entry.rel, depth + 1));
				}
				const noteKey = (tag) => `${rel}::${tag}`;
				if (data.truncated) rows.push(/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					role: "none",
					className: C("dshwe-note"),
					children: tr("truncated", { n: data.entries.length })
				}, noteKey("trunc")));
				if (data.loading) rows.push(/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					role: "none",
					className: C("dshwe-note"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: C("dshwe-spin") }), tr("loading")]
				}, noteKey("load")));
				if (data.error) rows.push(/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					role: "none",
					className: C("dshwe-note dshwe-note-err"),
					children: [tr("load.fail"), data.error]
				}, noteKey("err")));
				return rows;
			};
			/** 「显示更多」按钮:提高渲染上限。 */
			const showMore = () => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: C("dshwe-note"),
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: C("dshwe-prevbtn"),
					onClick: () => setRenderCap((cap) => cap + RENDER_ROWS_STEP),
					children: tr("render.more")
				})
			}, "render-more");
			const contentRowFor = (hit) => {
				const entry = {
					name: hit.name,
					type: "file",
					rel: hit.rel,
					path: root ? root.replace(/\/+$/, "") + "/" + hit.rel : hit.rel,
					size: null
				};
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					role: "treeitem",
					...rowTrigger(entry, `${hit.rel}:${hit.line}`, hit.line),
					"aria-level": 1,
					"data-nav-key": `${hit.rel}:${hit.line}`,
					onFocus: () => setFocusedKey(`${hit.rel}:${hit.line}`),
					className: C("dshwe-row") + ` ${C("dshwe-row-file")} ${C("dshwe-crow")}`,
					title: entry.path + ` · L${hit.line} · ${tr("row.tip")}`,
					draggable: true,
					onDragStart: (ev) => onDragStart(ev, entry),
					onDragEnd: onDragFinish,
					onClick: () => insertMarker(entry),
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: C("dshwe-chev-slot"),
							"aria-hidden": "true"
						}),
						iconFor(entry, false),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: C("dshwe-name"),
							children: hit.name
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							role: "presentation",
							"aria-hidden": "true",
							className: C("dshwe-crow-line"),
							title: tr("row.jump"),
							onMouseDown: (e) => {
								e.preventDefault();
								e.stopPropagation();
							},
							onClick: (e) => {
								e.stopPropagation();
								openInSidebarAt(entry, hit.line);
							},
							children: [":", hit.line]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: C("dshwe-crow-snippet"),
							children: [
								hit.text.slice(0, hit.start),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("mark", {
									className: C("dshwe-mark"),
									children: hit.text.slice(hit.start, hit.end)
								}),
								hit.text.slice(hit.end)
							]
						})
					]
				}, `c:${hit.rel}:${hit.line}`);
			};
			/**
			* 「本轮改动」分组(0.15 项 4):在根目录列表之前折叠展示本 turn 改动的文件。
			* 行与普通行完全同构(同一份 `rowFor`:预览按钮、右键菜单、拖拽、插入引用),
			* 只是 key 用 `change:` 前缀、行尾换成 +n/−n。没有改动时整组隐藏。
			*/
			const renderChangeGroup = () => {
				if (changeRows.length === 0) return null;
				let added = 0;
				let deleted = 0;
				for (const row of changeRows) {
					added += row.added;
					deleted += row.deleted;
				}
				const toggleGroup = () => setChangesOpen((value) => !value);
				const header = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					role: "treeitem",
					"aria-level": 1,
					"aria-expanded": changesOpen,
					tabIndex: focusKey === changeGroupKey ? 0 : -1,
					"data-nav-key": changeGroupKey,
					onFocus: () => setFocusedKey(changeGroupKey),
					onClick: toggleGroup,
					onKeyDown: (ev) => {
						if (ev.key === "Enter" || ev.key === " ") {
							ev.preventDefault();
							toggleGroup();
						}
					},
					className: C("dshwe-changes-head"),
					title: `${tr("changes.title")} · ${String(changes?.turn ?? 0)}`,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: C("dshwe-chev-slot"),
							"aria-hidden": "true",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChevronSvg, { open: changesOpen })
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: C("dshwe-name"),
							children: tr("changes.title")
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: C("dshwe-size"),
							children: tr("changes.files", { n: changeRows.length })
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: C("dshwe-changes-added"),
							children: tr("changes.added", { n: added })
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: C("dshwe-changes-deleted"),
							children: tr("changes.deleted", { n: deleted })
						})
					]
				}, changeGroupKey);
				if (!changesOpen) return header;
				const rows = changeRows.map((row) => rowFor({
					name: row.name,
					type: "file",
					path: row.path,
					rel: row.rel,
					size: null
				}, 1, false, {
					navKey: row.key,
					change: row
				}));
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [header, /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					role: "group",
					className: C("dshwe-changes-body"),
					children: rows
				}, `${changeGroupKey}:rows`)] });
			};
			let body;
			if (q !== "") {
				const hits = [];
				collectAllMatches(hits);
				const none = !contentLoading && hits.length === 0 && contentHits.length === 0;
				const nameHits = hits.slice(0, renderCap);
				const contentSlice = contentHits.slice(0, renderCap);
				hits.length > nameHits.length || (contentHits.length, contentSlice.length);
				body = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-note"),
						children: tr("hit.name", { n: hits.length })
					}),
					nameHits.map((h) => rowFor(h, 0, false)),
					contentLoading ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: C("dshwe-note"),
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: C("dshwe-spin") }), tr("hit.content.load")]
					}) : null,
					!contentLoading && contentHits.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: C("dshwe-note"),
						children: [tr("hit.content", { n: contentHits.length }), contentTruncated ? ` · ${tr("truncated", { n: contentHits.length })}` : ""]
					}), contentSlice.map((h) => contentRowFor(h))] }) : null,
					none ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-empty"),
						children: tr("hit.none", { q: filter })
					}) : null
				] });
			} else if (root === null) body = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: C("dshwe-empty"),
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-empty-ico"),
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
							viewBox: "0 0 16 16",
							width: 17,
							height: 17,
							"aria-hidden": "true",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
								d: FOLDER_D,
								fill: "currentColor"
							})
						})
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { children: tr("empty.title") }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: C("dshwe-addbtn"),
						onClick: () => void addWorkspace(),
						children: tr("empty.add")
					})
				]
			});
			else body = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [renderChangeGroup(), renderTree("", 0)] });
			const options = [];
			if (cwd) options.push({
				value: cwd,
				label: `${tr("ws.current")} · ${basename(cwd)}`
			});
			for (const w of workspaces) options.push({
				value: w.path,
				label: `${w.title} · ${w.path}`
			});
			const seen = /* @__PURE__ */ new Set();
			const uniqOptions = options.filter((o) => seen.has(o.value) ? false : (seen.add(o.value), true));
			const rootLabel = root ? basename(root) : "";
			let pv = null;
			if (preview) {
				const d = preview.data;
				const isEdit = preview.mode === "edit";
				const canInline = !preview.loading && !preview.error && !!d && !d.binary && (d.size ?? 0) <= 32768;
				const canEdit = !preview.loading && !preview.error && !!d && !d.binary && (d.size ?? 0) <= 4194304;
				const metaBits = [];
				if (preview.entry.size != null) metaBits.push(fmtSize(preview.entry.size));
				if (d?.lineCount != null && d.lineCount > 0) metaBits.push(tr("preview.lines", { n: d.lineCount }));
				if (!isEdit && (preview.page > 0 || d?.hasMore === true)) metaBits.push(tr("preview.page", { n: preview.page + 1 }));
				if (isEdit && preview.dirty) metaBits.push(tr("edit.dirty"));
				const reviewStat = preview.review === null ? "" : formatChangeStat(preview.review);
				const reviewTitle = preview.review === null ? "" : tr("diff.stat", {
					added: preview.review.added,
					deleted: preview.review.deleted
				});
				let contentArea;
				if (preview.loading) contentArea = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: C("dshwe-note"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: C("dshwe-spin") }), tr("read")]
				});
				else if (preview.error) contentArea = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: C("dshwe-note dshwe-note-err"),
					children: [tr("read.fail"), preview.error]
				});
				else if (d?.binary) contentArea = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: C("dshwe-note"),
					children: tr("binary")
				});
				else if (isEdit) contentArea = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
					className: C("dshwe-editor"),
					value: preview.editContent,
					onChange: (e) => updateEditContent(e.target.value),
					spellCheck: false
				});
				else if (preview.showDiff && preview.review !== null && reviewStat !== "") contentArea = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(DiffLines, {
					review: preview.review,
					onMore: preview.review.truncated ? showMoreDiff : void 0
				});
				else contentArea = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
					className: C("dshwe-preview-pre"),
					children: d?.content ?? ""
				});
				pv = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: C("dshwe-preview-panel"),
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: C("dshwe-preview-head"),
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: C("dshwe-preview-name"),
									children: preview.entry.name
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: C("dshwe-preview-meta"),
									children: metaBits.join(" · ")
								}),
								reviewStat !== "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: C("dshwe-diffstat"),
									title: reviewTitle,
									"aria-label": reviewTitle,
									children: reviewStat
								}) : null,
								isEdit ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									preview.saving ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: C("dshwe-edit-saving"),
										children: tr("edit.saving")
									}) : null,
									preview.saveError ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: C("dshwe-edit-saveerr"),
										children: preview.saveError
									}) : null,
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: C("dshwe-prevbtn"),
										onClick: () => void saveFile(),
										disabled: preview.saving || !preview.dirty,
										children: tr("edit.save")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: C("dshwe-prevbtn"),
										onClick: discardEdit,
										children: tr("edit.discard")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: C("dshwe-prevbtn"),
										style: {
											width: 28,
											padding: 0
										},
										onClick: cancelEdit,
										title: tr("edit.cancel"),
										"aria-label": tr("edit.cancel"),
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
											viewBox: "0 0 16 16",
											width: 13,
											height: 13,
											"aria-hidden": "true",
											children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
												d: "M4 4l8 8M12 4l-8 8",
												fill: "none",
												stroke: "currentColor",
												strokeWidth: 1.5,
												strokeLinecap: "round"
											})
										})
									})
								] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: C("dshwe-pager-btn"),
										disabled: preview.page === 0 || preview.loading,
										onClick: previewPrev,
										title: tr("preview.prev"),
										"aria-label": tr("preview.prev"),
										children: "‹"
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: C("dshwe-pager-btn"),
										disabled: d?.hasMore !== true || preview.loading,
										onClick: previewNext,
										title: tr("preview.next"),
										"aria-label": tr("preview.next"),
										children: "›"
									}),
									reviewStat !== "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: C("dshwe-prevbtn") + (preview.showDiff ? ` ${C("dshwe-prevbtn-on")}` : ""),
										"aria-pressed": preview.showDiff,
										"aria-label": preview.showDiff ? tr("diff.hide") : tr("diff.show"),
										title: preview.showDiff ? tr("diff.hide") : tr("diff.show"),
										onClick: () => setPreview((prev) => prev ? {
											...prev,
											showDiff: !prev.showDiff
										} : prev),
										children: tr("diff.toggle")
									}) : null,
									canEdit ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: C("dshwe-prevbtn"),
										onClick: () => void enterEditMode(),
										children: tr("edit")
									}) : null,
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: C("dshwe-icobtn"),
										onClick: () => setPreview(null),
										title: tr("close.preview"),
										"aria-label": tr("close.preview"),
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
											viewBox: "0 0 16 16",
											width: 13,
											height: 13,
											"aria-hidden": "true",
											children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
												d: "M4 4l8 8M12 4l-8 8",
												fill: "none",
												stroke: "currentColor",
												strokeWidth: 1.5,
												strokeLinecap: "round"
											})
										})
									})
								] })
							]
						}),
						contentArea,
						!isEdit ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: C("dshwe-preview-actions"),
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: C("dshwe-prevbtn"),
								onClick: () => insertMarker(preview.entry),
								children: tr("btn.ref")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: C("dshwe-prevbtn"),
								disabled: !canInline,
								title: canInline ? tr("btn.content.tip") : tr("btn.content.no"),
								onClick: () => void insertContent(),
								children: tr("btn.content")
							})]
						}) : null
					]
				});
			}
			const filesBody = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: C("dshwe-selrow"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
						className: C("dshwe-sel"),
						value: root ?? "",
						onChange: (e) => setRoot(e.target.value),
						children: uniqOptions.map((o) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
							value: o.value,
							children: o.label
						}, o.value))
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: C("dshwe-addbtn"),
						onClick: () => void addWorkspace(),
						title: tr("add.ws"),
						children: "+"
					})]
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: C("dshwe-filterrow"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
						className: C("dshwe-filter"),
						type: "text",
						value: filter,
						placeholder: tr("search.ph"),
						onChange: (e) => setFilter(e.target.value)
					}), filter !== "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: C("dshwe-filter-clear"),
						onClick: () => setFilter(""),
						title: tr("close"),
						"aria-label": tr("close"),
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
							viewBox: "0 0 16 16",
							width: 12,
							height: 12,
							"aria-hidden": "true",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
								d: "M4 4l8 8M12 4l-8 8",
								fill: "none",
								stroke: "currentColor",
								strokeWidth: 1.5,
								strokeLinecap: "round"
							})
						})
					}) : null]
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: C("dshwe-hintline"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "↩" }), tr("hint")]
				}),
				flash !== "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: C("dshwe-note"),
					role: "status",
					"aria-live": "polite",
					children: flash
				}) : null,
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: C("dshwe-tree"),
					role: "tree",
					"aria-label": tr("panel.title"),
					"aria-multiselectable": "true",
					ref: treeRef,
					onKeyDown: onTreeKeyDown,
					children: body
				}),
				(() => {
					const overName = searchMode && visibleRows.length > renderCap;
					const overContent = searchMode && contentHits.length > renderCap;
					return overName || overContent || !searchMode && capped ? showMore() : null;
				})(),
				selected.size > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: C("dshwe-selbar"),
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: C("dshwe-selbar-count"),
							children: tr("sel.count", { n: selected.size })
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: C("dshwe-prevbtn"),
							onClick: () => void insertSelected(),
							children: tr("sel.insert")
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: C("dshwe-prevbtn"),
							onClick: () => {
								setSelected(/* @__PURE__ */ new Set());
								setSelAnchor(null);
							},
							children: tr("sel.clear")
						})
					]
				}) : null
			] });
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: C("dshwe-panel") + (variant === "tab" ? ` ${C("dshwe-panel-tab")}` : ""),
				"data-window-drag-exclude": variant === "tab" ? void 0 : "true",
				ref: (el) => {
					if (variant === "tab") return;
					if (el?.parentElement) {
						const expanded = !!pv;
						el.parentElement.style.width = expanded ? `calc(var(--dshwe-base-w, 384px) + 340px)` : `var(--dshwe-base-w, 384px)`;
					}
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: C("dshwe-head"),
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: C("dshwe-head-ico"),
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
									viewBox: "0 0 16 16",
									width: 17,
									height: 17,
									"aria-hidden": "true",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
										d: FOLDER_D,
										fill: "currentColor"
									})
								})
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: C("dshwe-title"),
								children: [tr("panel.title"), rootLabel ? ` · ${rootLabel}` : ""]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: C("dshwe-icobtn"),
								onClick: refresh,
								title: tr("refresh"),
								"aria-label": tr("refresh"),
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
									viewBox: "0 0 16 16",
									width: 14,
									height: 14,
									"aria-hidden": "true",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
										d: "M13.5 8a5.5 5.5 0 1 1-1.61-3.89M13.5 1.5v3h-3",
										fill: "none",
										stroke: "currentColor",
										strokeWidth: 1.5,
										strokeLinecap: "round"
									})
								})
							}),
							variant === "tab" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: C("dshwe-icobtn"),
								onClick: closeDrawer,
								title: tr("close"),
								"aria-label": tr("close"),
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
									viewBox: "0 0 16 16",
									width: 14,
									height: 14,
									"aria-hidden": "true",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
										d: "M4 4l8 8M12 4l-8 8",
										fill: "none",
										stroke: "currentColor",
										strokeWidth: 1.5,
										strokeLinecap: "round"
									})
								})
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: C("dshwe-tabs"),
						role: "tablist",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							role: "tab",
							"aria-selected": tab === "files",
							className: C("dshwe-tab") + (tab === "files" ? ` ${C("dshwe-tab-on")}` : ""),
							onClick: () => setTab("files"),
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TabFolderSvg, {}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tr("tab.files") }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: C("dshwe-tab-ind") })
							]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							role: "tab",
							"aria-selected": tab === "settings",
							className: C("dshwe-tab") + (tab === "settings" ? ` ${C("dshwe-tab-on")}` : ""),
							onClick: () => setTab("settings"),
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(GearSvg, {}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tr("tab.settings") }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: C("dshwe-tab-ind") })
							]
						})]
					}),
					tab === "files" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: C("dshwe-body"),
						children: [pv ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: C("dshwe-preview-slot"),
							children: pv
						}) : null, /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: C("dshwe-tree-col"),
							children: filesBody
						})]
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: C("dshwe-tabbody"),
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsView, {})
					})
				]
			});
		}
		/** 引导页与 tab chip 共用的文件夹图形:不引入 ui-primitives,自己画。 */
		function FolderGlyph(props) {
			const size = props.size ?? 16;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				viewBox: "0 0 16 16",
				width: size,
				height: size,
				className: props.className,
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: FOLDER_D,
					fill: "currentColor",
					opacity: .9
				})
			});
		}
		/**
		* tab chip(以及浮动面板标题)的标题:图标 + 平台记录的标题文本。
		* 注册在 keyed `sidebar.right.pane.tab.title`,key = tab 定义 id。
		*/
		function TabTitle(props) {
			const title = (props.useTabInfo?.())?.tab.title ?? tr("panel.title");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: C("dshwe-chiptitle"),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FolderGlyph, { size: 14 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: C("dshwe-chiplabel"),
					children: title
				})]
			});
		}
		/** 无钩子时的稳定替身(React 规则要求 hook 身份稳定)。 */
		const NO_HOOK = () => void 0;
		/**
		* 原生 tab 形态的面板正文。
		* 与浮层共用 `Panel` 与拖拽桥;尺寸/关闭由平台侧栏负责,这里只负责内容与投放接管。
		*/
		function TabBody(props) {
			const [dragKind, setDragKind] = (0, react.useState)(null);
			useDragBridge(setDragKind);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: C("dshwe-tabwrap"),
				children: [dragKind !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: C("dshwe-hint"),
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: C("dshwe-hint-chip"),
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
							viewBox: "0 0 16 16",
							width: 16,
							height: 16,
							"aria-hidden": "true",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
								d: "M8 3.5v6M5.7 7.2L8 9.5l2.3-2.3M3.5 12.5h9",
								fill: "none",
								stroke: "currentColor",
								strokeWidth: 1.5,
								strokeLinecap: "round",
								strokeLinejoin: "round"
							})
						}), dragKind === "dir" ? tr("drop.hint.dir") : dragKind === "attach" ? tr("drop.hint.attach") : tr("drop.hint")]
					})
				}) : null, /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Panel, {
					variant: "tab",
					sessionId: props.sessionId,
					useWorkspaces: props.useWorkspaces ?? NO_HOOK,
					useSessions: props.useSessions ?? NO_HOOK,
					useContextMenu: props.useContextMenu,
					onDraggingChange: setDragKind
				})]
			});
		}
		/** 拖拽桥:面板行把 MARKER 数据放进 dataTransfer,这里在 document 上接管投放。
		*  浮层形态与原生 tab 形态共用同一实现,两种入口都能把文件引用送进 composer。 */
		function useDragBridge(setDragKind) {
			(0, react.useEffect)(() => {
				const hasMarker = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types ?? []).includes(MARKER);
				const readPayload = (e) => {
					const raw = e.dataTransfer?.getData(MARKER) ?? "";
					try {
						return raw ? JSON.parse(raw) : null;
					} catch {
						return null;
					}
				};
				const overComposer = (e) => e.target instanceof Element && e.target.closest("[data-composer-card]") !== null;
				const insertRef = (payload) => {
					const b = getBridge();
					const absPath = payload.path ?? (payload.rel === void 0 ? void 0 : getEffectiveRoot() === null ? payload.rel : `${(getEffectiveRoot() ?? "").replace(/\/+$/, "")}/${payload.rel}`);
					if (!b || absPath === void 0 || absPath === "") {
						console.warn("[dsh-workspace-explorer] drop: bridge not set, cannot insert reference");
						return;
					}
					b.insert(mentionFor({
						root: getEffectiveRoot(),
						cwd: activeCwd,
						refStyle: cfg.refStyle
					}, {
						path: absPath,
						rel: payload.rel,
						kind: payload.type === "directory" ? "directory" : "file"
					}));
				};
				const onDragOver = (e) => {
					if (activeAttachDrag !== null) {
						if (overComposer(e)) return;
						e.preventDefault();
						if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
						return;
					}
					if (!hasMarker(e)) return;
					e.preventDefault();
					if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
				};
				const onDrop = (e) => {
					if (activeAttachDrag !== null) {
						const payload = activeAttachDrag;
						activeAttachDrag = null;
						if (!overComposer(e)) {
							e.preventDefault();
							e.stopPropagation();
							insertRef({
								path: payload.path,
								rel: payload.rel,
								type: "file"
							});
						}
						setDragKind(null);
						return;
					}
					if (!hasMarker(e)) return;
					const payload = readPayload(e);
					if (payload === null) return;
					const inComposer = !!(e.target instanceof HTMLElement ? e.target : null)?.closest("[data-composer-card] textarea");
					if (payload.type !== "directory" && inComposer) {
						setDragKind(null);
						return;
					}
					e.preventDefault();
					e.stopPropagation();
					setDragKind(null);
					insertRef(payload);
				};
				const onDragEnd = () => {
					activeAttachDrag = null;
					setDragKind(null);
				};
				document.addEventListener("dragover", onDragOver, true);
				document.addEventListener("drop", onDrop, true);
				document.addEventListener("dragend", onDragEnd);
				return () => {
					document.removeEventListener("dragover", onDragOver, true);
					document.removeEventListener("drop", onDrop, true);
					document.removeEventListener("dragend", onDragEnd);
				};
			}, [setDragKind]);
		}
		function DrawerRoot(props) {
			const [on, setOn] = (0, react.useState)(getOpen());
			const [shown, setShown] = (0, react.useState)(getOpen());
			const [closing, setClosing] = (0, react.useState)(false);
			const [c, setC] = (0, react.useState)(getCfg());
			const [native, setNative] = (0, react.useState)(useNativeTab());
			(0, react.useEffect)(() => subscribeOpen(setOn), []);
			(0, react.useEffect)(() => subscribeCfg(setC), []);
			(0, react.useEffect)(() => subscribeNativeTab(() => setNative(useNativeTab())), []);
			(0, react.useEffect)(() => {
				if (on) {
					setClosing(false);
					setShown(false);
					const raf = requestAnimationFrame(() => setShown(true));
					return () => cancelAnimationFrame(raf);
				}
				setShown(false);
				setClosing(true);
				const t = setTimeout(() => setClosing(false), 200);
				return () => clearTimeout(t);
			}, [on]);
			if (native) return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OverlaySurface, {
				useWorkspaces: props.useWorkspaces,
				useSessions: props.useSessions,
				useContextMenu: props.useContextMenu,
				on,
				shown,
				closing,
				width: c.width
			});
		}
		/** 浮层形态的本体:只有它挂载时才安装 document 级拖拽监听。 */
		function OverlaySurface(props) {
			const { on, shown, closing, width } = props;
			const [rect, setRect] = (0, react.useState)({
				top: 48,
				height: 480
			});
			const [dragKind, setDragKind] = (0, react.useState)(null);
			useDragBridge(setDragKind);
			(0, react.useEffect)(() => {
				const onKey = (e) => {
					if (e.key === "Escape") closeDrawer();
				};
				document.addEventListener("keydown", onKey);
				return () => document.removeEventListener("keydown", onKey);
			}, []);
			(0, react.useEffect)(() => {
				const update = () => setRect(measurePopup());
				update();
				const ro = new ResizeObserver(update);
				const header = document.querySelector("[data-slot=\"conversation.session.header\"]");
				const composer = document.querySelector("[data-composer-card]");
				if (header) ro.observe(header);
				if (composer) ro.observe(composer);
				window.addEventListener("resize", update);
				return () => {
					ro.disconnect();
					window.removeEventListener("resize", update);
				};
			}, []);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: C("dshwe-layer"),
				children: [dragKind !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: C("dshwe-hint"),
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: C("dshwe-hint-chip"),
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
							viewBox: "0 0 16 16",
							width: 16,
							height: 16,
							"aria-hidden": "true",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
								d: "M8 3.5v6M5.7 7.2L8 9.5l2.3-2.3M3.5 12.5h9",
								fill: "none",
								stroke: "currentColor",
								strokeWidth: 1.5,
								strokeLinecap: "round",
								strokeLinejoin: "round"
							})
						}), dragKind === "dir" ? tr("drop.hint.dir") : dragKind === "attach" ? tr("drop.hint.attach") : tr("drop.hint")]
					})
				}) : null, on || closing ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: C("dshwe-popup") + (shown ? ` ${C("dshwe-popup-on")}` : ""),
					"data-window-drag-exclude": "true",
					style: {
						top: rect.top,
						height: rect.height,
						"--dshwe-base-w": `${width}px`
					},
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Panel, {
						useWorkspaces: props.useWorkspaces,
						useSessions: props.useSessions,
						useContextMenu: props.useContextMenu,
						onDraggingChange: setDragKind
					})
				}) : null]
			});
		}
		let tr = (k, vars) => {
			let s = DICTS.zh[k] ?? k;
			if (vars) for (const key in vars) s = s.split(`{${key}}`).join(String(vars[key]));
			return s;
		};
		const inject = ["slots", "locale"];
		/**
		* 渲染错误边界:任一面板组件渲染抛错时只摘掉自己(返回 null),
		* 避免 React 向上解绑导致整个 DSH 会话界面连坐卸载。
		*/
		var SafeBoundary = class extends react.Component {
			state = { failed: false };
			static getDerivedStateFromError() {
				return { failed: true };
			}
			componentDidCatch(error) {
				console.error("[dsh-workspace-explorer] render error caught:", error);
			}
			render() {
				return this.state.failed ? null : this.props.children;
			}
		};
		function apply(ctx) {
			try {
				applyImpl(ctx);
			} catch (err) {
				console.error("[dsh-workspace-explorer] apply failed (plugin degraded, DSH unaffected):", err);
			}
		}
		function applyImpl(ctx) {
			const slots = ctx.get("slots");
			if (slots === void 0) return;
			root.ctx = ctx;
			for (const name of ["workspaces", "uiWorkspace"]) try {
				ctx.inject([name], () => {
					console.info("[dsh-workspace-explorer] service", name, "ready, ctx.get =", svc(name) !== null);
					return () => {};
				});
			} catch (err) {
				console.info("[dsh-workspace-explorer] service", name, "inject failed", String(err?.message ?? err));
			}
			const locale = ctx.get("locale");
			if (locale !== void 0) try {
				ctx.effect(() => {
					const disposers = LOCALE_IDS.map((id) => locale.register(NS, id, DICTS[id]));
					return () => {
						for (const dispose of disposers) try {
							dispose();
						} catch {}
					};
				});
				const t = locale.bind(NS);
				tr = (k, vars) => {
					let s = t(k);
					if (typeof s !== "string" || s === k) s = DICTS.en[k] ?? DICTS.zh[k] ?? k;
					if (vars) for (const key in vars) s = s.split(`{${key}}`).join(String(vars[key]));
					return s;
				};
			} catch (err) {
				console.warn("locale init failed, fallback zh", String(err));
			}
			try {
				ctx.inject(["configForms"], (scope) => {
					const forms = scope.configForms;
					if (forms === void 0 || typeof forms.get !== "function") return;
					const mirror = forms.describe();
					let bound = null;
					let boundNs = null;
					let offForm = null;
					const adopt = () => {
						if (bound !== null) adoptCfg(bound.getSnapshot().value);
					};
					const onChange = () => {
						if (flushPendingCfg()) return;
						adopt();
					};
					const bind = (ns) => {
						if (bound !== null && boundNs === ns) return;
						offForm?.();
						bound = forms.get(ns);
						boundNs = ns;
						settingsForm = bound;
						offForm = bound.subscribe(onChange);
						console.info("[dsh-workspace-explorer] settings persisted via configForms ns =", ns);
						onChange();
					};
					const sync = () => {
						if (bound !== null && bound.getSnapshot().status === "ready") return;
						const rows = mirror.getSnapshot().view?.namespaces;
						if (rows === void 0) return;
						const byFields = rows.find((r) => r.schema?.dict !== void 0 && ("hideNoise" in r.schema.dict || "peekLines" in r.schema.dict));
						if (byFields !== void 0) {
							bind(byFields.ns);
							return;
						}
						const byId = rows.find((r) => SETTINGS_NS_CANDIDATES.includes(r.ns));
						if (byId !== void 0) bind(byId.ns);
					};
					bind(SETTINGS_NS);
					const offMirror = mirror.subscribe(sync);
					mirror.ensure?.();
					sync();
					return () => {
						offMirror();
						offForm?.();
						offForm = null;
						if (settingsForm === bound) settingsForm = null;
						bound = null;
						boundNs = null;
					};
				});
			} catch {}
			try {
				ctx.inject(["uiSession", "sessions"], (scope) => {
					const s = scope;
					const sessions = s.sessions;
					const current = s.uiSession?.adapter?.current;
					if (sessions === void 0) return;
					const currentId = () => current?.getSnapshot?.()?.key;
					sessionsList = sessions.list;
					sessionsEvents = sessions;
					readCurrentSessionId = currentId;
					notifySessionsReady();
					const update = () => {
						const snap = sessions.list.getSnapshot();
						const id = currentId();
						const cwd = (id !== void 0 && snap.byId ? snap.byId[id] : void 0)?.cwd ?? null;
						const changed = cwd !== activeCwd;
						setActiveCwd(cwd);
						if (activeWorkspaceRoot === null) {
							sessionsCwdRoot = cwd;
							if (cwd !== null && changed) console.info("[dsh-workspace-explorer] auto-discovered workspace root from session:", cwd);
						}
					};
					update();
					const disposeList = sessions.list.subscribe(update);
					const disposeCurrent = current?.subscribe(update);
					return () => {
						disposeList();
						if (disposeCurrent !== void 0) disposeCurrent();
						if (sessionsEvents === sessions) sessionsEvents = null;
					};
				});
			} catch {}
			try {
				ctx.inject(["sidebarRight", "sidebarRightTabs"], (scope) => {
					const s = scope;
					const svc = s.sidebarRight;
					const tabs = s.sidebarRightTabs;
					if (svc === void 0) return;
					sidebarRightSvc = svc;
					if (tabs === void 0) return () => {
						if (sidebarRightSvc === svc) sidebarRightSvc = null;
					};
					const disposeType = tabs.register({
						id: TAB_ID,
						kind: TAB_KIND,
						priority: "extension",
						keepMounted: true,
						title: () => tr("panel.title"),
						guide: [{
							id: "workspace",
							order: 20,
							title: () => tr("guide.title"),
							description: () => tr("guide.description"),
							icon: FolderGlyph
						}]
					});
					const disposeBody = slots.inject("sidebar.right.pane.tab", () => slots.register({
						name: "sidebar.right.pane.tab",
						key: TAB_ID
					}, (props) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SafeBoundary, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TabBody, { ...props }) })));
					const disposeTitle = slots.inject("sidebar.right.pane.tab.title", () => slots.register({
						name: "sidebar.right.pane.tab.title",
						key: TAB_ID
					}, (props) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SafeBoundary, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TabTitle, { ...props }) })));
					setNativeTabEnabled(true);
					console.info("[dsh-workspace-explorer] native right-sidebar tab registered");
					return () => {
						setNativeTabEnabled(false);
						overlayForced = false;
						try {
							disposeBody?.();
						} catch {}
						try {
							disposeTitle?.();
						} catch {}
						disposeType();
						if (sidebarRightSvc === svc) sidebarRightSvc = null;
					};
				});
			} catch {}
			try {
				ctx.inject(["shortcuts"], (scope) => {
					const shortcuts = scope.shortcuts;
					if (shortcuts === void 0) return;
					const binding = {
						code: "KeyE",
						modifiers: ["primary", "shift"]
					};
					return shortcuts.register({
						id: "workspace.explorer.open",
						label: () => tr("shortcut.label"),
						aliases: [
							"workspace explorer",
							"workspace files",
							"files",
							"工作区文件"
						],
						defaults: {
							"desktop:macos": binding,
							"desktop:windows": binding,
							"desktop:linux": binding,
							"web:macos": binding,
							"web:windows": binding
						},
						regions: [
							"page",
							"editable",
							"terminal"
						],
						modals: [],
						resolve: ({ target }) => {
							if (!hasSidebarSessionSurface(target)) return {
								status: "blocked",
								reason: tr("shortcut.noSession")
							};
							return {
								status: "handled",
								run: () => {
									openPanel();
								}
							};
						}
					});
				});
			} catch {}
			try {
				ctx.inject(["commandUi"], (scope) => {
					const commandUi = scope.commandUi;
					if (commandUi === void 0) return;
					console.info("[dsh-workspace-explorer] client command registered:", FILES_COMMAND_ID, `(/${FILES_COMMAND_NAME})`);
					return commandUi.register({
						name: FILES_COMMAND_NAME,
						label: () => tr("command.files.label"),
						description: () => tr("command.files.description"),
						available: () => true,
						ui: {
							kind: "action",
							run: (session) => {
								if (!hasSidebarSessionSurface()) {
									notifyCommandUnavailable(session.sessionId, tr("command.files.noSession"));
									return;
								}
								openPanel();
							}
						}
					});
				});
			} catch {}
			try {
				ctx.inject(["contextMenus"], (scope) => {
					const menus = scope.contextMenus;
					if (menus === void 0) return;
					contextMenusSvc = menus;
					const buildActions = (target, kind) => {
						const actions = [{
							id: "insert-ref",
							label: tr("menu.insertRef"),
							icon: { key: "wsx.ref" },
							failureLabel: tr("menu.insertFail"),
							run: () => {
								const bridge = getBridge();
								if (bridge === null) throw new Error("no-composer");
								bridge.insert(refTextFor(target.path, kind));
							}
						}];
						if (kind === "file") {
							actions.push({
								id: "insert-content",
								label: tr("menu.insertContent"),
								icon: { key: "wsx.content" },
								failureLabel: tr("menu.insertContentFail"),
								run: async () => {
									const text = await readWholeForMenu(target.sessionId, target.path, 4194304);
									const bridge = getBridge();
									if (bridge === null) throw new Error("no-composer");
									bridge.insert(text);
								}
							});
							if (target.line !== void 0 && sidebarRightSvc !== null) {
								const line = target.line;
								actions.push({
									id: "open-at-line",
									label: tr("row.jump"),
									icon: { key: "wsx.line" },
									run: () => {
										sidebarRightSvc?.openResource(fileAddressFor(target.sessionId, target.path), { params: { line } });
									}
								});
							}
						}
						actions.push({
							id: "copy-path",
							label: tr("row.menu.copy"),
							icon: { key: "wsx.copy" },
							separatorBefore: true,
							failureLabel: tr("copy.fail"),
							run: async () => {
								await navigator.clipboard.writeText(target.path);
								menus.notify(tr("path.copied"), true);
							}
						});
						return actions;
					};
					const disposers = [];
					for (const kind of ["file", "directory"]) disposers.push(menus.register({
						id: `${TAB_ID}/${kind}`,
						target: kind,
						order: 120,
						resolve: (target) => buildActions(target, kind)
					}));
					const icons = [
						["wsx.ref", () => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
							viewBox: "0 0 16 16",
							width: 14,
							height: 14,
							"aria-hidden": "true",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
								d: "M2.5 8h7M6.5 4.5L10 8l-3.5 3.5M12.5 3v10",
								fill: "none",
								stroke: "currentColor",
								strokeWidth: 1.4,
								strokeLinecap: "round",
								strokeLinejoin: "round"
							})
						})],
						["wsx.content", () => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
							viewBox: "0 0 16 16",
							width: 14,
							height: 14,
							"aria-hidden": "true",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
								d: "M4 2.5h5l3 3v8H4zM9 2.5v3h3M5.8 9h4.4M5.8 11.2h3.2",
								fill: "none",
								stroke: "currentColor",
								strokeWidth: 1.3,
								strokeLinecap: "round",
								strokeLinejoin: "round"
							})
						})],
						["wsx.line", () => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
							viewBox: "0 0 16 16",
							width: 14,
							height: 14,
							"aria-hidden": "true",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
								d: "M8 2.5v9M5.2 8.9L8 11.7l2.8-2.8M3 14h10",
								fill: "none",
								stroke: "currentColor",
								strokeWidth: 1.4,
								strokeLinecap: "round",
								strokeLinejoin: "round"
							})
						})],
						["wsx.copy", () => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
							viewBox: "0 0 16 16",
							width: 14,
							height: 14,
							"aria-hidden": "true",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
								d: "M5.5 5.5h7v8h-7zM3.5 10.5v-8h7",
								fill: "none",
								stroke: "currentColor",
								strokeWidth: 1.3,
								strokeLinejoin: "round"
							})
						})]
					];
					for (const [key, Icon] of icons) disposers.push(slots.inject("contextMenu.icon", () => slots.register({
						name: "contextMenu.icon",
						key
					}, Icon)));
					console.info("[dsh-workspace-explorer] context menu contributions registered");
					return () => {
						if (contextMenusSvc === menus) contextMenusSvc = null;
						for (const dispose of disposers) try {
							dispose();
						} catch {}
					};
				});
			} catch {}
			try {
				ctx.inject(["remote"], (scope) => {
					const scoped = scope;
					const remote = scoped.remote;
					if (remote === void 0 || typeof remote.$mount !== "function") {
						console.info("[dsh-workspace-explorer] remote.$mount unavailable; workspaceExplorer disabled");
						return;
					}
					let disposed = false;
					let release = null;
					remote.$mount(EXPLORER_CONTRIBUTION).then((dispose) => {
						if (disposed) {
							dispose();
							return;
						}
						release = dispose;
						console.info("[dsh-workspace-explorer] workspaceExplorer remote mounted");
					}).catch((err) => {
						console.warn("[dsh-workspace-explorer] workspaceExplorer mount failed", String(err?.message ?? err));
					});
					scoped.effect(() => () => {
						disposed = true;
						const dispose = release;
						release = null;
						if (dispose !== null) dispose();
					});
				});
				ctx.inject(["remote", "remote.workspaceExplorer"], (scope) => {
					const scoped = scope;
					const face = scoped.remote?.workspaceExplorer;
					if (face === void 0) return;
					setExplorerFace(face);
					console.info("[dsh-workspace-explorer] workspaceExplorer remote available");
					scoped.effect(() => () => setExplorerFace(null));
				});
			} catch {}
			try {
				ctx.inject(["remote", "remote.workspaceFiles"], (scope) => {
					const face = scope.remote?.workspaceFiles;
					if (face === void 0) return;
					setWorkspaceFilesFace(face);
					console.info("[dsh-workspace-explorer] workspaceFiles remote available");
					return () => setWorkspaceFilesFace(null);
				});
			} catch {}
			try {
				ctx.inject(["sessions", "conversation"], (scope) => {
					const s = scope;
					const sessions = s.sessions;
					const conversation = s.conversation;
					if (sessions === void 0 || conversation === void 0) return;
					const update = () => {
						const currentId = readCurrentSessionId?.();
						if (!currentId) return;
						try {
							const actx = sessions.scope(currentId);
							if (actx === void 0) return;
							const setDraft = conversation.input.for(actx)?.setDraft;
							if (typeof setDraft === "function") {
								if (bridge === null) {
									setBridge({ insert(text) {
										const draft = document.querySelector("[data-composer-card] textarea")?.value ?? "";
										const sep = draft === "" || draft.endsWith("\n") ? "" : "\n";
										setDraft(draft + sep + text);
									} });
									console.info("[dsh-workspace-explorer] bridge set via conversation.input fallback");
								}
							}
						} catch {}
					};
					update();
					return sessions.list.subscribe(update);
				});
			} catch {}
			try {
				ctx.inject(["fileDrag"], (scope) => {
					const fileDrag = scope.fileDrag;
					if (fileDrag === void 0 || typeof fileDrag.actions?.prepare !== "function") return;
					setFileDragFace(fileDrag);
					console.info("[dsh-workspace-explorer] fileDrag available; image/PDF drags attach real files");
					return () => setFileDragFace(null);
				});
			} catch {}
			ctx.inject(["inputTriggers"], (scope) => {
				const triggers = scope.inputTriggers;
				if (triggers === void 0) return;
				console.info("[dsh-workspace-explorer] registering @ trigger source");
				return triggers.registerSource({
					trigger: "@",
					name: "workspace-files",
					order: 10,
					async candidates(session, req) {
						let root = getEffectiveRoot();
						if (!root && session.sessionId) {
							const cwd = sessionsList?.getSnapshot()?.byId?.[session.sessionId]?.cwd;
							if (cwd) {
								setActiveCwd(cwd);
								if (activeWorkspaceRoot === null) sessionsCwdRoot = cwd;
								root = cwd;
								console.info("[dsh-workspace-explorer] @ candidates: root from session cwd:", cwd);
							}
						}
						if (!root) {
							console.debug("[dsh-workspace-explorer] @ candidates: no workspace root available");
							return [];
						}
						const q = req.query.trim().toLowerCase();
						if (q === "") return [];
						const scope = platformScope(root);
						if (scope === null) return [];
						const res = await remoteSearchNames(scope.sessionId, q, {
							excludedPaths: NOISE,
							includeHidden: true,
							respectGitignore: false
						});
						if (!res.ok) {
							console.debug("[dsh-workspace-explorer] @ candidates: name search failed", res.code);
							return [];
						}
						console.debug(`[dsh-workspace-explorer] @ candidates: ${res.matches.length} platform matches for "${q}"`);
						rememberLexiconPaths(root, res.matches.map((m) => m.type === "directory" ? `${m.path}/` : m.path));
						return res.matches.slice(0, 50).map((m) => ({
							name: basename(m.path),
							description: m.type === "directory" ? `${m.path}/` : m.path
						}));
					},
					onPick(pick) {
						const desc = pick.candidate.description ?? pick.candidate.name;
						const isDir = desc.endsWith("/");
						const rel = isDir ? desc.slice(0, -1) : desc;
						const root = getEffectiveRoot();
						const absPath = root !== null ? `${normalizeRoot(root)}/${rel}` : rel;
						const text = mentionFor({
							root,
							cwd: activeCwd,
							refStyle: cfg.refStyle
						}, {
							path: absPath,
							rel,
							kind: isDir ? "directory" : "file"
						});
						console.debug("[dsh-workspace-explorer] @ onPick:", text);
						return { text };
					},
					lexicon(_session) {
						const root = getEffectiveRoot();
						if (!root || lexiconRoot !== root || lexiconPaths.length === 0) return void 0;
						return lexiconPaths.slice(0, 500);
					}
				});
			});
			slots.inject("conversation.session.header.utilities", () => slots.register({
				name: "conversation.session.header.utilities",
				id: "workspace-explorer-drawer",
				order: 20,
				label: () => tr("drawer.tip")
			}, () => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SafeBoundary, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(HeaderAction, {}) })));
			slots.inject("sidebar.footer.action", () => slots.register({
				name: "sidebar.footer.action",
				id: "workspace-explorer"
			}, () => null));
			slots.inject("shell.overlay", () => slots.register({
				name: "shell.overlay",
				id: "workspace-explorer-panel"
			}, (props) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SafeBoundary, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(DrawerRoot, { ...props }) })));
			slots.inject("conversation.input.dock", () => slots.register({
				name: "conversation.input.dock",
				id: "workspace-explorer-bridge"
			}, (props) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SafeBoundary, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(DockBridge, { ...props }) })));
			slots.inject("settings.section", () => slots.register({
				name: "settings.section",
				id: "workspace-explorer",
				order: 30,
				label: () => tr("settings.nav")
			}, () => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SafeBoundary, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: C("dshwe-setpage"),
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsView, {})
			}) })));
		}
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
