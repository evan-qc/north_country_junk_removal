#!/usr/bin/env node
/**
 * Checks per-page head tags and on-page SEO rules (Sections 3, 7, 9 of the spec).
 * Usage: node scripts/check-seo.mjs <dist-dir>
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ORIGIN = 'https://skipthelandfill.com';
const dist = process.argv[2] ?? 'dist';
const errors = [];
const warnings = [];

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return htmlFiles(p);
    return p.endsWith('.html') ? [p] : [];
  });
}
function pagePath(file) {
  const rel = relative(dist, file).split(sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel === '404.html') return '/404/';
  return `/${rel.replace(/index\.html$/, '')}`;
}
const decode = (s) =>
  s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&#38;/g, '&').replace(/&amp;/g, '&');
const attr = (html, re) => {
  const m = html.match(re);
  return m ? decode(m[1]) : null;
};

const titles = new Map();
const descs = new Map();
const files = htmlFiles(dist);

for (const file of files) {
  const path = pagePath(file);
  const html = readFileSync(file, 'utf8');
  const is404 = path === '/404/';
  const err = (m) => errors.push(`${path}: ${m}`);

  if (!/<html lang="en-US"/.test(html)) err('html lang must be en-US');

  const title = attr(html, /<title>([^<]*)<\/title>/);
  if (!title) err('missing <title>');
  else {
    if (titles.has(title)) err(`duplicate title (also on ${titles.get(title)})`);
    titles.set(title, path);
    if (!title.includes('North Country Junk Removal')) err('title must include the full business name');
    if (title.length > 80) warnings.push(`${path}: title is ${title.length} chars`);
  }

  const desc = attr(html, /<meta name="description" content="([^"]*)"/);
  if (!desc) err('missing meta description');
  else {
    if (descs.has(desc)) err(`duplicate description (also on ${descs.get(desc)})`);
    descs.set(desc, path);
    if (desc.length < 140 || desc.length > 160) err(`meta description is ${desc.length} chars (need 140-160)`);
  }

  const canonical = attr(html, /<link rel="canonical" href="([^"]*)"/);
  if (canonical !== `${ORIGIN}${path}`) err(`canonical is ${canonical}, expected ${ORIGIN}${path}`);

  const robots = attr(html, /<meta name="robots" content="([^"]*)"/);
  if (is404 ? !robots?.startsWith('noindex') : robots !== 'index,follow') err(`robots is "${robots}"`);

  for (const prop of ['og:title', 'og:description', 'og:url', 'og:type', 'og:image']) {
    if (!new RegExp(`<meta property="${prop}" content="[^"]+"`).test(html)) err(`missing ${prop}`);
  }
  if (!/<meta name="twitter:card"/.test(html)) err('missing twitter:card');

  const h1s = html.match(/<h1[\s>]/g) ?? [];
  if (h1s.length !== 1) err(`expected exactly one <h1>, found ${h1s.length}`);

  // Heading order: never skip a level going down.
  const levels = [...html.replace(/<footer[\s\S]*<\/footer>/, '').matchAll(/<h([1-6])[\s>]/g)].map((m) => +m[1]);
  for (let i = 1; i < levels.length; i++) {
    if (levels[i] > levels[i - 1] + 1) {
      err(`heading level jumps from h${levels[i - 1]} to h${levels[i]}`);
      break;
    }
  }

  // Images need width, height, and alt.
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    if (!/\swidth="\d+"/.test(tag) || !/\sheight="\d+"/.test(tag)) err(`img without width/height: ${tag.slice(0, 80)}`);
    if (!/\salt(="|[\s>])/.test(tag)) err(`img without alt: ${tag.slice(0, 80)}`);
  }

  // Internal links use trailing slashes; no "click here".
  for (const m of html.matchAll(/<a\b[^>]*href="(\/[^"#?]*)"/g)) {
    const href = m[1];
    const last = href.split('/').pop();
    if (href !== '/' && !href.endsWith('/') && !last.includes('.')) err(`internal link without trailing slash: ${href}`);
  }
  if (/>\s*click here\s*</i.test(html)) err('"click here" link text');

  // Every mailto: carries the business-name subject and prefilled body.
  for (const m of html.matchAll(/href="(mailto:[^"]*)"/g)) {
    const url = decode(m[1]);
    const q = new URLSearchParams(url.split('?')[1] ?? '');
    if (!q.get('subject')?.startsWith('[North Country Junk Removal]')) err(`mailto without business subject: ${url}`);
    if (q.get('body') !== 'Name:\nTown:\nWhat needs to go:') err(`mailto without prefilled body: ${url}`);
  }

  // Owner-facing placeholders should not ship unnoticed.
  if (html.includes('[PLACEHOLDER')) warnings.push(`${path}: contains [PLACEHOLDER: …] text`);

  // No tap-to-call: the business number is text only.
  if (/href="tel:/.test(html)) err('tel: link found (the business number is text only)');
}

// Sitemap: every indexable page, nothing else.
const smFile = join(dist, 'sitemap-0.xml');
if (!existsSync(smFile)) errors.push('sitemap-0.xml missing');
else {
  const urls = new Set([...readFileSync(smFile, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
  const expected = new Set(files.map(pagePath).filter((p) => p !== '/404/').map((p) => `${ORIGIN}${p}`));
  for (const u of expected) if (!urls.has(u)) errors.push(`sitemap missing ${u}`);
  for (const u of urls) if (!expected.has(u)) errors.push(`sitemap has unexpected ${u}`);
}
const robotsTxt = existsSync(join(dist, 'robots.txt')) ? readFileSync(join(dist, 'robots.txt'), 'utf8') : '';
if (!robotsTxt.includes(`Sitemap: ${ORIGIN}/sitemap-index.xml`)) errors.push('robots.txt must reference the sitemap');
if (readFileSync(join(dist, 'CNAME'), 'utf8').trim() !== 'skipthelandfill.com') errors.push('CNAME must be skipthelandfill.com');

for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length) {
  console.error(`SEO check failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`SEO check passed for ${files.length} page(s).`);
