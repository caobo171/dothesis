import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import { LocaleProvider } from "@/app/lib/i18n/LocaleProvider";
import { OutlineRail } from "../OutlineRail";
import { getSlashItems } from "../extensions/SlashCommand";
import { translate } from "@/app/lib/i18n/locale";


describe("editor — follows the chosen language", () => {
  it.each([
    ["vi", "Dàn ý", "Tổng quan tài liệu"],
    ["en", "Outline", "Literature Review"],
  ] as const)("renders the outline rail in %s", (locale, title, chapter) => {
    render(
      <LocaleProvider initialLocale={locale} hasCookie>
        <OutlineRail present={["intro", "lit_review"]} active="intro" onSelect={() => {}} />
      </LocaleProvider>,
    );
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(chapter)).toBeInTheDocument();
  });

  it("matches slash commands on the shown label and on the English one", () => {
    const t = (key: Parameters<typeof translate>[1]) => translate("vi", key);
    expect(getSlashItems("bảng", t).map(i => i.title)).toEqual(["Table"]);
    expect(getSlashItems("table", t).map(i => i.title)).toEqual(["Table"]);
  });
});
