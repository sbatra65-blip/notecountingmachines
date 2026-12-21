import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://www.notecountingmachines.com',
  trailingSlash: 'always',
  // One sitemap only: src/pages/sitemap.xml.ts. The @astrojs/sitemap integration was removed so Google
  // doesn't get a second, duplicate sitemap-index.xml with a different date on every page.
  // keep scripts as files so the Content-Security-Policy can forbid inline scripts
  vite: { build: { assetsInlineLimit: 0 } },
});
