/** Who it's for. */
"use client";

import { useLandingCopy } from "../_lib/locale";
import { SectionHead } from "./shared";

export function UseCases() {
  const c = useLandingCopy().useCases;
  return (
    <section className="lp-sec">
      <div className="lp-wrap-narrow" style={{ textAlign: "center" }}>
        <SectionHead
          eyebrow={c.eyebrow}
          title={c.title}
          sub={c.sub}
        />
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: 12,
            marginTop: 40,
          }}
        >
          {c.items.map((item) => (
            <span
              key={item}
              style={{
                fontSize: 14.5,
                fontWeight: 600,
                color: "var(--ink-700)",
                background: "#fff",
                border: "1px solid var(--ink-200)",
                borderRadius: 999,
                padding: "11px 20px",
              }}
            >
              {item}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
