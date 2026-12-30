// @vitest-environment node
import { describe, expect, test } from "vitest";
import { NextRequest } from "next/server";

import { proxy } from "../proxy";

const go = (path: string, cookie = "") =>
  proxy(new NextRequest(`http://localhost:3006${path}`, { headers: { cookie } }));
/** Next carries overridden request headers on the response under this prefix. */
const sent = (res: Response, name: string) => res.headers.get(`x-middleware-request-${name}`);

describe("language", () => {
  test("?lang= becomes the cookie, for this render and the next", () => {
    const res = go("/signup?lang=vi", "a=1; dothesis_lang=en");
    expect(sent(res, "cookie")).toBe("a=1; dothesis_lang=vi");
    expect(res.headers.get("set-cookie")).toMatch(/^dothesis_lang=vi;/);
  });

  test("a language only the landing page has is not one for the product", () => {
    expect(go("/signup?lang=zh").headers.get("set-cookie")).toBeNull();
  });

  test("an unknown language is ignored", () => {
    const res = go("/signup?lang=fr", "dothesis_lang=en");
    expect(sent(res, "cookie")).toBe("dothesis_lang=en");
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  test("it survives the redirect to the login page", () => {
    expect(go("/chat?lang=vi").headers.get("location")).toContain("lang=vi");
  });

  test("a URL that names its language says so to the layout", () => {
    expect(sent(go("/vi"), "x-dothesis-locale")).toBe("vi");
    expect(sent(go("/zh"), "x-dothesis-locale")).toBe("zh");
    expect(sent(go("/landing"), "x-dothesis-locale")).toBe("en");
    expect(sent(go("/blog/en/some-post"), "x-dothesis-locale")).toBe("en");
    expect(sent(go("/login"), "x-dothesis-locale")).toBeNull();
  });

  test("a language's landing page is public, but not as a prefix", () => {
    for (const path of ["/vi", "/zh", "/id", "/th"]) {
      expect(go(path).headers.get("location")).toBeNull();
    }
    expect(go("/idea").headers.get("location")).toContain("/login");
    expect(go("/video").headers.get("location")).toContain("/login");
  });
});
