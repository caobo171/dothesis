import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import { translate } from "@/app/lib/i18n/locale";
import type { MessageKey } from "@/app/lib/i18n/messages/en";


// Friendly labels for the `[[DT:kind]]` placement tokens the M5 writer emits.
// The Vietnamese ones mirror the captions in orchestrator/tools/results_render.py
// (_CAPTIONS, vi) — the export weaves the real computed block in at each token;
// the editor only stores the token, so without this it shows raw
// "[[DT:data_cleaning]]" which reads like broken syntax. Vietnamese is the
// default (product's primary market); unknown kinds fall back to a humanized slug.
const DT_LABELS: Record<string, MessageKey> = {
  data_cleaning: "edx.dt.data_cleaning",
  descriptives: "edx.dt.descriptives",
  measurement_model: "edx.dt.measurement_model",
  scale_reliability: "edx.dt.scale_reliability",
  discriminant_validity: "edx.dt.discriminant_validity",
  model_fit: "edx.dt.model_fit",
  structural_paths: "edx.dt.structural_paths",
  r2_q2: "edx.dt.r2_q2",
};

type T = (key: MessageKey) => string;
const _viT: T = key => translate("vi", key);

// A whole-paragraph token: "[[DT:kind]]" alone on its line.
const DT_TOKEN_RE = /^\s*\[\[DT:([a-z0-9_]+)\]\]\s*$/;

export function dtLabel(kind: string, t: T = _viT): string {
  const key = DT_LABELS[kind];
  return key ? t(key) : kind.replace(/_/g, " ");
}


// tiptap-markdown escapes `[` as `\[` on serialize (it's link syntax), so an
// edited chapter saves `[[DT:kind]]` as `\[\[DT:kind\]\]` — which the
// export's token matcher (bare `[[…]]`) would miss, silently dropping the woven
// block. Normalize DT tokens back to their bare form before persisting. Matches
// the token whether or not each bracket got escaped.
export function preserveDtTokens(md: string): string {
  return md.replace(/\\?\[\\?\[DT:([a-z0-9_]+)\\?\]\\?\]/g, "[[DT:$1]]");
}


// Decorates paragraphs that are just a `[[DT:kind]]` token so they render as a
// labeled "generated at export" card. Purely presentational — the token text is
// untouched in the document, so it still round-trips to markdown and the export
// weave finds it exactly as before (see [[project_export_pipeline]]).
export const DtPlaceholder = Extension.create<{ availableKinds: string[]; getT: () => T }>({
  name: "dtPlaceholder",

  addOptions() {
    return { availableKinds: [], getT: () => _viT };
  },

  addProseMirrorPlugins() {
    const available = new Set(this.options.availableKinds);
    const { getT } = this.options;
    return [
      new Plugin({
        props: {
          decorations(state) {
            const decos: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (!node.isTextblock) return true;
              const m = DT_TOKEN_RE.exec(node.textContent);
              if (m) {
                const ready = available.has(m[1]);
                const t = getT();
                decos.push(
                  Decoration.node(pos, pos + node.nodeSize, {
                    class: ready ? "dt-token" : "dt-token dt-token-unavailable",
                    "data-dt-label": dtLabel(m[1], t),
                    "data-dt-prefix": ready
                      ? t("edx.dt.ready")
                      : t("edx.dt.unavailable"),
                  }),
                );
              }
              return true;
            });
            return DecorationSet.create(state.doc, decos);
          },
        },
      }),
    ];
  },
});
