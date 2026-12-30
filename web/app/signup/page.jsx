"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { AuthShell } from "../components/auth/AuthShell";
import { GoogleSignInButton } from "../components/auth/GoogleSignInButton";
import { noticeText } from "../components/auth/authError";
import { apiFetch } from "../lib/api";
import { useLocale } from "../lib/i18n/LocaleProvider";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { PasswordInput } from "../components/ui/password-input";
import { Label } from "../components/ui/label";

const USERNAME_RE = /^[a-zA-Z0-9_]{3,32}$/;

export default function SignupPage() {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!USERNAME_RE.test(username)) {
      setError({ key: "auth.err.bad_username" });
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/auth/signup", { method: "POST", body: { username, email, password, locale } });
      router.push(`/wait-verify?email=${encodeURIComponent(email)}`);
    } catch (err) {
      setError({ key: "auth.signup.failed", err });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t("auth.signup.title")}
      subtitle={t("auth.signup.subtitle")}
    >
      <GoogleSignInButton onError={setError} />

      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="username">{t("auth.signup.username")}</Label>
          <Input
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoFocus
            placeholder={t("auth.signup.username.placeholder")}
            pattern="[a-zA-Z0-9_]{3,32}"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">{t("auth.email")}</Label>
          <Input id="email" type="email" placeholder={t("auth.email.placeholder")} value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">{t("auth.signup.password")}</Label>
          <PasswordInput id="password" placeholder={t("auth.signup.password.placeholder")} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        </div>
        {error && <div className="text-sm text-destructive">{noticeText(error, t)}</div>}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? t("auth.signup.submitting") : t("auth.signup.submit")}
        </Button>
      </form>

      <div className="text-sm text-muted-foreground">
        {t("auth.signup.haveAccount")}{" "}
        <Link href="/login" className="text-primary-600 font-medium hover:underline">{t("auth.signup.signIn")}</Link>
      </div>
    </AuthShell>
  );
}
