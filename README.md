# North Country Junk Removal — skipthelandfill.com

The marketing site for **North Country Junk Removal** (*Skip the Landfill*). It's a fast, static, SEO-first site serving Lewis and Jefferson Counties, NY.

| Part | What it is | Status |
| --- | --- | --- |
| `site/` | Astro 5 static site, deployed to GitHub Pages, with the quote form | Built |
| `scripts/` | Build checks (JSON-LD, SEO, placeholders) and the OG image generator | Built |
| `.github/workflows/site.yml` | Check, build, Lighthouse, deploy to Pages | Built |

The public number, **(315) 617-1444**, is a **Google Voice** number used for texting only. Google Voice has no API, so the site never sends texts automatically: customers text it directly, and the owner replies from the Google Voice app. The site never links `tel:`.

**How quote requests reach you:** the quote form posts straight from the visitor's browser to a Zapier Catch Hook. The Zap checks a Cloudflare Turnstile token with the Turnstile **secret key**, which is stored only in Zapier, and only then emails the lead to the shared inbox. There's no server to run. The hook URL is visible in the built site, so the Turnstile check is what blocks fake submissions. Photos aren't uploaded through the form: the success screen asks people to text them, along with their reference number.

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

## Quote form setup (one time)

The form only appears once both the hook URL secret and the Turnstile site key exist. Until then, the site shows the "text us" box.

### 1. Create the Turnstile widget (free)

1. Sign in at <https://dash.cloudflare.com>.
2. In the left sidebar, click **Turnstile**. If you don't see it, type "Turnstile" in the dashboard's search bar.
3. Click **Add widget**.
4. **Widget name:** `NCJR quote form`.
5. **Hostname management:** click **Add hostnames**, select `skipthelandfill.com` from your domains, then click **Add**.
6. **Widget mode:** **Managed**. Most visitors never see a challenge; a few get a single checkbox.
7. **Pre-clearance:** **No**.
8. Click **Create**. The next screen shows a **Site Key** and a **Secret Key**. You can return to them later under Turnstile › your widget.

### 2. Give GitHub the site key

1. In the repo, go to **Settings › Secrets and variables › Actions** and open the **Variables** tab (not Secrets).
2. Click **New repository variable**. Name it `PUBLIC_TURNSTILE_SITE_KEY` and paste the **Site Key** as the value.

The site key is public by design. The **Secret Key** never goes in GitHub.

### 3. Update the Zap

The Zap's steps, in order:

1. **Webhooks by Zapier › Catch Hook** (already set up).
2. **Filter by Zapier:** only continue if `secret` (Text) exactly matches your `ZAPIER_WEBHOOK_SECRET` value (already set up). This cheaply drops drive-by hits.
3. **Webhooks by Zapier › POST** (new step):
   - **URL:** `https://challenges.cloudflare.com/turnstile/v0/siteverify`
   - **Payload Type:** `form`
   - **Data:** `secret` = your Turnstile **Secret Key**; `response` = the **Turnstile Token** field from step 1
   - Leave everything else at its default.
   - When you test this step, expect `success: false` with `timeout-or-duplicate`, because test tokens are single-use and expire after 5 minutes. That's normal.
4. **Filter by Zapier** (new step): only continue if **all** of these are true:
   - `Success` (from step 3) (Boolean) **is true**
   - `Hostname` (from step 3) (Text) **exactly matches** `skipthelandfill.com`
   - `Action` (from step 3) (Text) **exactly matches** `quote`
5. **Email** (already set up): subject `{{emailSubject}}`. In the body, list every field from step 1 **except** `secret`, `turnstileToken`, and `idempotencyKey`.

Filters don't use Zapier tasks. Each real submission uses two tasks: the verify POST and the email. A spammer posting to the hook directly can make the verify step run, but nothing reaches your inbox without a valid, unused Turnstile token from this site.

### 4. Deploy and test

Merge to `main`, or run **Actions › Site › Run workflow**. Then submit the form at `https://skipthelandfill.com/get-a-quote/` and check the Zap's history and your inbox. Each email's subject starts `[North Country Junk Removal] New quote request L-…`.

### Fields the Zap receives

`emailSubject`, `leadId` (`L-YYYYMMDD-XXXX`), `submittedAt` (Eastern time), `submittedAtUtc`, `name`, `phone` (E.164), `phoneDisplay`, `town`, `outOfArea`, `items`, `jobType`, `timing`, `access`, `smsConsent`, `photos`, `sourcePage`, `idempotencyKey`, `turnstileToken`, `secret`.
