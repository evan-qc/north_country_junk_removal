// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://skipthelandfill.com',
  trailingSlash: 'always',
  // Scope classes pass through `class` props, so parent styles reach child components (e.g. icons).
  scopedStyleStrategy: 'class',
  build: {
    format: 'directory',
    // Keep CSS inline when small so first paint needs no extra request.
    inlineStylesheets: 'auto',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
    }),
  ],
  vite: {
    build: {
      // Emit scripts as files (never inline) so the CSP can stay strict.
      assetsInlineLimit: 0,
    },
  },
});
