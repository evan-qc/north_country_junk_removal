import business from '../data/business.json';
import serviceArea from '../data/service-area.json';
import diversion from '../data/diversion.json';

export const SITE_ORIGIN = 'https://skipthelandfill.com';

/** Format an E.164 US number (+13155550123) as (315) 555-0123. */
export function formatUSPhone(e164: string): string {
  const digits = e164.replace(/\D/g, '').replace(/^1/, '');
  if (digits.length !== 10) return e164;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

const envNumber = (import.meta.env.PUBLIC_SMS_NUMBER ?? '').trim();

/** The one public business number (text only). Single source for every page. */
export const phoneE164: string = envNumber || business.e164Phone;
export const phoneDisplay: string = formatUSPhone(phoneE164);
export const smsHref = `sms:${phoneE164}`;

export const BUSINESS_NAME = business.name;
export const TAGLINE = business.tagline;

/**
 * Every mailto: link on the site comes from here, so none can ship without a
 * subject that identifies the business in the shared inbox.
 */
export function mailtoLink(subject = 'Website inquiry'): string {
  const fullSubject = `[${BUSINESS_NAME}] ${subject}`;
  const body = 'Name:\nTown:\nWhat needs to go:';
  return `mailto:${business.email}?subject=${encodeURIComponent(fullSubject)}&body=${encodeURIComponent(body)}`;
}

export const counties = serviceArea.counties;
export const allTowns: string[] = counties.flatMap((c) => c.towns);

/** Absolute canonical URL for a site path ("/foo/" -> https://skipthelandfill.com/foo/). */
export function absoluteUrl(path: string): string {
  const withSlash = path.endsWith('/') || path.includes('.') ? path : `${path}/`;
  return new URL(withSlash, SITE_ORIGIN).href;
}

export interface ServiceSummary {
  slug: string;
  name: string;
  short: string;
  icon: string;
}

/** The six service pages, in nav order. */
export const services: ServiceSummary[] = [
  {
    slug: 'furniture-removal',
    name: 'Furniture Removal',
    short: 'Couches, recliners, dressers, tables, and sleeper sofas, carried out from any room.',
    icon: 'sofa',
  },
  {
    slug: 'appliance-removal',
    name: 'Appliance Removal',
    short: 'Fridges, freezers, washers, dryers, stoves, and water heaters, scrapped the right way.',
    icon: 'fridge',
  },
  {
    slug: 'mattress-removal',
    name: 'Mattress Removal',
    short: 'Mattresses, box springs, and bed frames hauled away, donated when they are clean.',
    icon: 'bed',
  },
  {
    slug: 'estate-cleanouts',
    name: 'Estate Cleanouts',
    short: 'A whole house, handled gently. We sort keepsakes and work with your family and realtor.',
    icon: 'home',
  },
  {
    slug: 'camp-cleanouts',
    name: 'Camp & Cottage Cleanouts',
    short: 'Tug Hill camps to 1000 Islands cottages, timed for spring opening or fall closing.',
    icon: 'cabin',
  },
  {
    slug: 'garage-basement-cleanouts',
    name: 'Garage & Basement Cleanouts',
    short: 'Years of tools, boxes, old furniture, and scrap metal cleared out in a day or two.',
    icon: 'box',
  },
];

export function serviceBySlug(slug: string): ServiceSummary {
  const s = services.find((x) => x.slug === slug);
  if (!s) throw new Error(`Unknown service slug: ${slug}`);
  return s;
}

/** Format a YYYY-MM-DD (or Date) for display in America/New_York. */
export function formatDate(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(`${d}T12:00:00Z`) : d;
  return date.toLocaleDateString('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function isoDate(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(`${d}T12:00:00Z`) : d;
  return date.toISOString().slice(0, 10);
}

/**
 * Quote form config. Both values are public by design: the hook URL ships in the page,
 * and every submission is verified by the Zap (Turnstile siteverify) before it emails anyone.
 * If either is missing at build time, the form falls back to the "text us" box.
 */
export const quoteConfig = {
  hookUrl: normalizeHookUrl(import.meta.env.PUBLIC_ZAPIER_HOOK_URL ?? ''),
  token: (import.meta.env.PUBLIC_ZAPIER_TOKEN ?? '').trim(),
  turnstileSiteKey: (import.meta.env.PUBLIC_TURNSTILE_SITE_KEY ?? '').trim(),
};

/** Trim the hook URL and add https:// if it was pasted without a scheme. */
function normalizeHookUrl(raw: string): string {
  const v = raw.trim();
  if (!v) return '';
  return /^https?:\/\//.test(v) ? v : `https://${v}`;
}

export const quoteFormEnabled =
  Boolean(quoteConfig.turnstileSiteKey) &&
  (quoteConfig.hookUrl.startsWith('https://') || quoteConfig.hookUrl.startsWith('http://localhost'));

/** sms: link with a prefilled body (the "?&body=" form works on both iOS and Android). */
export function smsWithBody(body: string): string {
  return `sms:${phoneE164}?&body=${encodeURIComponent(body)}`;
}

/**
 * Diversion counter (pounds / percent kept out of the landfill) is HIDDEN until real numbers exist.
 * TO RESTORE: set poundsDiverted, percentDiverted, and asOf in src/data/diversion.json.
 * The counter then reappears automatically on the home page and on /where-it-goes/.
 */
export const showDiversionCounter = diversion.poundsDiverted > 0;
