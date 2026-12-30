import { Fragment, type ReactNode } from "react";

/**
 * Fill `{name}` placeholders in a translated string with elements, so a sentence
 * with bold or code inside it stays one catalogue entry and each language can
 * order it freely. Call `t(key)` without params and pass the elements here.
 */
export function rich(template: string, parts: Record<string, ReactNode>): ReactNode {
  return template
    .split(/\{(\w+)\}/g)
    .map((piece, i) => <Fragment key={i}>{i % 2 ? parts[piece] : piece}</Fragment>);
}
