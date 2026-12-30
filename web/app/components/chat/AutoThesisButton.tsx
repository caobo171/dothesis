"use client";

import { Sparkles, Loader, CheckCircle2, AlertCircle, Play } from "lucide-react";

import { useT } from "@/app/lib/i18n/LocaleProvider";
import type { MessageKey } from "@/app/lib/i18n/messages/en";


export type RunStatus =
  | null
  | "queued"
  | "running"
  | "paused"
  | "done"
  | "failed"
  | "canceled";

/**
 * A run that is still going, so the surfaces around it have to keep up: the
 * right rail re-reads the project while one of these is true, because the run
 * commits each module's slice from a subprocess and nothing else would say so.
 * Lives here with RunStatus rather than in a component, so importing it does
 * not drag a whole pane behind it.
 */
export const LIVE_RUN_STATUSES: ReadonlySet<string> = new Set([
  "queued", "running", "paused",
]);


// Tooltip shown on every state so the user knows what the button does before
// clicking — it kicks off the fully-automatic ("auto-approve") run that writes
// the whole thesis end-to-end without step-by-step approval.
const _CONFIG: Record<string, { label: MessageKey; icon: typeof Sparkles; className: string; tooltip: MessageKey }> = {
  none:     { label: "new.mode.auto",            icon: Sparkles,    className: "bg-primary-600 hover:bg-primary-700 text-white", tooltip: "chatA.autoButton.tip.idle" },
  // "ready" = all upstream modules done, no run yet. A soft ring + gentle
  // pulse turns the button into the obvious next action so the user reaches
  // for it instead of asking the chat to "write the whole thesis" (which
  // routes through the fragile conversational M5 path).
  ready:    { label: "new.mode.auto",            icon: Sparkles,    className: "bg-primary-600 hover:bg-primary-700 text-white ring-2 ring-primary-300 ring-offset-1 animate-pulse-soft", tooltip: "chatA.autoButton.tip.ready" },
  running:  { label: "chatA.autoButton.running", icon: Loader,      className: "bg-amber-500 hover:bg-amber-600 text-white", tooltip: "chatA.autoButton.tip.running" },
  paused:   { label: "chatA.autoButton.paused",  icon: Play,        className: "bg-amber-500 hover:bg-amber-600 text-white", tooltip: "chatA.autoButton.tip.paused" },
  done:     { label: "chatA.autoButton.done",    icon: CheckCircle2,className: "bg-green-600 hover:bg-green-700 text-white", tooltip: "chatA.autoButton.tip.done" },
  failed:   { label: "chatA.autoButton.failed",  icon: AlertCircle, className: "bg-red-600 hover:bg-red-700 text-white", tooltip: "chatA.autoButton.tip.failed" },
};


function pick(status: RunStatus, ready: boolean) {
  // queued and canceled both show the default idle state
  if (status === "running") return _CONFIG.running;
  if (status === "paused") return _CONFIG.paused;
  if (status === "done")   return _CONFIG.done;
  if (status === "failed") return _CONFIG.failed;
  // Idle: highlight only when upstream work is complete.
  return ready ? _CONFIG.ready : _CONFIG.none;
}


export function AutoThesisButton({
  runStatus,
  onClick,
  ready = false,
}: {
  runStatus: RunStatus;
  onClick: () => void;
  /** True when M1–M4 are all done and no run is in flight — drives the
   *  "ready to draft" highlight. */
  ready?: boolean;
}) {
  const t = useT();
  const cfg = pick(runStatus, ready);
  const Icon = cfg.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      title={t(cfg.tooltip)}
      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-colors ${cfg.className}`}
    >
      <Icon className={`w-4 h-4 ${runStatus === "running" ? "animate-spin" : ""}`} />
      {t(cfg.label)}
    </button>
  );
}
