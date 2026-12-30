"use client";
import { useState } from "react";
import useSWR, { mutate as globalMutate } from "swr";
import { apiFetch, swrFetcher } from "../lib/api";
import { NotReady } from "./not-ready";
import { useLocale } from "../lib/i18n/LocaleProvider";

const BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:7100/api/v1";
const formatLabels = (t) => ({
  pdf: "PDF",
  docx: "Microsoft Word",
  tex: t("app.export.latex"),
  md: "Markdown",
  zip: t("app.export.bundle"),
});

export const ExportTab = ({ paperId }) => {
  const { t, locale } = useLocale();
  const dateLocale = locale === "vi" ? "vi-VN" : "en-US";
  const LABELS = formatLabels(t);
  const key = paperId ? `/papers/${paperId}/exports` : null;
  const { data: exports, error, isLoading } = useSWR(key, swrFetcher);
  const [regenerating, setRegenerating] = useState(false);
  const [regenResult, setRegenResult] = useState(null);
  const [regenError, setRegenError] = useState(null);

  async function regenerate() {
    setRegenerating(true);
    setRegenError(null);
    setRegenResult(null);
    try {
      const res = await apiFetch(`/papers/${paperId}/regenerate-exports`, { method: "POST" });
      setRegenResult(res?.regenerated || []);
      if (key) globalMutate(key);
    } catch (e) {
      setRegenError(e?.message || t("app.export.failed"));
    } finally {
      setRegenerating(false);
    }
  }

  if (isLoading) return <div style={{ padding: 32 }}>{t("app.export.loading")}</div>;
  if (error) return <NotReady paperId={paperId} kind="exports" error={error} />;

  return (
    <div className="canvas" style={{ padding: 24, maxWidth: 920, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <h2 className="section-title" style={{ margin: 0 }}>{t("app.export.download")}</h2>
        <button
          type="button"
          onClick={regenerate}
          disabled={regenerating}
          style={{
            padding: "8px 14px",
            borderRadius: 10,
            border: "1px solid var(--ink-200)",
            background: regenerating ? "var(--ink-100)" : "var(--paper)",
            color: "var(--ink-800)",
            fontSize: 13,
            fontWeight: 600,
            cursor: regenerating ? "default" : "pointer",
            opacity: regenerating ? 0.7 : 1,
          }}
          title={t("app.export.regenerateTitle")}
        >
          {regenerating ? t("app.export.regenerating") : t("app.export.regenerate")}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>
        {(exports || []).map((e) => (
          <a key={e.format} className="card" style={{ padding: 16, textDecoration: "none", color: "inherit", display: "block" }}
             href={`${BASE}/papers/${paperId}/exports/${e.format}`} target="_blank" rel="noreferrer">
            <div style={{ fontWeight: 700, fontSize: 14 }}>{LABELS[e.format] || e.format.toUpperCase()}</div>
            <div style={{ fontSize: 12, color: "var(--ink-500)", marginTop: 4 }}>
              {(e.size / 1024).toFixed(0)} KB · {new Date(e.generated_at).toLocaleString(dateLocale)}
            </div>
          </a>
        ))}
        {(!exports || !exports.length) && <div style={{ color: "var(--ink-500)" }}>{t("app.export.empty")}</div>}
      </div>

      {regenResult && (() => {
        const okCount = regenResult.filter((r) => r.size && !r.error).length;
        const errCount = regenResult.filter((r) => r.error).length;
        const allFailed = okCount === 0 && errCount > 0;
        const allOk = okCount > 0 && errCount === 0;
        const palette = allFailed
          ? { bg: "var(--stop-bg)", fg: "var(--stop-fg)", label: t("app.export.failed") }
          : allOk
          ? { bg: "var(--ok-bg)", fg: "var(--ok-fg)", label: t("app.export.complete") }
          : { bg: "var(--pause-bg)", fg: "var(--pause-fg)", label: t("app.export.partial") };
        return (
          <div style={{ marginTop: 16, padding: 12, background: palette.bg, color: palette.fg, borderRadius: 10, fontSize: 13 }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>{palette.label}</div>
            {regenResult.map((r) => (
              <div key={r.format} style={{ fontSize: 12.5 }}>
                <b>{(LABELS[r.format] || r.format).toUpperCase()}</b>
                {r.size
                  ? ` — ${(r.size / 1024).toFixed(0)} KB`
                  : r.error
                  ? ` — ${t("app.export.itemFailed", { error: r.error })}`
                  : ""}
              </div>
            ))}
          </div>
        );
      })()}
      {regenError && (
        <div style={{ marginTop: 16, padding: 12, background: "var(--stop-bg)", color: "var(--stop-fg)", borderRadius: 10, fontSize: 13 }}>
          {regenError}
        </div>
      )}
    </div>
  );
};
