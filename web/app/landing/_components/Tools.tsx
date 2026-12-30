/** Standalone tools — each card states plainly what the tool cannot do. */
"use client";

import { useLandingCopy } from "../_lib/locale";
import { Badge, Card, Caveat } from "./ds";
import { Reveal, SectionHead } from "./shared";

export function Tools() {
  const c = useLandingCopy().tools;
  return (
    <section id="tools" className="lp-sec">
      <div className="lp-wrap">
        <SectionHead
          eyebrow={c.eyebrow}
          title={c.title}
          sub={c.sub}
        />
        <div
          className="lp-tool-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 16,
            marginTop: 48,
          }}
        >
          {c.items.map(({ name, tagline, body, caveatLead, caveat }, i) => {
            return (
              <Reveal key={name} delay={i * 60}>
                <Card
                  panel
                  interactive
                  style={{
                    padding: 26,
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <h3
                      style={{
                        fontSize: 17,
                        fontWeight: 700,
                        color: "var(--ink-900)",
                      }}
                    >
                      {name}
                    </h3>
                    <Badge tone="idle">{c.badge}</Badge>
                  </div>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: "var(--primary-700)",
                    }}
                  >
                    {tagline}
                  </div>
                  <p
                    style={{
                      fontSize: 14,
                      color: "var(--ink-500)",
                      lineHeight: 1.6,
                    }}
                  >
                    {body}
                  </p>
                  <div style={{ marginTop: "auto", paddingTop: 6 }}>
                    <Caveat lead={caveatLead}>
                      {caveat}
                    </Caveat>
                  </div>
                </Card>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
