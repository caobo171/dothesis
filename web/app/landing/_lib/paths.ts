import { PAGE_LOCALES, productLocale, type PageLocale } from "../../lib/i18n/language-names";

// Kept out of `shared.tsx`: that is a client module, and a server component
// importing a constant from it gets a client reference rather than a string.

/** The English landing page. `/` on the marketing host (app/lib/hosts.js). */
const EN_LANDING = process.env.NEXT_PUBLIC_MARKETING_HOST ? "/" : "/landing";

// The product lives on its own hostname in production, so a marketing CTA has
// to be absolute or it lands on the apex, which serves no /signup. Unset in
// development, where one host serves everything and a relative path is right.
const APP_ORIGIN = (process.env.NEXT_PUBLIC_APP_ORIGIN || "").replace(/\/+$/, "");

export function landingPath(locale: PageLocale): string {
  return locale === "en" ? EN_LANDING : `/${locale}`;
}

/** Every landing page, for the language dropdown. */
export const LANDING_LINKS = Object.fromEntries(
  PAGE_LOCALES.map((l) => [l, landingPath(l)]),
) as Record<PageLocale, string>;

/**
 * A link into the product. The language cookie does not cross hostnames, so a
 * Vietnamese page says so in the URL and proxy.js turns it into the cookie.
 *
 * The English page adds nothing: `/` is where everyone lands by default, so
 * being on it is not a choice of English, and the product's own detection
 * should still get to pick Vietnamese for a reader in Vietnam. A page in a
 * language the product lacks asks for English, or the first paint would be the
 * Vietnamese default.
 */
function productHref(path: string, locale: PageLocale): string {
  return `${APP_ORIGIN}${path}${locale === "en" ? "" : `?lang=${productLocale(locale)}`}`;
}

export const signupHref = (locale: PageLocale) => productHref("/signup", locale);
export const loginHref = (locale: PageLocale) => productHref("/login", locale);
