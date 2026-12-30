/**
 * Page chrome for every blog route.
 *
 * Reuses the landing page's Nav and Footer inside its `.lp-root` scope so the
 * blog is visibly the same product as the marketing site. The alternative —
 * a blog-only header — would have been faster and would have made the one
 * surface Google sends strangers to look like somebody else's website.
 *
 * Importing landing.css here rather than in each route keeps the token scope
 * and the `.lp-root` wrapper in the same file: they only work together.
 */
import type { ReactNode } from "react";

import "../../landing/landing.css";
import "../blog.css";

import { Footer } from "../../landing/_components/Footer";
import { Nav } from "../../landing/_components/Nav";
import { PinnedLocale } from "../../lib/i18n/LocaleProvider";
import { DEFAULT_LOCALE, isLocale } from "../../lib/i18n/locale";
import { otherLocale } from "../_lib/hreflang";
import { blogPath } from "../_lib/site";

/**
 * The blog shell, with the language dropdown pointed at the other edition.
 *
 * `alternate` is the counterpart page when the caller has *verified* one (the
 * category hub does, through `pairedCategoryPath`). Left out, the dropdown goes
 * to the other edition's blog root: a reader who wanted English and lands on
 * the English listing has been helped, while a guessed slug would have handed
 * them a 404. Same rule the hreflang annotation follows, for the same reason.
 */
export function BlogShell({
  locale,
  alternate,
  children,
}: {
  locale: string;
  alternate?: string;
  children: ReactNode;
}) {
  const current = isLocale(locale) ? locale : DEFAULT_LOCALE;
  const other = otherLocale(current);
  return (
    <PinnedLocale locale={current}>
      <div className="lp-root">
        <Nav languages={{ [other]: alternate ?? blogPath(other) }} />
        <main className="blog-page">
          {children}
        </main>
        {/* The footer's legal links follow the edition being read: a reader on an
            English post who clicks Privacy should get the English policy. */}
        <Footer />
      </div>
    </PinnedLocale>
  );
}
