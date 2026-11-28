/**
 * dsh-workspace-explorer — 面板文案 / Panel copy
 *
 * zh 是基准语言,其余 7 个语言必须保持**完全相同的 key 集合**
 * (test/i18n.test.ts 会校验 key 一致、占位符一致、值非空且不等于 key)。
 *
 * The six extra ids (`ja`/`es`/`fr`/`de`/`ru`/`pt`) are DSH's built-in languages:
 * a third-party pack must reuse those ids and only add its own namespace.
 */
export declare const NS = "dsh-workspace-explorer";
/** 与 DSH 内置语言 id 对齐的受支持语言。 */
export declare const LOCALE_IDS: readonly ["zh", "en", "ja", "es", "fr", "de", "ru", "pt"];
/** 一种受支持语言。 */
export type LocaleId = (typeof LOCALE_IDS)[number];
/** 全部语言的面板词典。 */
export declare const DICTS: Record<LocaleId, Record<string, string>>;
