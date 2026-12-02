import { getCollection } from 'astro:content';
import { services } from './site';

export interface RelatedLink {
  href: string;
  title: string;
  text?: string;
}

/** Resolve related slugs to links: service pages first, then guides. */
export async function resolveRelated(slugs: string[]): Promise<RelatedLink[]> {
  const guides = await getCollection('guides');
  const out: RelatedLink[] = [];
  for (const slug of slugs) {
    const svc = services.find((s) => s.slug === slug);
    if (svc) {
      out.push({ href: `/${svc.slug}/`, title: svc.name, text: svc.short });
      continue;
    }
    const g = guides.find((x) => x.id === slug);
    if (g) {
      out.push({ href: `/guides/${g.id}/`, title: g.data.title, text: g.data.description });
      continue;
    }
    throw new Error(`Unknown related slug "${slug}" (not a service page or guide)`);
  }
  return out;
}
