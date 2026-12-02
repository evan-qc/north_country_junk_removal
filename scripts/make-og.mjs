#!/usr/bin/env node
/**
 * Renders the default 1200x630 Open Graph card to site/public/og/default.png.
 * Usage (from repo root): node scripts/make-og.mjs
 * Needs Playwright with Chromium available.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// require() honors NODE_PATH, so a globally installed Playwright works too.
const { chromium } = createRequire(import.meta.url)('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'site');
const b64 = (p) => readFileSync(join(root, p)).toString('base64');
const logo = b64('src/assets/brand/logo-badge.png');
const mont = b64('public/fonts/montserrat-latin-800-normal.woff2');
const inter = b64('public/fonts/inter-latin-600-normal.woff2');

const html = `<!doctype html><html><head><style>
@font-face{font-family:M;font-weight:800;src:url(data:font/woff2;base64,${mont}) format('woff2')}
@font-face{font-family:I;font-weight:600;src:url(data:font/woff2;base64,${inter}) format('woff2')}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#031c54;color:#edfbfe;font-family:I;display:flex;align-items:center;gap:56px;padding:0 80px}
img{width:400px;height:400px;flex:none}
h1{font-family:M;font-weight:800;font-size:64px;line-height:1.05;text-transform:uppercase;color:#fff}
.tag{font-family:M;font-size:44px;color:#e8691e;margin-top:20px}
.area{font-size:28px;margin-top:28px;color:#edfbfe}
</style></head><body>
<img src="data:image/png;base64,${logo}" alt="">
<div><h1>North Country<br>Junk Removal</h1><p class="tag">Skip the Landfill</p>
<p class="area">Junk removal &amp; cleanouts in Lewis &amp; Jefferson Counties, NY</p></div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(root, 'public/og/default.png') });
await browser.close();
console.log('Wrote site/public/og/default.png');
