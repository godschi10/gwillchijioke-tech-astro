// Base-path helper for GitHub Pages. BASE_NS is for the %BASE% tokens in captured markup.
const RAW = import.meta.env.BASE_URL || '/';
const BASE = RAW.endsWith('/') ? RAW : RAW + '/';
export const BASE_NS = BASE.replace(/\/$/, '');

/** Prefix a site-root-relative path with the deploy base. */
export function url(path: string): string {
  if (!path) return BASE;
  if (/^[a-z]+:\/\//i.test(path) || path.startsWith('//') || path.startsWith('#')) return path;
  return BASE + (path.startsWith('/') ? path.slice(1) : path);
}

/** Absolute URL for canonical / og:image / sitemap. */
export function absUrl(path: string, site: URL | undefined): string {
  if (/^[a-z]+:\/\//i.test(path)) return path;
  if (!site) throw new Error('Astro.site is required; configure SITE_ORIGIN before building.');
  return new URL(url(path), site).href;
}
