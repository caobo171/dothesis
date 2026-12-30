import "./globals.css";
// KaTeX styles for math rendering in chat messages (remark-math + rehype-katex
// in MessageBubble). Loaded once at the root so every rendered equation is styled.
import "katex/dist/katex.min.css";
import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { Inter, JetBrains_Mono } from "next/font/google";

import { SITE_ORIGIN } from "./blog/_lib/site";
import { AuthProvider } from "./lib/auth-context";
import { LocaleProvider } from "./lib/i18n/LocaleProvider";
import { HREFLANG, isPageLocale } from "./lib/i18n/language-names";
import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALE_HEADER, isLocale } from "./lib/i18n/locale";

// shadcn convention: load fonts via next/font (self-hosted, no FOUT) and
// expose them as CSS variables. tailwind.config.ts wires --font-sans /
// --font-mono into font-sans / font-mono utilities.
//
// Sans is Inter: matching the neutral grotesque the category leaders (Jenni AI)
// use — tighter and more "product tool" than the rounded humanist Nunito Sans it
// replaces, and it still ships the `vietnamese` subset that is non-negotiable
// for this product. The --font-sans variable name is unchanged so Tailwind +
// every existing utility just pick it up.
//
// Loaded as the variable font, as Chatwoot (and crosssocial) do: the type
// scale uses in-between weights (420, 440, 460, 520, 620) static cuts lack.
// The opsz axis is Inter Display — browsers pick it from the font size, so
// headings get the Display cut and body text the Text cut from one file.
const fontSans = Inter({
  subsets: ["latin", "latin-ext", "vietnamese"],
  axes: ["opsz"],
  variable: "--font-sans",
  display: "swap",
});

const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const DESCRIPTION =
  "Draft master's theses and PhD dissertations with 19 specialized AI agents and 100% verified citations.";

export const metadata = {
  // Absolute base for every relative URL in metadata — without it Next emits a
  // RELATIVE og:image, and a relative og:image is no og:image at all: the
  // crawlers that read the tag never resolve it against the page URL.
  metadataBase: new URL(SITE_ORIGIN),
  title: "DoThesis — AI Thesis Agent",
  description: DESCRIPTION,
  icons: { icon: "/favicon.png" },
  // og:image itself is not listed here: app/opengraph-image.jpg (and
  // twitter-image.jpg) are Next file conventions, so Next generates the tags
  // (and the size/type/alt tags with them) for this segment and every segment
  // below that does not define its own. Blog posts define their own;
  // everything else inherits this card.
  openGraph: {
    type: "website",
    siteName: "DoThesis",
    title: "DoThesis — AI Thesis Agent",
    description: DESCRIPTION,
    url: SITE_ORIGIN,
  },
  twitter: {
    card: "summary_large_image",
    title: "DoThesis — AI Thesis Agent",
    description: DESCRIPTION,
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Read the locale SERVER-side from the cookie. This is what makes the whole
  // scheme hydration-safe: the server renders the same locale the client's first
  // render will use. Timezone detection (client-only) runs in LocaleProvider and
  // only when this cookie is absent — i.e. once per browser.
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  // Pages whose URL names a language (/vi, /blog/en) must say so in the HTML a
  // crawler reads, whatever cookie the reader carries. PinnedLocale does the
  // same for the text inside them.
  const pinned = (await headers()).get(LOCALE_HEADER);

  return (
    <html lang={isPageLocale(pinned) ? HREFLANG[pinned] : locale} className={`${fontSans.variable} ${fontMono.variable}`}>
      <body className="bg-white text-ink-900 font-sans antialiased">
        <LocaleProvider initialLocale={locale} hasCookie={isLocale(raw)}>
          <AuthProvider>{children}</AuthProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
