"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { apiError, noticeText } from "../components/auth/authError";
import { AuthBrand } from "../components/layout/Brand";
import { LocaleSwitcher } from "../components/LocaleSwitcher";
import { apiFetch } from "../lib/api";
import { useLocale } from "../lib/i18n/LocaleProvider";

function WaitVerifyInner() {
  const { locale, t } = useLocale();
  const params = useSearchParams();
  const email = params.get("email") || "your email";
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const resend = async () => {
    setSending(true);
    setNote(null);
    try {
      await apiFetch("/auth/resend-verification", { method: "POST", body: { email, locale } });
      setNote({ key: "auth.waitVerify.sent" });
      setCooldown(60);
    } catch (err) {
      const retry = apiError(err)?.retry_in;
      if (retry) {
        setCooldown(retry);
        setNote({ key: "auth.waitVerify.wait", params: { seconds: retry } });
      } else {
        setNote({ key: "auth.sendFailed", err });
      }
    } finally {
      setSending(false);
    }
  };

  const [bodyBefore, bodyAfter] = t("auth.waitVerify.body").split("{email}");

  return (
    <div className="w-full max-w-md bg-white rounded-2xl border border-ink-100 shadow-sm p-8 text-center space-y-4">
      <div className="relative">
        <AuthBrand />
        <LocaleSwitcher className="absolute right-0 top-0" />
      </div>
      <div className="text-4xl">📬</div>
      <h1 className="text-xl font-bold text-ink-900">{t("auth.waitVerify.title")}</h1>
      <p className="text-sm text-ink-500">
        {bodyBefore}
        <b className="text-ink-900">{params.get("email") || t("auth.waitVerify.yourEmail")}</b>
        {bodyAfter}
      </p>
      <button
        type="button" onClick={resend} disabled={sending || cooldown > 0}
        className="rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50"
      >
        {sending
          ? t("auth.sending")
          : cooldown > 0
            ? t("auth.waitVerify.resendIn", { seconds: cooldown })
            : t("auth.resend")}
      </button>
      {note && <div className="text-xs text-ink-500">{noticeText(note, t)}</div>}
      <div className="pt-4 text-xs text-ink-500">
        {t("auth.waitVerify.wrongEmail")} <Link href="/signup" className="text-primary-600 font-medium hover:underline">{t("auth.waitVerify.startOver")}</Link>
      </div>
    </div>
  );
}

export default function WaitVerifyPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-ink-50 px-4 py-12">
      <Suspense fallback={null}>
        <WaitVerifyInner />
      </Suspense>
    </main>
  );
}
