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

/**
 * Build-versioned asset URL. Appends ?v=__BUILD_ID__ (replaced with the same
 * `version-sha` token that the service worker's cache VERSION carries at build
 * time — see scripts/optimize-build.py). The SW cache-first branch matches on
 * the full URL including the query, so a new build is always a cache miss and
 * the first load after a deploy can never run the previous client (the stale
 * comments.js that printed `guest token invalid`).
 */
export function asset(path: string): string {
  const u = url(path);
  return u + (u.includes('?') ? '&' : '?') + 'v=__BUILD_ID__';
}

/** Absolute URL for canonical / og:image / sitemap. */
export function absUrl(path: string, site: URL | undefined): string {
  if (/^[a-z]+:\/\//i.test(path)) return path;
  if (!site) throw new Error('Astro.site is required; configure SITE_ORIGIN before building.');
  return new URL(url(path), site).href;
}
