/** Hero + university wordmarks.

    The idea→thesis demo it wraps now lives in ./ProductMock — it was 780 of
    this file's 970 lines, and the auth screens render it too. */
"use client";

import { useLandingCopy, useLandingLocale } from "../_lib/locale";
import { signupHref } from "../_lib/paths";
import { Button } from "./ds";
import { ProductMock } from "./ProductMock";
import { IconArrow } from "./shared";

export function Hero() {
  const locale = useLandingLocale();
  const c = useLandingCopy().hero;
  return (
    <section
      id="top"
      style={{
        background:
          "linear-gradient(to bottom, rgba(238,242,255,0.6), #fff)",
        borderBottom: "1px solid var(--ink-100)",
      }}
    >
      <div
        className="lp-wrap"
        style={{ padding: "44px 28px 0", textAlign: "center" }}
      >
        {/* Removed the "19 specialized agents" eyebrow pill — that count is no
            longer accurate, and the claim isn't load-bearing for the hero. */}
        <h1
          className="lp-display"
          style={{
            // jenni hero H1: Inter Medium, 62px desktop → ~46px small, with the
            // very tight -2.3px (≈ -0.037em) tracking and 1.05 line-height that
            // define its look. Em-based tracking so it scales with the clamp.
            fontSize: "clamp(40px,6vw,62px)",
            letterSpacing: "-0.037em",
            lineHeight: 1.05,
            maxWidth: 720,
            margin: "0 auto",
          }}
        >
          {c.title}
        </h1>
        <p
          className="lp-lead"
          style={{
            marginTop: 16,
            fontSize: 16.5,
            maxWidth: 440,
            marginInline: "auto",
          }}
        >
          {c.lead}
        </p>
        <div
          style={{
            display: "flex",
            gap: 12,
            marginTop: 26,
            flexWrap: "wrap",
            justifyContent: "center",
          }}
        >
          <Button
            as="a"
            href={signupHref(locale)}
            pill
            size="lg"
            iconAfter={<IconArrow />}
          >
            {c.cta}
          </Button>
          <Button as="a" href="#features" pill size="lg" variant="secondary">
            {c.how}
          </Button>
        </div>
        {c.note && (
          <p style={{ marginTop: 14, fontSize: 13.5, color: "var(--ink-500)" }}>{c.note}</p>
        )}
        <div style={{ maxWidth: 980, margin: "36px auto 0" }}>
          <ProductMock />
        </div>
      </div>
      <div style={{ height: 56 }} />
    </section>
  );
}

/** University wordmark strip — text wordmarks, no fake logos. */
export function LogoStrip() {
  const unis = [
    "VNU Hanoi",
    "HUST",
    "RMIT Vietnam",
    "NUS",
    "University of Melbourne",
    "TU Delft",
  ];
  return (
    <section
      style={{
        padding: "44px 0",
        borderBottom: "1px solid var(--ink-100)",
        background: "#fff",
      }}
    >
      <div className="lp-wrap">
        <p
          className="lp-eyebrow"
          style={{ textAlign: "center", marginBottom: 26 }}
        >
          Theses drafted by students at
        </p>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "center",
            gap: "26px 48px",
          }}
        >
          {unis.map((u) => (
            <span
              key={u}
              className="lp-serif"
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: "var(--ink-300)",
                letterSpacing: "-0.01em",
              }}
            >
              {u}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
