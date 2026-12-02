import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const guides = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string().max(90),
    /** Optional shorter <title> (the full business name is appended). */
    seoTitle: z.string().max(40).optional(),
    description: z.string().min(140).max(160),
    published: z.coerce.date().optional(),
    updated: z.coerce.date(),
    county: z.enum(['Lewis County', 'Jefferson County', 'Both']),
    /** Slugs of related guides or service pages (e.g. "mattress-removal"). */
    related: z.array(z.string()).default([]),
  }),
});

const jobs = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/jobs' }),
  schema: ({ image }) =>
    z.object({
    title: z.string().max(90),
    seoTitle: z.string().max(40).optional(),
    description: z.string().min(140).max(160),
    date: z.coerce.date(),
    town: z.string(),
    county: z.enum(['Lewis County', 'Jefferson County']),
    loads: z.number().positive(),
    percentDiverted: z.number().min(0).max(100),
    /** Photo paths relative to the Markdown file, e.g. ./estate-cleanout-croghan-ny-1.jpg */
    photos: z.array(z.object({ src: image(), alt: z.string().min(10) })).default([]),
    /** Service page slug this job relates to (for internal links). */
    service: z.string().optional(),
  }),
});

export const collections = { guides, jobs };
