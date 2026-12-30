"use client";

import { useEffect, useState } from "react";

import { Button } from "./ds";
import { LocaleSwitcher } from "../../components/LocaleSwitcher";
import { productLocale, type PageLocale } from "../../lib/i18n/language-names";
import { useLandingCopy, useLandingLocale } from "../_lib/locale";
import { LANDING_LINKS, landingPath, loginHref, signupHref } from "../_lib/paths";
import { BrandLockup } from "./shared";

/**
 * `languages` maps each language to this page's edition in it, for the language
 * dropdown. The shell passes it because only the shell knows the counterpart of
 * the page being read. Left out, it goes to the landing pages.
 */
export function Nav({
  languages = LANDING_LINKS,
}: { languages?: Partial<Record<PageLocale, string>> } = {}) {
  const locale = useLandingLocale();
  const c = useLandingCopy();
  // Anchors carry the landing path because this Nav is also the blog shell's
  // header, where a bare "#features" is a dead link.
  const home = landingPath(locale);
  const links: Array<[string, string]> = [
    [c.nav.features, `${home}#features`],
    [c.nav.tools, `${home}#tools`],
    [c.nav.pricing, `${home}#pricing`],
    [c.nav.faq, `${home}#faq`],
    // The only entry that leaves the marketing page. Kept last so the anchors
    // still read as one group.
    [c.nav.blog, `/blog/${productLocale(locale)}`],
  ];

  // The bar only turns translucent once the page has actually moved; at rest it
  // is opaque white so the hero's indigo wash doesn't bleed through the logo.
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        background: scrolled ? "rgba(255,255,255,0.86)" : "#fff",
        backdropFilter: scrolled ? "saturate(180%) blur(10px)" : "none",
        borderBottom: "1px solid var(--ink-100)",
        transition: "background .2s",
      }}
    >
      <div
        className="lp-wrap lp-nav-bar"
        style={{
          height: 64,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <BrandLockup />
        <nav
          className="lp-nav-links"
          style={{ display: "flex", alignItems: "center", gap: 30 }}
        >
          {links.map(([label, href]) => (
            <a key={label} href={href} className="lp-navlink">
              {label}
            </a>
          ))}
        </nav>
        <div className="lp-nav-actions" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <LocaleSwitcher links={languages} current={locale} label={c.nav.language} compact />
          <a
            href={loginHref(locale)}
            className="lp-navlink"
            style={{ display: "inline-block", whiteSpace: "nowrap" }}
          >
            {c.nav.login}
          </a>
          <Button as="a" href={signupHref(locale)} pill size="sm">
            <span className="lp-wide">{c.cta}</span>
            <span className="lp-narrow">{c.nav.ctaShort}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
