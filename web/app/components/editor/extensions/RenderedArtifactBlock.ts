import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import { translate } from "@/app/lib/i18n/locale";
import type { MessageKey } from "@/app/lib/i18n/messages/en";


const MARKER_RE = /<!--dt-rendered:(begin) kind=([a-z0-9_]+) sha=[0-9a-f]+-->|<!--dt-rendered:(end) kind=([a-z0-9_]+)-->/g;

const LABELS: Record<string, MessageKey> = {
  measurement_model: "edx.rendered.measurement_model",
  scale_reliability: "edx.rendered.scale_reliability",
  discriminant_validity: "edx.rendered.discriminant_validity",
  model_fit: "edx.rendered.model_fit",
  structural_paths: "edx.rendered.structural_paths",
  descriptives: "edx.rendered.descriptives",
  r2_q2: "edx.rendered.r2_q2",
  data_cleaning: "edx.rendered.data_cleaning",
  limitations: "edx.rendered.limitations",
};

type T = (key: MessageKey) => string;


/**
 * Presents verified `dt-rendered` regions as generated-result blocks.
 *
 * The begin/end comments are integrity sentinels used by coherence checks and
 * renderer idempotency, so deleting them on load would make a later save
 * unsafe. Decorations hide only their visual spans and label the host blocks;
 * the exact marker bytes remain in the ProseMirror document and serialized
 * Markdown.
 */
export const RenderedArtifactBlock = Extension.create<{ getT: () => T }>({
  name: "renderedArtifactBlock",

  addOptions() {
    return { getT: () => (key: MessageKey) => translate("vi", key) };
  },

  addProseMirrorPlugins() {
    const { getT } = this.options;
    return [
      new Plugin({
        props: {
          decorations(state) {
            const decorations: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (!node.isText) return true;
              const text = node.text ?? "";
              MARKER_RE.lastIndex = 0;
              let match: RegExpExecArray | null;
              while ((match = MARKER_RE.exec(text))) {
                const phase = match[1] || match[3];
                const kind = match[2] || match[4] || "result";
                decorations.push(Decoration.inline(
                  pos + match.index,
                  pos + match.index + match[0].length,
                  { class: "dt-rendered-marker", "aria-hidden": "true" },
                ));

                // The marker normally shares its paragraph with the caption or
                // source line. Decorate that parent as the visible edge of the
                // generated block while leaving the useful text editable.
                const $pos = state.doc.resolve(pos);
                if ($pos.depth > 0) {
                  const parentStart = $pos.before($pos.depth);
                  const parent = $pos.node($pos.depth);
                  decorations.push(Decoration.node(
                    parentStart,
                    parentStart + parent.nodeSize,
                    phase === "begin"
                      ? {
                          class: "dt-rendered-boundary dt-rendered-start",
                          "data-dt-kind": kind,
                          "data-dt-label": LABELS[kind] ? getT()(LABELS[kind]) : kind.replace(/_/g, " "),
                        }
                      : { class: "dt-rendered-boundary dt-rendered-end", "data-dt-kind": kind },
                  ));
                }
              }
              return true;
            });
            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});
