import sanitize from 'sanitize-html';

/**
 * Content captured from WordPress is untrusted input, even when only editors
 * can reach it. Keep the exact visual markup but remove active content before
 * Astro writes it into a static page.
 */
const ALLOWED_TAGS = [
  'a', 'abbr', 'address', 'article', 'aside', 'audio', 'b', 'blockquote', 'br',
  'button', 'caption', 'cite', 'code', 'col', 'colgroup', 'dd', 'del', 'details',
  'dfn', 'div', 'dl', 'dt', 'em', 'figcaption', 'figure', 'footer', 'form', 'h1',
  'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'i', 'iframe', 'img', 'input',
  'ins', 'kbd', 'label', 'legend', 'li', 'main', 'mark', 'nav', 'ol', 'option',
  'p', 'picture', 'pre', 'q', 's', 'samp', 'section', 'select', 'small', 'source',
  'span', 'strong', 'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'template',
  'textarea', 'tfoot', 'th', 'thead', 'time', 'tr', 'track', 'u', 'ul', 'var',
  'video', 'wbr', 'svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon',
  'g', 'defs', 'use', 'symbol',
];

const ALLOWED_ATTRIBUTES: sanitize.IOptions['allowedAttributes'] = {
  '*': [
    'class', 'id', 'style', 'title', 'role', 'lang', 'dir', 'hidden', 'tabindex',
    'itemprop', 'itemscope', 'itemtype', 'aria-*', 'data-*',
  ],
  a: ['href', 'target', 'rel'],
  img: ['src', 'srcset', 'sizes', 'alt', 'width', 'height', 'loading', 'decoding', 'fetchpriority'],
  iframe: ['src', 'title', 'allow', 'allowfullscreen', 'referrerpolicy', 'width', 'height', 'loading', 'sandbox'],
  source: ['src', 'srcset', 'type', 'media', 'sizes'],
  video: ['src', 'poster', 'controls', 'width', 'height', 'preload', 'muted', 'loop', 'playsinline'],
  audio: ['src', 'controls', 'preload'],
  track: ['src', 'kind', 'srclang', 'label', 'default'],
  form: ['action', 'method', 'role'],
  input: ['type', 'name', 'placeholder', 'value', 'required', 'maxlength', 'autocomplete', 'id', 'class', 'aria-label'],
  button: ['type', 'class', 'aria-label', 'disabled', 'aria-expanded', 'aria-controls'],
  template: ['class', 'data-*'],
  svg: ['viewBox', 'width', 'height', 'fill', 'stroke', 'class', 'aria-hidden', 'focusable', 'xmlns'],
  path: ['d', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'],
  use: ['href', 'xlink:href'],
  option: ['value', 'selected'],
};

const ALLOWED_EMBED_HOSTS = new Set([
  'www.youtube-nocookie.com',
  'www.youtube.com',
  'player.vimeo.com',
  'open.spotify.com',
  'platform.x.com',
  'platform.twitter.com',
]);

function allowedIframe(src: string): boolean {
  try {
    const url = new URL(src);
    return url.protocol === 'https:' && ALLOWED_EMBED_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

export function sanitizeHtml(html: string | null | undefined): string {
  return sanitize(String(html || ''), {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: ALLOWED_ATTRIBUTES,
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      iframe: (tagName, attribs) => {
        if (!allowedIframe(attribs.src || '')) {
          return { tagName: 'span', attribs: { 'aria-hidden': 'true' } };
        }
        return { tagName, attribs };
      },
      a: (tagName, attribs) => {
        if (attribs.target === '_blank') {
          attribs.rel = 'noopener noreferrer';
        }
        return { tagName, attribs };
      },
    },
  });
}

export function jsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}
