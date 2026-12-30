import { LOCALES, type Locale } from "./locale";

/**
 * Every language a public page can be in: the product's own (`Locale`), then
 * the ones that only have a landing page. Kept apart from `Locale` so nothing
 * inside the product can ask for a language it has no strings for.
 */
export const PAGE_LOCALES = [...LOCALES, "zh", "id", "th"] as const;
export type PageLocale = (typeof PAGE_LOCALES)[number];

export function isPageLocale(v: string | undefined | null): v is PageLocale {
  return !!v && (PAGE_LOCALES as readonly string[]).includes(v);
}

/** The product language for a reader of this page: English where it has none. */
export function productLocale(locale: PageLocale): Locale {
  return (LOCALES as readonly string[]).includes(locale) ? (locale as Locale) : "en";
}

/**
 * Language-only tags, no region.
 *
 * `vi-VN` would tell Google this page is for Vietnamese speakers *in Vietnam*
 * and quietly exclude the diaspora — a real slice of the readership, and one
 * that searches in Vietnamese from a US or Australian IP. The English edition
 * has no country at all: it is the international edition, not a US one.
 * Chinese names its script instead, because the page is in Simplified only.
 */
export const HREFLANG: Record<PageLocale, string> = {
  en: "en", vi: "vi", zh: "zh-Hans", id: "id", th: "th",
};

/** The reader-facing name of each edition, written in its own language. */
export const LANGUAGE_NAME: Record<PageLocale, string> = {
  en: "English", vi: "Tiếng Việt", zh: "简体中文", id: "Bahasa Indonesia", th: "ไทย",
};
