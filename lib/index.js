import z from "@deepseek-ai/schemastery";
import { lstat, realpath, stat } from "node:fs/promises";
import { basename, dirname, normalize, sep } from "node:path";
import { writeFileAtomic } from "@deepseek-ai/dsh-atomic-write";
import { Remote, RemoteError, TypertRemoteService, principalOf } from "@deepseek-ai/dsh-typert-protocol";
import { readRipgrepLines, spawnRipgrep } from "@deepseek-ai/dsh-util-ripgrep";
/** 单次最多扫描的文件数(达到上限即终止 rg,置 truncated)。 */
const SEARCH_MAX_FILES = 4e3;
/** 跳过大于 1MB 的文件。 */
const SEARCH_MAX_FILE_BYTES = 1048576;
/** 搜索进程硬超时:rg 本身很快,超时视为装配/磁盘故障而不是继续拖住一次 UI 搜索。 */
const SEARCH_TIMEOUT_MS = 15e3;
/** 命中行片段:匹配点前保留字符数。 */
const SEARCH_SNIPPET_BEFORE = 40;
/** 命中行片段:匹配点后保留字符数。 */
const SEARCH_SNIPPET_AFTER = 80;
/** 命中行片段总长上限。 */
const SEARCH_SNIPPET_MAX = 400;
/** 进程终止宽限(交给 subprocess provider)。 */
const SEARCH_GRACE_MS = 2e3;
/** stderr 保留上限(失败诊断用)。 */
const SEARCH_STDERR_MAX_BYTES = 32768;
/**
* 内容搜索永远跳过的目录名。
*
* 与目录树/旧搜索一致:即使用户在树里关闭了噪声过滤,也不爬 `node_modules` 等。
* 注意这里刻意**不**尊重 `.gitignore`:旧搜索是「遍历全部文件」的语义,改成
* `--no-ignore` 才能保持命中集合不变;平台按名搜索(workspaceFiles.search)各自
* 尊重 ignore,两者互不影响。
*/
const SEARCH_ALWAYS_IGNORED = [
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
/** 把可调上限折叠成一次搜索的确定值(每一项至少为 1)。 */
function resolveSearchLimits(options = {}) {
	const positive = (value, fallback) => Math.max(1, Number.isFinite(value) === true ? Math.floor(value) : fallback);
	return {
		maxHits: positive(options.maxHits, 100),
		maxFiles: positive(options.maxFiles, SEARCH_MAX_FILES),
		maxFileBytes: positive(options.maxFileBytes, SEARCH_MAX_FILE_BYTES),
		maxPerFile: positive(options.maxPerFile, 3),
		timeoutMs: positive(options.timeoutMs, SEARCH_TIMEOUT_MS)
	};
}
/** 把目录名转成 rg 的字面量 glob 排除项(不解释用户名字里的元字符)。 */
function exclusionGlob(name) {
	return `--glob=!${name.replace(/[\\*?[\]{}!]/gu, "\\$&")}`;
}
/**
* 构造一次搜索的 rg 参数(不含可执行文件:util 会补上 packaged rg 与 `--no-config`)。
* @param query - 非空查询串(调用方已 trim)。
* @param options - 上限与额外忽略目录。
* @returns rg 参数数组;`-e` 之后是查询,避免以 `-` 开头的查询被当作开关。
*/
function buildSearchArgv(query, options = {}) {
	const limits = resolveSearchLimits(options);
	const ignored = /* @__PURE__ */ new Set([...SEARCH_ALWAYS_IGNORED, ...options.ignore ?? []]);
	return [
		"--json",
		"--stats",
		"--fixed-strings",
		"--ignore-case",
		"--hidden",
		"--no-ignore",
		"--no-messages",
		"--sort=path",
		"--path-separator=/",
		"--max-filesize",
		`${String(limits.maxFileBytes)}`,
		"--max-count",
		`${String(limits.maxPerFile)}`,
		...[...ignored].filter((name) => name !== "").map((name) => exclusionGlob(name)),
		"-e",
		query
	];
}
/** 从一行 rg --json 输出中取出匹配行;非 match 记录返回 null。 */
function parseRgMatchLine(record) {
	if (!record.includes("\"type\":\"match\"")) return null;
	let parsed;
	try {
		parsed = JSON.parse(record);
	} catch {
		return null;
	}
	if (parsed === null || typeof parsed !== "object") return null;
	const value = parsed;
	if (value.type !== "match" || value.data === void 0) return null;
	const rel = value.data.path?.text;
	const raw = value.data.lines?.text;
	const line = value.data.line_number;
	if (typeof rel !== "string" || rel === "" || typeof raw !== "string" || typeof line !== "number" || !Number.isFinite(line)) return null;
	return {
		rel,
		line,
		text: raw.replace(/\r?\n$/u, "")
	};
}
/**
* 从一行 rg --json 输出中取出 begin 记录的文件路径;非 begin 记录返回 null。
*
* `--json` 对每个被搜索的文件都发一条 begin(包括零命中的文件),所以它是
* 「已扫描文件数」的流式计数器:达到 `maxFiles` 时据此终止 rg。
*/
function parseRgBeginLine(record) {
	if (!record.includes("\"type\":\"begin\"")) return null;
	let parsed;
	try {
		parsed = JSON.parse(record);
	} catch {
		return null;
	}
	if (parsed === null || typeof parsed !== "object") return null;
	const value = parsed;
	if (value.type !== "begin" || value.data === void 0) return null;
	const rel = value.data.path?.text;
	return typeof rel === "string" && rel !== "" ? rel : null;
}
/** 从 rg --json 的 summary 记录里取 stats(结构子集)。 */
function parseRgSummaryLine(record) {
	if (!record.includes("\"type\":\"summary\"")) return null;
	let parsed;
	try {
		parsed = JSON.parse(record);
	} catch {
		return null;
	}
	if (parsed === null || typeof parsed !== "object") return null;
	const value = parsed;
	if (value.type !== "summary") return null;
	const searches = value.data?.stats?.searches;
	return typeof searches === "number" && Number.isFinite(searches) && searches >= 0 ? { scanned: Math.floor(searches) } : null;
}
/** 命中行片段窗口:与 0.13 的实现逐字一致(前 40 / 后 80,总长 400)。 */
function snippetFor(line, needle) {
	const start = line.toLowerCase().indexOf(needle);
	if (start === -1) return null;
	const end = start + needle.length;
	const winStart = Math.max(0, start - SEARCH_SNIPPET_BEFORE);
	const rawWin = line.slice(winStart, end + SEARCH_SNIPPET_AFTER);
	const snippet = rawWin.length > SEARCH_SNIPPET_MAX ? rawWin.slice(0, SEARCH_SNIPPET_MAX) : rawWin;
	return {
		text: snippet,
		start: start - winStart,
		end: Math.min(snippet.length, end - winStart)
	};
}
/**
* 在一个已有子进程句柄上读取匹配行,按上限提前终止。
*
* 文件数上限不再只在事后看 summary:按 rg 的 begin 记录(每个被搜索文件一条)
* 流式计数,一到 `maxFiles` 就返回 false 让 `readRipgrepLines` 终止子进程;
* 仍保留「summary.searches 超限也置 truncated」作兜底。
*
* @returns 命中、扫描数、是否截断。
*/
async function collectMatches(handle, needle, limits) {
	const hits = [];
	/** 已消费的文件(优先按 begin 记录计数;没有 begin 记录的流退化为按命中路径计数)。 */
	const files = /* @__PURE__ */ new Set();
	let scanned = 0;
	let perFile = 0;
	let lastRel = "";
	let stoppedByHits = false;
	let stoppedByFiles = false;
	/** 记一个已扫描文件;`false` 表示已到 `maxFiles`,消费方应终止 rg。 */
	const consumeFile = (rel) => {
		if (files.has(rel)) return true;
		if (files.size >= limits.maxFiles) {
			stoppedByFiles = true;
			return false;
		}
		files.add(rel);
		return true;
	};
	let run;
	try {
		run = await readRipgrepLines(handle, "\n", (record) => {
			const summary = parseRgSummaryLine(record);
			if (summary !== null) {
				scanned = summary.scanned;
				return true;
			}
			const begin = parseRgBeginLine(record);
			if (begin !== null) return consumeFile(begin);
			const match = parseRgMatchLine(record);
			if (match === null) return true;
			if (!consumeFile(match.rel)) return false;
			if (match.rel !== lastRel) {
				lastRel = match.rel;
				perFile = 0;
			}
			if (perFile >= limits.maxPerFile) return true;
			if (hits.length >= limits.maxHits) {
				stoppedByHits = true;
				return false;
			}
			const snippet = snippetFor(match.text, needle);
			if (snippet === null) return true;
			hits.push({
				rel: match.rel,
				name: basename(match.rel),
				line: match.line,
				text: snippet.text,
				start: snippet.start,
				end: snippet.end
			});
			perFile += 1;
			if (hits.length >= limits.maxHits) {
				stoppedByHits = true;
				return false;
			}
			return true;
		});
	} catch (error) {
		handle.terminate();
		throw error;
	}
	const observed = scanned > 0 ? scanned : files.size;
	return {
		hits,
		scanned: observed,
		truncated: run.stopped || stoppedByHits || stoppedByFiles || observed > 0 && observed > limits.maxFiles,
		stopped: run.stopped
	};
}
/** 把子进程退出事实翻译成可读诊断。 */
function outcomeFailure(outcome, stderr) {
	if (outcome.signal !== null && outcome.signal !== void 0) return `signal ${String(outcome.signal)}`;
	if (outcome.exitCode === 0 || outcome.exitCode === 1) return null;
	if (outcome.exitCode === 2) return null;
	return `exit ${String(outcome.exitCode)}${stderr === "" ? "" : `: ${stderr}`}`;
}
/**
* 在工作区内做内容搜索。
*
* @param subprocess - 宿主子进程服务(平台 `ctx.subprocess`)。
* @param root - 已校验的绝对工作区根目录。
* @param request - 查询与额外忽略目录。
* @param options - 上限(测试可调)。
* @param signal - 调用方取消信号。
* @param launcher - 可注入的 rg 启动器(默认 `spawnRipgrep`)。
*/
async function searchContent(subprocess, root, request, options = {}, signal, launcher = spawnRipgrep) {
	const needle = request.query.trim().toLowerCase();
	if (needle === "") return {
		ok: true,
		hits: [],
		scanned: 0,
		truncated: false
	};
	const limits = resolveSearchLimits(options);
	const timeout = new AbortController();
	const timer = setTimeout(() => {
		timeout.abort(/* @__PURE__ */ new Error("search-timeout"));
	}, limits.timeoutMs);
	const combined = signal === void 0 ? timeout.signal : AbortSignal.any([signal, timeout.signal]);
	try {
		combined.throwIfAborted();
		let handle;
		try {
			handle = await launcher(subprocess, {
				argv: buildSearchArgv(request.query.trim(), {
					...options,
					ignore: request.ignore
				}),
				cwd: root,
				stdio: {
					stdin: "ignore",
					stdout: "pipe",
					stderr: { maxBytes: SEARCH_STDERR_MAX_BYTES }
				},
				graceMs: SEARCH_GRACE_MS,
				signal: combined
			});
		} catch (error) {
			if (signal?.aborted === true) throw signal.reason ?? error;
			if (timeout.signal.aborted) return {
				ok: false,
				error: "search-timeout",
				hits: [],
				scanned: 0,
				truncated: true
			};
			return {
				ok: false,
				error: error instanceof Error ? error.message : String(error),
				hits: [],
				scanned: 0,
				truncated: false
			};
		}
		let collected = {
			hits: [],
			scanned: 0,
			truncated: false,
			stopped: false
		};
		try {
			collected = await collectMatches(handle, needle, limits);
		} catch (error) {
			if (signal?.aborted === true) throw signal.reason ?? error;
			if (timeout.signal.aborted) return {
				ok: false,
				error: "search-timeout",
				hits: [],
				scanned: collected.scanned,
				truncated: true
			};
			return {
				ok: false,
				error: error instanceof Error ? error.message : String(error),
				hits: collected.hits,
				scanned: collected.scanned,
				truncated: collected.truncated
			};
		}
		const stderr = handle.collected?.stderr?.readFrom?.(0)?.text?.trim?.() ?? "";
		const run = await Promise.resolve(handle.done);
		const failure = collected.stopped ? null : outcomeFailure(run, stderr);
		if (failure !== null) return {
			ok: false,
			error: failure,
			hits: collected.hits,
			scanned: collected.scanned,
			truncated: collected.truncated
		};
		return {
			ok: true,
			hits: collected.hits,
			scanned: collected.scanned,
			truncated: collected.truncated || run.exitCode === 2
		};
	} finally {
		clearTimeout(timer);
	}
}
// src/host/remote.ts
/**
* dsh-workspace-explorer — Host 半区(一等 Typert Remote 服务)
*
* 0.14 起本插件不再注册任何 `/dsh-we/api/*` HTTP 路由:写入与内容搜索是
* `workspaceExplorer` Remote 命名空间的两个方法,由平台 Gateway 负责
* Peer 身份、授权、参数校验、取消与传输。
*
* - `write`          : 保存面板编辑的文本文件(原子替换、拒绝工作区外路径、
*                      拒绝符号链接目标、8MB 上限、按 `expectedSize`/`expectedVersion`
*                      检测外部改动);
* - `contentSearch`  : 工作区内容搜索(平台打包 ripgrep,有界、可取消)。
*
* 关于校验:本包没有构建期 Typert 生成产物(生成器只支持 DSH 单仓
* `tsconfig.host.json` + `packages/` 布局,见 ROADMAP 0.14 spike),因此网关走
* **SRC 反射回退**:它只校验参数是 JSON 安全值,不校验业务类型。所以每个方法
* **自己**做完整的入参校验——这正是原先 `guardRequest`/`rejectRoot`/
* `staysInsideRoot` 那层守卫的替代品,也是安全边界。0.14.1 起校验是严格的:
* 字段出现过就必须合法(路径非空/无 NUL/≤4096,查询 trim 后非空且 ≤200,
* 上限为正整数且只能收紧),否则抛 `workspace-explorer/bad-request`,不再
* 静默丢弃畸形字段。
*
* 路径安全仍然保留原先的三层:
* 1. 根目录白名单:只允许宿主已登记的工作区、部署 workspace 根、或本次调用的
*    Session cwd(取不到任何根即默认拒绝);
* 2. `resolveRel`:拒绝 `..`/`.`/空段;
* 3. `realpath` 包含性复核 + 符号链接目标拒绝。
*
* @module @deepseek-ai/dsh-workspace-explorer/host/remote
*/
var __runInitializers = function(thisArg, initializers, value) {
	var useValue = arguments.length > 2;
	for (var i = 0; i < initializers.length; i++) value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
	return useValue ? value : void 0;
};
var __esDecorate = function(ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
	function accept(f) {
		if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected");
		return f;
	}
	var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
	var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
	var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
	var _, done = false;
	for (var i = decorators.length - 1; i >= 0; i--) {
		var context = {};
		for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
		for (var p in contextIn.access) context.access[p] = contextIn.access[p];
		context.addInitializer = function(f) {
			if (done) throw new TypeError("Cannot add initializers after decoration has completed");
			extraInitializers.push(accept(f || null));
		};
		var result = (0, decorators[i])(kind === "accessor" ? {
			get: descriptor.get,
			set: descriptor.set
		} : descriptor[key], context);
		if (kind === "accessor") {
			if (result === void 0) continue;
			if (result === null || typeof result !== "object") throw new TypeError("Object expected");
			if (_ = accept(result.get)) descriptor.get = _;
			if (_ = accept(result.set)) descriptor.set = _;
			if (_ = accept(result.init)) initializers.unshift(_);
		} else if (_ = accept(result)) {
			if (kind === "field") initializers.unshift(_);
			else descriptor[key] = _;
		}
	}
	if (target) Object.defineProperty(target, contextIn.name, descriptor);
	done = true;
};
/** 单次写入上限:超过即拒绝(原 `WRITE_MAX_BYTES`,防止一次调用把宿主内存/磁盘打满)。 */
const WRITE_MAX_BYTES = 8388608;
/** 路径类字段(根目录 / 相对路径)的字符数上限:病态输入在进入 fs 之前就被拒绝。 */
const PATH_MAX_CHARS = 4096;
/** 查询串(trim 后)的字符数上限。 */
const QUERY_MAX_CHARS = 200;
/** 额外忽略目录名的字符数上限。 */
const EXCLUDED_NAME_MAX_CHARS = 256;
/** 额外忽略目录的最大条目数。 */
const EXCLUDED_MAX_ENTRIES = 100;
/** Remote 命名空间 / Cordis 服务键。 */
const EXPLORER_NAMESPACE = "workspaceExplorer";
/** 把路径折叠成可与白名单比较的绝对路径(折叠 `..`/`.`/重复分隔符)。 */
function resolveRootPath(root) {
	if (typeof root !== "string" || root.trim() === "") return null;
	const candidate = root.trim();
	if (!(candidate.startsWith("/") || /^[A-Za-z]:[\\/]/u.test(candidate) || candidate.startsWith("\\\\"))) return null;
	const trimmed = normalize(candidate).replace(/[\\/]+$/u, "");
	if (trimmed === "") return sep;
	if (/^[A-Za-z]:$/u.test(trimmed)) return trimmed + sep;
	return trimmed;
}
/** `resolved` 是否等于 `base` 或位于其下(根目录自带分隔符)。 */
function isUnder(base, resolved) {
	if (resolved === base) return true;
	return base.endsWith(sep) ? resolved.startsWith(base) : resolved.startsWith(base + sep);
}
/**
* 路径对比用的规范形式:Unicode NFC 归一化(避免同一名字的 NFD/NFC 两种写法
* 在 macOS 上被当成两条不同路径),Windows 上再折叠大小写。
*
* @param path - 已由 `realpath` 解析过的真实路径。
* @param caseInsensitive - 是否忽略大小写;默认 Windows 忽略、其它平台区分。
*/
function canonicalPathForCompare(path, caseInsensitive = process.platform === "win32") {
	const normalized = path.normalize("NFC");
	return caseInsensitive ? normalized.toLowerCase() : normalized;
}
/**
* 真实路径包含性判定(对比前先做 NFC / 平台大小写归一化)。
*
* @param base - 允许根的真实路径。
* @param resolved - 目标(或请求根)的真实路径。
* @param caseInsensitive - 是否忽略大小写;默认按平台。
*/
function isUnderRealPath(base, resolved, caseInsensitive = process.platform === "win32") {
	return isUnder(canonicalPathForCompare(base, caseInsensitive), canonicalPathForCompare(resolved, caseInsensitive));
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
* 解析请求根命中的允许根,并用 **允许根的真实路径** 做二次包含性判定。
*
* 这是符号链接逃逸的修复点:旧实现只做词法白名单比较,然后在
* `staysInsideRoot(请求 root, 目标)` 里以「请求 root 的真实路径」为锚点,
* 于是 `registered/link -> /tmp/out` 这种请求根会因为 realRoot 与 realTarget
* 都变成 `/tmp/out` 而被判为「在根内」。这里改成:
* 1. 词法上仍要求请求根落在某个允许根之下;
* 2. 对 **允许根** 与 **请求根** 都取 realpath;
* 3. 请求根的真实路径必须仍落在允许根的真实路径之下(多重软链由 realpath 解析,
*    NFC / Windows 大小写归一化后比较)。
*
* @param roots - 允许根目录;`null`/空列表默认拒绝。
* @param root - 请求的根目录(绝对路径)。
* @returns 命中信息;词法或真实路径任一不满足时返回 `null`。
*/
async function resolveAllowedRealRoot(roots, root) {
	if (roots === null || roots.length === 0) return null;
	const requested = resolveRootPath(root);
	if (requested === null) return null;
	for (const candidate of roots) {
		const base = resolveRootPath(candidate);
		if (base === null || !isUnder(base, requested)) continue;
		let realBase;
		let realRequested;
		try {
			realBase = await realpath(base);
			realRequested = await realpath(requested);
		} catch {
			continue;
		}
		if (!isUnderRealPath(realBase, realRequested)) continue;
		return {
			requested,
			allowedRoot: base,
			realRoot: realBase,
			realRequested
		};
	}
	return null;
}
/**
* 目标(真实路径)是否仍在 **允许根的真实路径** 之内。
*
* 与 {@link staysInsideRoot} 的区别是锚点来自白名单根的真实路径,而不是请求
* 根的真实路径——后者本身可能是指向工作区外的符号链接(M5)。
*
* @param realRoot - 允许根的 realpath 结果。
* @param targetAbs - 待写入/搜索的目标绝对路径(可以尚不存在)。
*/
async function staysInsideRealRoot(realRoot, targetAbs) {
	const realTarget = await realpathOfNearest(targetAbs);
	if (realTarget === null) return false;
	return isUnderRealPath(realRoot, realTarget);
}
/** 拒绝符号链接目标(realpath 已解析,这里防「检查后被替换成链接」的竞态)。 */
async function isSymlinkTarget(targetAbs) {
	try {
		return (await lstat(targetAbs)).isSymbolicLink();
	} catch {
		return false;
	}
}
/** `.git` 目录名(比较前折叠大小写与 Windows 的尾随点/空格别名)。 */
const GIT_DIR_NAME = ".git";
/**
* 单个路径段是否是 `.git` 的等价写法。
*
* - 大小写不敏感:`.GIT` / `.Git` 也拒绝(即使在大小写敏感的 POSIX 上,多拒
*   一个不会误伤正常源码,却能避免「换平台/换文件系统后变成 `.git`」);
* - Windows 会去掉段尾的点与空格:`.git.` / `.git ` 同样指向 `.git`;
* - Unicode NFC 归一化,避免分解形式绕过。
*/
function isGitSegment(segment) {
	return segment.normalize("NFC").replace(/[. ]+$/u, "").toLowerCase() === GIT_DIR_NAME;
}
/**
* 绝对或相对路径是否含任一 `.git` 等价段(同时按 `/` 与 `\` 切分)。
* @param path - 已解析或待解析的路径字符串。
* @returns 命中 `.git` 段时为 true。
*/
function hasGitSegment(path) {
	return path.split(/[\\/]+/u).some((segment) => isGitSegment(segment));
}
/**
* 原子写前的再复核:父目录的 realpath 与目标都必须仍落在允许根的真实路径内。
*
* 首次 `staysInsideRealRoot` / `isSymlinkTarget` 与 `writeFileAtomic` 之间存在
* 一个可被并发替换父目录的窗口;在真正落盘前立刻重查:
* - 目标当前是符号链接 → `symlink-target`(拒绝写穿 / 拒绝替换链接);
* - 父目录(或尚不存在的父目录的最近已存在祖先)realpath 越界 → `parent-escapes`;
* - 目标已存在时其 realpath 也必须仍在根内;
* - 解析后的真实目标含 `.git` 段(例如工作区里 `alias -> .git` 的符号链接)
*   → `protected-path`,堵住绕过词法 `.git` 检查的路径。
*
* 注意:Node 的 `fs` 没有 `openat`/目录 fd 绑定路径的便携 API,最终复核之后到
* `writeFileAtomic` 的 `rename` 之间仍是理论上的极窄窗口;这层复核把「检查→写入」
* 从一次校验收紧到紧邻落盘前的再校验,并把可稳定复现的替换窗口关掉。
*
* @param realRoot - 允许根的真实路径(锚点)。
* @param targetAbs - 待写入的绝对路径。
*/
async function checkWriteTarget(realRoot, targetAbs) {
	if (await isSymlinkTarget(targetAbs)) return "symlink-target";
	const realTarget = await realpathOfNearest(targetAbs);
	if (realTarget === null || !isUnderRealPath(realRoot, realTarget)) return "parent-escapes";
	if (hasGitSegment(realTarget)) return "protected-path";
	if (canonicalPathForCompare(realTarget) === canonicalPathForCompare(realRoot)) return "ok";
	const realParent = await realpathOfNearest(dirname(targetAbs));
	if (realParent === null || !isUnderRealPath(realRoot, realParent)) return "parent-escapes";
	return "ok";
}
/**
* 把「根目录 + 相对路径」解析为绝对路径,并校验 rel 不含危险段。
* @returns 绝对路径或错误码(与旧实现一致)。
*/
function resolveRel(root, rel) {
	if (root === "") return { error: "missing-root" };
	if (rel !== "") {
		if (rel.includes("\\")) return { error: "bad-rel" };
		const segs = rel.split("/");
		if (segs.some((s) => s === "" || s === "." || s === "..")) return { error: "bad-rel" };
		if (segs.some(isGitSegment)) return { error: "protected-path" };
	}
	return { abs: rel === "" ? root : root.replace(/\/+$/u, "") + "/" + rel };
}
/** 文件的新鲜度标记:大小 + mtime(不解析、只做相等比较)。 */
function versionOf(info) {
	return `${String(info.size)}:${String(Math.trunc(info.mtimeMs))}`;
}
/**
* 平台 `workspaceFiles` 的 freshness token —— 客户端把平台读到的 `version`
* 原样当 `expectedVersion` 发回来时,必须用同一格式才比得中。
*
* 平台把它定义成 opaque token(客户端不解析),格式由
* `@deepseek-ai/dsh-util-file-operations` 的 `versionOf` 生成:
* `${dev}:${ino}:${size}:${mtimeNs}:${ctimeNs}`(BigIntStats)。这里只做
* **兼容读取**:本服务自己的 token 仍是 {@link versionOf},新 token 由本服务
* 自己的写入返回,不依赖平台格式。
*
* @param abs - 绝对路径。
* @returns 平台格式的 token;文件不可 stat 时为 `null`(由调用方按不匹配处理)。
*/
async function platformVersionOf(abs) {
	try {
		const info = await stat(abs, { bigint: true });
		return `${String(info.dev)}:${String(info.ino)}:${String(info.size)}:${String(info.mtimeNs)}:${String(info.ctimeNs)}`;
	} catch {
		return null;
	}
}
/**
* 判断请求里的 `expectedVersion` 是否仍描述磁盘上的这份文件。
*
* 两种 token 都接受:本服务的 `size:mtimeMs`,以及客户端从平台读接口带回来的
* `dev:ino:size:mtimeNs:ctimeNs`。后者是为了让编辑器的冲突检测在 0.3 平台
* 上仍然生效(平台自 0.3 起把 `version` 定义成 opaque token,0.2 客户端直接
* 透传)。
*
* @param abs - 目标绝对路径。
* @param previous - 写入前的 stat(文件已存在)。
* @param expected - 请求携带的 token。
* @returns 是否匹配。
*/
async function freshnessMatches(abs, previous, expected) {
	if (versionOf(previous) === expected) return true;
	const platform = await platformVersionOf(abs);
	return platform !== null && platform === expected;
}
/** 构造 `bad-request` 错误(字段名可选,便于客户端定位)。 */
function badRequest(message, field) {
	return new RemoteError("workspace-explorer/bad-request", message, field === void 0 ? {} : { field });
}
/** 校验请求体是非 null、非数组的对象。 */
function requestRecord(raw, label) {
	if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw badRequest(`${label} requires a request object`);
	return raw;
}
/** 必填路径字段:非空、不含 NUL、长度有界。包含性/符号链接属于安全层,不在这里判断。 */
function requiredPath(value, field) {
	if (typeof value !== "string" || value.trim() === "") throw badRequest(`${field} must be a non-empty string`, field);
	if (value.includes("\0")) throw badRequest(`${field} must not contain NUL`, field);
	if (value.length > PATH_MAX_CHARS) throw badRequest(`${field} must be at most ${String(PATH_MAX_CHARS)} characters`, field);
	return value;
}
/** 可选字符串字段:出现过就必须是字符串(不再静默丢弃类型错误)。 */
function optionalStringField(value, field) {
	if (value === void 0) return void 0;
	if (typeof value !== "string") throw badRequest(`${field} must be a string`, field);
	return value;
}
/** 可选非负整数字段:出现过就必须是有限非负整数。 */
function optionalCount(value, field) {
	if (value === void 0) return void 0;
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw badRequest(`${field} must be a finite non-negative integer`, field);
	return value;
}
/** 可选上限字段:必须是正整数,并按服务端上限收窄(请求只能收紧,不能放宽)。 */
function optionalLimit(value, field, cap) {
	if (value === void 0) return void 0;
	if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) throw badRequest(`${field} must be a finite positive integer`, field);
	return Math.min(value, cap);
}
/** 额外忽略目录名列表:非空字符串数组,单项长度与条目总数都有界。 */
function optionalExcludedNames(value, field) {
	if (value === void 0) return void 0;
	if (!Array.isArray(value)) throw badRequest(`${field} must be an array of directory names`, field);
	if (value.length > EXCLUDED_MAX_ENTRIES) throw badRequest(`${field} must contain at most ${String(EXCLUDED_MAX_ENTRIES)} entries`, field);
	return value.map((entry, index) => {
		if (typeof entry !== "string" || entry.trim() === "") throw badRequest(`${field}[${String(index)}] must be a non-empty string`, field);
		if (entry.includes("\0")) throw badRequest(`${field}[${String(index)}] must not contain NUL`, field);
		if (entry.length > EXCLUDED_NAME_MAX_CHARS) throw badRequest(`${field}[${String(index)}] must be at most ${String(EXCLUDED_NAME_MAX_CHARS)} characters`, field);
		return entry;
	});
}
/**
* 校验一次写入请求的字段形状(SRC 回退不做类型校验,这里是唯一兜底)。
*
* 在碰文件系统之前拒绝:非对象请求、空/NUL/超长路径、非字符串内容、超 8MB
* 内容、非法 `expectedSize`/`expectedVersion`/`sessionId`。失败都带
* `workspace-explorer/bad-request`;体积超限沿用既有 `workspace-explorer/too-large`。
*
* @throws RemoteError(`workspace-explorer/bad-request` | `workspace-explorer/too-large`) 字段缺失、类型不对或超出上限。
*/
function parseWriteRequest(raw) {
	const value = requestRecord(raw, "write");
	const root = requiredPath(value.root, "write.root");
	const rel = requiredPath(value.rel, "write.rel");
	if (typeof value.content !== "string") throw badRequest("write.content must be a string", "write.content");
	const content = value.content;
	const size = Buffer.byteLength(content, "utf-8");
	if (size > 8388608) throw new RemoteError("workspace-explorer/too-large", `content is ${String(size)} bytes; the cap is ${String(WRITE_MAX_BYTES)}`, {
		size,
		limit: WRITE_MAX_BYTES
	});
	const expectedSize = optionalCount(value.expectedSize, "write.expectedSize");
	const expectedVersion = optionalStringField(value.expectedVersion, "write.expectedVersion");
	const sessionId = optionalStringField(value.sessionId, "write.sessionId");
	return {
		root,
		rel,
		content,
		...expectedSize === void 0 ? {} : { expectedSize },
		...expectedVersion === void 0 ? {} : { expectedVersion },
		...sessionId === void 0 ? {} : { sessionId }
	};
}
/**
* 校验一次内容搜索请求的字段形状:非空查询(trim 后 ≤ 200 字符)、有界忽略
* 目录名、可调上限(只能收紧到服务端上限)。未给出的上限保持默认值。
*
* @throws RemoteError(`workspace-explorer/bad-request`) 字段缺失、类型不对或超出上限。
*/
function parseContentSearchRequest(raw) {
	const value = requestRecord(raw, "contentSearch");
	const root = requiredPath(value.root, "contentSearch.root");
	if (typeof value.query !== "string") throw badRequest("contentSearch.query must be a string", "contentSearch.query");
	const query = value.query.trim();
	if (query === "") throw badRequest("contentSearch.query must not be blank", "contentSearch.query");
	if (query.length > QUERY_MAX_CHARS) throw badRequest(`contentSearch.query must be at most ${String(QUERY_MAX_CHARS)} characters`, "contentSearch.query");
	const ignore = optionalExcludedNames(value.ignore, "contentSearch.ignore");
	const maxHits = optionalLimit(value.maxHits, "contentSearch.maxHits", 100);
	const maxFiles = optionalLimit(value.maxFiles, "contentSearch.maxFiles", SEARCH_MAX_FILES);
	const maxFileBytes = optionalLimit(value.maxFileBytes, "contentSearch.maxFileBytes", SEARCH_MAX_FILE_BYTES);
	const maxPerFile = optionalLimit(value.maxPerFile, "contentSearch.maxPerFile", 3);
	const sessionId = optionalStringField(value.sessionId, "contentSearch.sessionId");
	return {
		root,
		query,
		...ignore === void 0 ? {} : { ignore },
		...maxHits === void 0 ? {} : { maxHits },
		...maxFiles === void 0 ? {} : { maxFiles },
		...maxFileBytes === void 0 ? {} : { maxFileBytes },
		...maxPerFile === void 0 ? {} : { maxPerFile },
		...sessionId === void 0 ? {} : { sessionId }
	};
}
/**
* 校验一次改动摘要请求:Session id 非空、seq 是非负安全整数。
*
* @throws RemoteError(`workspace-explorer/bad-request`) 字段缺失或类型不对。
*/
function parseChangesSummaryRequest(raw) {
	const value = requestRecord(raw, "changesSummary");
	const sessionId = requiredPath(value.sessionId, "changesSummary.sessionId");
	const seq = value.seq;
	if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 0) throw badRequest("changesSummary.seq must be a finite non-negative integer", "changesSummary.seq");
	return {
		sessionId,
		seq
	};
}
/** 摘要里单行行数的有界读取(非负安全整数,其余归 0)。 */
function sanitizedCount(value) {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}
/** 路径类字段的字符数上限(与远程入口的 PATH_MAX_CHARS 一致)。 */
function sanitizedPath(value) {
	if (typeof value !== "string" || value === "" || value.length > PATH_MAX_CHARS || value.includes("\0")) return null;
	return value;
}
/**
* 把 Host 摘要裁剪成客户端需要的字段(逐项校验,跳过畸形行,行数有界)。
*
* 摘要本身来自可信的 Host 服务,但跨 Remote 传输后的形状仍按“只信自己校验
* 过的数据”处理:非字符串路径、非数字行数都不会流到界面里。
*/
function sanitizeChangesSummary(summary, maxFiles = 500) {
	if (summary === void 0 || summary === null || typeof summary !== "object") return null;
	const source = Array.isArray(summary.files) ? summary.files : [];
	const files = [];
	const limit = Math.max(0, Math.min(Math.trunc(maxFiles), 500));
	for (const file of source) {
		if (files.length >= limit) break;
		if (file === null || typeof file !== "object") continue;
		const path = sanitizedPath(file.path);
		if (path === null) continue;
		const display = sanitizedPath(file.display) ?? path;
		files.push({
			path,
			display,
			added: sanitizedCount(file.added),
			deleted: sanitizedCount(file.deleted),
			...file.binary === true ? { binary: true } : {},
			...file.oversized === true ? { oversized: true } : {}
		});
	}
	const turn = sanitizedCount(summary.turn);
	return {
		turn: turn >= 1 ? turn : 1,
		files,
		total: sanitizedCount(summary.total) || files.length,
		added: sanitizedCount(summary.added),
		deleted: sanitizedCount(summary.deleted)
	};
}
/**
* 写入一个工作区文件(纯函数,便于单元测试)。
*
* 顺序:根白名单 → `resolveRel` → realpath 包含性 → 符号链接目标 → 体积上限
* → 冲突检测 → 原子替换。任何一步失败都抛 `RemoteError`,不落半份内容。
*
* @param request - 已通过 {@link parseWriteRequest} 的请求。
* @param hooks - 允许根目录。
* @returns 写入后的大小、版本与绝对路径。
*/
async function writeWorkspaceFile(request, hooks) {
	const allowed = await resolveAllowedRealRoot(hooks.roots, request.root);
	if (allowed === null) throw new RemoteError("workspace-explorer/root-not-allowed", `write root is not an allowed workspace: ${request.root}`, { root: request.root });
	if (hasGitSegment(allowed.requested)) throw new RemoteError("workspace-explorer/path-escapes-root", "writing inside .git is not allowed", { path: allowed.requested });
	const resolved = resolveRel(allowed.requested, request.rel);
	if ("error" in resolved) throw new RemoteError("workspace-explorer/path-escapes-root", `invalid relative path: ${request.rel}`, { path: request.rel });
	const abs = resolved.abs;
	if (hasGitSegment(abs)) throw new RemoteError("workspace-explorer/path-escapes-root", "writing inside .git is not allowed", { path: abs });
	if (!await staysInsideRealRoot(allowed.realRoot, abs)) throw new RemoteError("workspace-explorer/path-escapes-root", `path escapes its workspace: ${request.rel}`, { path: abs });
	if (await isSymlinkTarget(abs)) throw new RemoteError("workspace-explorer/symlink-target", `refusing to write through a symlink: ${request.rel}`, { path: abs });
	const firstCheck = await checkWriteTarget(allowed.realRoot, abs);
	if (firstCheck === "symlink-target") throw new RemoteError("workspace-explorer/symlink-target", `refusing to write through a symlink: ${request.rel}`, { path: abs });
	if (firstCheck === "protected-path") throw new RemoteError("workspace-explorer/path-escapes-root", "writing inside .git is not allowed", { path: abs });
	if (firstCheck === "parent-escapes") throw new RemoteError("workspace-explorer/path-escapes-root", `parent directory resolved outside the workspace: ${request.rel}`, { path: abs });
	const size = Buffer.byteLength(request.content, "utf-8");
	if (size > 8388608) throw new RemoteError("workspace-explorer/too-large", `content is ${String(size)} bytes; the cap is ${String(WRITE_MAX_BYTES)}`, {
		size,
		limit: WRITE_MAX_BYTES
	});
	let previous = null;
	try {
		const info = await stat(abs);
		previous = {
			size: info.size,
			mtimeMs: info.mtimeMs,
			mode: info.mode & 511
		};
	} catch {
		previous = null;
	}
	if (previous !== null && request.expectedVersion !== void 0 && !await freshnessMatches(abs, previous, request.expectedVersion)) throw new RemoteError("workspace-explorer/file-changed", "file changed on disk since it was opened", {
		currentSize: previous.size,
		currentVersion: versionOf(previous)
	});
	if (previous !== null && request.expectedSize !== void 0 && previous.size !== request.expectedSize) throw new RemoteError("workspace-explorer/file-changed", "file changed on disk since it was opened", {
		currentSize: previous.size,
		currentVersion: versionOf(previous)
	});
	await hooks.beforeWrite?.(abs);
	const targetCheck = await checkWriteTarget(allowed.realRoot, abs);
	if (targetCheck === "symlink-target") throw new RemoteError("workspace-explorer/symlink-target", `refusing to write through a symlink: ${request.rel}`, { path: abs });
	if (targetCheck === "parent-escapes") throw new RemoteError("workspace-explorer/path-escapes-root", `parent directory resolved outside the workspace: ${request.rel}`, { path: abs });
	if (targetCheck === "protected-path") throw new RemoteError("workspace-explorer/path-escapes-root", "writing inside .git is not allowed", { path: abs });
	try {
		await writeFileAtomic(abs, request.content, { mode: previous?.mode ?? 420 });
	} catch (error) {
		throw new RemoteError("workspace-explorer/write-failed", error instanceof Error ? error.message : String(error), { reason: error instanceof Error ? error.message : String(error) });
	}
	const info = await stat(abs);
	return {
		size: info.size,
		version: versionOf(info),
		path: abs
	};
}
/**
* `workspaceExplorer` Remote 服务。
*
* 继承平台的 `TypertRemoteService` 并用 `@Remote` 标记公开方法:网关的 SRC
* 反射回退据此发现 endpoint(`typertRemote` 绑定 + 原型上的方法标记),
* 无需构建期生成产物。方法参数必须是简单标识符(SRC 的限制),因此对外形状是
* `write(request, signal)` / `contentSearch(request, signal)`,wire 字段名 `request`。
*/
let WorkspaceExplorerService = (() => {
	let _classSuper = TypertRemoteService;
	let _instanceExtraInitializers = [];
	let _write_decorators;
	let _contentSearch_decorators;
	let _changesSummary_decorators;
	return class WorkspaceExplorerService extends _classSuper {
		static {
			const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
			_write_decorators = [Remote];
			_contentSearch_decorators = [Remote];
			_changesSummary_decorators = [Remote];
			__esDecorate(this, null, _write_decorators, {
				kind: "method",
				name: "write",
				static: false,
				private: false,
				access: {
					has: (obj) => "write" in obj,
					get: (obj) => obj.write
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _contentSearch_decorators, {
				kind: "method",
				name: "contentSearch",
				static: false,
				private: false,
				access: {
					has: (obj) => "contentSearch" in obj,
					get: (obj) => obj.contentSearch
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _changesSummary_decorators, {
				kind: "method",
				name: "changesSummary",
				static: false,
				private: false,
				access: {
					has: (obj) => "changesSummary" in obj,
					get: (obj) => obj.changesSummary
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			if (_metadata) Object.defineProperty(this, Symbol.metadata, {
				enumerable: true,
				configurable: true,
				writable: true,
				value: _metadata
			});
		}
		services = (__runInitializers(this, _instanceExtraInitializers), {});
		/**
		* @param ctx - 插件入口的 Cordis Context。
		*/
		constructor(ctx) {
			super(ctx, EXPLORER_NAMESPACE);
			ctx.inject(["workspaceRegistry"], (scope) => {
				const registry = scope.workspaceRegistry;
				if (registry !== void 0 && typeof registry.list === "function") this.services.registry = registry;
			});
			ctx.inject(["sandboxPolicy"], (scope) => {
				const sandbox = scope.sandboxPolicy;
				if (sandbox !== void 0 && typeof sandbox.workspaceRoot === "string") this.services.sandbox = sandbox;
			});
			ctx.inject(["sessions"], (scope) => {
				const sessions = scope.sessions;
				if (sessions !== void 0 && typeof sessions.get === "function") this.services.sessions = sessions;
			});
			ctx.inject(["subprocess"], (scope) => {
				const subprocess = scope.subprocess;
				if (subprocess !== void 0 && typeof subprocess.spawn === "function") this.services.subprocess = subprocess;
			});
			ctx.inject(["workspaceChanges"], (scope) => {
				const changes = scope.workspaceChanges;
				if (changes !== void 0 && typeof changes.summary === "function") this.services.changes = changes;
			});
		}
		/**
		* 本次调用允许的根目录:登记工作区 ∪ 部署 workspace 根 ∪ Session cwd。
		* @returns 允许的根目录;一个都取不到时返回 `null`(默认拒绝写入)。
		*/
		explorerRoots(sessionId) {
			const roots = /* @__PURE__ */ new Set();
			const registry = this.services.registry;
			if (registry !== void 0) try {
				const environments = registry.environments;
				for (const workspace of registry.list()) {
					if (typeof environments?.mainDirectory !== "function") continue;
					try {
						const directory = environments.mainDirectory(workspace.defaultEnvironmentId);
						if (typeof directory === "string" && directory !== "") roots.add(directory);
					} catch {}
				}
			} catch {}
			const sandboxRoot = this.services.sandbox?.workspaceRoot;
			if (typeof sandboxRoot === "string" && sandboxRoot !== "") roots.add(sandboxRoot);
			if (sessionId !== void 0 && sessionId !== "") try {
				const cwd = this.services.sessions?.get(sessionId)?.header?.cwd;
				if (typeof cwd === "string" && cwd !== "") roots.add(cwd);
			} catch {}
			return roots.size === 0 ? null : [...roots];
		}
		/**
		* 非 owner 调用方不得用 wire `sessionId` 扩大根白名单或读取会话摘要。
		*
		* 平台 `RemoteInvocation`(见 `@deepseek-ai/dsh-typert-protocol`)只给出连接级
		* `peer` 与 `principal`,没有「调用方当前聊天 Session」字段;`peer` 按已认证的
		* 浏览器/配对设备建立,同一个 Peer 可以浏览多个 Session。因此服务端无法把
		* wire `sessionId` 与调用方绑定:owner 调用方以 owner 身份本来就可访问其全部
		* Session(残余风险见 README「Security notes」);非 owner 调用方一律 fail-closed。
		*
		* @param invocation - 当前 Remote 调用(`this.ctx.invocation`);非 Remote 调用为 undefined。
		* @param sessionId - 请求携带的 Session id。
		* @throws RemoteError(`workspace-explorer/session-not-bound`) 非 owner 且携带了 sessionId。
		*/
		assertSessionCaller(invocation, sessionId) {
			if (sessionId === void 0 || principalOf(invocation) === void 0) return;
			throw new RemoteError("workspace-explorer/session-not-bound", "sessionId is not bound to a non-owner caller", { sessionId });
		}
		/**
		* 保存一个工作区文本文件。
		* @param request - 根目录、相对路径、完整内容与可选的冲突检测字段。
		* @param signal - 调用方的取消信号(写入开始后由原子替换自行完成)。
		* @returns 写入后的大小、版本与绝对路径。
		*/
		async write(request, signal) {
			const parsed = parseWriteRequest(request);
			this.assertSessionCaller(this.ctx.invocation, parsed.sessionId);
			signal.throwIfAborted();
			return writeWorkspaceFile(parsed, { roots: this.explorerRoots(parsed.sessionId) });
		}
		/**
		* 在工作区内做内容搜索(平台打包 ripgrep)。
		* @param request - 根目录、查询串与额外忽略目录。
		* @param signal - 取消信号:直接终止 ripgrep 子进程。
		* @returns 命中、扫描文件数与截断标记。
		*/
		async contentSearch(request, signal) {
			const parsed = parseContentSearchRequest(request);
			this.assertSessionCaller(this.ctx.invocation, parsed.sessionId);
			const allowed = await resolveAllowedRealRoot(this.explorerRoots(parsed.sessionId), parsed.root);
			if (allowed === null) throw new RemoteError("workspace-explorer/root-not-allowed", `search root is not an allowed workspace: ${parsed.root}`, { root: parsed.root });
			const subprocess = this.services.subprocess;
			if (subprocess === void 0) throw new RemoteError("workspace-explorer/search-unavailable", "the host has no subprocess service; content search is unavailable", {});
			const options = {
				maxHits: parsed.maxHits,
				maxFiles: parsed.maxFiles,
				maxFileBytes: parsed.maxFileBytes,
				maxPerFile: parsed.maxPerFile
			};
			const searchRoot = allowed.realRequested;
			const result = await searchContent(subprocess, searchRoot, {
				root: searchRoot,
				query: parsed.query,
				...parsed.ignore === void 0 ? {} : { ignore: parsed.ignore }
			}, options, signal);
			if (!result.ok) throw new RemoteError("workspace-explorer/search-failed", result.error ?? "content search failed", { reason: result.error });
			return result;
		}
		/**
		* 读取一条 `workspace/changes` 事件对应的本轮改动摘要。
		*
		* Host 侧摘要由平台 `workspaceChanges` 服务在 Session 存活期间提供;没有该
		* 服务(组合未挂载 `dsh-workspace-changes`)或事件已被释放时抛
		* `workspace-explorer/changes-unavailable`——客户端把「本轮改动」分组按空
		* 处理并隐藏,不当作错误展示。
		*
		* @param request - Session id 与该事件的 seq。
		* @param signal - 取消信号(纯内存读,通常立即完成)。
		* @returns 裁剪后的摘要:turn、逐文件路径/展示名/行数与总计。
		*/
		async changesSummary(request, signal) {
			const parsed = parseChangesSummaryRequest(request);
			this.assertSessionCaller(this.ctx.invocation, parsed.sessionId);
			signal.throwIfAborted();
			const changes = this.services.changes;
			if (changes === void 0) throw new RemoteError("workspace-explorer/changes-unavailable", "the host does not mount dsh-workspace-changes", { seq: parsed.seq });
			let summary;
			try {
				summary = changes.summary(parsed.sessionId, parsed.seq);
			} catch (error) {
				throw new RemoteError("workspace-explorer/changes-unavailable", error instanceof Error ? error.message : String(error), { seq: parsed.seq });
			}
			const sanitized = sanitizeChangesSummary(summary);
			if (sanitized === null) throw new RemoteError("workspace-explorer/changes-unavailable", `no change summary is served for seq ${String(parsed.seq)}`, { seq: parsed.seq });
			return sanitized;
		}
	};
})();
// src/index.ts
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
	width: z.union([
		320,
		384,
		480
	]).default(384).volatile(),
	headerEntry: z.boolean().default(false).volatile()
});
var src_default = {
	Config,
	/**
	* 挂载 `workspaceExplorer` Remote 服务。
	* @param ctx - 插件入口的 Cordis Context。
	*/
	apply(ctx) {
		new WorkspaceExplorerService(ctx);
	}
};
export { Config, src_default as default };
