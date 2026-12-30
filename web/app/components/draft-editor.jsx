"use client";
import useSWR from "swr";
import { swrFetcher } from "../lib/api";
import { NotReady } from "./not-ready";
import { useLocale } from "../lib/i18n/LocaleProvider";

export const DraftEditor = ({ paperId }) => {
  const { t, locale } = useLocale();
  const numberLocale = locale === "vi" ? "vi-VN" : "en-US";
  const { data, error, isLoading } = useSWR(
    paperId ? `/papers/${paperId}/draft` : null,
    swrFetcher,
  );

  if (isLoading) return <div style={{ padding: 32, color: "var(--ink-500)" }}>{t("app.draft.loading")}</div>;
  if (error) return <NotReady paperId={paperId} kind="draft" error={error} />;

  const meta = data?.meta || {};
  const wordCount = data?.word_count;

  return (
    <div className="thesis-page">
      {/* Title block from frontmatter */}
      {(meta.title || meta.author) && (
        <header className="thesis-title-block">
          {meta.project_type && (
            <div className="thesis-eyebrow">{meta.project_type}</div>
          )}
          {meta.title && <h1 className="thesis-title">{meta.title}</h1>}
          <div className="thesis-meta-grid">
            {meta.author && <MetaPair label={t("app.draft.author")} value={meta.author} />}
            {meta.advisor && <MetaPair label={t("app.draft.advisor")} value={meta.advisor} />}
            {meta.second_examiner && meta.second_examiner !== "N/A" && (
              <MetaPair label={t("app.draft.examiner")} value={meta.second_examiner} />
            )}
            {meta.institution && <MetaPair label={t("app.draft.institution")} value={meta.institution} />}
            {meta.faculty && <MetaPair label={t("app.draft.faculty")} value={meta.faculty} />}
            {meta.department && <MetaPair label={t("app.draft.department")} value={meta.department} />}
            {meta.degree && <MetaPair label={t("app.draft.degree")} value={meta.degree} />}
            {meta.location && <MetaPair label={t("app.draft.location")} value={meta.location} />}
            {meta.date && <MetaPair label={t("app.draft.date")} value={meta.date} />}
            {meta.word_count && <MetaPair label={t("app.draft.words")} value={meta.word_count} />}
            {meta.pages && <MetaPair label={t("app.draft.pages")} value={meta.pages} />}
          </div>
        </header>
      )}

      <article className="thesis-prose" dangerouslySetInnerHTML={{ __html: data.html }} />

      <footer className="thesis-footer">
        {wordCount && (
          <span>
            {t("app.draft.rendered", { count: wordCount.toLocaleString(numberLocale) })}
          </span>
        )}
      </footer>
    </div>
  );
};

function MetaPair({ label, value }) {
  return (
    <div className="thesis-meta-pair">
      <span className="thesis-meta-label">{label}</span>
      <span className="thesis-meta-value">{value}</span>
    </div>
  );
}
