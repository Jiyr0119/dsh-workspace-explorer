/** 引用目标类型:文件 / 目录。 */
export type MentionKind = 'file' | 'directory';
/** 生成一条提及所需的上下文。 */
export interface MentionContext {
    /** 面板当前根目录(绝对路径);未知为 null。 */
    readonly root: string | null;
    /** 当前 Session 的 cwd;未知为 null。 */
    readonly cwd: string | null;
    /** 设置里的引用风格。 */
    readonly refStyle: 'relative' | 'absolute';
}
/** 一条待插入引用的目标。 */
export interface MentionTarget {
    /** 绝对路径(反斜杠会被规范成 `/`)。 */
    readonly path: string;
    /** 相对根目录的路径;未知时省略(此时只能发绝对路径)。 */
    readonly rel?: string;
    readonly kind: MentionKind;
}
/** 反斜杠转正斜杠,并去掉开头的 `./` 前缀(与平台 address 规范一致)。 */
export declare function normalizeSlashes(path: string): string;
/** 路径里是否含会打断 `@` token 的空白字符。 */
export declare function hasWhitespace(path: string): boolean;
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
export declare function mentionToken(path: string): string;
/**
 * 决定使用相对路径还是绝对路径。
 *
 * 只有"引用风格 = 相对"且"面板根 === 当前 Session cwd"且"目标确实在根内"
 * 时才用相对路径:否则相对路径会指到别的工作区(平台按 Session cwd 解析)。
 */
export declare function preferRelativePath(context: MentionContext, target: MentionTarget): boolean;
/**
 * 目标在根目录内的相对路径;不在根内或无法确定时返回 null。
 * @param root - 绝对根目录。
 * @param absPath - 绝对路径。
 */
export declare function relativeWithin(root: string, absPath: string): string | null;
/**
 * 生成一条 `@` 提及(文件卡片 / 目录标签的输入形式)。
 *
 * @param context - 根目录、cwd 与引用风格。
 * @param target - 目标绝对路径、可选的根内相对路径与类型。
 * @returns 形如 `@src/a.ts`、`@"a b/c.ts"`、`@"dir/"`、`@/abs/x.ts` 的文本。
 */
export declare function mentionFor(context: MentionContext, target: MentionTarget): string;
/**
 * 可以作为**真附件**拖进 composer 的扩展名 → MIME。
 *
 * 只收 composer 附件通道确实接受的类型:图片(受 imageLimits 约束)与 PDF
 * (走通用文件 receipt)。其余类型继续用 `@引用`(既有的文本语义)。
 */
export declare const ATTACHABLE_MEDIA_TYPES: Readonly<Record<string, string>>;
/** 由文件名得到附件 MIME;不是附件类型返回 undefined。 */
export declare function attachMediaType(name: string): string | undefined;
/** 该文件名是否应按真附件拖拽(图片 / PDF)。 */
export declare function isAttachableName(name: string): boolean;
/** 一次拖拽的载荷决策。 */
export type DragPayload = {
    readonly kind: 'attach';
    readonly mediaType: string;
} | {
    readonly kind: 'reference';
    readonly text: string;
};
/**
 * 拖拽载荷分类:目录与文本文件 → `@引用`;图片/PDF 且宿主具备附件通道 →
 * 真附件;附件通道不可用时退回 `@引用`(行为与 0.14 一致)。
 */
export declare function dragPayloadFor(entry: {
    readonly name: string;
    readonly type: 'file' | 'directory';
    readonly path: string;
    readonly rel?: string;
}, context: MentionContext, options: {
    readonly canAttach: boolean;
}): DragPayload;
