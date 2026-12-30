"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { AuthShell } from "../components/auth/AuthShell";
import { GoogleSignInButton } from "../components/auth/GoogleSignInButton";
import { apiError, noticeText } from "../components/auth/authError";
import { apiFetch } from "../lib/api";
import { useLocale, useT } from "../lib/i18n/LocaleProvider";
import { goToNext } from "../lib/nextPath";
import { useAuth } from "../lib/auth-context";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { PasswordInput } from "../components/ui/password-input";
import { Label } from "../components/ui/label";

function LoginForm() {
  const { locale, t } = useLocale();
  const { login } = useAuth();
  const params = useSearchParams();
  const next = params.get("next");
  const resetOk = params.get("reset") === "success";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendNote, setResendNote] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setUnverifiedEmail(null);
    setBusy(true);
    try {
      await login(email, password);
      goToNext(next);
    } catch (err) {
      const info = apiError(err);
      if (info?.code === "unverified") {
        setUnverifiedEmail(info.email || email);
      } else {
        setError({ key: "auth.login.failed", err });
      }
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!unverifiedEmail) return;
    setResending(true);
    setResendNote(null);
    try {
      await apiFetch("/auth/resend-verification", { method: "POST", body: { email: unverifiedEmail, locale } });
      setResendNote({ key: "auth.login.sent" });
    } catch (e) {
      setResendNote({ key: "auth.sendFailed", err: e });
    } finally {
      setResending(false);
    }
  };

  const [unverifiedBefore, unverifiedAfter] = t("auth.login.unverified").split("{email}");

  return (
    <>
      {resetOk && (
        <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-700">
          {t("auth.login.resetOk")}
        </div>
      )}

      <GoogleSignInButton onError={setError} />

      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">{t("auth.email")}</Label>
          {/* Placeholders, not just labels: an empty bordered box gives no hint
              about what belongs in it once the label scrolls out of focus. */}
          <Input id="email" type="email" placeholder={t("auth.email.placeholder")} value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">{t("auth.password")}</Label>
          <PasswordInput id="password" placeholder={t("auth.password.placeholder")} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        </div>

        {unverifiedEmail && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 space-y-2">
            <div>
              {unverifiedBefore}<b>{unverifiedEmail}</b>{unverifiedAfter}
            </div>
            <Button type="button" variant="outline" size="sm" onClick={resend} disabled={resending}>
              {resending ? t("auth.sending") : t("auth.resend")}
            </Button>
            {resendNote && <div>{noticeText(resendNote, t)}</div>}
          </div>
        )}
        {error && <div className="text-sm text-destructive">{noticeText(error, t)}</div>}

        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? t("auth.login.submitting") : t("auth.login.submit")}
        </Button>
        <div className="flex justify-between text-xs">
          <Link href="/forgot-password" className="text-primary-600 hover:underline">{t("auth.login.forgot")}</Link>
          <Link href="/signup" className="text-primary-600 hover:underline">{t("auth.login.create")}</Link>
        </div>
      </form>
    </>
  );
}

export default function LoginPage() {
  const t = useT();

  // LoginForm reads useSearchParams (?next=, ?reset=) and so needs the Suspense
  // boundary. AuthShell sits OUTSIDE it: the boundary's fallback is null, and
  // wrapping the shell too would blank the brand, the heading and the panel
  // along with the form. Only the fields suspend.
  return (
    <AuthShell title={t("auth.login.title")} subtitle={t("auth.login.subtitle")}>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
