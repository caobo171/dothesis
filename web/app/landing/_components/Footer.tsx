"use client";

import { productLocale, type PageLocale } from "../../lib/i18n/language-names";
import type { LandingCopy } from "../_lib/copy";
import { useLandingCopy, useLandingLocale } from "../_lib/locale";
import { landingPath } from "../_lib/paths";
import { BrandLockup } from "./shared";

/**
 * The design ships every footer link as `href="#"`. Where a real destination
 * exists it is wired up; About and Careers stay as placeholders because those
 * pages do not exist yet — inventing routes here would just move the dead link
 * somewhere harder to notice.
 *
 * Legal and Contact stopped being placeholders when `app/{privacy,terms,
 * contact}` landed. That matters beyond tidiness: these are the URLs a payment
 * provider's review asks for, and `#` is not an answer to "where are your
 * terms".
 *
 * `Refunds` points at the Terms, where the refund rules actually are, rather
 * than at a page of its own. One statement of when a run is refunded is easier
 * to keep true than two.
 */
function columns(
  c: LandingCopy,
  locale: PageLocale,
): Array<[string, Array<[string, string]>]> {
  // The locale is in every link so the reader stays in the language they are
  // reading: bare `/privacy` redirects to the default edition. Where these
  // pages do not exist in that language, they are the English ones.
  const edition = productLocale(locale);
  const home = landingPath(locale);
  const f = c.footer;
  const vs = (name: string) => f.vs.replace("{name}", name);
  const compare: [string, Array<[string, string]>] = [
    f.compare,
    [
      [vs("ThesisAI"), "/compare/thesisai"],
      [vs("Jenni AI"), "/compare/jenni-ai"],
      [vs("Paperguide"), "/compare/paperguide"],
      [f.allComparisons, "/compare"],
    ],
  ];
  return [
    [
      f.product,
      [
        [c.nav.features, `${home}#features`],
        [c.nav.tools, `${home}#tools`],
        [c.nav.pricing, `${home}#pricing`],
      ],
    ],
    // The comparisons are written in Vietnamese only, so a page in a third
    // language does not offer them.
    ...(edition === locale ? [compare] : []),
    [
      f.company,
      [
        [f.about, "#"],
        [c.nav.blog, `/blog/${edition}`],
        [f.careers, "#"],
        [f.contact, `/contact/${edition}`],
      ],
    ],
    [
      f.legal,
      [
        [f.terms, `/terms/${edition}`],
        [f.privacy, `/privacy/${edition}`],
        [f.refunds, `/terms/${edition}`],
      ],
    ],
  ];
}

export function Footer() {
  const locale = useLandingLocale();
  const c = useLandingCopy();
  const COLUMNS = columns(c, locale);
  return (
    <footer
      className="lp-footer"
      style={{
        background: "var(--ink-900)",
        borderTop: "1px solid rgba(255,255,255,0.08)",
        color: "rgba(255,255,255,0.6)",
      }}
    >
      <div className="lp-wrap" style={{ padding: "56px 28px 40px" }}>
        <div
          className="lp-foot-grid"
          style={{
            display: "grid",
            gridTemplateColumns: `1.6fr repeat(${COLUMNS.length},1fr)`,
            gap: 32,
          }}
        >
          <div>
            <BrandLockup light />
            <p
              style={{
                fontSize: 13.5,
                marginTop: 16,
                maxWidth: 240,
                lineHeight: 1.55,
              }}
            >
              {c.footer.tagline}
            </p>
          </div>
          {COLUMNS.map(([title, links]) => (
            <div key={title}>
              <div
                className="lp-eyebrow"
                style={{ color: "rgba(255,255,255,0.4)", marginBottom: 16 }}
              >
                {title}
              </div>
              <ul
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 11,
                }}
              >
                {links.map(([label, href]) => (
                  <li key={label}>
                    <a
                      href={href}
                      style={{
                        color: "rgba(255,255,255,0.6)",
                        fontSize: 13.5,
                      }}
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div
          style={{
            marginTop: 48,
            paddingTop: 24,
            borderTop: "1px solid rgba(255,255,255,0.08)",
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
            fontSize: 12.5,
            color: "rgba(255,255,255,0.4)",
          }}
        >
          <span>
            © 2026{" "}
            <a
              href="https://hiesolution.com"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "rgba(255,255,255,0.6)" }}
            >
              HIE Solution
            </a>
            . {c.footer.rights}
          </span>
          <span>English · Tiếng Việt</span>
        </div>
      </div>
    </footer>
  );
}
