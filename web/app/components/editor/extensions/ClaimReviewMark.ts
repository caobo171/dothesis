import { Mark, mergeAttributes } from "@tiptap/core";

import { translate } from "@/app/lib/i18n/locale";

/** Transient claim-review annotation. It serializes to plain text, so review
 * UI can never leak into the saved thesis or an export. */
export const ClaimReviewMark = Mark.create({
  name: "claimReview",
  addAttributes() {
    return {
      suggestionId: {
        default: null,
        parseHTML: element => element.getAttribute("data-claim-suggestion-id"),
        renderHTML: attributes => ({ "data-claim-suggestion-id": attributes.suggestionId }),
      },
      // An attribute, not an option: a changed value is what makes ProseMirror
      // redraw an existing mark after a language switch.
      label: {
        default: null,
        parseHTML: element => element.getAttribute("aria-label"),
        renderHTML: attributes => ({ "aria-label": attributes.label ?? translate("vi", "edx.ce.claimOpen") }),
      },
      actionable: {
        default: false,
        parseHTML: element => element.getAttribute("data-actionable") === "true",
        renderHTML: attributes => ({ "data-actionable": String(Boolean(attributes.actionable)) }),
      },
    };
  },
  parseHTML() { return [{ tag: "span[data-claim-suggestion-id]" }]; },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { class: "claim-review-mark", role: "button", tabindex: "0" }), 0];
  },
  addStorage() {
    return { markdown: { serialize: { open: "", close: "", mixable: true, expelEnclosingWhitespace: true }, parse: {} } };
  },
});
