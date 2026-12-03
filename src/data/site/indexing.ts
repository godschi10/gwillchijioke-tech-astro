// Deployment-wide indexing switch.
//
// The King's current instruction is to keep the whole deployment out of search:
// every HTML route emits `noindex, nofollow`, the sitemap is not published, and
// the edge headers carry X-Robots-Tag. Flip this to false when the site is
// ready to be indexed; per-page `noindex` props still work independently.
export const SITE_NOINDEX = true;
