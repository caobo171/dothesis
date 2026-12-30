import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { ErrorBubble } from "./ErrorBubble";
import { LocaleProvider } from "../../lib/i18n/LocaleProvider";

describe("ErrorBubble", () => {
  test.each([
    ["en", "Something went wrong"],
    ["vi", "Đã có lỗi xảy ra"],
  ] as const)("renders its own copy in %s and keeps the backend message", (locale, title) => {
    render(
      <LocaleProvider initialLocale={locale} hasCookie>
        <ErrorBubble message="TimeoutError: upstream" />
      </LocaleProvider>,
    );
    expect(screen.getByText(title)).toBeTruthy();
    expect(screen.getByText("TimeoutError: upstream")).toBeTruthy();
  });
});
