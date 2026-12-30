# Vietnamese locale: design and plan

**Goal:** the marketing site and the whole product read fully in Vietnamese or fully in English.

**Why:** the product is being promoted to Vietnamese students and the landing page is English only.

## Decisions

- Marketing: English stays at `/`, Vietnamese at `/vi` (`/landing` and `/vi` when one host serves everything). Each has its own title, description, canonical and hreflang; `x-default` is `/`. No automatic redirect between them; the header has a switcher.
- The URL decides the language on marketing, blog, legal and compare pages. The `dothesis_lang` cookie, then timezone, decides it in the product.
- The product is on another hostname, so the cookie does not cross. Links from a Vietnamese page carry `?lang=vi`; `proxy.js` turns it into the cookie before the first render.
- Product text lives in the existing catalogue (`t()` / `tn()`), split by area under `messages/`, so a missing translation fails the build.
- Verification and reset emails follow the language the form was submitted in.
- The "Trusted by graduate students at 40+ universities" row is removed: nothing supports it.
- Out of scope: admin screens, compare page content, the agent's replies (already follow the student).

Rejected: Vietnamese at `/` (owner's choice), one cookie-switched URL (only one language is indexed).

## Tasks

- [ ] 1. Foundation: pinned locale, `/vi` route, `?lang=`, hreflang, sitemap, per-area catalogues. Tests: `hosts.test.ts`, `pinned.test.tsx`, `routes.test.tsx`.
- [ ] 2. Landing copy in both languages, header switcher.
- [ ] 3. Sign-in screens and emails.
- [ ] 4. Editor.
- [ ] 5. Chat (two halves).
- [ ] 6. Tool pages, papers, credit, connect, shared chrome.
- [ ] 7. Full test run against the recorded baseline, build, browser check of both languages.

## Review focus

- A Vietnamese landing visitor clicks sign up: the sign-up page is Vietnamese on first paint.
- `/vi` must be exact: it must not make other `/vi…` paths public.
- `<html lang>` matches the page language in the served HTML.
- Text sent to the API or stored is not changed by the display language.
