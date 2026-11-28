import type { Context } from 'cordis';
import z from '@deepseek-ai/schemastery';
/** 请求面(结构子集:URL/method/headers + 异步 body 迭代)。 */
export interface WsHttpRequest {
    url?: string;
    method?: string;
    headers: Record<string, string | string[] | undefined>;
    [Symbol.asyncIterator](): AsyncIterator<string | Uint8Array>;
}
/** 响应面(结构子集:status/header/body 写)。 */
export interface WsHttpResponse {
    statusCode: number;
    writeHead(status: number, headers?: Record<string, string>): void;
    end(body?: string | Uint8Array): void;
}
/** 两个 origin 是否指向同一 host:port(忽略大小写与尾斜杠)。 */
export declare function sameOrigin(a: string, b: string): boolean;
/** 读取单个 header(数组取第一个)。 */
export declare function headerValue(req: WsHttpRequest, name: string): string | undefined;
/** 判断一个 Origin 的 host 是否为回环地址(不解析端口)。 */
export declare function isLoopbackOrigin(origin: string): boolean;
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
export declare function guardRequest(req: WsHttpRequest, trustedOrigin?: string | null): {
    status: number;
    error: string;
} | null;
/**
 * 当前宿主登记的工作区根目录。
 * @returns 路径列表;宿主没有 workspace 注册表(非标准组合)时为 null。
 */
export declare function registeredWorkspaceRoots(ctx: {
    get(name: string): unknown;
}): string[] | null;
/**
 * 把候选根目录解析成可与白名单比较的绝对路径。
 *
 * `..`/`.` 与重复分隔符必须先折叠:否则 `/ws/../etc` 会以字符串前缀通过
 * `/ws` 的白名单,再交给文件系统解析成 `/etc`。
 * @returns 折叠后的绝对路径(文件系统根保留其分隔符);相对路径与空路径返回 null。
 */
export declare function resolveRootPath(root: string): string | null;
/**
 * 请求的根目录是否落在某个已登记工作区之内。
 *
 * 平台没有 workspace 注册表时返回 true(旧组合保持兼容,由调用方记录告警);
 * 有注册表时只允许登记目录及其子目录,避免自建路由被当成任意路径读写器。
 */
export declare function isRootAllowed(roots: readonly string[] | null, root: string): boolean;
/** `resolved` 是否等于 `base` 或位于其下(两者都应已折叠)。 */
export declare function isUnderBase(base: string, resolved: string): boolean;
/**
 * 目标路径(真实路径)是否仍在根目录(真实路径)之内。
 *
 * 用于挡住符号链接逃逸:白名单只比较请求里的字符串根,`/ws/link -> /etc` 这种
 * 链接会把后续读写带到工作区之外,所以落地前再按 `realpath` 复核一次;
 * 目标尚不存在(新建文件)时用最近的已存在祖先判定。
 * @returns 通过为 true;根或目标无法解析时为 false(默认拒绝)。
 */
export declare function staysInsideRoot(rootAbs: string, targetAbs: string): Promise<boolean>;
/** 写入前额外检查:目标是符号链接时拒绝(realpath 已解析,这里防替换竞态)。 */
export declare function isSymlinkTarget(targetAbs: string): Promise<boolean>;
/** 一行目录条目。 */
export interface WsEntry {
    name: string;
    type: 'directory' | 'file';
    path: string;
    rel: string;
    size: number | null;
}
/** cordis Context 增强:webServer 路由注册面(镜像 @deepseek-ai/dsh-host-webserver 的 WebRoute)。 */
declare module 'cordis' {
    interface Context {
        webServer: {
            register(route: {
                kind: 'exact' | 'prefix';
                path: string;
                handler: (req: WsHttpRequest, res: WsHttpResponse) => void | Promise<void>;
            }): () => void;
        };
    }
}
/** 内容搜索命中(片段窗口内的行文本;start/end 为匹配区间,相对 text)。 */
export interface SearchHit {
    rel: string;
    name: string;
    line: number;
    text: string;
    start: number;
    end: number;
}
/** 内容搜索结果。 */
export interface SearchResult {
    ok: boolean;
    error?: string;
    hits: SearchHit[];
    scanned: number;
    truncated: boolean;
}
/** 内容搜索可调上限(测试用;生产走默认常量)。 */
export interface SearchOptions {
    maxHits?: number;
    maxFiles?: number;
    maxFileBytes?: number;
    maxPerFile?: number;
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
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    hideNoise: z<boolean, boolean, "volatile-defined">;
    showSize: z<boolean, boolean, "volatile-defined">;
    refStyle: z<"relative" | "absolute", "relative" | "absolute", "volatile-defined">;
    peekLines: z<60 | 30 | 120, 60 | 30 | 120, "volatile-defined">;
    width: z<320 | 384 | 480, 320 | 384 | 480, "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    hideNoise: z<boolean, boolean, "volatile-defined">;
    showSize: z<boolean, boolean, "volatile-defined">;
    refStyle: z<"relative" | "absolute", "relative" | "absolute", "volatile-defined">;
    peekLines: z<60 | 30 | 120, 60 | 30 | 120, "volatile-defined">;
    width: z<320 | 384 | 480, 320 | 384 | 480, "volatile-defined">;
}>>, "plain">;
declare const _default: {
    inject: string[];
    Config: z<Schemastery.ObjectS<NoInfer<{
        hideNoise: z<boolean, boolean, "volatile-defined">;
        showSize: z<boolean, boolean, "volatile-defined">;
        refStyle: z<"relative" | "absolute", "relative" | "absolute", "volatile-defined">;
        peekLines: z<60 | 30 | 120, 60 | 30 | 120, "volatile-defined">;
        width: z<320 | 384 | 480, 320 | 384 | 480, "volatile-defined">;
    }>>, Schemastery.ObjectT<NoInfer<{
        hideNoise: z<boolean, boolean, "volatile-defined">;
        showSize: z<boolean, boolean, "volatile-defined">;
        refStyle: z<"relative" | "absolute", "relative" | "absolute", "volatile-defined">;
        peekLines: z<60 | 30 | 120, 60 | 30 | 120, "volatile-defined">;
        width: z<320 | 384 | 480, 320 | 384 | 480, "volatile-defined">;
    }>>, "plain">;
    apply(ctx: Context, config?: Record<string, unknown>): void;
};
export default _default;
/** 一条自建 JSON 路由。 */
export interface WsRoute {
    kind: 'exact' | 'prefix';
    path: string;
    handler: (req: WsHttpRequest, res: WsHttpResponse) => void | Promise<void>;
}
/**
 * 构建本插件的全部 `/dsh-we/api/*` 路由。
 *
 * 每条路由都必须先过 `rejectRequest`(方法/Origin/content-type);带路径的路由
 * 还必须过 `rejectRoot`(工作区白名单)与 `staysInsideRoot`(符号链接逃逸)。
 * 拆成独立函数是为了让测试能遍历整张路由表,防止将来新增路由漏掉门禁。
 */
export declare function createRoutes(ctx: {
    get(name: string): unknown;
}): WsRoute[];
