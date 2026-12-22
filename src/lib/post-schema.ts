// Post metadata and BlogPosting JSON-LD extracted from the single-post route.
import { absUrl } from './url';
import { jsonLd } from './json-ld';

export function cleanMetadata(value = ''): string {
  return String(value || '')
    .replace(/&amp;#0*39;/g, "'")
    .replace(/&#0*39;/g, "'")
    .replace(/&amp;apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s*\u2014\s*/g, ': ')
    .replace(/\u2013/g, '-');
}

export function buildPostSchema(post: any, site: URL | undefined, fallbackSlug: string) {
  const fragments = post.fragments || {};
  const header = String(fragments.header || '');
  const published = (
    header.match(/itemprop="datePublished"[^>]*datetime="([^"]+)"/i) ||
    header.match(/datetime="([^"]+)"[^>]*itemprop="datePublished"/i) ||
    header.match(/itemprop="datePublished"[^>]*content="([^"]+)"/i) ||
    []
  )[1];
  const modified = (
    header.match(/itemprop="dateModified"[^>]*datetime="([^"]+)"/i) ||
    header.match(/datetime="([^"]+)"[^>]*itemprop="dateModified"/i) ||
    header.match(/itemprop="dateModified"[^>]*content="([^"]+)"/i) ||
    []
  )[1];
  const slugPath = post.canonical
    ? new URL(post.canonical, 'https://placeholder.invalid').pathname
    : `/${fallbackSlug}/`;
  const canonical = absUrl(slugPath, site);
  const image = post.ogImage
    ? absUrl(post.ogImage, site)
    : absUrl('/og-default-v3.png', site);

  return {
    schema: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: cleanMetadata(post.title),
      description: cleanMetadata(post.description || ''),
      image: [image],
      datePublished: published || undefined,
      dateModified: modified || published || undefined,
      author: { '@type': 'Person', name: 'G-will Chijioke', url: absUrl('/author/gwill/', site) },
      publisher: {
        '@type': 'Organization',
        name: 'G-will Chijioke',
        logo: { '@type': 'ImageObject', url: absUrl('/assets/brand/favicon.svg', site) },
      },
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
      url: canonical,
    },
    json: jsonLd({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: cleanMetadata(post.title),
      description: cleanMetadata(post.description || ''),
      image: [image],
      datePublished: published || undefined,
      dateModified: modified || published || undefined,
      author: { '@type': 'Person', name: 'G-will Chijioke', url: absUrl('/author/gwill/', site) },
      publisher: {
        '@type': 'Organization',
        name: 'G-will Chijioke',
        logo: { '@type': 'ImageObject', url: absUrl('/assets/brand/favicon.svg', site) },
      },
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
      url: canonical,
    }),
  };
}
