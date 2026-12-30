"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";

import { rich } from "@/app/components/common/rich";
import { useT } from "@/app/lib/i18n/LocaleProvider";

/**
 * MCP connector setup — Claude and ChatGPT.
 *
 * Lives under ACCOUNT rather than ADMIN: adding a connector is something each
 * person does in their OWN client, not something an operator configures once.
 *
 * Content is derived from mcp/README.md + mcp/RUNBOOK.md rather than written
 * from memory, because the two clients genuinely differ (Claude takes a custom
 * connector URL; ChatGPT gates MCP behind developer mode) and a confidently
 * wrong instruction here costs a student more time than no instruction at all.
 *
 * This page used to carry a loud caveat that per-user sign-in did not exist and
 * the server ran on one shared token. mcp/oauth.py now implements the OAuth 2.1
 * façade, so that caveat has been removed rather than softened — it described a
 * real state of the world that is no longer the state of the world. What
 * replaced it is a statement of what the user grants by approving, which is the
 * thing they still can't see from inside their AI client.
 */

/**
 * The MCP URL is THIS PAGE'S OWN ORIGIN + /mcp. No env var, no derivation.
 *
 * `/api/v1/*` is already a Next rewrite onto FastAPI (see web/proxy.js), so
 * from a browser the whole product is one origin. Routing `/mcp` the same way
 * makes the connector URL something the page can simply read off the address
 * bar — correct in dev, on the tunnel, and in production without anything to
 * configure.
 *
 * A first attempt derived this from NEXT_PUBLIC_API_BASE. That broke exactly
 * because of the rewrite: the base is relative (or unset), `new URL()` threw,
 * and the field rendered a bare "/mcp" with no host — a URL nobody can paste
 * into Claude.
 */
function useMcpUrl(): string {
  // Computed after mount rather than during render: window doesn't exist during
  // SSR, and rendering a different value on the server than on the first client
  // pass is a hydration mismatch. Both start empty, then this fills it in.
  const [url, setUrl] = useState("");
  useEffect(() => {
    setUrl(`${window.location.origin}/mcp`);
  }, []);
  return url;
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const t = useT();
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11.5px] font-semibold text-ink-500">{label}</span>
      <div className="flex items-center gap-2 rounded-xl border border-ink-200 bg-ink-50 px-3 py-2">
        <code className="flex-1 text-[12.5px] text-ink-800 font-mono truncate">{value}</code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1400);
          }}
          aria-label={t("app.connect.copyAria", { label })}
          className="shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-ink-600 hover:bg-ink-200"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? t("app.connect.copied") : t("app.connect.copy")}
        </button>
      </div>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="shrink-0 w-6 h-6 rounded-full bg-primary-600 text-white text-[12px] font-bold inline-flex items-center justify-center">
        {n}
      </span>
      <span className="text-[13.5px] text-ink-700 leading-relaxed pt-0.5">{children}</span>
    </li>
  );
}

type Tab = "claude" | "chatgpt";

export default function McpSetupPage() {
  const [tab, setTab] = useState<Tab>("claude");
  const MCP_URL = useMcpUrl();
  const t = useT();

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 flex flex-col gap-6">
      <div>
        <h1 className="m-0 text-[24px] font-extrabold font-serif tracking-tight text-ink-900">
          {t("app.connect.title")}
        </h1>
        <p className="mt-1.5 text-[14px] text-ink-500">
          {rich(t("app.connect.intro"), { humanize: <strong>humanize</strong> })}
        </p>
      </div>

      {/* The shared-token warning that used to live here is gone because the
          thing it warned about is gone: mcp/oauth.py is built, so the connector
          signs each person in as themselves. What remains worth saying is what
          the user is agreeing to when they click Allow. */}
      <div className="rounded-xl border border-ink-200 bg-ink-50 px-4 py-3">
        <div className="text-[13px] font-bold text-ink-900">{t("app.connect.signInTitle")}</div>
        <p className="mt-1 text-[12.5px] text-ink-600 m-0 leading-relaxed">
          {rich(t("app.connect.signInBody"), {
            humanize: <strong>humanize</strong>,
            your: <strong>{t("app.connect.signInYour")}</strong>,
          })}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <CopyRow label={t("app.connect.serverUrl")} value={MCP_URL} />
        <div className="flex gap-6 text-[12.5px] text-ink-600">
          <span><strong className="text-ink-800">{t("app.connect.transport")}</strong> Streamable HTTP</span>
          <span><strong className="text-ink-800">{t("app.connect.tools")}</strong> humanize</span>
        </div>
      </div>

      <div className="flex gap-1 border-b border-ink-200">
        {(["claude", "chatgpt"] as Tab[]).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 text-[13.5px] font-semibold border-b-2 -mb-px transition-colors ${
              tab === id
                ? "border-primary-600 text-primary-700"
                : "border-transparent text-ink-500 hover:text-ink-800"
            }`}
          >
            {id === "claude" ? "Claude" : "ChatGPT"}
          </button>
        ))}
      </div>

      {tab === "claude" ? (
        <ol className="flex flex-col gap-3.5 m-0 p-0 list-none">
          <Step n={1}>
            {rich(t("app.connect.claude1"), {
              claude: <strong>claude.ai</strong>,
              settings: <strong>Settings</strong>,
              connectors: <strong>Connectors</strong>,
            })}
          </Step>
          <Step n={2}>
            {rich(t("app.connect.claude2"), { add: <strong>Add custom connector</strong> })}
          </Step>
          <Step n={3}>{t("app.connect.claude3")}</Step>
          <Step n={4}>
            {rich(t("app.connect.claude4"), {
              tool: <code className="text-[12px] bg-ink-100 rounded px-1 py-0.5">humanize</code>,
            })}
          </Step>
          <Step n={5}>{t("app.connect.claude5")}</Step>
        </ol>
      ) : (
        <ol className="flex flex-col gap-3.5 m-0 p-0 list-none">
          <Step n={1}>
            {rich(t("app.connect.gpt1"), {
              devMode: <strong>developer mode</strong>,
              path: <strong>Settings → Connectors</strong>,
            })}
          </Step>
          <Step n={2}>
            {rich(t("app.connect.gpt2"), {
              path: <strong>Settings → Connectors → Advanced</strong>,
              create: <strong>Create</strong>,
            })}
          </Step>
          <Step n={3}>
            {rich(t("app.connect.gpt3"), {
              transport: <strong>Streamable HTTP</strong>,
              oauth: <strong>OAuth</strong>,
            })}
          </Step>
          <Step n={4}>{t("app.connect.gpt4")}</Step>
        </ol>
      )}

      <div className="rounded-xl border border-ink-200 bg-white p-4">
        <div className="text-[13px] font-bold text-ink-900">{t("app.connect.whatTitle")}</div>
        <p className="mt-1.5 text-[12.5px] text-ink-600 m-0 leading-relaxed">
          {rich(t("app.connect.whatBody"), {
            not1: <strong>{t("app.connect.not1")}</strong>,
            not2: <strong>{t("app.connect.not2")}</strong>,
          })}
        </p>
        <a
          href="https://modelcontextprotocol.io/docs/develop/connect-local-servers"
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-primary-700 hover:underline"
        >
          {t("app.connect.docs")} <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
