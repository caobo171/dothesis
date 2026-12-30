"use client";

import { useT } from "@/app/lib/i18n/LocaleProvider";

/**
 * Inline error indicator — shown when the backend emits an SSE
 * `{type: error, message}` event mid-stream (LLM timeout, graph crash,
 * provider 5xx, ...).
 *
 * Until this existed the user had no way to tell their request failed —
 * the optimistic message stayed up and the stream just ended quietly,
 * which looked identical to a slow but successful turn. Worst-case fail
 * mode in the M2 msgpack crash where every turn vanished into the void.
 */
export function ErrorBubble({ message }: { message: string }) {
  const t = useT();
  // Deliberately NOT AssistantFrame: an error is system feedback, not an
  // agent turn — the red card without the DoThesis avatar/name makes that
  // distinction readable at a glance.
  return (
    <div
      className="flex justify-start py-3 pl-[46px]"
      data-role="assistant"
      data-testid="error-bubble"
    >
      <div className="max-w-[80%] rounded-[18px] rounded-tl-[4px] bg-red-50 border border-red-200 px-[18px] py-3.5 text-sm">
        <div className="flex items-start gap-2">
          <span aria-hidden="true" className="text-red-500 text-base leading-none mt-0.5">
            ⚠
          </span>
          <div className="flex-1">
            <div className="font-semibold text-red-900 mb-1">
              {t("chatA.error.title")}
            </div>
            {/* Backend-supplied message — usually contains the exception
                type + a short reason. Render as plain text so it can't
                escape into the surrounding chat with surprise markdown. */}
            <div className="text-red-800 break-words font-mono text-xs">
              {message}
            </div>
            <div className="text-red-700 mt-2 text-xs">
              {t("chatA.error.hint")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
