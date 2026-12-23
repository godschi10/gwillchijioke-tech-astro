#!/usr/bin/env python3
"""Post-build pass: remove the eager X widget, prefer smaller WebP sources, and fix host links."""
from pathlib import Path
import html as htmlmod
import json
import os
import re
import subprocess
import sys
from datetime import datetime, date
from urllib.parse import quote, unquote
from xml.sax.saxutils import escape as xml_escape

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
_clean_base = os.environ.get('BASE_PATH', '/gwillchijioke-tech-astro').strip().strip('/')
BASE = '/' + _clean_base + '/' if _clean_base else '/'
SITE_ORIGIN = os.environ.get('SITE_ORIGIN', 'https://godschi10.github.io').rstrip('/')
LIVE_ORIGIN = SITE_ORIGIN + ('' if BASE == '/' else BASE.rstrip('/'))
COMMENTS_ORIGIN = (
    os.environ.get('PUBLIC_COMMENTS_ORIGIN')
    or os.environ.get('COMMENTS_ORIGIN')
    or 'https://gwillchijioke.qzz.io'
).rstrip('/')
CMS_ORIGIN = (
    os.environ.get('PUBLIC_CMS_ORIGIN')
    or os.environ.get('CMS_ORIGIN')
    or 'https://gwillchijioke.qzz.io'
).rstrip('/')
SITE_NAME = os.environ.get('SITE_NAME', 'G-will Chijioke')
IMAGE_EXT = ('.jpg', '.jpeg', '.png')
TWITTER_SCRIPT = re.compile(
    r'<script\b[^>]*src="https?://(?:platform\.x|platform\.twitter)\.com/widgets\.js"[^>]*>\s*</script>',
    re.I,
)
IMG_TAG = re.compile(r'<img\b[^>]*>', re.I)
HREF_ATTR = re.compile(r'(\bhref=")(/[^"]*)(")', re.I)
ATTR = re.compile(r'(\b(?:src|srcset)=")([^"]*)(")', re.I)


def local_webp(url: str):
    """Return the .webp URL when a smaller local variant exists."""
    raw = url.strip()
    prefix = '/wp-content/uploads/' if BASE == '/' else BASE.rstrip('/') + '/wp-content/uploads/'
    if not raw.startswith(prefix):
        return None
    clean = raw.split('?', 1)[0]
    if clean.lower().endswith('.webp') or not clean.lower().endswith(IMAGE_EXT):
        return None
    rel = clean[len(BASE):].lstrip('/')
    original = DIST / rel
    candidate = DIST / (rel + '.webp')
    if not original.is_file() or not candidate.is_file():
        return None
    if candidate.stat().st_size >= original.stat().st_size:
        return None
    return clean + '.webp'


def rewrite_img(tag: str):
    attrs = {m.group(1).lower().split('=')[0]: (m.group(2), m.group(3)) for m in ATTR.finditer(tag)}
    src = attrs.get('src', ('', ''))[0]
    srcset = attrs.get('srcset', ('', ''))[0]
    # Captured media uses __SITE_ORIGIN__; localize it before the WebP lookup so
    # both subdirectory and root deployments can still find the smaller twin.
    base_root = BASE.rstrip('/')
    src = src.replace('__SITE_ORIGIN__', base_root)
    srcset = srcset.replace('__SITE_ORIGIN__', base_root)
    if not src and not srcset:
        return tag

    # Keep only srcset candidates that have a smaller webp twin. A missing
    # 1536px webp must not force the browser back to the 1536px JPEG.
    new_srcset = None
    if srcset:
        parts = []
        for part in srcset.split(','):
            bits = part.strip().split()
            if not bits:
                continue
            webp = local_webp(bits[0])
            if not webp:
                continue
            bits[0] = webp
            parts.append(' '.join(bits))
        if parts:
            new_srcset = ', '.join(parts)

    new_src = local_webp(src) if src else None
    if not new_src and not new_srcset:
        return tag

    def sub(m):
        name = m.group(1).lower().split('=')[0]
        if name == 'src' and new_src:
            return m.group(1) + new_src + m.group(3)
        if name == 'srcset' and new_srcset is not None:
            return m.group(1) + new_srcset + m.group(3)
        return m.group(0)

    return ATTR.sub(sub, tag)



IFRAME_TAG = re.compile(r'<iframe\b[^>]*>', re.I)
ARTICLE_COVER = re.compile(r'<div class="article-cover[^"]*"[^>]*>\s*<img\b[^>]*>', re.I)
SIZES_ATTR = re.compile(r'(\bsizes=")([^"]*)(")', re.I)
SIDEBAR_OPEN = re.compile(r'<div\b[^>]*\bclass="[^"]*\bsidebar-sticky\b[^"]*"[^>]*>', re.I)
DIV_TAG = re.compile(r'<div\b[^>]*>|</div\s*>', re.I)

# AR-4: a 390@2x phone renders body images 358 CSS px wide (post gutter 16px
# each side). Without a phone clause the captured WordPress sizes fall through
# to 100vw, so the 780px slot picked the 1013/1024w file instead of 768w.
PHONE_SIZES = '(max-width: 420px) 358px, '


def phone_sizes(match: re.Match) -> str:
    value = match.group(2)
    tokens = [t.strip() for t in value.split(',')]
    if 'auto' in tokens:
        return match.group(0)
    if '100vw' not in value or value.startswith(PHONE_SIZES):
        return match.group(0)
    return match.group(1) + PHONE_SIZES + value + match.group(3)


def sidebar_slice_bounds(html: str):
    """Return (start, end) offsets for the first .sidebar-sticky div, balanced."""
    open_m = SIDEBAR_OPEN.search(html)
    if not open_m:
        return None
    depth = 1
    pos = open_m.end()
    while depth > 0:
        t = DIV_TAG.search(html, pos)
        if not t:
            return None
        depth += -1 if t.group(0).startswith('</') else 1
        pos = t.end()
    return open_m.start(), pos


def lazy_sidebar_imgs(html: str) -> str:
    """AR-4: the sidebar is display:none at <=767px; lazy-load its images so
    phones never fetch them until the column is actually shown."""
    bounds = sidebar_slice_bounds(html)
    if not bounds:
        return html
    start, end = bounds
    chunk = html[start:end]

    def sub(m):
        tag = m.group(0)
        close = '/>' if tag.endswith('/>') else '>'
        head = tag[:-len(close)].rstrip()
        add = ''
        if not re.search(r'\bloading=', head, re.I):
            add += ' loading="lazy"'
        if not re.search(r'\bdecoding=', head, re.I):
            add += ' decoding="async"'
        if not add:
            return tag
        return head + add + (' />' if close == '/>' else '>')

    new_chunk = IMG_TAG.sub(sub, chunk)
    if new_chunk == chunk:
        return html
    return html[:start] + new_chunk + html[end:]


def fix_img_delivery(html: str) -> str:
    def sub_img(m):
        return SIZES_ATTR.sub(phone_sizes, m.group(0))
    return IMG_TAG.sub(sub_img, html)


def lazy_iframes(html: str) -> str:
    def sub(m):
        tag = m.group(0)
        if re.search(r'\bloading=', tag, re.I):
            return tag
        return tag[:-1] + ' loading="lazy">'
    return IFRAME_TAG.sub(sub, html)


def article_lcp_preload(html: str) -> str:
    if 'rel="preload" as="image"' in html:
        return html
    m = ARTICLE_COVER.search(html)
    if not m:
        return html
    tag = m.group(0)
    src = re.search(r'\bsrc="([^"]+)"', tag, re.I)
    if not src:
        return html
    link = '<link rel="preload" as="image" href="' + src.group(1) + '"'
    srcset = re.search(r'\bsrcset="([^"]+)"', tag, re.I)
    sizes = re.search(r'\bsizes="([^"]+)"', tag, re.I)
    if srcset:
        link += ' imagesrcset="' + srcset.group(1) + '"'
    if sizes:
        link += ' imagesizes="' + sizes.group(1) + '"'
    link += ' fetchpriority="high">'
    # Decode the LCP image synchronously; async decode can defer its first paint.
    html = html.replace(tag, tag.replace('decoding="async"', 'decoding="sync"'), 1)
    # Put it before the first stylesheet so the preload scanner sees it early.
    at = html.find('<link rel="stylesheet"')
    if at < 0:
        at = html.find('</head>')
    if at < 0:
        return html
    return html[:at] + link + '\n' + html[at:]


A_TAG = re.compile(r'<a\b[^>]*>', re.I)


def a11y_link_names(html: str) -> str:
    """Give duplicate-looking links distinct accessible names."""
    def sub(m):
        tag = m.group(0)
        if re.search(r'\baria-label=', tag, re.I):
            return tag
        href_m = re.search(r'\bhref="([^"]*)"', tag, re.I)
        cls_m = re.search(r'\bclass="([^"]*)"', tag, re.I)
        if not href_m:
            return tag
        href = href_m.group(1)
        cls = cls_m.group(1) if cls_m else ''
        label = None
        if 'sec-head-link' in cls:
            slug = href.rstrip('/').split('/')[-1].replace('-', ' ')
            label = 'View all ' + slug + ' guides'
        if not label:
            return tag
        return tag[:-1] + ' aria-label="' + label + '">'
    return A_TAG.sub(sub, html)


TITLE_TAG = re.compile(r'<title>(.*?)</title>', re.S | re.I)
META_TAG = re.compile(r'<meta\b[^>]*>', re.I)
IMG_TAG_ALT = re.compile(r'<img\b[^>]*>', re.I)
NO_INDEX = re.compile(r'<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex', re.I)


def clean_text(value: str) -> str:
    # Captured WP text is double-escaped in places (&amp;#039;). Decode twice,
    # normalize whitespace, and enforce the no-em-dash rule in metadata.
    text = htmlmod.unescape(htmlmod.unescape(value or ''))
    text = re.sub(r'\s*\u2014\s*', ': ', text).replace('\u2013', '-')
    return re.sub(r'\s+', ' ', text).strip()


def shorten(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    cut = text[:limit - 1].rsplit(' ', 1)[0]
    return (cut or text[:limit - 1]).rstrip(' ,.;:') + '\u2026'


def description_suffix(rel: Path | None) -> str:
    if rel is None:
        return 'Tested before publishing.'
    parts = rel.parts
    if parts and parts[0] == 'tools':
        return 'Runs in your browser: free, private and no sign-up.'
    if parts and parts[0] in ('category', 'tag'):
        return 'Browse tested guides, code and honest trade-offs.'
    if rel.name == 'index.html' and len(parts) == 1:
        return 'Tested on real hardware before publishing.'
    return 'The full guide covers setup, code and the trade-offs that matter.'


def normalize_description(text: str, rel: Path | None) -> str:
    """TA-4a: keep hand-written descriptions as written.

    The old pass padded anything under 150 characters with template filler
    ("The full guide covers setup, code and the trade-offs that matter.") and
    cut the overflow mid-sentence, which is where the dangling "The full." and
    the glued template descriptions came from. Now only over-long text is
    trimmed, on a sentence boundary, ending with an ellipsis.
    """
    text = clean_text(text)
    if len(text) <= 160:
        return text
    cut = -1
    for mark in ('. ', '? ', '! '):
        pos = text.rfind(mark, 0, 161)
        if pos > cut:
            cut = pos + 1
    if cut >= 80:
        return text[:cut].strip()
    return text[:159].rsplit(' ', 1)[0].rstrip(' ,;:') + '\u2026'


def clean_meta(html: str, rel: Path | None = None) -> str:
    def title_sub(m):
        title = clean_text(m.group(1))
        # Drop the redundant brand suffix before shortening, so the useful
        # headline survives instead of becoming "Headline -…".
        title = re.sub(r'\s*-\s*(?:tech\.)?gwillchijioke\.com\s*$', '', title, flags=re.I)
        return '<title>' + htmlmod.escape(shorten(title, 65)) + '</title>'
    html = TITLE_TAG.sub(title_sub, html)
    def meta_sub(m):
        tag = m.group(0)
        if not re.search(r'\b(name|property)="(description|og:title|og:description|twitter:title|twitter:description)"', tag, re.I):
            return tag
        c = re.search(r'\bcontent="([^"]*)"', tag, re.I)
        if not c:
            return tag
        key = re.search(r'\b(name|property)="([^"]+)"', tag, re.I).group(2).lower()
        text = clean_text(c.group(1))
        if 'description' in key:
            text = normalize_description(text, rel)
        else:
            text = shorten(text, 65)
        return tag[:c.start(1)] + htmlmod.escape(text, quote=True) + tag[c.end(1):]
    html = META_TAG.sub(meta_sub, html)
    if rel is not None:
        parts = rel.parts
        if parts and parts[0] == 'tag' and len(parts) > 1:
            tag = unquote(parts[1]).replace('-', ' ').strip()
            page_m = re.search(r'/page/(\d+)/index\.html$', rel.as_posix())
            suffix = (' - Page ' + page_m.group(1)) if page_m else ''
            tag_label = 'DevOps' if tag == 'devops' else (tag.upper() if len(tag) <= 3 else tag.title())
            page_label = (' \u2014 Page ' + page_m.group(1)) if page_m else ''
            new_title = htmlmod.escape(tag_label + ' articles' + page_label + ' | ' + SITE_NAME)
            new_desc = htmlmod.escape('Browse every ' + tag + ' guide from ' + SITE_NAME + ': practical tutorials, tested workflows and the details that hold up after the demo.' + (' Page ' + page_m.group(1) + '.' if page_m else ''), quote=True)
            html = re.sub(r'<title>.*?</title>', '<title>' + new_title + '</title>', html, flags=re.S | re.I)
            html = re.sub(r'(<meta\s+name="description"\s+content=")[^"]*(")', r'\1' + new_desc + r'\2', html, count=1, flags=re.I)
        author_m = re.match(r'author/gwill/page/(\d+)/index\.html$', rel.as_posix())
        if author_m:
            # TA-4a: one brand, one separator: "Posts by G-will Chijioke — Page N"
            new_title = htmlmod.escape('Posts by G-will Chijioke \u2014 Page ' + author_m.group(1))
            html = re.sub(r'<title>.*?</title>', '<title>' + new_title + '</title>', html, flags=re.S | re.I)
            html = re.sub(r'(<meta\s+(?:property|name)="(?:og:title|twitter:title)"\s+content=")[^"]*(")', r'\1' + new_title + r'\2', html, flags=re.I)
        PAGE_DESCRIPTIONS = {
            'contact/index.html': 'Contact G-will Chijioke for custom WordPress builds, Android testing, performance work and technical consulting. Replies personally.',
            'start-here/index.html': 'New here? Start with the Android, web development and software guides, free tools and topics that define this site.',
            'author/gwill/index.html': 'G-will Chijioke is a web developer and Android tester in Lagos. Browse every guide he has tested and published.',
            'case-studies/index.html': 'Selected client work from G-will Chijioke: WordPress builds, performance recoveries and organic-growth projects.',
            'category/index.html': 'Browse every category on G-will Chijioke: Android, web development, software engineering and Gutenberg.',
            'category/android/index.html': 'Android guides tested on real devices: permissions, battery, storage and the settings that actually change daily use.',
            'category/software/index.html': 'Software engineering guides: architecture, debugging, tooling and the practices that survive production.',
            'category/web-dev/index.html': 'Web development guides: performance, accessibility, WordPress engineering and the modern browser platform.',
            'category/ai/index.html': 'AI engineering guides: local models, edge inference, harnesses and the workflows that hold up beyond a demo.',
            'category/gutenberg/index.html': 'Gutenberg guides: block patterns, theme.json, styling and the editor APIs that shape modern WordPress builds.',
        }
        if rel.as_posix() in PAGE_DESCRIPTIONS:
            desc = htmlmod.escape(PAGE_DESCRIPTIONS[rel.as_posix()], quote=True)
            html = re.sub(r'(<meta\s+name="description"\s+content=")[^"]*(")', r'\1' + desc + r'\2', html, count=1, flags=re.I)
        m = re.search(r'/page/(\d+)/index\.html$', rel.as_posix())
        if m:
            page_no = m.group(1)
            def add_page(mm):
                d = mm.group(2)
                if 'Page ' + page_no not in d:
                    d = d.rstrip(' .') + ' Page ' + page_no + '.'
                return mm.group(1) + htmlmod.escape(d, quote=True) + mm.group(3)
            html = re.sub(r'(<meta\s+name="description"\s+content=")([^"]*)(")', add_page, html, count=1, flags=re.I)
        # Route-specific descriptions and page numbers were applied after the
        # first pass; normalize every description surface once more so all
        # indexable pages land in the 150-160 character band.
        html = META_TAG.sub(meta_sub, html)
        noindex_pages = {
            'test/index.html', 'test-2/index.html', 'test-3/index.html',
            'qa-mode-test-how-do-i-lazy-load-images-in-wordpress/index.html',
            'pagination-playground-deep-thread-test/index.html',
            'search/index.html',
            '404.html',
        }
        # Deployment-wide indexing switch: every HTML page is noindexed, even
        # if the layout or a captured route missed it.
        if '<meta name="robots"' not in html:
            html = html.replace('</head>', '<meta name="robots" content="noindex, nofollow">\n</head>', 1)
        else:
            html = re.sub(r'(<meta\s+name="robots"[^>]*content=")[^"]*(")', r'\1noindex, nofollow\2', html, count=1, flags=re.I)
    return html


def fix_avatar_alt(html: str) -> str:
    def sub(m):
        tag = m.group(0)
        if re.search(r'\balt=', tag, re.I):
            return tag
        if 'gravatar.com' in tag or re.search(r'\bclass="[^"]*avatar', tag, re.I):
            if tag.endswith('/>'):
                return tag[:-2].rstrip() + ' alt="G-will Chijioke" />'
            return tag[:-1] + ' alt="G-will Chijioke">'
        return tag
    return IMG_TAG_ALT.sub(sub, html)


def rewrite_root_links(html: str) -> str:
    """Deploy base-prefix for captured root-relative hrefs.

    WordPress captures contain /contact/, /category/x/ and / links. On a
    GitHub Pages project site those resolve to the domain root, not the repo
    subpath, and become 404s. Leave already-prefixed and external links alone.
    """
    if BASE == '/':
        return html
    def sub(m):
        path = m.group(2)
        if path.startswith('//') or path.startswith(BASE):
            return m.group(0)
        new_path = BASE if path == '/' else BASE.rstrip('/') + path
        return m.group(1) + new_path + m.group(3)
    return HREF_ATTR.sub(sub, html)


def rewrite_old_origin(html: str) -> str:
    # Captured content now carries deployment tokens instead of the old CMS host.
    html = html.replace('__SITE_ORIGIN_ENCODED__', quote(LIVE_ORIGIN, safe=''))
    html = html.replace('__SITE_ORIGIN__', LIVE_ORIGIN)
    # Comments stay on their configured origin even when the site moves. Protect
    # the inline API config and the CSP block before rewriting old content URLs.
    html = re.sub(
        r'(const\s+apiOrigin\s*=\s*)"[^"]*"',
        r'\1"__COMMENTS_ORIGIN__"',
        html,
    )
    html = re.sub(
        r'(<meta\s+http-equiv="Content-Security-Policy"[^>]*>)',
        lambda m: m.group(1).replace(COMMENTS_ORIGIN, '__COMMENTS_ORIGIN__'),
        html,
        flags=re.I,
    )
    html = re.sub(
        r'(data-api-origin=")[^"]*(")',
        r'\1__COMMENTS_ORIGIN__\2',
        html,
        flags=re.I,
    )
    old_origins = {
        CMS_ORIGIN,
        'https://gwillchijioke.qzz.io',
        'https://www.gwillchijioke.qzz.io',
    }
    for old in old_origins:
        if not old:
            continue
        html = html.replace(old, LIVE_ORIGIN)
        html = html.replace(quote(old, safe=''), quote(LIVE_ORIGIN, safe=''))
    html = html.replace('__COMMENTS_ORIGIN__', COMMENTS_ORIGIN)
    return html


def fix_pinterest_media(html: str) -> str:
    """Point Pinterest's media= at the page's real OG image.

    Captured share fragments carry media=/?gwill_og=NN, which returns HTML and
    produces a broken pin. The OG meta tag is already the corrected image.
    """
    og = re.search(r'<meta\b[^>]*property="og:image"[^>]*content="([^"]+)"', html, re.I)
    if not og:
        return html
    media = quote(htmlmod.unescape(og.group(1)), safe='')
    return re.sub(
        r'(pinterest\.com/pin/create/button/\?[^"]*?\bmedia=)[^&"]+',
        lambda m: m.group(1) + media,
        html,
        flags=re.I,
    )


def write_headers():
    """Substitute deployment values into the edge header template."""
    path = DIST / '_headers'
    if not path.is_file():
        return
    text = path.read_text(encoding='utf-8', errors='surrogateescape')
    path.write_text(
        text.replace('__COMMENTS_ORIGIN__', COMMENTS_ORIGIN),
        encoding='utf-8',
        errors='surrogateescape',
    )


def write_sitemap():
    """Publish an empty sitemap: the whole deployment is noindexed."""
    (DIST / 'sitemap.xml').write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        '</urlset>\n', encoding='utf-8')
    print('optimize-build: sitemap 0 urls (site-wide noindex)')


def write_sw_build_id():
    """Replace the service-worker cache placeholder with a reproducible build ID."""
    path = DIST / 'sw.js'
    if not path.is_file():
        return
    try:
        version = json.loads((ROOT / 'package.json').read_text(encoding='utf-8')).get('version', '0')
    except Exception:
        version = '0'
    sha = (os.environ.get('GITHUB_SHA') or '')[:7]
    if not sha:
        try:
            sha = subprocess.check_output(
                ['git', '-C', str(ROOT), 'rev-parse', '--short=7', 'HEAD'],
                text=True,
                stderr=subprocess.DEVNULL,
            ).strip()
        except Exception:
            sha = 'local'
    text = path.read_text(encoding='utf-8', errors='surrogateescape')
    path.write_text(
        text.replace('__BUILD_ID__', f'{version}-{sha or "local"}'),
        encoding='utf-8',
        errors='surrogateescape',
    )


def main():
    if not DIST.is_dir():
        print('optimize-build: dist missing', file=sys.stderr)
        return 1
    pages = 0
    rewritten = 0
    twitter_removed = 0
    for path in DIST.rglob('*.html'):
        rel = path.relative_to(DIST)
        html = path.read_text(encoding='utf-8', errors='surrogateescape')
        new_html, n = TWITTER_SCRIPT.subn('', html)
        twitter_removed += n
        new_html = lazy_iframes(new_html)
        def img_sub(m):
            nonlocal rewritten
            out = rewrite_img(m.group(0))
            if out != m.group(0):
                rewritten += 1
            return out
        new_html = IMG_TAG.sub(img_sub, new_html)
        new_html = fix_img_delivery(new_html)
        new_html = lazy_sidebar_imgs(new_html)
        new_html = article_lcp_preload(new_html)
        new_html = a11y_link_names(new_html)
        new_html = fix_avatar_alt(new_html)
        new_html = rewrite_old_origin(new_html)
        new_html = rewrite_root_links(new_html)
        new_html = fix_pinterest_media(new_html)
        new_html = clean_meta(new_html, rel)
        if new_html != html:
            path.write_text(new_html, encoding='utf-8', errors='surrogateescape')
        pages += 1
    write_sitemap()
    write_headers()
    write_sw_build_id()
    print(f'optimize-build: {pages} pages, {rewritten} image tags optimized, {twitter_removed} eager X widget(s) removed')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
