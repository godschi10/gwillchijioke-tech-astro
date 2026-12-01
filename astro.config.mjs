// Astro config — GWill Tech (static port of the gwill-tech-theme WordPress theme)
//
// Hosting defaults to the GitHub Pages project site. Any other host or custom
// domain is configured with SITE_ORIGIN and BASE_PATH; BASE_PATH=/ is valid for
// a root domain. See README for the full environment contract.
import { defineConfig } from 'astro/config';
import { BASE_PATH, SITE_ORIGIN } from './scripts/site-env.mjs';

export default defineConfig({
  output: 'static',
  site: SITE_ORIGIN,
  base: BASE_PATH,
  trailingSlash: 'always',
  build: { assetsInlineLimit: 4096, inlineStylesheets: 'always' },
  compressHTML: true
});
