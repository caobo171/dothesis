import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";

import { LocaleProvider } from "@/app/lib/i18n/LocaleProvider";
import { UploadChip } from "./UploadChip";

describe("chatB strings follow the chosen language", () => {
  test.each([
    ["en", "12 pages", "Delete paper.pdf"],
    ["vi", "12 trang", "Xoá paper.pdf"],
  ] as const)("%s", (locale, pages, remove) => {
    render(
      <LocaleProvider initialLocale={locale} hasCookie>
        <UploadChip filename="paper.pdf" pageCount={12} status="ready" onDelete={() => {}} />
      </LocaleProvider>,
    );
    expect(screen.getByText(pages)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: remove })).toBeInTheDocument();
  });
});
