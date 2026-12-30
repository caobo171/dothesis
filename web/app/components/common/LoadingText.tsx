"use client";

import { useT } from "@/app/lib/i18n/LocaleProvider";

/** Suspense fallback for server-component pages, in the reader's language. */
export function LoadingText() {
  const t = useT();
  return <div className="text-ink-500">{t("app.common.loading")}</div>;
}
