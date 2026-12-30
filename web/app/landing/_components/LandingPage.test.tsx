import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { LocaleProvider } from "../../lib/i18n/LocaleProvider";
import { LANDING_COPY, type LandingCopy } from "../_lib/copy";
import { id } from "../_lib/copy.id";
import { th } from "../_lib/copy.th";
import { zh } from "../_lib/copy.zh";
import { landingMetadata } from "../_lib/metadata";
import { PAGE_LOCALES } from "../../lib/i18n/language-names";
import { LandingPage } from "./LandingPage";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  Element.prototype.scrollTo = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

/** The reader's cookie says the opposite of the URL, which must win. */
const show = (locale: "en" | "vi") =>
  render(
    <LocaleProvider initialLocale={locale === "vi" ? "en" : "vi"} hasCookie>
      <LandingPage locale={locale} />
    </LocaleProvider>,
  );

describe("LandingPage", () => {
  test("Vietnamese: copy, html lang, and links that stay Vietnamese", () => {
    const { container } = show("vi");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Từ ý tưởng đề tài đến luận văn hoàn chỉnh.");
    expect(document.documentElement.lang).toBe("vi");
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", "/login?lang=vi");
    expect(screen.getByRole("link", { name: "English", hidden: true })).toHaveAttribute("href", "/landing");
    expect(container.querySelector('a[href="/privacy/vi"]')).not.toBeNull();
    expect(container.querySelector('a[href$="/en"]')).toBeNull();
  });

  test("English: copy, html lang, and no language forced on the product", () => {
    show("en");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("From a topic idea to a submitted thesis.");
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Tiếng Việt", hidden: true })).toHaveAttribute("href", "/vi");
  });

  test("claims no user numbers in either language", () => {
    for (const locale of ["en", "vi"] as const) {
      const { container, unmount } = show(locale);
      expect(container.textContent).not.toMatch(/trusted by|40\+/i);
      unmount();
    }
  });

  test.each([
    ["zh", zh, "zh-Hans", "简体中文"],
    ["id", id, "id", "Bahasa Indonesia"],
    ["th", th, "th", "ไทย"],
  ] as const)("%s: its own copy, and English wherever the product takes over", (locale, copy, lang, name) => {
    const { container } = render(
      <LocaleProvider initialLocale="vi" hasCookie>
        <LandingPage locale={locale} copy={copy} />
      </LocaleProvider>,
    );
    expect(document.documentElement.lang).toBe(lang);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(copy.hero.title);
    expect(screen.getByText(copy.hero.note)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: `${copy.nav.language}: ${name}` })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.nav.login })).toHaveAttribute("href", "/login?lang=en");
    expect(screen.getByRole("link", { name: "Tiếng Việt", hidden: true })).toHaveAttribute("href", "/vi");
    expect(container.querySelector('a[href="/privacy/en"]')).not.toBeNull();
    // Vietnamese-only pages, and paths that do not exist.
    expect(container.querySelector('a[href^="/compare"]')).toBeNull();
    expect(container.querySelector(`a[href$="/blog/${locale}"]`)).toBeNull();
    expect(container.textContent).not.toMatch(/trusted by|40\+/i);
  });

  // The type checks names, not list lengths: a shorter list would silently
  // drop a question, a table cell or a step of the demo.
  test.each([["vi", LANDING_COPY.vi], ["zh", zh], ["id", id], ["th", th]] as const)(
    "%s has every line English has", (_locale, copy: LandingCopy) => {
      const shape = (v: unknown, k = ""): string[] =>
        typeof v === "string"
          ? [`${k}${/\{\w+\}/.exec(v)?.[0] ?? ""}`]
          : Object.entries(v as object).flatMap(([key, x]) => shape(x, `${k}.${key}`));
      expect(shape(copy)).toEqual(shape(LANDING_COPY.en));
    },
  );

  test("the editions name each other", () => {
    for (const locale of PAGE_LOCALES) {
      const { alternates } = landingMetadata(locale);
      expect(alternates?.languages).toEqual({
        en: "http://localhost:3006/",
        vi: "http://localhost:3006/vi",
        "zh-Hans": "http://localhost:3006/zh",
        id: "http://localhost:3006/id",
        th: "http://localhost:3006/th",
        "x-default": "http://localhost:3006/",
      });
      expect(alternates?.canonical).toBe(`http://localhost:3006/${locale === "en" ? "" : locale}`);
    }
  });
});
