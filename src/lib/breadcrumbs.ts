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
