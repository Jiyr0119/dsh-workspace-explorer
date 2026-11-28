/**
 * dsh-workspace-explorer — Host 半区入口
 *
 * 0.14:Host 不再注册任何 HTTP 路由。写入与内容搜索是 `workspaceExplorer`
 * Remote 命名空间的方法(见 `./host/remote.ts`),由平台 Typert Gateway 负责
 * Peer、授权、参数与取消;面板设置仍通过 `Config`(settings 域)持久化。
 *
 * 插件不注入任何平台服务:所有可选依赖(工作区注册表 / 沙箱策略 / 会话表 /
 * 子进程)都由 {@link WorkspaceExplorerService} 懒注入,缺哪个就退化为更窄的
 * 能力,而不是让插件挂载失败。
 *
 * 公开面只有 `Config` 与默认插件对象;`host/remote` 与 `host/search` 是内部实现模块
 * (它们 import 平台包,因此不做类型再导出,避免把平台依赖泄漏进本包的 d.ts)。
 *
 * @module @deepseek-ai/dsh-workspace-explorer
 */
import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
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
    peekLines: z<30 | 60 | 120, 30 | 60 | 120, "volatile-defined">;
    width: z<320 | 384 | 480, 320 | 384 | 480, "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    hideNoise: z<boolean, boolean, "volatile-defined">;
    showSize: z<boolean, boolean, "volatile-defined">;
    refStyle: z<"relative" | "absolute", "relative" | "absolute", "volatile-defined">;
    peekLines: z<30 | 60 | 120, 30 | 60 | 120, "volatile-defined">;
    width: z<320 | 384 | 480, 320 | 384 | 480, "volatile-defined">;
}>>, "plain">;
declare const _default: {
    Config: z<Schemastery.ObjectS<NoInfer<{
        hideNoise: z<boolean, boolean, "volatile-defined">;
        showSize: z<boolean, boolean, "volatile-defined">;
        refStyle: z<"relative" | "absolute", "relative" | "absolute", "volatile-defined">;
        peekLines: z<30 | 60 | 120, 30 | 60 | 120, "volatile-defined">;
        width: z<320 | 384 | 480, 320 | 384 | 480, "volatile-defined">;
    }>>, Schemastery.ObjectT<NoInfer<{
        hideNoise: z<boolean, boolean, "volatile-defined">;
        showSize: z<boolean, boolean, "volatile-defined">;
        refStyle: z<"relative" | "absolute", "relative" | "absolute", "volatile-defined">;
        peekLines: z<30 | 60 | 120, 30 | 60 | 120, "volatile-defined">;
        width: z<320 | 384 | 480, 320 | 384 | 480, "volatile-defined">;
    }>>, "plain">;
    /**
     * 挂载 `workspaceExplorer` Remote 服务。
     * @param ctx - 插件入口的 Cordis Context。
     */
    apply(ctx: Context): void;
};
export default _default;
