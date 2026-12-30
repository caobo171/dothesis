"use client";
import { useState } from "react";
import Link from "next/link";

import { noticeText } from "../components/auth/authError";
import { AuthBrand } from "../components/layout/Brand";
import { LocaleSwitcher } from "../components/LocaleSwitcher";
import { apiFetch } from "../lib/api";
import { useLocale } from "../lib/i18n/LocaleProvider";

export default function ForgotPasswordPage() {
  const { locale, t } = useLocale();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/auth/forgot-password", { method: "POST", body: { email, locale } });
      setSent(true);
    } catch (err) {
      setError({
        key: "auth.forgot.failed",
        err,
        codes: { mail_send_failed: "auth.err.reset_mail_send_failed" },
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-ink-50 px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-2xl border border-ink-100 shadow-sm p-8 space-y-5">
        <div className="text-center">
          <div className="relative">
            <AuthBrand />
            <LocaleSwitcher className="absolute right-0 top-0" />
          </div>
          <h1 className="mt-3 text-xl font-bold text-ink-900">{t("auth.forgot.title")}</h1>
        </div>

        {sent ? (
          <div className="text-sm text-ink-700 text-center space-y-3">
            <div className="text-3xl">📬</div>
            <p>{t("auth.forgot.sent")}</p>
            <Link href="/login" className="inline-block text-primary-600 font-medium hover:underline">{t("auth.backToSignIn")}</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <label className="block">
              <span className="text-xs font-medium text-ink-500">{t("auth.email")}</span>
              <input
                type="email" placeholder={t("auth.email.placeholder")} value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus
                className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
              />
            </label>
            {error && <div className="text-xs text-red-700">{noticeText(error, t)}</div>}
            <button type="submit" disabled={busy}
                    className="w-full rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50">
              {busy ? t("auth.sending") : t("auth.forgot.submit")}
            </button>
            <div className="text-center text-xs">
              <Link href="/login" className="text-primary-600 hover:underline">{t("auth.backToSignIn")}</Link>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
