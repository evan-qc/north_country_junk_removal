import business from '../data/business.json';
import { SITE_ORIGIN, absoluteUrl, counties, phoneE164 } from './site';

export const BUSINESS_ID = `${SITE_ORIGIN}/#business`;

type JsonLd = Record<string, unknown>;

function areaServed(): JsonLd[] {
  const areas: JsonLd[] = [];
  for (const county of counties) {
    areas.push({ '@type': 'AdministrativeArea', name: `${county.name}, NY` });
  }
  for (const county of counties) {
    for (const town of county.towns) {
      areas.push({
        '@type': 'City',
        name: `${town}, NY`,
        containedInPlace: { '@type': 'AdministrativeArea', name: `${county.name}, NY` },
      });
    }
  }
  return areas;
}

/** LocalBusiness (service-area business: no street address). Emitted on every page. */
export function localBusiness(): JsonLd {
  const sameAs = Object.values(business.social).filter((u) => typeof u === 'string' && u.startsWith('http'));
  const node: JsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': BUSINESS_ID,
    name: business.name,
    alternateName: business.tagline,
    slogan: business.tagline,
    url: `${SITE_ORIGIN}/`,
    logo: absoluteUrl(business.logo.badge),
    image: absoluteUrl('/og/default.png'),
    telephone: phoneE164,
    email: business.email,
    areaServed: areaServed(),
    sameAs,
  };
  return node;
}

export function serviceSchema(opts: { name: string; serviceType: string; description: string; path: string }): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: opts.name,
    serviceType: opts.serviceType,
    description: opts.description,
    url: absoluteUrl(opts.path),
    provider: { '@id': BUSINESS_ID },
    areaServed: counties.map((c) => ({ '@type': 'AdministrativeArea', name: `${c.name}, NY` })),
  };
}

export interface Crumb {
  name: string;
  path: string;
}

export function breadcrumbSchema(crumbs: Crumb[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

export interface FaqItem {
  q: string;
  /** Plain text answer (must match the visible answer exactly). */
  a: string;
}

export function faqSchema(items: FaqItem[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function articleSchema(opts: {
  headline: string;
  description: string;
  path: string;
  datePublished: string;
  dateModified: string;
  image?: string;
}): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: opts.headline,
    description: opts.description,
    mainEntityOfPage: absoluteUrl(opts.path),
    datePublished: opts.datePublished,
    dateModified: opts.dateModified,
    image: opts.image ? absoluteUrl(opts.image) : absoluteUrl('/og/default.png'),
    author: { '@id': BUSINESS_ID, '@type': 'LocalBusiness', name: business.name },
    publisher: { '@id': BUSINESS_ID, '@type': 'LocalBusiness', name: business.name },
  };
}
