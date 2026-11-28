import { lstat, open, readFile, readdir, realpath, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, normalize, sep } from "node:path";
import z from "@deepseek-ai/schemastery";
// src/index.ts
/**
* dsh-workspace-explorer — Host 半区(原生包)
*
* 通过 webServer 注册 /dsh-we/api/* JSON 路由(list/peek/tree/search/config),供浏览器客户端调用。
* - list : 列一个目录层级(懒加载)
* - peek : 按行分页读取文本文件(offset/limit),支持「插入完整内容」(whole,≤32KB)
* - tree : 递归生成目录树节点(限深/限条目),供目录拖拽与多选批量插入
* - search: 内容搜索(工作区内文本文件逐行匹配,限文件数/命中数/文件大小)
* - config: 运行期配置(噪声目录 / 最大条目 / 预览行数);面板设置经 Config(volatile)持久化到 Profile
*
* 这些路由是平台 Remote 通道之外的**兼容/补充**:
* - 读路径、按名搜索已优先走 `ctx.remote.workspaceFiles`;此处保留旧版 DSH 回退与
*   「内容搜索」「写入」这两项平台尚未提供的能力;
* - 自研路由不经过平台 Peer/授权,因此每条都要过 `guardRequest`(POST + JSON +
*   回环/配置 origin)、`rejectRoot`(工作区白名单)与 `staysInsideRoot`(realpath 包含性)。
*/
/**
* 本插件自建路由的请求门禁。
*
* 这些路由是 `ctx.webServer.register()` 注册的裸 HTTP handler:不经过平台的
* Peer 身份、`remoteAccess` 授权与参数校验。为了让它们不被跨站请求利用,
* 只接受同源 JSON 请求(见 2026-11 审计):
* - `content-type` 必须是 `application/json`:跨站「简单请求」只能发
*   text/plain、urlencoded、multipart,此类请求会在读取 body 前被 415 拒绝,
*   等价于挡住 CSRF;
* - `origin` 存在时必须是回环地址(Web GUI 默认只绑 127.0.0.1)。
*/
const LOOPBACK_HOSTS = /* @__PURE__ */ new Set([
	"127.0.0.1",
	"localhost",
	"[::1]",
	"::1",
	"0:0:0:0:0:0:0:1"
]);
/** 两个 origin 是否指向同一 host:port(忽略大小写与尾斜杠)。 */
function sameOrigin(a, b) {
	try {
		const left = new URL(a);
		const right = new URL(b);
		return left.protocol === right.protocol && left.host.toLowerCase() === right.host.toLowerCase();
	} catch {
		return false;
	}
}
/** 读取单个 header(数组取第一个)。 */
function headerValue(req, name) {
	const raw = req.headers[name] ?? req.headers[name.toLowerCase()];
	if (Array.isArray(raw)) return raw[0];
	return raw;
}
/** 判断一个 Origin 的 host 是否为回环地址(不解析端口)。 */
function isLoopbackOrigin(origin) {
	try {
		const url = new URL(origin);
		return LOOPBACK_HOSTS.has(url.hostname.toLowerCase());
	} catch {
		return false;
	}
}
/**
* 校验一次自建路由请求的可信度。
*
* 判定顺序:
* 1. 只接受 POST;
* 2. `sec-fetch-site: cross-site` 一律拒绝(现代 Chromium 会带,旧客户端没有该头);
* 3. `Origin` 是可解析的 URL 时,只信任两类:回环地址,或与
*    `ctx.webServer.getOrigin()` 相同的配置 origin(局域网/自定义绑定的部署);
*    `null`(Electron 从 `file://` 发起时会出现)与缺失视为「无法证明来源」,
*    交给下一关。经反向代理/隧道访问、且公网 origin 与绑定 origin 不同的部署
*    会被这一关拒绝——那类部署应当只暴露 `/api` Remote 通道,而不是本插件的
*    旧 JSON 路由;
* 4. `content-type` 必须是 JSON —— 跨站「简单请求」只能发 text/plain、
*    urlencoded 或 multipart,因此这一关就是 CSRF 的实际拦截点。
* @returns null 表示放行;否则返回拒绝状态与错误码。
*/
function guardRequest(req, trustedOrigin) {
	if ((req.method ?? "POST").toUpperCase() !== "POST") return {
		status: 405,
		error: "method-not-allowed"
	};
	if (headerValue(req, "sec-fetch-site") === "cross-site") return {
		status: 403,
		error: "cross-site-not-allowed"
	};
	const origin = headerValue(req, "origin");
	if (origin !== void 0 && origin !== "" && origin !== "null" && !isLoopbackOrigin(origin)) {
		if (trustedOrigin === void 0 || trustedOrigin === null || !sameOrigin(origin, trustedOrigin)) return {
			status: 403,
			error: "origin-not-allowed"
		};
	}
	const contentType = headerValue(req, "content-type") ?? "";
	if (!/^application\/json\b/i.test(contentType.trim())) return {
		status: 415,
		error: "unsupported-media-type"
	};
	return null;
}
/**
* 当前宿主登记的工作区根目录。
* @returns 路径列表;宿主没有 workspace 注册表(非标准组合)时为 null。
*/
function registeredWorkspaceRoots(ctx) {
	const registry = ctx.get("workspaceRegistry");
	if (registry === void 0 || typeof registry.list !== "function") return null;
	try {
		return registry.list().map((workspace) => workspace.path);
	} catch {
		return [];
	}
}
/**
* 把候选根目录解析成可与白名单比较的绝对路径。
*
* `..`/`.` 与重复分隔符必须先折叠:否则 `/ws/../etc` 会以字符串前缀通过
* `/ws` 的白名单,再交给文件系统解析成 `/etc`。
* @returns 折叠后的绝对路径(文件系统根保留其分隔符);相对路径与空路径返回 null。
*/
function resolveRootPath(root) {
	if (typeof root !== "string" || root.trim() === "") return null;
	const candidate = root.trim();
	if (!(candidate.startsWith("/") || /^[A-Za-z]:[\\/]/.test(candidate) || candidate.startsWith("\\\\"))) return null;
	const trimmed = normalize(candidate).replace(/[\\/]+$/, "");
	if (trimmed === "") return sep;
	if (/^[A-Za-z]:$/.test(trimmed)) return trimmed + sep;
	return trimmed;
}
/** `resolved` 是否等于 `base` 或位于其下(根目录自带分隔符)。 */
function isUnder(base, resolved) {
	if (resolved === base) return true;
	return base.endsWith(sep) ? resolved.startsWith(base) : resolved.startsWith(base + sep);
}
/**
* 请求的根目录是否落在某个已登记工作区之内。
*
* 平台没有 workspace 注册表时返回 true(旧组合保持兼容,由调用方记录告警);
* 有注册表时只允许登记目录及其子目录,避免自建路由被当成任意路径读写器。
*/
function isRootAllowed(roots, root) {
	if (roots === null) return true;
	const resolved = resolveRootPath(root);
	if (resolved === null) return false;
	return roots.some((candidate) => {
		const base = resolveRootPath(candidate);
		return base !== null && isUnder(base, resolved);
	});
}
/** `resolved` 是否等于 `base` 或位于其下(两者都应已折叠)。 */
function isUnderBase(base, resolved) {
	return base !== "" && isUnder(base, resolved);
}
/** 向上找最近的已存在祖先,返回其真实路径;全部缺失返回 null。 */
async function realpathOfNearest(target) {
	let probe = target;
	for (let depth = 0; depth < 64; depth++) try {
		return await realpath(probe);
	} catch {
		const parent = dirname(probe);
		if (parent === probe) return null;
		probe = parent;
	}
	return null;
}
/**
* 目标路径(真实路径)是否仍在根目录(真实路径)之内。
*
* 用于挡住符号链接逃逸:白名单只比较请求里的字符串根,`/ws/link -> /etc` 这种
* 链接会把后续读写带到工作区之外,所以落地前再按 `realpath` 复核一次;
* 目标尚不存在(新建文件)时用最近的已存在祖先判定。
* @returns 通过为 true;根或目标无法解析时为 false(默认拒绝)。
*/
async function staysInsideRoot(rootAbs, targetAbs) {
	let realRoot;
	try {
		realRoot = await realpath(rootAbs);
	} catch {
		return false;
	}
	const realTarget = await realpathOfNearest(targetAbs);
	if (realTarget === null) return false;
	return isUnderBase(realRoot, realTarget);
}
/** 写入前额外检查:目标是符号链接时拒绝(realpath 已解析,这里防替换竞态)。 */
async function isSymlinkTarget(targetAbs) {
	try {
		return (await lstat(targetAbs)).isSymbolicLink();
	} catch {
		return false;
	}
}
const DEFAULT_IGNORED = [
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
/** @internal 运行期配置(供单元测试调整),不构成公开 API。 */
const cfg = {
	ignore: [...DEFAULT_IGNORED],
	max: 400,
	peekMaxLines: 60
};
const WHOLE_MAX_BYTES = 32768;
const WRITE_MAX_BYTES = 8388608;
const SMALL_FILE_MAX = 4194304;
const PAGE_SCAN_CHUNK = 262144;
const TREE_MAX_DEPTH = 10;
const TREE_MAX_ENTRIES = 5e3;
const MAX_CACHED_LINES = 2e6;
const LINE_CACHE_MAX_FILES = 64;
const SEARCH_MAX_HITS = 100;
const SEARCH_MAX_FILES = 4e3;
const SEARCH_MAX_FILE_BYTES = 1048576;
const SEARCH_MAX_PER_FILE = 3;
const SEARCH_SNIPPET_BEFORE = 40;
const SEARCH_SNIPPET_AFTER = 80;
const SEARCH_SNIPPET_MAX = 400;
/** 内容搜索永远跳过的目录名(即使用户在树里关闭了噪声过滤,也不爬 node_modules 等)。 */
const SEARCH_ALWAYS_IGNORED = new Set(DEFAULT_IGNORED);
/** @internal 大文件行起始字节缓存(key=绝对路径),供单元测试断言,不构成公开 API。 */
const lineIndexCache = /* @__PURE__ */ new Map();
async function readJsonBody(req) {
	let raw = "";
	for await (const chunk of req) raw += typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf-8");
	try {
		const parsed = JSON.parse(raw);
		return parsed !== null && typeof parsed === "object" ? parsed : {};
	} catch {
		return {};
	}
}
function writeJson(res, value, status = 200) {
	res.writeHead(status, {
		"content-type": "application/json; charset=utf-8",
		"cache-control": "no-cache"
	});
	res.end(JSON.stringify(value));
}
/** @internal 把「工作区根目录 + 相对路径」解析为绝对路径,并校验 rel 不含危险段。 */
function resolveRel(root, rel) {
	if (root === "") return { error: "missing-root" };
	if (rel !== "") {
		if (rel.split("/").some((s) => s === "" || s === "." || s === "..")) return { error: "bad-rel" };
	}
	return { abs: rel === "" ? root : root.replace(/\/+$/, "") + "/" + rel };
}
/** @internal 列一个目录层级(目录优先、按名排序、噪声目录过滤、400 上限)。 */
async function listDir(abs, baseRel) {
	const dirents = await readdir(abs, { withFileTypes: true });
	const out = [];
	for (const d of dirents) {
		if (d.name === ".DS_Store") continue;
		if (d.isDirectory() && cfg.ignore.includes(d.name)) continue;
		const target = join(abs, d.name);
		let size = null;
		if (d.isFile()) try {
			size = (await stat(target)).size;
		} catch {}
		out.push({
			name: d.name,
			type: d.isDirectory() ? "directory" : "file",
			path: target,
			rel: baseRel === "" ? d.name : baseRel + "/" + d.name,
			size
		});
	}
	out.sort((a, b) => a.type !== b.type ? a.type === "directory" ? -1 : 1 : a.name.localeCompare(b.name));
	const truncated = out.length > cfg.max;
	return {
		entries: truncated ? out.slice(0, cfg.max) : out,
		truncated
	};
}
/**
* 按行读取 [offset, offset+limit) 一页内容。
* 小文件(≤4MB)整读、行数精确;大文件块扫描定位行区间,行数未知(null)。
*/
/** @internal 按行读取一页内容。 */
async function readLinesPage(abs, offset, limit) {
	const size = (await stat(abs)).size;
	if (size <= SMALL_FILE_MAX) {
		const lines = (await readFile(abs)).toString("utf-8").split("\n");
		if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
		const page = lines.slice(offset, offset + limit);
		return {
			content: page.join("\n"),
			startLine: offset,
			lineCount: lines.length,
			hasMore: offset + page.length < lines.length
		};
	}
	return pageScanLarge(abs, size, offset, limit);
}
/** @internal 大文件分页:增量缓存每行起始字节,翻页复用已扫描结果,避免每页从头重扫 O(n)。 */
async function pageScanLarge(abs, size, offset, limit) {
	const target = offset + limit;
	const fh = await open(abs, "r");
	try {
		if (target > MAX_CACHED_LINES) {
			let pos = 0;
			let newlines = 0;
			let startByte = offset === 0 ? 0 : -1;
			let endByte = -1;
			while (pos < size && endByte === -1) {
				const want = Math.min(PAGE_SCAN_CHUNK, size - pos);
				const chunk = Buffer.allocUnsafe(want);
				await fh.read(chunk, 0, want, pos);
				let idx = chunk.indexOf(10);
				while (idx !== -1) {
					newlines++;
					if (newlines === offset) startByte = pos + idx + 1;
					if (newlines === target) {
						endByte = pos + idx + 1;
						break;
					}
					idx = chunk.indexOf(10, idx + 1);
				}
				pos += want;
			}
			if (startByte === -1) startByte = size;
			if (endByte === -1) endByte = size;
			const len = endByte - startByte;
			const buf = len > 0 ? Buffer.allocUnsafe(len) : Buffer.alloc(0);
			if (len > 0) await fh.read(buf, 0, len, startByte);
			return {
				content: buf.toString("utf-8").replace(/\n$/, ""),
				startLine: offset,
				lineCount: null,
				hasMore: endByte < size
			};
		}
		let cached = lineIndexCache.get(abs);
		if (!cached || cached.size !== size) {
			if (lineIndexCache.size >= LINE_CACHE_MAX_FILES) lineIndexCache.clear();
			cached = {
				offsets: [0],
				scannedBytes: 0,
				size
			};
			lineIndexCache.set(abs, cached);
		}
		while (cached.offsets.length <= target && cached.scannedBytes < size) {
			const pos = cached.scannedBytes;
			const want = Math.min(PAGE_SCAN_CHUNK, size - pos);
			const chunk = Buffer.allocUnsafe(want);
			await fh.read(chunk, 0, want, pos);
			let idx = chunk.indexOf(10);
			while (idx !== -1) {
				cached.offsets.push(pos + idx + 1);
				idx = chunk.indexOf(10, idx + 1);
			}
			cached.scannedBytes = pos + want;
		}
		const startByte = offset < cached.offsets.length ? cached.offsets[offset] : size;
		const endByte = target < cached.offsets.length ? cached.offsets[target] : size;
		const len = endByte - startByte;
		const buf = len > 0 ? Buffer.allocUnsafe(len) : Buffer.alloc(0);
		if (len > 0) await fh.read(buf, 0, len, startByte);
		const fullyScanned = cached.scannedBytes >= size;
		const lastOffset = cached.offsets[cached.offsets.length - 1];
		const lineCount = fullyScanned ? cached.offsets.length - (lastOffset === size ? 1 : 0) : null;
		return {
			content: buf.toString("utf-8").replace(/\n$/, ""),
			startLine: offset,
			lineCount,
			hasMore: endByte < size
		};
	} finally {
		await fh.close();
	}
}
/** @internal 嗅探是否二进制(NUL 字节),只读前 8KB。 */
async function sniffBinary(abs, size) {
	const probe = Buffer.alloc(Math.min(8192, size));
	if (probe.length === 0) return false;
	const fh = await open(abs, "r");
	try {
		await fh.read(probe, 0, probe.length, 0);
	} finally {
		await fh.close();
	}
	return probe.includes(0);
}
/** @internal 递归收集目录树节点(树根相对 rel 从 '' 开始;受深度/条目预算限制)。 */
async function buildTreeNodes(abs, rel, depth, budget, out) {
	if (depth < 0 || budget.remaining <= 0) return;
	const { entries } = await listDir(abs, rel);
	for (const e of entries) {
		if (budget.remaining <= 0) break;
		out.push({
			name: e.name,
			type: e.type,
			rel: e.rel
		});
		budget.remaining--;
		if (e.type === "directory") await buildTreeNodes(e.path, e.rel, depth - 1, budget, out);
	}
}
/**
* @internal 工作区内容搜索:逐行子串匹配(大小写不敏感)。
*
* 安全与性能边界:
* - 路径经 resolveRel 约束在 root 内;噪声目录(DEFAULT_IGNORED ∪ cfg.ignore)不进入;
* - 二进制(sniffBinary)与 >maxFileBytes 的文件跳过;
* - 受 maxFiles / maxHits / maxPerFile 三重上限约束,超限置 truncated 并立即停止。
*/
async function searchContent(root, query, opts = {}) {
	const needle = query.trim().toLowerCase();
	if (needle === "") return {
		ok: true,
		hits: [],
		scanned: 0,
		truncated: false
	};
	const resolved = resolveRel(root, "");
	if ("error" in resolved) return {
		ok: false,
		error: resolved.error,
		hits: [],
		scanned: 0,
		truncated: false
	};
	const maxHits = Math.max(1, opts.maxHits ?? SEARCH_MAX_HITS);
	const maxFiles = Math.max(1, opts.maxFiles ?? SEARCH_MAX_FILES);
	const maxFileBytes = Math.max(1, opts.maxFileBytes ?? SEARCH_MAX_FILE_BYTES);
	const maxPerFile = Math.max(1, opts.maxPerFile ?? SEARCH_MAX_PER_FILE);
	const hits = [];
	let scanned = 0;
	let truncated = false;
	const scanFile = async (abs, rel, name) => {
		if (truncated || hits.length >= maxHits) return;
		try {
			const info = await stat(abs);
			if (!info.isFile() || info.size === 0 || info.size > maxFileBytes) return;
			if (await sniffBinary(abs, info.size)) return;
			const lines = (await readFile(abs)).toString("utf-8").split("\n");
			const lowerLines = lines.map((l) => l.toLowerCase());
			let perFile = 0;
			for (let i = 0; i < lines.length && perFile < maxPerFile; i++) {
				if (hits.length >= maxHits) {
					truncated = true;
					break;
				}
				const start = lowerLines[i].indexOf(needle);
				if (start === -1) continue;
				const end = start + needle.length;
				const winStart = Math.max(0, start - SEARCH_SNIPPET_BEFORE);
				const rawWin = lines[i].slice(winStart, end + SEARCH_SNIPPET_AFTER);
				const snippet = rawWin.length > SEARCH_SNIPPET_MAX ? rawWin.slice(0, SEARCH_SNIPPET_MAX) : rawWin;
				hits.push({
					rel,
					name,
					line: i + 1,
					text: snippet,
					start: start - winStart,
					end: Math.min(snippet.length, end - winStart)
				});
				perFile++;
			}
		} catch {}
	};
	const walk = async (abs, rel) => {
		if (truncated || scanned >= maxFiles) return;
		let dirents;
		try {
			dirents = await readdir(abs, { withFileTypes: true });
		} catch {
			return;
		}
		for (const d of dirents) {
			if (truncated || scanned >= maxFiles) {
				truncated = true;
				return;
			}
			const childAbs = join(abs, d.name);
			const childRel = rel === "" ? d.name : `${rel}/${d.name}`;
			if (d.isDirectory()) {
				if (SEARCH_ALWAYS_IGNORED.has(d.name) || cfg.ignore.includes(d.name)) continue;
				await walk(childAbs, childRel);
			} else if (d.isFile()) {
				scanned++;
				await scanFile(childAbs, childRel, d.name);
			}
		}
	};
	await walk(resolved.abs, "");
	if (scanned >= maxFiles || hits.length >= maxHits) truncated = true;
	return {
		ok: true,
		hits,
		scanned,
		truncated
	};
}
/**
* 插件持久化配置(DSH 0.1.7+ settings 域)。
*
* 声明在 Host 入口上后,DSH 会把带 `.volatile()` 的字段投影为「可热编辑」表单:
* - 持久化到当前 Profile 的组合配置(重启后依然生效);
* - Web 设置页 / 插件管理器可直接编辑,无需重挂载插件;
* - 客户端经 `configForms.get('workspace-explorer')` 读写同一份值。
*
* 字段集合必须与客户端 WsCfg(面板设置)一一对应,顺序即展示顺序。
*/
const Config = z.object({
	hideNoise: z.boolean().default(true).volatile(),
	showSize: z.boolean().default(true).volatile(),
	refStyle: z.union(["relative", "absolute"]).default("relative").volatile(),
	peekLines: z.union([
		30,
		60,
		120
	]).default(60).volatile(),
	width: z.union([
		320,
		384,
		480
	]).default(384).volatile()
});
/** 读取 volatile 配置句柄(或裸值)中的布尔值,失败返回 fallback。 */
function readBool(v, fallback) {
	let raw = v;
	if (typeof v === "object" && v !== null && typeof v.get === "function") try {
		raw = v.get();
	} catch {
		raw = void 0;
	}
	return typeof raw === "boolean" ? raw : fallback;
}
/** 读取 volatile 配置句柄(或裸值)中的有限数字,失败返回 fallback。 */
function readNum(v, fallback) {
	let raw = v;
	if (typeof v === "object" && v !== null && typeof v.get === "function") try {
		raw = v.get();
	} catch {
		raw = void 0;
	}
	return typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
}
var src_default = {
	inject: ["webServer"],
	Config,
	apply(ctx, config) {
		if (config !== void 0 && config !== null && typeof config === "object") {
			cfg.ignore = readBool(config.hideNoise, true) ? [...DEFAULT_IGNORED] : [];
			cfg.peekMaxLines = Math.min(500, Math.max(10, Math.floor(readNum(config.peekLines, 60))));
		}
		for (const route of createRoutes(ctx)) ctx.effect(() => ctx.webServer.register(route));
	}
};
/**
* 构建本插件的全部 `/dsh-we/api/*` 路由。
*
* 每条路由都必须先过 `rejectRequest`(方法/Origin/content-type);带路径的路由
* 还必须过 `rejectRoot`(工作区白名单)与 `staysInsideRoot`(符号链接逃逸)。
* 拆成独立函数是为了让测试能遍历整张路由表,防止将来新增路由漏掉门禁。
*/
function createRoutes(ctx) {
	const trustedOrigin = () => {
		try {
			const webServer = ctx.get("webServer");
			return typeof webServer?.getOrigin === "function" ? webServer.getOrigin() : null;
		} catch {
			return null;
		}
	};
	let warnedNoRegistry = false;
	/** 请求门禁:方法 / Origin / content-type。 */
	const rejectRequest = (req, res) => {
		const bad = guardRequest(req, trustedOrigin());
		if (bad === null) return false;
		writeJson(res, {
			ok: false,
			error: bad.error
		}, bad.status);
		return true;
	};
	/** 根目录门禁:只允许宿主已登记的工作区(及其子目录)。 */
	const rejectRoot = (res, root) => {
		const roots = registeredWorkspaceRoots(ctx);
		if (roots === null && !warnedNoRegistry) {
			warnedNoRegistry = true;
			console.warn("[dsh-workspace-explorer] workspaceRegistry unavailable: legacy routes accept any root path");
		}
		if (isRootAllowed(roots, root)) return false;
		writeJson(res, {
			ok: false,
			error: "root-not-allowed"
		}, 403);
		return true;
	};
	return [
		{
			kind: "exact",
			path: "/dsh-we/api/config",
			handler: async (req, res) => {
				if (rejectRequest(req, res)) return;
				const body = await readJsonBody(req);
				if (Array.isArray(body.ignore)) cfg.ignore = body.ignore.map((s) => String(s)).filter((s) => s !== "");
				if (typeof body.max === "number" && body.max >= 1 && body.max <= 2e3) cfg.max = Math.floor(body.max);
				if (typeof body.peekMaxLines === "number" && body.peekMaxLines >= 10 && body.peekMaxLines <= 500) cfg.peekMaxLines = Math.floor(body.peekMaxLines);
				return writeJson(res, {
					ok: true,
					ignore: cfg.ignore,
					max: cfg.max,
					peekMaxLines: cfg.peekMaxLines
				});
			}
		},
		{
			kind: "exact",
			path: "/dsh-we/api/list",
			handler: async (req, res) => {
				if (rejectRequest(req, res)) return;
				const body = await readJsonBody(req);
				const rel = String(body.rel ?? "");
				const rootArg = String(body.root ?? body.path ?? "");
				if (rejectRoot(res, rootArg)) return;
				const resolved = resolveRel(rootArg, rel);
				if ("error" in resolved) return writeJson(res, {
					ok: false,
					error: resolved.error
				});
				const abs = resolved.abs;
				if (!await staysInsideRoot(rootArg, abs)) return writeJson(res, {
					ok: false,
					error: "path-escapes-root"
				}, 403);
				try {
					const { entries, truncated } = await listDir(abs, rel);
					return writeJson(res, {
						ok: true,
						path: abs,
						rel,
						entries,
						truncated
					});
				} catch (err) {
					return writeJson(res, {
						ok: false,
						error: err instanceof Error ? err.message : String(err)
					});
				}
			}
		},
		{
			kind: "exact",
			path: "/dsh-we/api/peek",
			handler: async (req, res) => {
				if (rejectRequest(req, res)) return;
				const body = await readJsonBody(req);
				if (rejectRoot(res, String(body.root ?? ""))) return;
				const resolved = resolveRel(String(body.root ?? ""), String(body.rel ?? ""));
				if ("error" in resolved) return writeJson(res, {
					ok: false,
					error: resolved.error
				});
				const path = resolved.abs;
				if (!await staysInsideRoot(String(body.root ?? ""), path)) return writeJson(res, {
					ok: false,
					error: "path-escapes-root"
				}, 403);
				try {
					const size = (await stat(path)).size;
					if (await sniffBinary(path, size)) return writeJson(res, {
						ok: true,
						binary: true,
						size,
						lineCount: null,
						startLine: 0,
						content: "",
						hasMore: false
					});
					if (body.whole === true && size <= WHOLE_MAX_BYTES) {
						const lines = (await readFile(path)).toString("utf-8").split("\n");
						if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
						return writeJson(res, {
							ok: true,
							binary: false,
							size,
							lineCount: lines.length,
							startLine: 0,
							content: lines.join("\n"),
							hasMore: false
						});
					}
					return writeJson(res, {
						ok: true,
						binary: false,
						size,
						...await readLinesPage(path, Math.max(0, Math.floor(Number(body.offset) || 0)), Math.min(2e3, Math.max(1, Math.floor(Number(body.limit) || cfg.peekMaxLines))))
					});
				} catch (err) {
					return writeJson(res, {
						ok: false,
						error: err instanceof Error ? err.message : String(err)
					});
				}
			}
		},
		{
			kind: "exact",
			path: "/dsh-we/api/tree",
			handler: async (req, res) => {
				if (rejectRequest(req, res)) return;
				const body = await readJsonBody(req);
				if (rejectRoot(res, String(body.root ?? ""))) return;
				const resolved = resolveRel(String(body.root ?? ""), String(body.rel ?? ""));
				if ("error" in resolved) return writeJson(res, {
					ok: false,
					error: resolved.error
				});
				const path = resolved.abs;
				if (!await staysInsideRoot(String(body.root ?? ""), path)) return writeJson(res, {
					ok: false,
					error: "path-escapes-root"
				}, 403);
				const depth = Math.min(TREE_MAX_DEPTH, Math.max(1, Math.floor(Number(body.depth) || 3)));
				const maxEntries = Math.min(TREE_MAX_ENTRIES, Math.max(1, Math.floor(Number(body.maxEntries) || 200)));
				try {
					const name = basename(path.replace(/\/+$/, "")) || basename(path);
					const entries = [];
					const budget = { remaining: maxEntries };
					await buildTreeNodes(path, "", depth, budget, entries);
					return writeJson(res, {
						ok: true,
						name,
						entries,
						entryCount: entries.length,
						truncated: budget.remaining <= 0
					});
				} catch (err) {
					return writeJson(res, {
						ok: false,
						error: err instanceof Error ? err.message : String(err)
					});
				}
			}
		},
		{
			kind: "exact",
			path: "/dsh-we/api/search",
			handler: async (req, res) => {
				if (rejectRequest(req, res)) return;
				const body = await readJsonBody(req);
				if (rejectRoot(res, String(body.root ?? ""))) return;
				return writeJson(res, await searchContent(String(body.root ?? ""), String(body.q ?? body.query ?? "")));
			}
		},
		{
			kind: "exact",
			path: "/dsh-we/api/write",
			handler: async (req, res) => {
				if (rejectRequest(req, res)) return;
				const body = await readJsonBody(req);
				if (rejectRoot(res, String(body.root ?? ""))) return;
				const resolved = resolveRel(String(body.root ?? ""), String(body.rel ?? ""));
				if ("error" in resolved) return writeJson(res, {
					ok: false,
					error: resolved.error
				});
				const abs = resolved.abs;
				if (!await staysInsideRoot(String(body.root ?? ""), abs)) return writeJson(res, {
					ok: false,
					error: "path-escapes-root"
				}, 403);
				if (await isSymlinkTarget(abs)) return writeJson(res, {
					ok: false,
					error: "symlink-target"
				}, 403);
				const content = typeof body.content === "string" ? body.content : null;
				if (content === null) return writeJson(res, {
					ok: false,
					error: "missing-content"
				});
				if (Buffer.byteLength(content, "utf-8") > WRITE_MAX_BYTES) return writeJson(res, {
					ok: false,
					error: "too-large"
				}, 413);
				try {
					if (typeof body.expectedSize === "number") try {
						const info = await stat(abs);
						if (info.size !== body.expectedSize) return writeJson(res, {
							ok: false,
							error: "file-changed",
							currentSize: info.size
						});
					} catch {}
					await writeFile(abs, content, "utf-8");
					return writeJson(res, {
						ok: true,
						size: (await stat(abs)).size
					});
				} catch (err) {
					return writeJson(res, {
						ok: false,
						error: err instanceof Error ? err.message : String(err)
					});
				}
			}
		}
	];
}
export { Config, buildTreeNodes, cfg, createRoutes, src_default as default, guardRequest, headerValue, isLoopbackOrigin, isRootAllowed, isSymlinkTarget, isUnderBase, lineIndexCache, listDir, pageScanLarge, readLinesPage, registeredWorkspaceRoots, resolveRel, resolveRootPath, sameOrigin, searchContent, sniffBinary, staysInsideRoot };
