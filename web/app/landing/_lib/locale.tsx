"use client";

import { createContext, useContext, type ReactNode } from "react";

import { PinnedLocale, useLocale } from "../../lib/i18n/LocaleProvider";
import { HREFLANG, productLocale, type PageLocale } from "../../lib/i18n/language-names";
import { LANDING_COPY, type LandingCopy } from "./copy";

const LandingContext = createContext<{ locale: PageLocale; copy?: LandingCopy } | null>(null);

/**
 * The language of a landing page, which may be one the product does not speak.
 *
 * `copy` is given for those languages only, by the server, so their text ships
 * with their own page and not with every page that shows the header.
 */
export function LandingLocale({
  locale, copy, children,
}: { locale: PageLocale; copy?: LandingCopy; children: ReactNode }) {
  return (
    <PinnedLocale locale={productLocale(locale)} lang={HREFLANG[locale]}>
      <LandingContext.Provider value={{ locale, copy }}>{children}</LandingContext.Provider>
    </PinnedLocale>
  );
}

/** Outside a landing page (blog, legal, sign-in) it is simply the page's language. */
export function useLandingLocale(): PageLocale {
  const { locale } = useLocale();
  return useContext(LandingContext)?.locale ?? locale;
}

export function useLandingCopy(): LandingCopy {
  const { locale } = useLocale();
  return useContext(LandingContext)?.copy ?? LANDING_COPY[locale];
}
