import { describe, expect, test, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AutoThesisButton } from "./AutoThesisButton";
import { LocaleProvider } from "../../lib/i18n/LocaleProvider";


const en = ({ children }: { children: React.ReactNode }) => (
  <LocaleProvider initialLocale="en" hasCookie>{children}</LocaleProvider>
);
const vi_ = ({ children }: { children: React.ReactNode }) => (
  <LocaleProvider initialLocale="vi" hasCookie>{children}</LocaleProvider>
);

describe("AutoThesisButton", () => {
  test.each([
    [null,        /^auto thesis$/i],
    ["queued",    /^auto thesis$/i],
    ["running",   /đang viết/i],
    ["paused",    /^resume$/i],
    ["done",      /done · download/i],
    ["failed",    /failed · retry/i],
    ["canceled",  /^auto thesis$/i],
  ])("status=%s renders correct label", (status, pattern) => {
    render(<AutoThesisButton runStatus={status as never} onClick={() => {}} />, { wrapper: status === "running" ? vi_ : en });
    expect(screen.getByRole("button").textContent).toMatch(pattern);
  });

  test("onClick fires", () => {
    const onClick = vi.fn();
    render(<AutoThesisButton runStatus={null} onClick={onClick} />, { wrapper: en });
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalled();
  });
});
