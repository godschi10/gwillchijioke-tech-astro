import sanitize from 'sanitize-html';

/** Keep captured WordPress markup, but remove anything that can execute. */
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
  'ellipse', 'g', 'defs', 'use', 'symbol', 'clippath', 'mask',
  'lineargradient', 'radialgradient', 'stop', 'canvas', 'text',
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
  label: ['for'],
  input: ['type', 'name', 'placeholder', 'value', 'required', 'maxlength', 'autocomplete', 'id', 'class', 'aria-label', 'checked', 'disabled', 'inputmode', 'enterkeyhint', 'spellcheck', 'autocapitalize', 'min', 'max', 'step', 'pattern'],
  button: ['type', 'class', 'aria-label', 'disabled', 'aria-expanded', 'aria-controls'],
  template: ['class', 'data-*'],
  svg: ['viewBox', 'preserveAspectRatio', 'version', 'width', 'height', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-opacity', 'fill-rule', 'clip-rule', 'opacity', 'class', 'aria-hidden', 'focusable', 'xmlns'],
  canvas: ['width', 'height'],
  text: ['x', 'y', 'dx', 'dy', 'text-anchor', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'fill', 'fill-opacity', 'opacity', 'transform', 'class', 'aria-hidden'],
  path: ['d', 'fill', 'fill-rule', 'clip-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-opacity', 'opacity'],
  line: ['x1', 'y1', 'x2', 'y2', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-opacity'],
  circle: ['cx', 'cy', 'r', 'fill', 'stroke', 'stroke-width', 'stroke-opacity', 'opacity'],
  ellipse: ['cx', 'cy', 'rx', 'ry', 'fill', 'stroke', 'stroke-width', 'stroke-opacity', 'opacity'],
  rect: ['x', 'y', 'width', 'height', 'rx', 'ry', 'fill', 'stroke', 'stroke-width', 'stroke-opacity', 'opacity', 'class'],
  polyline: ['points', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'],
  polygon: ['points', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'],
  g: ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'transform', 'class'],
  defs: ['class'],
  symbol: ['id', 'viewBox', 'preserveAspectRatio', 'width', 'height', 'fill', 'stroke', 'stroke-width', 'class'],
  use: ['href', 'xlink:href', 'x', 'y', 'width', 'height', 'fill', 'stroke', 'stroke-width', 'class'],
  clippath: ['id', 'class'],
  mask: ['id', 'class'],
  lineargradient: ['id', 'x1', 'y1', 'x2', 'y2', 'gradientUnits', 'gradientTransform', 'class'],
  radialgradient: ['id', 'cx', 'cy', 'r', 'fx', 'fy', 'gradientUnits', 'gradientTransform', 'class'],
  stop: ['offset', 'stop-color', 'stop-opacity'],
  // TA-6: sanitize-html drops attributes for tags without an allow-list, which
  // is why the captured contact textarea and topic select reached the page with
  // no `name` (the worker then answered missing-message). Keep their form
  // attributes; the fetch handler still reads by name first, then by id.
  textarea: ['name', 'rows', 'cols', 'required', 'placeholder', 'maxlength', 'spellcheck'],
  select: ['name', 'required'],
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

const sanitizeCache = new Map<string, string>();

/**
 * TA-2: ads are removed site-wide (every captured slot was a dead stock image
 * with no link). The captured bodies still carry the WordPress ad-slot
 * markup, so strip each `<div class="ad-slot …">…</div>` block by div depth
 * before sanitizing. Runs for every caller of sanitizeHtml (pages, posts,
 * tools), so the markup cannot leak back in from a re-capture.
 */
export function stripAdSlots(html: string): string {
  const s = String(html || '');
  if (!s.includes('ad-slot')) return s;
  const openRe = /<div\b[^>]*\bclass="[^"]*\bad-slot\b[^"]*"[^>]*>/gi;
  let out = '';
  let pos = 0;
  let m: RegExpExecArray | null;
  while ((m = openRe.exec(s))) {
    const start = m.index;
    if (start < pos) continue;
    let depth = 1;
    let i = start + m[0].length;
    const tagRe = /<div\b[^>]*>|<\/div\s*>/gi;
    tagRe.lastIndex = i;
    let t: RegExpExecArray | null;
    while (depth > 0 && (t = tagRe.exec(s))) {
      depth += t[0].startsWith('</') ? -1 : 1;
      i = tagRe.lastIndex;
    }
    out += s.slice(pos, start);
    pos = i;
    openRe.lastIndex = i;
  }
  return pos === 0 ? s : out + s.slice(pos);
}

export function sanitizeHtml(html: string | null | undefined): string {
  const input = stripAdSlots(String(html || ""));
  const cached = sanitizeCache.get(input);
  if (cached !== undefined) return cached;
  const staged = sanitize(input, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: ALLOWED_ATTRIBUTES,
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    parser: { lowerCaseAttributeNames: false },
    transformTags: {
      // sanitize-html v2.18.2 parses the boolean `hidden` attribute but then
      // drops it during allowedAttributes filtering, even when `hidden` is on
      // the allow-list (it keeps disabled/required/aria-hidden but not hidden).
      // Captured tool/page markup relies on `hidden` for progressive disclosure
      // (empty output panes, status messages, panels that start closed). Stash
      // it on data-gwh — which survives filtering — and restore it below. This
      // runs on the parsed attribs object, so it never touches the word
      // "hidden" inside attribute values or text.
      '*': (tagName, attribs) => {
        if (Object.prototype.hasOwnProperty.call(attribs, 'hidden')) {
          delete attribs.hidden;
          attribs['data-gwh'] = '1';
        }
        return { tagName, attribs };
      },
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
  const output = staged.replace(/ data-gwh="1"/g, ' hidden');
  if (sanitizeCache.size < 500) sanitizeCache.set(input, output);
  return output;
}
