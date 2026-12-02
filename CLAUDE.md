# CLAUDE.md

Marketing site for **North Country Junk Removal** (always exactly this name; tagline "Skip the Landfill") at `https://skipthelandfill.com`. It serves Lewis and Jefferson Counties, NY. The original build spec's Worker, Twilio, R2/KV, and `/event` sections are **superseded**:
- The business number is **Google Voice** (no API): no automated texts, SMS relay, or call forwarding in code.
- The quote form (`components/QuoteForm.astro`, `scripts/quote-form.ts`) posts form-encoded data straight to the **Zapier Catch Hook**. The hook URL and token are built into the public site on purpose. Abuse protection is **Cloudflare Turnstile**, verified inside the Zap (siteverify, with the secret key stored only in Zapier). There's no server and no photo upload: customers text photos.
- If `PUBLIC_ZAPIER_HOOK_URL` or `PUBLIC_TURNSTILE_SITE_KEY` is unset at build, the form falls back to `TextUsQuoteBox`. For local testing, use Turnstile's test key `1x00000000000000000000AA`.

## Layout
- `site/`: Astro 5 static build (`trailingSlash: 'always'`, `scopedStyleStrategy: 'class'`). Plain CSS (`src/styles/tokens.css`, `base.css`, `components.css`), vanilla JS only.
- `site/src/pages/`: one `.astro` per static page. Service pages pass a `page` object to `layouts/ServiceLayout.astro`.
- `site/src/content/{guides,jobs}/*.md`: collections (schema in `src/content.config.ts`).
- `site/src/data/`: `business.json`, `service-area.json`, `diversion.json`. These are the single source of truth.
- `site/src/lib/site.ts`: phone formatting, `mailtoLink(subject)` (the ONLY way to build mailto links), the service list.
- `site/src/lib/schema.ts`: JSON-LD builders. `components/SEO.astro` emits all head tags plus LocalBusiness on every page.
- `scripts/check-jsonld.mjs`, `scripts/check-seo.mjs`: CI checks on `site/dist`. Run `npm run verify` in `site/`.

## Conventions
- The phone `+13156171444` / `(315) 617-1444` is a Google Voice number, **text only**: use `sms:` links and never `tel:` (the check fails on `tel:`).
- Every mailto subject starts with `[North Country Junk Removal]`, with a prefilled `Name:/Town:/What needs to go:` body.
- Unknown facts become visible `[PLACEHOLDER: …]` (the `<Placeholder>` component, or `<mark class="placeholder">` inside strings). Never invent prices, partners, reviews, or stats. No prices anywhere.
- Meta descriptions are 140–160 chars, unique, name both counties, and end with a CTA. Titles include the full business name. One H1 per page.
- FAQ JSON-LD must match the visible FAQ text exactly (enforced).
- Internal links use trailing slashes. Images need width, height, and alt. No stock photos: use `PhotoPlaceholder`.
- Store timestamps in UTC; display in America/New_York. Lead IDs are `L-YYYYMMDD-XXXX` (Eastern date, made in the browser).
- Never write secret values into the repo. `ZAPIER_WEBHOOK_URL`/`ZAPIER_WEBHOOK_SECRET` are owner-supplied GitHub secrets, injected at build time only. The Turnstile secret key never touches GitHub or the site.
- Performance budget: Lighthouse ≥95 in all categories, ≤30 KB JS per page (60 KB on the quote page).
