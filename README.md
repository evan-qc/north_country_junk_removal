# North Country Junk Removal — skipthelandfill.com

The marketing site for **North Country Junk Removal** (*Skip the Landfill*). It's a fast, static, SEO-first site serving Lewis and Jefferson Counties, NY.

| Part | What it is | Status |
| --- | --- | --- |
| `site/` | Astro 5 static site, deployed to GitHub Pages | **Phase 1: built** |
| `worker/` | Cloudflare Worker `ncjr-api` (quote intake, lead viewer, events) | Phase 2: not started |
| `scripts/` | Build checks (JSON-LD, SEO, placeholders) and the OG image generator | Built |
| `.github/workflows/site.yml` | Check, build, Lighthouse, deploy to Pages | Built |

The public number, **(315) 617-1444**, is a **Google Voice** number used for texting only. Google Voice has no API, so the site never sends texts automatically: customers text it directly, and the owner replies from the Google Voice app. The site never links `tel:`, and the quote flow is text-first until the Phase 2 form ships.

## Run it locally

```bash
cd site
npm install
npm run dev        # http://localhost:4321
```

Before you push, run the same checks CI runs:

```bash
cd site
npm run verify     # astro check, build, JSON-LD, SEO, internal links
npm run lhci       # Lighthouse mobile budgets (needs Chrome; set CHROME_PATH if needed)
```

## Editing content (no template changes needed)

| To change… | Edit |
| --- | --- |
| Business name, phone, email, Facebook/Google links, hours | `site/src/data/business.json` |
| Towns served | `site/src/data/service-area.json` |
| Diversion counter (pounds and percent kept out of the landfill) | `site/src/data/diversion.json` |
| A service page's copy | `site/src/pages/<service>.astro` (content is the `page` object at the top) |
| Colors | `site/src/styles/tokens.css` |

### Add a guide

Create `site/src/content/guides/<slug>.md`:

```markdown
---
title: How to Get Rid of an Old Couch in Watertown
seoTitle: Old Couch Disposal in Watertown   # optional, max 40 chars
description: 140–160 characters that name the topic and both counties and end with a call to action like "Text us a photo for a quote."
updated: 2027-01-15
county: Jefferson County          # Lewis County | Jefferson County | Both
related:                          # must include at least one service page
  - furniture-removal
  - lewis-county-transfer-station-fees
---

Your article in plain Markdown…
```

Push to `main`. The page is published at `/guides/<slug>/`, added to the sitemap, and listed on `/guides/`.

### Add a job story

Put the Markdown file and its photos together in `site/src/content/jobs/`. Give photos descriptive names, like `estate-cleanout-croghan-ny-1.jpg`.

```markdown
---
title: Estate Cleanout in Croghan
description: 140–160 characters describing the job, the town, and how much was diverted, ending with a call to action.
date: 2027-02-03
town: Croghan
county: Lewis County
loads: 3
percentDiverted: 72
service: estate-cleanouts
photos:
  - src: ./estate-cleanout-croghan-ny-1.jpg
    alt: Living room in Croghan cleared and swept after an estate cleanout
---

What we hauled, what got resold, donated, and recycled…
```

`/jobs/` shows a friendly empty state until the first story exists. The build log prints a harmless "jobs collection is empty" notice until then.

### Placeholders

Any fact we didn't know yet appears on the page as a yellow **[PLACEHOLDER: …]** tag. To list them all:

```bash
cd site && npm run placeholders
```

## Brand assets

- `site/src/assets/brand/logo-badge.png` is the circle badge, cut from the supplied logo artwork with a transparent background. Navy `#031C54` and ice `#EDFBFE` were sampled from it.
- **Still needed from the owner:** vector `logo-badge.svg`, `logo-horizontal.svg`, and `logo-mono.svg`. When they arrive, put them in `site/public/brand/`, re-sample the hex values into `tokens.css`, and regenerate the share image with `npm run og` (needs Playwright).
- Buttons use `--color-orange-dark` `#B84D0E`, which gives white text about 5.1:1 contrast. The brighter `#E8691E` is used only for accents.

## Deploying (one-time setup)

1. **GitHub › Settings › Pages:** set Source to **GitHub Actions** and Custom domain to `skipthelandfill.com`, then tick **Enforce HTTPS** once the certificate is issued.
2. **GitHub › Settings › Secrets and variables › Actions › Variables** (all public values; optional for Phase 1):
   - `PUBLIC_CF_ANALYTICS_TOKEN`: Cloudflare Web Analytics token. The beacon is added only when this is set.
   - `PUBLIC_TURNSTILE_SITE_KEY`, `PUBLIC_API_BASE`: used from Phase 2.
3. **Cloudflare DNS** (all DNS-only, gray cloud). Confirm the IPs against GitHub's current docs at setup time.

   | Type | Name | Value |
   | --- | --- | --- |
   | A | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` |
   | AAAA | `@` | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` |
   | CNAME | `www` | `<github-username>.github.io` |
   | TXT | `_github-pages-challenge-<github-username>` | from GitHub's verified-domain settings |
   | MX / TXT (SPF) | `@` | leave the existing Email Routing records untouched |

4. Merge to `main`. `site.yml` checks, builds, runs Lighthouse, and deploys.

## Owner checklist (off-site, not code)

- [ ] Google Business Profile as a service-area business, primary category "Junk removal service", website set to the homepage. Add the profile URL to `business.json` → `social.googleBusinessProfile`.
- [ ] Google Search Console and Bing Webmaster Tools: verify with a DNS TXT record in Cloudflare and submit `https://skipthelandfill.com/sitemap-index.xml`.
- [ ] Use the same name, number, and URL on Bing Places, Apple Business Connect, Facebook, Nextdoor, and the Lewis and Jefferson County Chambers of Commerce.
- [ ] Google Voice: turn off call forwarding (or send calls to voicemail) and record a greeting like "This number is text only. Please text us what you need hauled." Honor STOP replies by hand, since Google Voice doesn't handle them automatically.
- [ ] Fill in the placeholders (`npm run placeholders`).

## Phase 2 prerequisites (quote form and Worker)

Before Phase 2 starts, the owner adds two **repository secrets** (Settings › Secrets and variables › Actions › Secrets): `ZAPIER_WEBHOOK_URL` (the Zap's Catch Hook URL) and `ZAPIER_WEBHOOK_SECRET` (a shared token). These are never written into any file. The Zap is: Webhooks by Zapier **Catch Hook** → **Filter** (`secret` equals the token) → **Email** to the shared inbox, with subject `{{emailSubject}}` and a body listing every field except `secret`.
