"use client";

import { useEffect, useState } from "react";

import { apiFetch } from "@/app/lib/api";
import { useT } from "@/app/lib/i18n/LocaleProvider";
import type { MessageKey } from "@/app/lib/i18n/messages/en";

/**
 * PayPal redirects here after approval with ?token=<paypal_order_id>. We capture
 * the order (the webhook is the backstop; whichever lands first grants credits),
 * then bounce back to /credit.
 */
export default function PayPalReturnPage() {
  const [state, setState] = useState<"capturing" | "ok" | "error">("capturing");
  // The server's own message when there is one; otherwise a key, so the fallback
  // follows the language without re-running the capture.
  const [msg, setMsg] = useState("");
  const [msgKey, setMsgKey] = useState<MessageKey>("app.paypal.captureFailed");
  const t = useT();

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setState("error");
      setMsgKey("app.paypal.missingToken");
      return;
    }
    (async () => {
      try {
        await apiFetch("/credit/paypal/capture", {
          method: "POST",
          body: { paypal_order_id: token },
        });
        setState("ok");
        setTimeout(() => (window.location.href = "/credit"), 2000);
      } catch (e: any) {
        setState("error");
        setMsg(e?.message || "");
      }
    })();
  }, []);

  return (
    <div className="mx-auto max-w-md px-6 py-20 text-center">
      {state === "capturing" && <p className="text-ink-600">{t("app.paypal.confirming")}</p>}
      {state === "ok" && (
        <div className="rounded-xl bg-green-50 px-4 py-6 text-green-700">
          {t("app.paypal.confirmed")}
        </div>
      )}
      {state === "error" && (
        <div className="rounded-xl bg-red-50 px-4 py-6 text-red-700">
          {msg || t(msgKey)}{" "}
          <a href="/credit" className="font-semibold underline">
            {t("app.paypal.back")}
          </a>
        </div>
      )}
    </div>
  );
}
