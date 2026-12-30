/**
 * The language a URL decides by itself, or null when the reader's cookie does.
 *
 * Plain JS with no imports from the catalogues: proxy.js runs this on every
 * request and must not pull two languages of strings into its bundle.
 */
/** Landing pages at the top level, besides English at `/`. */
export const LANDING_PATHS = ["/vi", "/zh", "/id", "/th"];

const EDITION = /^\/(?:blog|privacy|terms|contact)\/(vi|en)(?:\/|$)/;

export function localeFromPath(pathname) {
  if (LANDING_PATHS.includes(pathname)) return pathname.slice(1);
  if (pathname === "/compare" || pathname.startsWith("/compare/")) return "vi";
  if (pathname === "/landing") return "en";
  return EDITION.exec(pathname)?.[1] ?? null;
}
