/** 预览头部动作的运行时 props:list slot(`sidebar.right.tab.document.actions`)的 owner + session 标准值。 */
interface DocumentActionsProps {
    /** 预览中的文件真实绝对路径(owner 提供)。 */
    absolutePath?: string;
    /** 该预览 tab 所属 Session(session 作用域标准 prop)。 */
    sessionId?: string;
    /** 非本机执行主机 id(0.4 owner 提供);本机省略。 */
    hostId?: string;
}
/**
 * 平台文档预览头部的两个动作(0.17 项 C):
 * - 插入内容:整文件读取后经输入桥插入 composer(平台不提供);
 * - 编辑:打开本插件自己的编辑对话框(平台没有编辑/保存路径)。
 *
 * 0.4 起预览可能来自远程执行主机:`absolutePath` 是该主机上的路径(owner 同时给出
 * `hostId`)。插入内容经 `workspaceFiles.read` 从目标主机读取;编辑走本插件 Host 的
 * 本地写入服务,不能写远程主机,因此远程预览隐藏编辑入口(只读/插入仍可用)。
 *
 * 通过 `ctx.slots.inject('sidebar.right.tab.document.actions', ...)` 注册,只有在
 * 平台声明该 list slot 时才出现;session 作用域保证拿到 `sessionId`,owner 给出
 * `absolutePath`(平台已解析符号链接的真实 Host 路径)。
 */
export declare function DocumentActions(props: DocumentActionsProps): React.ReactNode;
export declare function Panel(props: {
    useWorkspaces: (selector: (s: unknown) => unknown) => unknown;
    useSessions: (selector: (s: unknown) => unknown) => unknown;
    /** 0.4 session-scope 标准 prop:`workingDirectoryHost` / `workingDirectory` 投影。 */
    useProjection?: (key: string) => unknown;
    /** 0.4 session-scope 标准 prop:当前 Session 生命周期快照。 */
    useSession?: (selector: (s: unknown) => unknown) => unknown;
    onDraggingChange: (v: 'file' | 'dir' | 'attach' | null) => void;
    /** 平台菜单绑定(GlobalStandardProps 注入;旧组合没有则退化为无右键菜单)。 */
    useContextMenu?: UseContextMenuLike;
    /** 原生 tab 形态:铺满侧栏内容区,不画浮层的关闭按钮/宽度动画。 */
    variant?: 'tab' | 'popup';
    /** 该 tab 所属 Session(由 session 作用域 slot 给出,比 uiSession 快照更准)。 */
    sessionId?: string;
}): import("react").JSX.Element;
/** 原生右侧栏 tab 的正文 props(session 作用域 slot 提供 sessionId 与标准 hook)。 */
interface TabBodyProps {
    sessionId?: string;
    useSessions?: (selector: (s: unknown) => unknown) => unknown;
    useWorkspaces?: (selector: (s: unknown) => unknown) => unknown;
    /** 0.4 session-scope 标准 prop。 */
    useProjection?: (key: string) => unknown;
    /** 0.4 session-scope 标准 prop。 */
    useSession?: (selector: (s: unknown) => unknown) => unknown;
    useContextMenu?: UseContextMenuLike;
}
/**
 * 原生 tab 形态的面板正文。
 * 与浮层共用 `Panel` 与拖拽桥;尺寸/关闭由平台侧栏负责,这里只负责内容与投放接管。
 */
export declare function TabBody(props: TabBodyProps): import("react").JSX.Element;
/** 平台右键菜单目标(结构子集;`file` / `directory` 是内置目标类别,0.4 起带可选 `hostId`)。 */
type MenuTargetLike = {
    kind: 'file';
    value: {
        sessionId: string;
        path: string;
        hostId?: string;
        line?: number;
    };
} | {
    kind: 'directory';
    value: {
        sessionId: string;
        path: string;
        hostId?: string;
    };
};
/** `useContextMenu()` 返回的绑定面(结构子集)。 */
interface ContextMenuBindingsLike {
    getTriggerProps(target: MenuTargetLike | (() => MenuTargetLike) | undefined, handlers?: {
        onContextMenu?: (ev: React.MouseEvent) => void;
        onKeyDown?: (ev: React.KeyboardEvent) => void;
        tabIndex?: number;
    }): {
        onContextMenu?: (ev: React.MouseEvent) => void;
        onKeyDown?: (ev: React.KeyboardEvent) => void;
        tabIndex?: number;
    };
}
type UseContextMenuLike = () => ContextMenuBindingsLike;
interface CtxLike {
    get(name: string): unknown;
    effect(fn: () => () => void): void;
    inject(deps: string[], callback: (scope: unknown) => unknown): unknown;
}
export declare const inject: string[];
export declare function apply(ctx: CtxLike): void;
export {};
