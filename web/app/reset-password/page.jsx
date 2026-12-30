"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { noticeText } from "../components/auth/authError";
import { AuthBrand } from "../components/layout/Brand";
import { LocaleSwitcher } from "../components/LocaleSwitcher";
import { PasswordInput } from "../components/ui/password-input";
import { apiFetch } from "../lib/api";
import { useT } from "../lib/i18n/LocaleProvider";

function ResetInner() {
  const t = useT();
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") || "";
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (pw !== pw2) {
      setError({ key: "auth.reset.mismatch" });
      return;
    }
    if (pw.length < 8) {
      setError({ key: "auth.reset.tooShort" });
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/auth/reset-password", { method: "POST", body: { token, new_password: pw } });
      router.push("/login?reset=success");
    } catch (err) {
      setError({
        key: "auth.reset.failed",
        err,
        codes: {
          token_expired: "auth.reset.token_expired",
          token_invalid: "auth.reset.token_invalid",
          token_mismatch: "auth.reset.token_mismatch",
        },
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-white rounded-2xl border border-ink-100 shadow-sm p-8 space-y-5">
      <div className="text-center">
        <div className="relative">
          <AuthBrand />
          <LocaleSwitcher className="absolute right-0 top-0" />
        </div>
        <h1 className="mt-3 text-xl font-bold text-ink-900">{t("auth.reset.title")}</h1>
      </div>
      {!token && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {t("auth.reset.noToken")}
        </div>
      )}
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="text-xs font-medium text-ink-500">{t("auth.reset.new")}</span>
          {/* Wrapper carries the margin: PasswordInput renders a relative box and
              the eye toggle centres on it, so margin on the input itself would
              push the icon off-centre. */}
          <div className="mt-1">
            <PasswordInput placeholder={t("auth.reset.new.placeholder")} value={pw} onChange={(e) => setPw(e.target.value)} required minLength={8} autoFocus />
          </div>
        </label>
        <label className="block">
          <span className="text-xs font-medium text-ink-500">{t("auth.reset.confirm")}</span>
          <div className="mt-1">
            <PasswordInput placeholder={t("auth.reset.confirm.placeholder")} value={pw2} onChange={(e) => setPw2(e.target.value)} required minLength={8} />
          </div>
        </label>
        {error && <div className="text-xs text-red-700">{noticeText(error, t)}</div>}
        <button type="submit" disabled={busy || !token}
                className="w-full rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50">
          {busy ? t("auth.reset.submitting") : t("auth.reset.submit")}
        </button>
        <div className="text-center text-xs">
          <Link href="/login" className="text-primary-600 hover:underline">{t("auth.backToSignIn")}</Link>
        </div>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-ink-50 px-4 py-12">
      <Suspense fallback={null}>
        <ResetInner />
      </Suspense>
    </main>
  );
}
