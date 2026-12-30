import { describe, expect, test, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ImportSummary } from "./ImportSummary";
import { LocaleProvider } from "../../lib/i18n/LocaleProvider";

const en = ({ children }: { children: React.ReactNode }) => (
  <LocaleProvider initialLocale="en" hasCookie>{children}</LocaleProvider>
);

describe("ImportSummary", () => {
  test("shows imported modules, current focus, and next step", () => {
    render(<ImportSummary imported={["M1", "M3"]} focus="M2" />, { wrapper: en });
    const region = screen.getByRole("region", { name: /import summary/i });
    const text = region.textContent ?? "";
    // imported modules named
    expect(text).toMatch(/M1/);
    expect(text).toMatch(/M3/);
    // stands at the first NOT-imported module (the focus fix), not M1
    expect(text).toMatch(/You're at:\s*M2/);
    expect(text).toMatch(/Next:\s*Literature/);
  });

  test("surfaces ambiguous files the import couldn't place", () => {
    render(
      <ImportSummary imported={["M1"]} focus="M2" ambiguous={["data.sav"]} />, { wrapper: en });
    expect(screen.getByText(/data\.sav/)).toBeTruthy();
  });

  test("empty import degrades gracefully", () => {
    render(<ImportSummary imported={[]} focus="M1" />, { wrapper: en });
    expect(screen.getByText(/nothing to import/i)).toBeTruthy();
  });

  test("continue CTA fires", () => {
    const onContinue = vi.fn();
    render(<ImportSummary imported={["M1"]} focus="M2" onContinue={onContinue} />, { wrapper: en });
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(onContinue).toHaveBeenCalled();
  });

  test("Continue is disabled while reconstruction is still running", () => {
    // Continuing mid-reconstruction navigates away from steps the student has
    // not reviewed, and the confirm/skip choices live on THIS screen — so an
    // early click silently drops them.
    const onContinue = vi.fn();
    render(
      <ImportSummary imported={["M1"]} focus="M2" onContinue={onContinue} reconstructing />, { wrapper: en });
    const btn = screen.getByRole("button");
    expect(btn).toBeDisabled();
    expect(btn.getAttribute("aria-busy")).toBe("true");
    expect(btn.textContent).toMatch(/Reconstructing/);
    fireEvent.click(btn);
    expect(onContinue).not.toHaveBeenCalled();
  });

  test("Continue is enabled once reconstruction finishes", () => {
    const onContinue = vi.fn();
    render(
      <ImportSummary imported={["M1"]} focus="M2" onContinue={onContinue} reconstructing={false} />, { wrapper: en });
    const btn = screen.getByRole("button");
    expect(btn).not.toBeDisabled();
    expect(btn.textContent).toMatch(/Continue to Literature/);
    fireEvent.click(btn);
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  test("reconstructed steps are named, and explain the focus they earned", () => {
    // Reconstructions are saved as done, so focus has already advanced past
    // them — here to M4, the analysis the student actually imported. Naming
    // them is what stops "You're at M4" reading as if we skipped M1-M3.
    render(
      <ImportSummary imported={["M4"]} focus="M4" reconstructed={["M1", "M2", "M3"]} />, { wrapper: en });
    const text = screen.getByRole("region", { name: /import summary/i }).textContent ?? "";
    expect(text).toMatch(/Reconstructed:/);
    expect(text).toMatch(/M1 \(Topic\)/);
    expect(text).toMatch(/M3 \(Design\)/);
    expect(text).toMatch(/saved/i);
    expect(text).toMatch(/pick up at M4 \(Analysis\)/);
  });

  test("says nothing about reconstructions when there are none", () => {
    render(<ImportSummary imported={["M4"]} focus="M1" />, { wrapper: en });
    const text = screen.getByRole("region", { name: /import summary/i }).textContent ?? "";
    expect(text).not.toMatch(/Reconstructed:/);
  });
});
