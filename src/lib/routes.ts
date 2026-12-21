// Central data loader and route manifest.
//
// Every dynamic route consumes these helpers instead of repeating
// import.meta.glob and string-based path derivation. Schemas reject malformed
// captures before Astro generates a page.

import {
  PageSchema,
  PaginationSchema,
  PostSchema,
  TaxonomySchema,
  ToolSchema,
  validate,
} from './schemas';
import type { z } from 'zod';

export interface RouteEntry {
  params: Record<string, string>;
  props: Record<string, any>;
}

const modules = (glob: Record<string, unknown>) =>
  Object.values(glob).map((mod: any) => mod?.default ?? mod);

function load<T>(glob: Record<string, unknown>, schema: z.ZodType<T>, label: string): T[] {
  return modules(glob)
    .map((value) => validate(schema, value, label))
    .filter((value: any) => value.status !== 'draft');
}

function assertUnique(entries: RouteEntry[], key: string, label: string): void {
  const seen = new Set<string>();
  for (const entry of entries) {
    const value = entry.params[key];
    if (seen.has(value)) throw new Error(`Duplicate ${label} route param: ${value}`);
    seen.add(value);
  }
}

const postFiles = import.meta.glob('../data/content/posts/*.json', { eager: true });
const pageFiles = import.meta.glob('../data/content/pages/*.json', { eager: true });
const taxonomyFiles = import.meta.glob('../data/content/taxonomies/*.json', { eager: true });
const paginationFiles = import.meta.glob('../data/content/pagination/*.json', { eager: true });
const toolFiles = import.meta.glob('../data/content/tools/*.json', { eager: true });

export const posts = () => load(postFiles, PostSchema, 'post');
export const pages = () => load(pageFiles, PageSchema, 'page');
export const taxonomies = () => load(taxonomyFiles, TaxonomySchema, 'taxonomy');
export const pagination = () => load(paginationFiles, PaginationSchema, 'pagination');
export const tools = () => load(toolFiles, ToolSchema, 'tool');

const decode = (value: string) => {
  try { return decodeURIComponent(value); } catch { return value; }
};

export function postPaths(): RouteEntry[] {
  const entries = posts().map((post: any) => ({
    params: { slug: decode(post.slug) },
    props: { post },
  }));
  assertUnique(entries, 'slug', 'post slug');
  return entries;
}

export function categoryPaths(): RouteEntry[] {
  const entries = [
    ...taxonomies().filter((data: any) => data.kind === 'category'),
    ...pagination().filter((data: any) => String(data.route || '').startsWith('category/')),
  ]
    .filter((data: any) => data.route)
    .map((data: any) => {
      const path = data.kind === 'category'
        ? data.route
        : String(data.route).replace(/^category\//, '');
      if (!path) throw new Error(`Empty category path: ${data.name || '(unnamed)'}`);
      return { params: { path }, props: { data } };
    });
  assertUnique(entries, 'path', 'category path');
  return entries;
}

export function tagPaths(): RouteEntry[] {
  const entries = taxonomies()
    .filter((data: any) => data.kind === 'tag' && data.route)
    .map((data: any) => ({ params: { tag: String(data.route) }, props: { data } }));
  assertUnique(entries, 'tag', 'tag');
  return entries;
}

export function tagPagePaths(): RouteEntry[] {
  const entries = pagination()
    .filter((data: any) => String(data.route || '').startsWith('tag/'))
    .map((data: any) => {
      const match = String(data.route).match(/^tag\/([^/]+)\/(.+)$/);
      if (!match) throw new Error(`Invalid tag pagination route: ${data.route}`);
      return {
        params: { tag: match[1], page: match[2] },
        props: { data },
      };
    });
  const seen = new Set<string>();
  for (const entry of entries) {
    const key = `${entry.params.tag}/${entry.params.page}`;
    if (seen.has(key)) throw new Error(`Duplicate tag page route: ${key}`);
    seen.add(key);
  }
  return entries;
}

export function authorPagePaths(): RouteEntry[] {
  const entries = pagination()
    .filter((data: any) => String(data.route || '').startsWith('author/'))
    .map((data: any) => {
      const page = String(data.route).replace(/^author\/gwill\//, '');
      if (!page || page === data.route) throw new Error(`Invalid author pagination route: ${data.route}`);
      return { params: { author: 'gwill', page }, props: { data } };
    });
  assertUnique(entries, 'page', 'author page');
  return entries;
}

export function allPostsPagePaths(): RouteEntry[] {
  const entries = pagination()
    .filter((data: any) => String(data.route || '').startsWith('all-posts/'))
    .map((data: any) => {
      const page = String(data.route).replace(/^all-posts\//, '');
      if (!page || page === data.route) throw new Error(`Invalid all-posts route: ${data.route}`);
      return { params: { page }, props: { data } };
    });
  assertUnique(entries, 'page', 'all-posts page');
  return entries;
}

export function toolPaths(): RouteEntry[] {
  const entries = tools().map((data: any) => ({
    params: { slug: String(data.slug) },
    props: { data },
  }));
  assertUnique(entries, 'slug', 'tool slug');
  return entries;
}

/** One normalized route manifest for checks and future generators. */
export function routeManifest() {
  return {
    posts: postPaths().map((e) => e.params.slug),
    categories: categoryPaths().map((e) => e.params.path),
    tags: tagPaths().map((e) => e.params.tag),
    tagPages: tagPagePaths().map((e) => `${e.params.tag}/${e.params.page}`),
    authorPages: authorPagePaths().map((e) => e.params.page),
    allPostsPages: allPostsPagePaths().map((e) => e.params.page),
    tools: toolPaths().map((e) => e.params.slug),
  };
}

/** TA-1: pagination links and page numbering for archive pages (/…/page/N/). */
export interface PaginationInfo {
  page: number;
  total: number;
  prev?: string;
  next?: string;
}

export function paginationInfo(path: string): PaginationInfo | null {
  const clean = String(path || '');
  const numsFor = (base: string) =>
    pagination()
      .map((d: any) => String(d.canonical || ''))
      .filter((c: string) => c.startsWith(`${base}page/`))
      .map((c: string) => Number((c.match(/page\/(\d+)\/$/) || [])[1] || 0))
      .filter((n: number) => n > 0);
  const m = clean.match(/^(.*\/)page\/(\d+)\/$/);
  if (m) {
    const base = m[1];
    const page = Number(m[2]);
    if (!(page > 1)) return null;
    const total = Math.max(page, ...numsFor(base));
    const prev = page === 2 ? base : `${base}page/${page - 1}/`;
    const next = page < total ? `${base}page/${page + 1}/` : undefined;
    return { page, total, prev, next };
  }
  // Page 1 of a paginated archive: link forward to page 2.
  if (!clean.endsWith('/')) return null;
  const nums = numsFor(clean);
  if (!nums.length) return null;
  return { page: 1, total: 1 + Math.max(...nums), next: `${clean}page/2/` };
}

/** "Page 2 of 5: <archive description>", capped at 160 chars on a word boundary. */
export function pageNumberedDescription(description: string, page: number, total: number): string {
  const base = String(description || '').replace(/^Page \d+ of \d+: /, '').trim();
  const out = `Page ${page} of ${total}: ${base}`;
  if (out.length <= 160) return out;
  return `${out.slice(0, 159).replace(/\s+\S*$/, '')}…`;
}
