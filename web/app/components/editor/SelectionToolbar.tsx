"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  SparklesIcon,
  ChevronDownIcon,
  ArrowPathIcon,
  ArrowTrendingUpIcon,
  CheckCircleIcon,
  UserIcon,
  ArrowsPointingOutIcon,
  ScissorsIcon,
  LanguageIcon,
  PaperClipIcon,
} from "@heroicons/react/24/outline";

import { useT } from "@/app/lib/i18n/LocaleProvider";
import type { MessageKey } from "@/app/lib/i18n/messages/en";


type Props = {
  onRewrite: (kind: RewriteKind, prompt: string) => void;
  onTranslate: () => void;
  onCite: () => void;
};

export type RewriteKind = "paraphrase" | "improve" | "proofread" | "humanize" | "expand" | "shorten";

type Preset = { kind: RewriteKind; labelKey: MessageKey; promptKey: MessageKey; Icon: typeof SparklesIcon };
// The instruction is shown in the box for the student to edit, then sent, so it
// follows the interface language. Only the translate preset asks for a change of
// language; the English ones say to keep it, since the thesis is often Vietnamese.
const PRESET_GROUPS: Array<{ labelKey: MessageKey; items: Preset[] }> = [
  { labelKey: "edx.sel.group.strengthen", items: [
    { kind: "improve", labelKey: "edx.sel.preset.fluency", promptKey: "edx.sel.prompt.fluency", Icon: ArrowTrendingUpIcon },
    { kind: "paraphrase", labelKey: "edx.sel.preset.paraphrase", promptKey: "edx.sel.prompt.paraphrase", Icon: ArrowPathIcon },
    { kind: "shorten", labelKey: "edx.sel.preset.simplify", promptKey: "edx.sel.prompt.simplify", Icon: ScissorsIcon },
    { kind: "expand", labelKey: "edx.sel.preset.argument", promptKey: "edx.sel.prompt.argument", Icon: ArrowsPointingOutIcon },
    { kind: "expand", labelKey: "edx.sel.preset.counter", promptKey: "edx.sel.prompt.counter", Icon: ArrowsPointingOutIcon },
  ] },
  { labelKey: "edx.sel.group.transform", items: [
    { kind: "improve", labelKey: "edx.sel.preset.tense", promptKey: "edx.sel.prompt.tense", Icon: ArrowPathIcon },
    { kind: "improve", labelKey: "edx.sel.preset.bullets", promptKey: "edx.sel.prompt.bullets", Icon: ArrowPathIcon },
    { kind: "improve", labelKey: "edx.sel.preset.numbered", promptKey: "edx.sel.prompt.numbered", Icon: ArrowPathIcon },
    { kind: "improve", labelKey: "edx.sel.preset.prose", promptKey: "edx.sel.prompt.prose", Icon: ArrowPathIcon },
    { kind: "improve", labelKey: "edx.sel.preset.table", promptKey: "edx.sel.prompt.table", Icon: ArrowPathIcon },
    { kind: "improve", labelKey: "edx.translate", promptKey: "edx.sel.prompt.translate", Icon: LanguageIcon },
  ] },
  { labelKey: "edx.sel.group.academic", items: [
    { kind: "improve", labelKey: "edx.sel.preset.formality", promptKey: "edx.sel.prompt.formality", Icon: ArrowTrendingUpIcon },
    { kind: "improve", labelKey: "edx.sel.preset.precision", promptKey: "edx.sel.prompt.precision", Icon: CheckCircleIcon },
    { kind: "improve", labelKey: "edx.sel.preset.confidence", promptKey: "edx.sel.prompt.confidence", Icon: CheckCircleIcon },
    { kind: "improve", labelKey: "edx.sel.preset.hedge", promptKey: "edx.sel.prompt.hedge", Icon: CheckCircleIcon },
  ] },
  { labelKey: "edx.sel.group.more", items: [
    { kind: "proofread", labelKey: "edx.sel.preset.proofread", promptKey: "edx.sel.prompt.proofread", Icon: CheckCircleIcon },
    { kind: "humanize", labelKey: "edx.sel.preset.humanize", promptKey: "edx.sel.prompt.humanize", Icon: UserIcon },
    { kind: "expand", labelKey: "edx.sel.preset.expand", promptKey: "edx.sel.prompt.expand", Icon: ArrowsPointingOutIcon },
    { kind: "shorten", labelKey: "edx.sel.preset.shorten", promptKey: "edx.sel.prompt.shorten", Icon: ScissorsIcon },
  ] },
];


// Pure presentation. The parent (ChapterEditor) mounts this inside TipTap's
// BubbleMenu, which handles visibility based on selection state.
//
// Notion-style: a light bar with an "Ask AI ▾" dropdown holding the rewrite
// actions (one vertical list, Heroicon + label), rather than a wide row of
// emoji buttons that wrapped onto two lines. Translate and Cite stay direct on
// the bar because each opens its own picker (TranslateMenu / CitePopover).
export function SelectionToolbar({
  onRewrite, onTranslate, onCite,
}: Props) {
  const t = useT();
  const [aiOpen, setAiOpen] = useState(false);
  const [rewriteKind, setRewriteKind] = useState<RewriteKind>("improve");
  const [prompt, setPrompt] = useState("");
  const [menuAnchor, setMenuAnchor] = useState<{ left: number; top: number; placement: "top" | "bottom" } | null>(null);
  const askButtonRef = useRef<HTMLButtonElement>(null);

  const toggleAiMenu = () => {
    if (aiOpen) { setAiOpen(false); return; }
    const rect = askButtonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuWidth = 400;
    const menuHeight = Math.min(620, window.innerHeight - 24);
    const gap = 8;
    const opensBelow = rect.bottom + gap + menuHeight <= window.innerHeight - 12;
    setMenuAnchor({
      left: Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.left)),
      top: opensBelow ? rect.bottom + gap : Math.max(12, rect.top - menuHeight - gap),
      placement: opensBelow ? "bottom" : "top",
    });
    setAiOpen(true);
  };

  const submitRewrite = () => {
    const instruction = prompt.trim();
    if (!instruction) return;
    onRewrite(rewriteKind, instruction);
    setAiOpen(false);
  };

  const barBtn = "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 hover:bg-ink-100 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200";

  return (
    <div
      className="relative inline-flex items-center gap-0.5 rounded-xl border border-ink-200 bg-white/95 p-1.5 text-[13px] font-medium text-ink-800 shadow-[0_12px_35px_rgba(24,31,50,0.16)] backdrop-blur"
      // TipTap listens above this portal and otherwise tears the BubbleMenu
      // down before a button receives its click. Treat interaction inside the
      // toolbar as editor interaction and keep the saved selection intact.
      onPointerDownCapture={event => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <button
        ref={askButtonRef}
        type="button"
        onPointerDownCapture={event => event.preventDefault()}
        onClick={toggleAiMenu}
        aria-haspopup="menu"
        aria-expanded={aiOpen}
        className={`${barBtn} ${aiOpen ? "bg-ink-100" : ""}`}
      >
        <SparklesIcon className="w-4 h-4 text-primary-600" />
        {t("edx.sel.askAi")}
        <ChevronDownIcon className="w-3 h-3 opacity-60" />
      </button>

      <span className="w-px h-4 bg-ink-200 mx-0.5" aria-hidden />

      <button
        type="button"
        onClick={onTranslate}
        onKeyDown={event => { if (event.key === "Enter" || event.key === " ") onTranslate(); }}
        className={barBtn}
      >
        <LanguageIcon className="w-4 h-4 text-ink-500" />
        {t("edx.translate")}
      </button>
      <button
        type="button"
        onClick={onCite}
        onKeyDown={event => { if (event.key === "Enter" || event.key === " ") onCite(); }}
        className={barBtn}
      >
        <PaperClipIcon className="w-4 h-4 text-ink-500" />
        {t("edx.cite")}
      </button>

      {aiOpen && menuAnchor && typeof document !== "undefined" && createPortal(
        <>
          {/* click-away */}
          <div className="fixed inset-0 z-[90]" onClick={() => setAiOpen(false)} aria-hidden />
          <div
            role="menu"
            data-placement={menuAnchor.placement}
            style={{ left: menuAnchor.left, top: menuAnchor.top }}
            className="fixed z-[100] max-h-[calc(100vh-24px)] w-[min(400px,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-ink-100 bg-white p-3 shadow-[0_18px_45px_rgba(24,31,50,0.18)]"
            onPointerDownCapture={event => {
              event.stopPropagation();
            }}
          >
            <label className="block text-xs font-semibold text-ink-600" htmlFor="selection-ai-prompt">{t("edx.sel.promptLabel")}</label>
            <textarea
              id="selection-ai-prompt"
              autoFocus
              value={prompt}
              maxLength={2000}
              rows={4}
              onChange={event => setPrompt(event.target.value)}
              onKeyDown={event => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") submitRewrite();
              }}
              placeholder={t("edx.sel.placeholder")}
              className="mt-2 w-full resize-none rounded-xl border border-ink-200 px-3 py-2.5 text-sm leading-5 text-ink-900 outline-none placeholder:text-ink-400 focus:border-primary-400 focus:ring-2 focus:ring-primary-100"
            />
            <div className="mt-3 space-y-3">
            {PRESET_GROUPS.map(group => <section key={group.labelKey}>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-400">{t(group.labelKey)}</p>
              <div className="grid grid-cols-2 gap-1">
              {group.items.map(({ kind, labelKey, Icon, promptKey }) => (
              <button
                key={labelKey}
                type="button"
                role="menuitem"
                onClick={() => { setRewriteKind(kind); setPrompt(t(promptKey)); }}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${rewriteKind === kind && prompt === t(promptKey) ? "bg-primary-50 text-primary-700" : "text-ink-700 hover:bg-ink-50"}`}
              >
                <Icon className="w-4 h-4 text-ink-500 shrink-0" />
                {t(labelKey)}
              </button>
              ))}
              </div>
            </section>)}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-ink-100 pt-3">
              <span className="text-[11px] text-ink-400">{t("edx.sel.sendHint")}</span>
              <button type="button" disabled={!prompt.trim()} onClick={submitRewrite} className="rounded-lg bg-primary-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-40">{t("edx.sel.create")}</button>
            </div>
          </div>
        </>,
        document.body,
      )}
    </div>
  );
}
