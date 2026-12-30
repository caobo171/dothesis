import { beforeEach, describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LocaleProvider } from "../lib/i18n/LocaleProvider";
import { LocaleSwitcher } from "./LocaleSwitcher";

const show = (props = {}) =>
  render(
    <LocaleProvider initialLocale="vi" hasCookie>
      <LocaleSwitcher {...props} />
    </LocaleProvider>,
  );
const trigger = () => screen.getByRole("button", { name: /^(Ngôn ngữ|Language): / });

describe("LocaleSwitcher", () => {
  beforeEach(() => {
    document.cookie = "dothesis_lang=; path=/; max-age=0";
  });

  test("opens a list of languages, and picking one is remembered", async () => {
    const user = userEvent.setup();
    show();
    expect(screen.queryByRole("button", { name: "English" })).toBeNull();
    await user.click(trigger());
    expect(screen.getByRole("button", { name: "Tiếng Việt" })).toHaveAttribute("aria-current", "true");
    await user.click(screen.getByRole("button", { name: "English" }));
    expect(trigger()).toHaveAccessibleName("Language: English");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(document.cookie).toContain("dothesis_lang=en");
  });

  test("Escape and a click outside close it", async () => {
    const user = userEvent.setup();
    show();
    await user.click(trigger());
    await user.keyboard("{Escape}");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger()).toHaveFocus();
    await user.click(trigger());
    await user.click(document.body);
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  test("on public pages a language is a link to that edition", async () => {
    const user = userEvent.setup();
    show({ links: { en: "/blog/en" } });
    await user.click(trigger());
    const link = screen.getByRole("link", { name: "English" });
    expect(link).toHaveAttribute("href", "/blog/en");
    expect(link).toHaveAttribute("hreflang", "en");
  });

  test("a language without an edition is not offered", async () => {
    const user = userEvent.setup();
    show({ links: {} });
    await user.click(trigger());
    expect(screen.queryByText("English")).toBeNull();
  });
});
