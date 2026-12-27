// Public deployment origins used by the static build.
//
// These values are public URLs, not credentials. PUBLIC_* names let Vite inline
// them into the generated pages. The Node build scripts read the same values via
// scripts/site-env.mjs.
const env = ((import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env) || {};

function origin(value: string | undefined, fallback: string): string {
  return String(value || fallback).trim().replace(/\/$/, '');
}

function clean(value: string | undefined, fallback = ''): string {
  return String(value || fallback).trim().replace(/\/$/, '');
}

// P3 (2026-12-27): the comment client talks to the self-hosted comments API
// (Go + SQLite on the micro) instead of the WordPress host. The old WP origin
// stays in the CSP connect-src/form-action for the read-only week only.
export const COMMENTS_ORIGIN = origin(
  env.PUBLIC_COMMENTS_ORIGIN || env.COMMENTS_ORIGIN,
  'https://comments.gwillchijioke.qzz.io',
);

export const CMS_ORIGIN = origin(
  env.PUBLIC_CMS_ORIGIN || env.CMS_ORIGIN,
  'https://gwillchijioke.qzz.io',
);

// Optional same-origin Pages Function path. Empty on GitHub Pages, where the
// browser talks directly to the WordPress REST bridge.
export const COMMENTS_API_PATH = clean(env.PUBLIC_COMMENTS_API_PATH);

// TA-6: contact + newsletter worker (Cloudflare). Public origin; the submit
// handler in public/js/forms.js POSTs JSON here and Base.astro adds it to the
// CSP connect-src.
export const FORMS_ORIGIN = origin(
  env.PUBLIC_FORMS_ORIGIN || env.FORMS_ORIGIN,
  'https://gwill-tech-forms.gwill.workers.dev',
);
