// Single source of truth for deployment-time values.
//
// SITE_ORIGIN and BASE_PATH decide where the static site lives. COMMENTS_ORIGIN
// and CMS_ORIGIN stay independent so the site can move without moving its
// WordPress back end. All values are public, not secrets.

const DEFAULT_SITE_ORIGIN = 'https://godschi10.github.io';
const DEFAULT_BASE_PATH = '/gwillchijioke-tech-astro';
// P3 (2026-12-27): comments moved to the self-hosted API host (matches
// src/lib/site-config.ts). CMS_ORIGIN stays on the WordPress host.
const DEFAULT_COMMENTS_ORIGIN = 'https://comments.gwillchijioke.qzz.io';
const DEFAULT_CMS_ORIGIN = 'https://gwillchijioke.qzz.io';

// Cloudflare Pages exposes the preview URL at build time. Use it only for
// preview branches; production canonicals must be set explicitly by the King.
const CF_PAGES_URL = String(process.env.CF_PAGES_URL || '').trim();
const CF_BRANCH = String(process.env.CF_PAGES_BRANCH || process.env.CF_BRANCH || '').trim();
const IS_CF_PREVIEW = !!CF_PAGES_URL && !!CF_BRANCH && CF_BRANCH !== 'main';
const SITE_ORIGIN_DEFAULT = IS_CF_PREVIEW ? CF_PAGES_URL : DEFAULT_SITE_ORIGIN;
const BASE_PATH_DEFAULT = IS_CF_PREVIEW ? '/' : DEFAULT_BASE_PATH;

function parseOrigin(name, raw, fallback) {
  const value = String(raw || fallback || '').trim();
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be an absolute http(s) origin, got: ${value}`);
  }
  if (!/^https?:$/.test(parsed.protocol)) {
    throw new Error(`${name} must use http or https, got: ${value}`);
  }
  if (parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error(`${name} must be an origin without a path, got: ${value}`);
  }
  return parsed.origin;
}

function parseBasePath(raw) {
  const value = String(raw || DEFAULT_BASE_PATH).trim();
  const clean = value.replace(/^\/+|\/+$/g, '');
  return clean ? `/${clean}/` : '/';
}

export const SITE_ORIGIN = parseOrigin('SITE_ORIGIN', process.env.SITE_ORIGIN, SITE_ORIGIN_DEFAULT);
export const BASE_PATH = parseBasePath(process.env.BASE_PATH || BASE_PATH_DEFAULT);
export const COMMENTS_ORIGIN = parseOrigin(
  'PUBLIC_COMMENTS_ORIGIN',
  process.env.PUBLIC_COMMENTS_ORIGIN || process.env.COMMENTS_ORIGIN,
  DEFAULT_COMMENTS_ORIGIN,
);
export const CMS_ORIGIN = parseOrigin(
  'PUBLIC_CMS_ORIGIN',
  process.env.PUBLIC_CMS_ORIGIN || process.env.CMS_ORIGIN,
  DEFAULT_CMS_ORIGIN,
);
export const SITE_NAME = String(process.env.SITE_NAME || 'G-will Chijioke').trim() || 'G-will Chijioke';
export const LIVE_ORIGIN = SITE_ORIGIN + (BASE_PATH === '/' ? '' : BASE_PATH.replace(/\/$/, ''));
