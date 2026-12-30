import { NextResponse } from "next/server";

import { hostFromHeader, isMarketingHost, routeForHost } from "./app/lib/hosts";
import { LANDING_PATHS, localeFromPath } from "./app/lib/i18n/path-locale";

// Route gating happens server-side in this middleware. With JWT auth, the
// real authoritative token lives in localStorage — which the middleware
// CAN'T read (it runs on the edge runtime, no DOM). To keep the no-flash
// redirect behavior we used to get from the dothesis_session cookie, the
// client mirrors the token presence as a non-HTTPOnly cookie
// (`dothesis_access_token`, set by web/app/lib/tokenStore.ts). We check
// only that the cookie EXISTS — its value isn't validated here. If the
// token is expired or forged, the actual API will 401 and the client wipes
// both stores. The cookie is a hint for routing, not an auth statement.
const PUBLIC_PATHS = [
  "/login", "/signup",
  "/verify", "/wait-verify",
  "/forgot-password", "/reset-password",
  // The marketing landing page. Its entire audience is signed-out — gating it
  // would 307 every first-time visitor straight to /login, which is the one
  // screen the page exists to talk them into.
  "/landing",
  // The blog. Same reason as /landing and then some: its entire audience
  // arrives from a search engine, signed out, and Googlebot never has the
  // auth-marker cookie — gating it would 307 the crawler to /login and the
  // whole content bank would be indexed as a sign-in page.
  "/blog",
  // Public comparison pages are acquisition content, just like the blog. They
  // must stay crawlable and usable before someone has a DoThesis account.
  "/compare",
  // Legal + support. These shipped gated by omission and it made all three
  // useless: the audience for a privacy policy or a support address is people
  // who are signed OUT, or who cannot sign in and are writing to say so. A
  // payment provider's review fetches /terms without an account and would have
  // been handed a login page, and the sitemap was advertising nine URLs that
  // 307'd. `startsWith` covers the locale editions (/privacy/vi, /terms/en, …)
  // and the bare paths that redirect into them.
  "/privacy", "/terms", "/contact",
  "/_next", "/favicon.ico",
];

// Exact, not a prefix like the list above: "/vi" as a prefix would open every
// future route that happens to start with those two letters.
const PUBLIC_EXACT = LANDING_PATHS;

// Same names as app/lib/i18n/locale.ts, which cannot be imported here without
// bundling both string catalogues into the proxy.
const LOCALE_COOKIE = "dothesis_lang";
const LOCALE_HEADER = "x-dothesis-locale";

const AUTH_MARKER_COOKIE = "dothesis_access_token";

// Files served straight out of web/public. The matcher below only spares
// `_next/*` and `favicon.ico`, so anything else in public/ (the logo mark, the
// actual favicon.png) was being 307'd to /login and rendering as a broken image
// on the signed-out auth screens — the one audience guaranteed to see them.
const PUBLIC_FILE = /\.(png|jpe?g|gif|svg|webp|avif|ico|woff2?|txt|xml|json)$/i;

/**
 * Continue, telling the root layout which language to render.
 *
 * `path` is the page being rendered, after any rewrite. When it names a
 * language, that goes in a header. Otherwise `?lang=` may carry one over from
 * the marketing host, whose cookies this host never sees: it is written into
 * the request too, so the very first paint is already in that language.
 */
function render(request, path, rewriteTo) {
  const headers = new Headers(request.headers);
  // Never trust a client-sent copy.
  headers.delete(LOCALE_HEADER);
  const pinned = localeFromPath(path);
  if (pinned) headers.set(LOCALE_HEADER, pinned);

  const asked = request.nextUrl.searchParams.get("lang");
  const lang = !pinned && (asked === "vi" || asked === "en") ? asked : null;
  if (lang) {
    const kept = (headers.get("cookie") || "")
      .split(";")
      .map((c) => c.trim())
      .filter((c) => c && !c.startsWith(`${LOCALE_COOKIE}=`));
    headers.set("cookie", [...kept, `${LOCALE_COOKIE}=${lang}`].join("; "));
  }

  const init = { request: { headers } };
  const response = rewriteTo ? NextResponse.rewrite(rewriteTo, init) : NextResponse.next(init);
  if (lang) {
    response.cookies.set(LOCALE_COOKIE, lang, {
      path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax",
    });
  }
  return response;
}

export function proxy(request) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_FILE.test(pathname)) return NextResponse.next();

  // One deployment answers on two hostnames: the marketing apex and the app
  // subdomain. Which site this request belongs to is decided before the auth
  // gate, because the marketing host has nothing to gate and the app host must
  // not serve public content under a second URL. See app/lib/hosts.js.
  const host = hostFromHeader(request.headers.get("host"));
  const route = routeForHost(host, pathname);
  if (route.action === "redirect") {
    const target = route.external
      ? new URL(`${route.to}${request.nextUrl.search}`)
      : (() => {
          const url = request.nextUrl.clone();
          url.pathname = route.to;
          return url;
        })();
    return NextResponse.redirect(target, route.status);
  }
  if (route.action === "rewrite") {
    const url = request.nextUrl.clone();
    url.pathname = route.to;
    return render(request, route.to, url);
  }
  // Nothing on the marketing host is behind a login, so the auth gate below
  // would only ever misfire there.
  if (isMarketingHost(host)) return render(request, pathname);

  if (PUBLIC_EXACT.includes(pathname) || PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return render(request, pathname);
  }

  const marker = request.cookies.get(AUTH_MARKER_COOKIE);
  if (!marker || !marker.value) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return render(request, pathname);
}

export const config = {
  // Exclude `api` — those requests are the Next-config rewrite proxy to the
  // FastAPI backend (fetch("/api/v1/...")). The API does its own JWT auth and
  // answers with 401 JSON; gating it here would 307-redirect the browser's
  // API calls (including the public POST /api/v1/auth/login) to the /login
  // PAGE, which breaks sign-in. Never route-gate the API through page middleware.
  // `mcp` and `.well-known` are excluded for the SAME reason as `api`, and it
  // is the same bug: they are machine endpoints, not pages. Gating them here
  // 307-redirected Claude's connector to the /login PAGE — it then failed OAuth
  // discovery (also redirected) and reported "Couldn't register with dothesis's
  // sign-in service". MCP does its own auth; page middleware must never see it.
  matcher: ["/((?!api|mcp(?:/|$)|\\.well-known/|_next/static|_next/image|favicon.ico).*)"],
};
