#!/usr/bin/env node
/**
 * Validates required JSON-LD on every built HTML page (Section 7 of the spec).
 * Usage: node scripts/check-jsonld.mjs <dist-dir>
 * No dependencies: parses our own predictable build output.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ORIGIN = 'https://skipthelandfill.com';
const BUSINESS_ID = `${ORIGIN}/#business`;
const SERVICE_PATHS = [
  '/furniture-removal/',
  '/appliance-removal/',
  '/mattress-removal/',
  '/estate-cleanouts/',
  '/camp-cleanouts/',
  '/garage-basement-cleanouts/',
];

const dist = process.argv[2] ?? 'dist';
const errors = [];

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

function blocks(html) {
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  const out = [];
  let m;
  while ((m = re.exec(html))) {
    try {
      out.push(JSON.parse(m[1]));
    } catch (e) {
      out.push({ __parseError: String(e) });
    }
  }
  return out;
}

const decode = (s) =>
  s
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&#38;/g, '&')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

function need(cond, path, msg) {
  if (!cond) errors.push(`${path}: ${msg}`);
}

for (const file of htmlFiles(dist)) {
  const path = pagePath(file);
  const html = readFileSync(file, 'utf8');
  const nodes = blocks(html);
  const byType = (t) => nodes.filter((n) => n['@type'] === t);

  for (const n of nodes) need(!n.__parseError, path, `invalid JSON-LD (${n.__parseError})`);

  // LocalBusiness on every page
  const lb = byType('LocalBusiness');
  need(lb.length === 1, path, `expected 1 LocalBusiness, found ${lb.length}`);
  if (lb[0]) {
    const b = lb[0];
    need(b['@id'] === BUSINESS_ID, path, 'LocalBusiness @id');
    need(b.name === 'North Country Junk Removal', path, 'LocalBusiness name');
    need(b.alternateName === 'Skip the Landfill', path, 'LocalBusiness alternateName');
    need(b.slogan === 'Skip the Landfill', path, 'LocalBusiness slogan');
    need(b.url === `${ORIGIN}/`, path, 'LocalBusiness url');
    need(typeof b.logo === 'string' && b.logo.startsWith(ORIGIN), path, 'LocalBusiness logo');
    need(typeof b.image === 'string' && b.image.startsWith(ORIGIN), path, 'LocalBusiness image');
    need(/^\+1\d{10}$/.test(b.telephone ?? ''), path, 'LocalBusiness telephone must be E.164');
    need(Array.isArray(b.sameAs), path, 'LocalBusiness sameAs');
    need(!('address' in b), path, 'LocalBusiness must not have a street address (service-area business)');
    const areas = b.areaServed ?? [];
    const admin = areas.filter((a) => a['@type'] === 'AdministrativeArea').map((a) => a.name);
    need(admin.includes('Lewis County, NY') && admin.includes('Jefferson County, NY'), path, 'areaServed counties');
    need(areas.filter((a) => a['@type'] === 'City').length >= 2, path, 'areaServed towns (City)');
  }

  // BreadcrumbList on every non-home page (404 excluded)
  if (path !== '/' && path !== '/404/') {
    const bc = byType('BreadcrumbList');
    need(bc.length === 1, path, 'missing BreadcrumbList');
    if (bc[0]) {
      const items = bc[0].itemListElement ?? [];
      need(items.length >= 2, path, 'BreadcrumbList needs at least 2 items');
      need(items.at(-1)?.item === `${ORIGIN}${path}`, path, 'last breadcrumb must be this page');
      items.forEach((it, i) => need(it.position === i + 1, path, 'breadcrumb positions'));
    }
  }

  // Service + FAQPage on service pages, FAQ must match visible FAQ
  if (SERVICE_PATHS.includes(path)) {
    const svc = byType('Service');
    need(svc.length === 1, path, 'missing Service');
    if (svc[0]) {
      need(!!svc[0].serviceType, path, 'Service serviceType');
      need(svc[0].provider?.['@id'] === BUSINESS_ID, path, 'Service provider must reference #business');
      need(Array.isArray(svc[0].areaServed) && svc[0].areaServed.length > 0, path, 'Service areaServed');
    }
    const faq = byType('FAQPage');
    need(faq.length === 1, path, 'missing FAQPage');
    if (faq[0]) {
      const qs = faq[0].mainEntity ?? [];
      need(qs.length >= 3 && qs.length <= 5, path, `FAQ should have 3-5 questions, has ${qs.length}`);
      const visible = [...html.matchAll(/<details[^>]*data-faq-item[^>]*>[\s\S]*?<h3[^>]*data-faq-q[^>]*>([\s\S]*?)<\/h3>[\s\S]*?<p[^>]*data-faq-a[^>]*>([\s\S]*?)<\/p>/g)].map(
        (m) => ({ q: decode(m[1].trim()), a: decode(m[2].trim()) }),
      );
      need(visible.length === qs.length, path, 'FAQPage count differs from visible FAQ');
      qs.forEach((q, i) => {
        need(visible[i]?.q === q.name, path, `FAQ question ${i + 1} does not match visible text`);
        need(visible[i]?.a === q.acceptedAnswer?.text, path, `FAQ answer ${i + 1} does not match visible text`);
      });
    }
  }

  // Article on guides and job stories
  if (/^\/(guides|jobs)\/[^/]+\/$/.test(path)) {
    const art = byType('Article');
    need(art.length === 1, path, 'missing Article');
    if (art[0]) {
      need(/^\d{4}-\d{2}-\d{2}/.test(art[0].datePublished ?? ''), path, 'Article datePublished');
      need(/^\d{4}-\d{2}-\d{2}/.test(art[0].dateModified ?? ''), path, 'Article dateModified');
      need(art[0].author?.['@id'] === BUSINESS_ID, path, 'Article author must be the business');
      need(!!art[0].headline, path, 'Article headline');
    }
  }
}

if (errors.length) {
  console.error(`JSON-LD check failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`JSON-LD check passed for ${htmlFiles(dist).length} page(s).`);
