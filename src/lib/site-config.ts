// Public deployment origins used by the static build.
//
// These values are public URLs, not credentials. PUBLIC_* names let Vite inline
// them into the generated pages. The Node build scripts read the same values via
// scripts/site-env.mjs.
const env = ((import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env) || {};

function origin(value: string | undefined, fallback: string): string {
  return String(value || fallback).trim().replace(/\/$/, '');
}

export const COMMENTS_ORIGIN = origin(
  env.PUBLIC_COMMENTS_ORIGIN || env.COMMENTS_ORIGIN,
  'https://gwillchijioke.qzz.io',
);

export const CMS_ORIGIN = origin(
  env.PUBLIC_CMS_ORIGIN || env.CMS_ORIGIN,
  'https://gwillchijioke.qzz.io',
);
