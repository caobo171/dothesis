/**
 * DoThesis marketing landing page.
 *
 * Imported from the Claude Design project "DoThesis Landing Page"
 * (db96bc1b-0ad3-4fbd-a8ee-f837e4f47b44). Section order and copy follow the
 * design; the design-system component classes it depends on live in
 * ./landing.css rather than in app/globals.css, so nothing here re-tunes the
 * in-app surfaces.
 *
 * This route sits outside the (inapp) and (chat) groups, so it gets only the
 * root layout — no sidebar, no auth chrome.
 */
import "../landing.css";

import type { PageLocale } from "../../lib/i18n/language-names";
import type { LandingCopy } from "../_lib/copy";
import { LandingLocale } from "../_lib/locale";
import { Comparison } from "./Comparison";
import { Faq } from "./Faq";
import { Features } from "./Features";
import { FinalCta } from "./FinalCta";
import { Footer } from "./Footer";
import { Hero, LogoStrip } from "./Hero";
import { Nav } from "./Nav";
import { Tools } from "./Tools";
import { UseCases } from "./UseCases";

/**
 * `/` in English, `/vi`, `/zh`, `/id` and `/th` in theirs. The URL decides,
 * never the cookie. `copy` is for the languages the product does not have.
 */
export function LandingPage({ locale, copy }: { locale: PageLocale; copy?: LandingCopy }) {
  return (
    <LandingLocale locale={locale} copy={copy}>
      <div className="lp-root">
        <Nav />
        <main>
          <Hero />
          {/* English only: nothing in the repo backs "theses drafted by
              students at" these universities, so it is not repeated in a new
              language until someone confirms it. */}
          {locale === "en" && <LogoStrip />}
          <Features />
          <Comparison />
          <Tools />
          {/* No testimonials until there are real ones, with releases. */}
          <UseCases />
          <Faq />
          <FinalCta />
        </main>
        <Footer />
      </div>
    </LandingLocale>
  );
}
