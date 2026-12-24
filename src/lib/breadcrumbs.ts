// Breadcrumb + page-type JSON-LD shared by captured pages and routes.
import { absUrl } from './url';
import { posts, taxonomies } from './routes';

export interface Crumb {
  name: string;
  path: string;
}

export function breadcrumbJson(crumbs: Crumb[], site: URL | undefined) {
  if (!site || crumbs.length < 2) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absUrl(crumb.path, site),
    })),
  };
}

export function pageJson(
  kind: 'WebPage' | 'CollectionPage' | 'ProfilePage',
  name: string,
  path: string,
  site: URL | undefined,
  description?: string,
) {
  if (!site) return null;
  const url = absUrl(path, site);
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': kind,
    name,
    url,
    isPartOf: { '@type': 'WebSite', url: absUrl('/', site) },
  };
  if (description) schema.description = description;
  if (kind === 'ProfilePage') {
    schema.mainEntity = {
      '@type': 'Person',
      name,
      url,
      jobTitle: 'Web developer and Android tester',
    };
  }
  return schema;
}

/** Parse the visible breadcrumb nav so JSON-LD names match the rendered trail. */
export function parseCrumbs(html: string, currentPath: string): Crumb[] {
  const nav = String(html || '').match(/<nav\b[^>]*class="[^"]*breadcrumb[^"]*"[^>]*>[\s\S]*?<\/nav>/i);
  if (!nav) return [];
  const crumbs: Crumb[] = [];
  for (const match of nav[0].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
    const inner = match[1];
    const href = inner.match(/<a\b[^>]*href="([^"]+)"/i);
    const name = inner
      .replace(/<[^>]+>/g, ' ')
      .replace(/&hellip;/g, '…')
      .replace(/&#8217;/g, '’')
      .replace(/&#039;|&apos;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/&gt;/g, '>')
      .replace(/&lt;/g, '<')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^>_\s*/, '');
    if (!name) continue;
    let path = href ? href[1].replace('%BASE%', '') : currentPath;
    if (/^https?:\/\//i.test(path)) path = new URL(path).pathname;
    crumbs.push({ name, path });
  }
  return crumbs;
}

// ── CP-1 · route-derived trails ─────────────────────────────────────────────
// One array feeds BOTH the visible nav and the BreadcrumbList JSON-LD. The
// trail comes from the route + taxonomy/post records, never from the captured
// breadcrumb strings (which carried "All posts" and "…"-truncated titles).

const SITE_SUFFIX = /\s*[-|]\s*G-will Chijioke.*$/i;

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', hellip: '…', mdash: '—', ndash: '–',
};

function decodeOnce(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ''; }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(Number(dec)); } catch { return ''; }
    })
    .replace(/&([a-z]+);/gi, (match, name) => NAMED_ENTITIES[String(name).toLowerCase()] ?? match);
}

/** Captured titles carry HTML entities (&#8217;, &amp;); crumb names are plain text. */
export function plainText(value: string): string {
  let out = String(value || '');
  for (let i = 0; i < 2; i += 1) out = decodeOnce(out);
  return out.replace(/\s+/g, ' ').trim();
}

function normalizePath(value: string): string {
  let p = String(value || '/').split(/[?#]/)[0] || '/';
  if (!p.startsWith('/')) p = `/${p}`;
  if (!p.endsWith('/')) p = `${p}/`;
  return p.replace(/\/{2,}/g, '/');
}

function decodePath(value: string): string {
  try { return decodeURIComponent(value); } catch { return value; }
}

function prettySlug(value: string): string {
  return String(value || '')
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

const taxName = (tax: any): string => {
  const name = plainText(String(tax?.title || '').replace(SITE_SUFFIX, ''));
  if (name) return name;
  const leaf = String(tax?.route || '').split('/').pop() || '';
  return prettySlug(leaf);
};

/**
 * CP-1: route → visible trail + BreadcrumbList source.
 * Returns null for routes this rule does not own (static pages, author, tools),
 * so their captured trail keeps working through parseCrumbs().
 */
export function crumbsFor(path: string): Crumb[] | null {
  const route = normalizePath(path);
  if (route === '/') return [];
  const catTax = () => taxonomies().filter((tax: any) => tax.kind === 'category');
  const tagTax = () => taxonomies().filter((tax: any) => tax.kind === 'tag');

  if (route === '/category/') {
    return [
      { name: 'Home', path: '/' },
      { name: 'Categories', path: '/category/' },
    ];
  }

  if (route.startsWith('/category/')) {
    const pageMatch = route.match(/^\/category\/(.+?)\/page\/(\d+)\/$/);
    const page = pageMatch ? Number(pageMatch[2]) : null;
    if (pageMatch && !(page && page > 1)) return null;
    const catRoute = (pageMatch ? pageMatch[1] : route.slice('/category/'.length, -1)).replace(/\/+$/, '');
    const segments = catRoute.split('/').filter(Boolean);
    if (!segments.length) return null;
    const all = catTax();
    const byRoute = new Map<string, any>();
    for (const tax of all) {
      byRoute.set(String(tax.route || '').replace(/^category\//, '').replace(/\/$/, ''), tax);
    }
    const leafSlug = segments[segments.length - 1];
    const leafTax = byRoute.get(catRoute)
      || all.find((tax: any) => String(tax.route || '').split('/').pop() === leafSlug);
    if (!leafTax) return null;
    const leafRoute = String(leafTax.route || catRoute).replace(/^category\//, '').replace(/\/$/, '');
    const trail: Crumb[] = [
      { name: 'Home', path: '/' },
      { name: 'Categories', path: '/category/' },
    ];
    const parts = leafRoute.split('/').filter(Boolean);
    for (let i = 0; i < parts.length - 1; i += 1) {
      const ancestorRoute = parts.slice(0, i + 1).join('/');
      const ancestor = byRoute.get(ancestorRoute);
      trail.push(ancestor
        ? { name: taxName(ancestor), path: normalizePath(String(ancestor.canonical || `/category/${ancestorRoute}/`)) }
        : { name: prettySlug(parts[i]), path: `/category/${ancestorRoute}/` });
    }
    trail.push({
      name: taxName(leafTax),
      path: normalizePath(String(leafTax.canonical || `/category/${leafRoute}/`)),
    });
    if (page) trail.push({ name: `Page ${page}`, path: route });
    return trail;
  }

  if (route.startsWith('/tag/')) {
    const pageMatch = route.match(/^\/tag\/([^/]+)\/page\/(\d+)\/$/);
    const page = pageMatch ? Number(pageMatch[2]) : null;
    if (pageMatch && !(page && page > 1)) return null;
    const slug = (pageMatch ? pageMatch[1] : route.slice('/tag/'.length, -1)).replace(/\/+$/, '');
    if (!slug || slug.includes('/')) return null;
    const tax = tagTax().find(
      (t: any) => String(t.route || '').replace(/^tag\//, '').replace(/\/$/, '') === slug,
    );
    const trail: Crumb[] = [
      { name: 'Home', path: '/' },
      { name: tax ? taxName(tax) : prettySlug(slug), path: normalizePath(String(tax?.canonical || `/tag/${slug}/`)) },
    ];
    if (page) trail.push({ name: `Page ${page}`, path: route });
    return trail;
  }

  if (route === '/all-posts/') {
    return [
      { name: 'Home', path: '/' },
      { name: 'All posts', path: '/all-posts/' },
    ];
  }
  const allPostsPage = route.match(/^\/all-posts\/page\/(\d+)\/$/);
  if (allPostsPage) {
    const page = Number(allPostsPage[1]);
    if (!(page > 1)) return null;
    return [
      { name: 'Home', path: '/' },
      { name: 'All posts', path: '/all-posts/' },
      { name: `Page ${page}`, path: route },
    ];
  }

  // Posts: match the post record by canonical path (percent-encoding safe).
  const routeKey = decodePath(route);
  const post = posts().find(
    (record: any) => decodePath(normalizePath(record.canonical || `/${record.slug}/`)) === routeKey,
  );
  if (!post) return null;
  const trail: Crumb[] = [{ name: 'Home', path: '/' }];
  // Post record's category slug (e.g. category-android-tutorials) matched against
  // the taxonomy LEAF; the link is the taxonomy canonical (never /category/<slug>/).
  const hentrySlugs = Array.from(String(post.articleClass || '').matchAll(/\bcategory-([a-z0-9-]+)\b/gi))
    .map((match) => match[1].toLowerCase());
  const allCats = catTax();
  const category = hentrySlugs
    .map((slug) => allCats.find((tax: any) => String(tax.route || '').split('/').pop() === slug))
    .find(Boolean);
  if (category) {
    trail.push({ name: 'Categories', path: '/category/' });
    trail.push({
      name: taxName(category),
      path: normalizePath(String(category.canonical || `/category/${category.route}/`)),
    });
  } else {
    trail.push({ name: 'All posts', path: '/all-posts/' });
  }
  trail.push({ name: plainText(post.title), path: route });
  return trail;
}

const escapeAttr = (value: string) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const escapeText = (value: string) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * CP-1: generated visible trail, same classes as the captured nav. Hrefs carry
 * %BASE% so the existing body renderer applies the deploy base once.
 * Li 2 is marked data-crumb="categories" for the ≤640px rule.
 */
export function crumbNavHtml(crumbs: Crumb[]): string {
  if (!crumbs.length) return '';
  const items = crumbs.map((crumb, index) => {
    const last = index === crumbs.length - 1;
    const mark = index === 1 && crumb.path === '/category/' ? ' data-crumb="categories"' : '';
    if (last) {
      return `<li${mark}><span class="breadcrumb-current" aria-current="page">${escapeText(crumb.name)}</span></li>`;
    }
    const href = `%BASE%${escapeAttr(crumb.path)}`;
    if (index === 0) {
      return `<li${mark}><a href="${href}" class="bc-home-link"><span class="bc-prompt">&gt;_</span>${escapeText(crumb.name)}</a></li>`;
    }
    return `<li${mark}><a href="${href}">${escapeText(crumb.name)}</a></li>`;
  });
  return `<nav class="breadcrumb" style="margin-bottom:var(--sp-4)" aria-label="Breadcrumb" data-crumbs="${crumbs.length}">\n<ol class="breadcrumb-list">\n${items.join('\n')}\n</ol>\n</nav>`;
}
