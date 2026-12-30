/** Closing CTA on the dark block, with the three headline numbers. */
"use client";

import { useLandingCopy, useLandingLocale } from "../_lib/locale";
import { signupHref } from "../_lib/paths";
import { Button } from "./ds";
import { IconArrow } from "./shared";

export function FinalCta() {
  const locale = useLandingLocale();
  const copy = useLandingCopy();
  const c = copy.final;
  return (
    <section
      id="start"
      style={{
        background: "var(--ink-900)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <svg
        viewBox="0 0 1200 600"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          opacity: 0.07,
        }}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <circle
            key={i}
            cx="600"
            cy="300"
            r={80 + i * 90}
            fill="none"
            stroke="#fff"
            strokeWidth="1"
          />
        ))}
      </svg>
      <div
        className="lp-wrap"
        style={{
          position: "relative",
          padding: "108px 28px",
          textAlign: "center",
        }}
      >
        <h2
          className="lp-display"
          style={{ fontSize: "clamp(32px,4vw,48px)", color: "#fff" }}
        >
          {c.title}
        </h2>
        <p
          className="lp-lead"
          style={{
            color: "rgba(255,255,255,0.68)",
            marginTop: 20,
            maxWidth: 560,
            marginInline: "auto",
          }}
        >
          {c.lead}
        </p>
        <div style={{ marginTop: 34 }}>
          <Button
            as="a"
            href={signupHref(locale)}
            pill
            size="lg"
            iconAfter={<IconArrow />}
          >
            {copy.cta}
          </Button>
        </div>
        <p
          style={{
            marginTop: 16,
            fontSize: 13,
            color: "rgba(255,255,255,0.45)",
          }}
        >
          {c.fine}
        </p>
        {/* the nav's "Pricing" link lands here — credits are the pricing story */}
        <div
          id="pricing"
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 56,
            marginTop: 68,
            flexWrap: "wrap",
          }}
        >
          {c.stats.map(([value, label]) => (
            <div key={label}>
              <div
                className="lp-serif lp-tnum"
                style={{
                  fontSize: 40,
                  fontWeight: 800,
                  color: "#fff",
                  letterSpacing: "-0.02em",
                }}
              >
                {value}
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: "rgba(255,255,255,0.6)",
                  marginTop: 6,
                }}
              >
                {label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
