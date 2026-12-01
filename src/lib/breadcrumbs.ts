// Breadcrumb + page-type JSON-LD shared by captured pages and routes.
import { absUrl } from './url';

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
