/** Straight answers. One panel open at a time. */
"use client";

import { useId, useState } from "react";

import { useLandingCopy } from "../_lib/locale";
import { IconPlus, SectionHead } from "./shared";

function FaqItem({
  q,
  a,
  open,
  onToggle,
  panelId,
}: {
  q: string;
  a: string;
  open: boolean;
  onToggle: () => void;
  panelId: string;
}) {
  return (
    <div style={{ borderBottom: "1px solid var(--ink-200)" }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          padding: "22px 4px",
          background: "none",
          border: "none",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <span
          style={{ fontSize: 16.5, fontWeight: 700, color: "var(--ink-900)" }}
        >
          {q}
        </span>
        <span
          aria-hidden="true"
          style={{
            flexShrink: 0,
            color: "var(--ink-400)",
            transform: open ? "rotate(45deg)" : "none",
            transition: "transform .2s",
          }}
        >
          <IconPlus size={18} />
        </span>
      </button>
      <div
        id={panelId}
        // max-height animates; the panel stays in the DOM so the collapse has
        // something to transition against.
        style={{
          maxHeight: open ? 420 : 0,
          overflow: "hidden",
          transition: "max-height .3s ease",
        }}
      >
        <p
          style={{
            fontSize: 14.5,
            color: "var(--ink-500)",
            lineHeight: 1.65,
            padding: "0 4px 22px",
            maxWidth: 660,
          }}
        >
          {a}
        </p>
      </div>
    </div>
  );
}

export function Faq() {
  const [open, setOpen] = useState(0);
  const base = useId();
  const c = useLandingCopy().faq;

  return (
    <section id="faq" className="lp-sec" style={{ background: "var(--ink-50)" }}>
      <div className="lp-wrap-narrow">
        <SectionHead eyebrow={c.eyebrow} title={c.title} />
        <div style={{ marginTop: 40 }}>
          {c.items.map(([q, a], i) => (
            <FaqItem
              key={q}
              q={q}
              a={a}
              open={open === i}
              onToggle={() => setOpen(open === i ? -1 : i)}
              panelId={`${base}-faq-${i}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
