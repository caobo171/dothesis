// web/app/components/chat/widgets/CardGridWidget.tsx
"use client";

import { useState } from "react";
import { CardGridHint, WidgetSelectHandler } from "./types";
import { useT } from "@/app/lib/i18n/LocaleProvider";


// Map columns count to static Tailwind class strings. Tailwind's JIT doesn't
// pick up dynamically-computed class names, so we enumerate the supported values.
const COLUMN_CLASSES: Record<number, string> = {
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
};


export function CardGridWidget({
  hint,
  onSelect,
  disabled,
}: {
  hint: CardGridHint;
  onSelect: WidgetSelectHandler;
  disabled?: boolean;
}) {
  const t = useT();
  const columnClass = COLUMN_CLASSES[hint.columns ?? 3] ?? COLUMN_CLASSES[3];

  // When the user clicks "Other / Specify" we need them to actually type the
  // custom value — otherwise the literal label "Other / Specify" gets stored
  // as the answer (which corrupted M1's scope field in production). Show an
  // inline input below the grid; submit reuses the same onSelect contract.
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherText, setOtherText] = useState("");

  // Multi-select state — clicks toggle membership in `picked`, and onSelect
  // only fires once the user clicks Submit. The committed payload joins
  // values + labels with ',' to match the existing onSelect signature so no
  // consumer of this widget needs to be aware of the new mode.
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const multiSelect = hint.multi_select === true;

  const handleCardClick = (value: string, label: string) => {
    // W5: Other is always 'open the input', even in multi-select mode. In a
    // multi-select grid (e.g. phase3 gaps) the picked set is a fundamentally
    // different intent from 'I want to add a NEW gap not on this list', so
    // submitting Other bypasses the picked set entirely.
    if (value === "Other") {
      setOtherOpen(true);
      return;
    }
    if (multiSelect) {
      setPicked(prev => {
        const next = new Set(prev);
        if (next.has(value)) next.delete(value); else next.add(value);
        return next;
      });
      return;
    }
    onSelect(hint.field_name, value, label);
  };

  const submitOther = () => {
    const v = otherText.trim();
    if (!v) return;
    onSelect(hint.field_name, v, v);
  };

  const submitMulti = () => {
    if (picked.size === 0) return;
    // Preserve the option order the backend sent (stable for users), not the
    // click order — keeps the message readable in the chat transcript.
    const ordered = hint.options.filter(o => picked.has(o.value));
    const values = ordered.map(o => o.value).join(",");
    const labels = ordered.map(o => o.label).join(", ");
    onSelect(hint.field_name, values, labels);
  };

  return (
    <div
      className="mt-3 rounded-[14px] border border-ink-200 bg-ink-50/60 p-3"
      data-testid={`card-grid-${hint.field_name}`}
    >
      <div className="text-xs font-bold text-ink-700 mb-2">{hint.title}</div>
      <div className={`grid gap-2 ${columnClass}`}>
        {/* Key includes the index: historical messages contain widgets with
            duplicate option values (e.g. two "quantitative" cards from the
            old graph era), which triggers React's duplicate-key warning. */}
        {hint.options.map((opt, idx) => {
          const isOther = opt.value === "Other";
          const highlighted =
            (multiSelect && picked.has(opt.value)) ||
            (isOther && otherOpen);
          return (
            <button
              key={`${opt.value}-${idx}`}
              type="button"
              disabled={disabled}
              onClick={() => handleCardClick(opt.value, opt.label)}
              data-testid={`card-${opt.value}`}
              className={[
                // flex-col + justify-center: grid stretches all cards in a row
                // to the tallest one (a card with a 2-line description), so a
                // label-only card like "Có" would otherwise pin its text to
                // the top. Centering the content block keeps every card's text
                // vertically aligned regardless of neighbor height.
                "flex flex-col justify-center text-left rounded-xl border bg-white px-3 py-2",
                "hover:border-primary-500 hover:bg-primary-50",
                "disabled:opacity-50 disabled:cursor-not-allowed transition-colors",
                highlighted ? "border-primary-600 bg-primary-50" : "border-ink-200",
              ].join(" ")}
            >
              <div className="text-sm font-semibold text-ink-900">{opt.label}</div>
              {opt.description && (
                <div className="text-xs text-ink-500 mt-0.5 line-clamp-2">{opt.description}</div>
              )}
            </button>
          );
        })}
      </div>

      {/* Submit button for multi-select mode — only rendered after at least
          one card has been picked, so a fresh widget shows just the grid. */}
      {multiSelect && picked.size > 0 && (
        <div className="mt-3 flex items-center justify-between">
          <div className="text-xs text-ink-500">
            {t("chatB.card.selected", { count: picked.size })}
          </div>
          <button
            type="button"
            onClick={submitMulti}
            disabled={disabled || picked.size === 0}
            data-testid="card-multi-submit"
            className="rounded-full bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t("chatB.card.confirmSelection")}
          </button>
        </div>
      )}

      {/* Inline input that appears when "Other / Specify" is picked. */}
      {otherOpen && (
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={otherText}
            onChange={(e) => setOtherText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") submitOther(); }}
            placeholder={t("chatB.card.otherPlaceholder", { field: hint.field_name.replace(/_/g, " ") })}
            data-testid="card-other-input"
            disabled={disabled}
            autoFocus
            className="flex-1 rounded-md border border-ink-300 px-3 py-2 text-sm focus:border-primary-600 focus:outline-none focus:ring-1 focus:ring-primary-600 disabled:opacity-50"
          />
          <button
            type="button"
            onClick={submitOther}
            disabled={disabled || !otherText.trim()}
            data-testid="card-other-submit"
            className="rounded-full bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t("chatB.card.send")}
          </button>
        </div>
      )}
    </div>
  );
}
