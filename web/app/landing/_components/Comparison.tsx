/** DoThesis vs a general chatbot, side by side. */
"use client";

import Image from "next/image";

import { useLandingCopy } from "../_lib/locale";
import { Card } from "./ds";
import { IconCheck, IconX, LOGO, SectionHead } from "./shared";

export function Comparison() {
  const c = useLandingCopy().comparison;
  return (
    <section className="lp-sec" style={{ background: "var(--ink-50)" }}>
      <div className="lp-wrap-narrow">
        <SectionHead eyebrow={c.eyebrow} title={c.title} />
        <div
          className="lp-cmp"
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 16,
            marginTop: 44,
          }}
        >
          <Card
            panel
            style={{
              padding: 0,
              overflow: "hidden",
              border: "1.5px solid var(--primary-200,#c7cdff)",
            }}
          >
            <div
              style={{
                padding: "16px 22px",
                background: "var(--primary-50)",
                borderBottom: "1px solid var(--primary-100)",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Image
                src={LOGO}
                width={22}
                height={22}
                style={{ borderRadius: 6 }}
                alt=""
              />
              <span
                className="lp-serif"
                style={{ fontWeight: 800, fontSize: 16 }}
              >
                DoThesis
              </span>
            </div>
            <ul style={{ padding: "8px 22px 20px" }}>
              {c.rows.map(([ours], i) => (
                <li
                  key={ours}
                  style={{
                    display: "flex",
                    gap: 12,
                    padding: "14px 0",
                    borderBottom:
                      i < c.rows.length - 1
                        ? "1px dashed var(--ink-200)"
                        : "none",
                  }}
                >
                  <span
                    style={{
                      color: "var(--moss-fg)",
                      flexShrink: 0,
                      marginTop: 1,
                    }}
                  >
                    <IconCheck />
                  </span>
                  <span
                    style={{
                      fontSize: 14,
                      color: "var(--ink-800)",
                      lineHeight: 1.5,
                    }}
                  >
                    {ours}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card panel style={{ padding: 0, overflow: "hidden" }}>
            <div
              style={{
                padding: "16px 22px",
                background: "var(--ink-100)",
                borderBottom: "1px solid var(--ink-200)",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <span
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  background: "var(--ink-300)",
                }}
              />
              <span
                style={{
                  fontWeight: 700,
                  fontSize: 15,
                  color: "var(--ink-600)",
                }}
              >
                {c.other}
              </span>
            </div>
            <ul style={{ padding: "8px 22px 20px" }}>
              {c.rows.map(([, theirs], i) => (
                <li
                  key={theirs}
                  style={{
                    display: "flex",
                    gap: 12,
                    padding: "14px 0",
                    borderBottom:
                      i < c.rows.length - 1
                        ? "1px dashed var(--ink-200)"
                        : "none",
                  }}
                >
                  <span
                    style={{
                      color: "var(--ink-400)",
                      flexShrink: 0,
                      marginTop: 1,
                    }}
                  >
                    <IconX />
                  </span>
                  <span
                    style={{
                      fontSize: 14,
                      color: "var(--ink-500)",
                      lineHeight: 1.5,
                    }}
                  >
                    {theirs}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </section>
  );
}
