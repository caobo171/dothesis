"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";

import { HREFLANG, LANGUAGE_NAME, PAGE_LOCALES, type PageLocale } from "../lib/i18n/language-names";
import { useLocale } from "../lib/i18n/LocaleProvider";
import { LOCALES, isLocale } from "../lib/i18n/locale";

/**
 * The language dropdown, the same one on every page.
 *
 * Always visible rather than hidden behind a settings page: timezone detection
 * is a guess, and a wrong guess leaves a student reading a language they don't
 * want with no obvious way out. The escape hatch has to be where they already
 * are.
 *
 * Two ways to switch, because two things decide the language:
 * - in the product, picking one writes the cookie, which wins over detection
 *   forever after;
 * - on public pages the URL decides, so the caller passes `links` and each
 *   language is a real link to that edition. A language with no link is left
 *   out rather than offered as a dead end. The links are in the HTML even while
 *   the menu is closed, so a crawler can follow them.
 *
 * Each language is named in itself: a reader looking for Vietnamese scans for
 * "Tiếng Việt", not for "Vietnamese".
 */
export function LocaleSwitcher({
  className = "",
  links,
  current,
  label,
  align = "right",
  side = "bottom",
  compact = false,
}: {
  className?: string;
  links?: Partial<Record<PageLocale, string>>;
  /** The page's language, where the product does not have it. */
  current?: PageLocale;
  /** "Language" in the page's language, for the same case. */
  label?: string;
  align?: "left" | "right";
  /** `top` where the switcher sits at the bottom of a rail. */
  side?: "top" | "bottom";
  /** Short code instead of the full name on phones, for crowded headers. */
  compact?: boolean;
}) {
  const { locale: own, setLocale, t } = useLocale();
  const locale = current ?? own;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const options = links ? PAGE_LOCALES.filter((l) => l === locale || links[l]) : LOCALES;
  // `absolute` from a caller has to win: with both classes present the
  // stylesheet's order decides, not the order written here.
  const position = /\babsolute\b/.test(className) ? "" : "relative";
  const item =
    "flex w-full items-center justify-between gap-6 whitespace-nowrap rounded-md px-2.5 py-2 text-left text-[13px] transition-colors";

  return (
    <div
      ref={root}
      className={`${position} inline-block ${className}`}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${label ?? t("lang.label")}: ${LANGUAGE_NAME[locale]}`}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 text-[13px] font-medium text-ink-600 transition-colors hover:bg-ink-50 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        <Globe className={`h-4 w-4 shrink-0 ${compact ? "max-sm:hidden" : ""}`} aria-hidden />
        <span className={compact ? "max-sm:hidden" : ""}>{LANGUAGE_NAME[locale]}</span>
        {compact && <span className="sm:hidden">{locale.toUpperCase()}</span>}
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      <ul
        id={menuId}
        hidden={!open}
        className={`absolute z-50 min-w-[150px] list-none rounded-xl border border-ink-200 bg-white p-1 shadow-lg ${
          align === "right" ? "right-0" : "left-0"
        } ${side === "top" ? "bottom-full mb-1" : "top-full mt-1"}`}
      >
        {options.map((l) => {
          const active = l === locale;
          const href = links?.[l];
          const tone = active
            ? "font-semibold text-primary-700"
            : "text-ink-700 hover:bg-ink-50 hover:text-ink-900";
          const text = (
            <>
              <span>{LANGUAGE_NAME[l]}</span>
              {active && <Check className="h-4 w-4 shrink-0" aria-hidden />}
            </>
          );
          return (
            <li key={l}>
              {href && !active ? (
                <a href={href} hrefLang={HREFLANG[l]} lang={HREFLANG[l]} rel="alternate" className={`${item} ${tone}`}>
                  {text}
                </a>
              ) : (
                <button
                  type="button"
                  lang={HREFLANG[l]}
                  aria-current={active ? "true" : undefined}
                  onClick={() => {
                    if (!active && isLocale(l)) setLocale(l);
                    setOpen(false);
                    button.current?.focus();
                  }}
                  className={`${item} ${tone}`}
                >
                  {text}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
