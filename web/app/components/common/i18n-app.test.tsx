import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LocaleProvider } from "@/app/lib/i18n/LocaleProvider";

import { ConfirmDialog } from "./ConfirmDialog";

describe("ConfirmDialog language", () => {
  it.each([
    ["en", "Confirm", "Cancel"],
    ["vi", "Xác nhận", "Huỷ"],
  ] as const)("shows its default buttons in %s", (locale, confirm, cancel) => {
    render(
      <LocaleProvider initialLocale={locale} hasCookie>
        <ConfirmDialog open title="T" description="D" onConfirm={() => {}} onCancel={() => {}} />
      </LocaleProvider>,
    );
    expect(screen.getByRole("button", { name: confirm })).toBeTruthy();
    expect(screen.getByRole("button", { name: cancel })).toBeTruthy();
  });
});
