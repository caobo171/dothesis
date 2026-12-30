"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { noticeText } from "../components/auth/authError";
import { AuthBrand } from "../components/layout/Brand";
import { LocaleSwitcher } from "../components/LocaleSwitcher";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import { useT } from "../lib/i18n/LocaleProvider";

function VerifyInner() {
  const t = useT();
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") || "";
  const [state, setState] = useState("pending");
  const [error, setError] = useState(null);
  // Verify is the "second half" of signup — it returns a TokenOut on
  // success, so we hand the payload to AuthContext.acceptTokenPayload to
  // persist the access token + hydrate the user. Without this the user
  // would land on the dashboard logged out and bounce back to /login.
  const { acceptTokenPayload } = useAuth();

  useEffect(() => {
    if (!token) {
      setState("error");
      setError({ key: "auth.verify.noToken" });
      return;
    }
    // auth: false because this is the link-email-token flow; the user
    // doesn't have an access_token yet (that's the whole point).
    apiFetch("/auth/verify", { method: "POST", body: { token }, auth: false })
      .then((payload) => {
        acceptTokenPayload(payload);
        setState("success");
        setTimeout(() => router.push("/"), 1800);
      })
      .catch((err) => {
          setError({
          key: "auth.verify.failed",
          err,
          codes: {
            token_expired: "auth.verify.token_expired",
            token_invalid: "auth.verify.token_invalid",
            token_mismatch: "auth.verify.token_mismatch",
          },
        });
        setState("error");
      });
  }, [token, router]);

  return (
    <div className="w-full max-w-md bg-white rounded-2xl border border-ink-100 shadow-sm p-8 text-center space-y-4">
      <div className="relative">
        <AuthBrand />
        <LocaleSwitcher className="absolute right-0 top-0" />
      </div>

      {state === "pending" && (
        <>
          <div className="text-2xl">⏳</div>
          <h1 className="text-xl font-bold text-ink-900">{t("auth.verify.pending")}</h1>
        </>
      )}
      {state === "success" && (
        <>
          <div className="text-4xl">✅</div>
          <h1 className="text-xl font-bold text-ink-900">{t("auth.verify.success")}</h1>
          <p className="text-sm text-ink-500">{t("auth.verify.redirecting")}</p>
        </>
      )}
      {state === "error" && (
        <>
          <div className="text-4xl">⚠️</div>
          <h1 className="text-xl font-bold text-ink-900">{t("auth.verify.failedTitle")}</h1>
          <p className="text-sm text-ink-500">{error && noticeText(error, t)}</p>
          <Link href="/login" className="inline-block rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white">
            {t("auth.backToSignIn")}
          </Link>
        </>
      )}
    </div>
  );
}

export default function VerifyPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-ink-50 px-4 py-12">
      <Suspense fallback={null}>
        <VerifyInner />
      </Suspense>
    </main>
  );
}
