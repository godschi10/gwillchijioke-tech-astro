// Shared post byline parser: the article header fragment is the single source
// for the byline date (dateModified, else datePublished), the read time and
// the author name. The home featured hero and the latest rail read the same
// fields the article header prints; dates render through shortDate().
import { shortDate } from './dates';

export interface PostByline {
  author: string;
  published: string;
  modified: string;
  /** ISO timestamp: dateModified when present, else datePublished. */
  bylineDate: string;
  /** "11 Aug 2026" — same shape as every other short date on the site. */
  dateText: string;
  /** "6 min read" */
  read: string;
}

function pickDate(header: string, prop: 'datePublished' | 'dateModified'): string {
  const m = header.match(new RegExp(`itemprop="${prop}"[^>]*datetime="([^"]+)"`, 'i'))
    || header.match(new RegExp(`datetime="([^"]+)"[^>]*itemprop="${prop}"`, 'i'))
    || header.match(new RegExp(`itemprop="${prop}"[^>]*content="([^"]+)"`, 'i'));
  return m ? m[1] : '';
}

export function parsePostByline(headerHtml: string): PostByline {
  const header = String(headerHtml || '');
  const published = pickDate(header, 'datePublished');
  const modified = pickDate(header, 'dateModified');
  const bylineDate = modified || published;
  const authorMatch = header.match(/<a\b[^>]*href="[^"]*\/author\/[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
  const author = authorMatch
    ? authorMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    : '';
  const read = (header.match(/(\d+\s*min\s*read)/i) || [])[1] || '';
  return {
    author: author || 'G-will Chijioke',
    published,
    modified,
    bylineDate,
    dateText: shortDate(bylineDate),
    read,
  };
}
