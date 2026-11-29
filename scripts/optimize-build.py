#!/usr/bin/env python3
"""Post-build performance pass.

1. Remove the eager X/Twitter widgets.js script. embed-facades.js replaces the
   blockquote with a static facade and only loads the widget after a click.
2. Point local <img> sources/srcsets at existing .webp variants when every
   candidate has one. Originals stay in place as a fallback for direct URLs.

No source content or feature is changed; this only chooses a smaller encoding
for the same image and defers a third-party embed.
"""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
BASE = '/gwillchijioke-tech-astro'
IMAGE_EXT = ('.jpg', '.jpeg', '.png')
TWITTER_SCRIPT = re.compile(
    r'<script\b[^>]*src="https?://(?:platform\.x|platform\.twitter)\.com/widgets\.js"[^>]*>\s*</script>',
    re.I,
)
IMG_TAG = re.compile(r'<img\b[^>]*>', re.I)
ATTR = re.compile(r'(\b(?:src|srcset)=")([^"]*)(")', re.I)


def local_webp(url: str):
    """Return the .webp URL when a smaller local variant exists."""
    raw = url.strip()
    if not raw.startswith(BASE + '/wp-content/uploads/'):
        return None
    clean = raw.split('?', 1)[0]
    if clean.lower().endswith('.webp') or not clean.lower().endswith(IMAGE_EXT):
        return None
    rel = clean[len(BASE) + 1:]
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


def main():
    if not DIST.is_dir():
        print('optimize-build: dist missing', file=sys.stderr)
        return 1
    pages = 0
    rewritten = 0
    twitter_removed = 0
    for path in DIST.rglob('*.html'):
        html = path.read_text(encoding='utf-8', errors='surrogateescape')
        new_html, n = TWITTER_SCRIPT.subn('', html)
        twitter_removed += n
        def img_sub(m):
            nonlocal rewritten
            out = rewrite_img(m.group(0))
            if out != m.group(0):
                rewritten += 1
            return out
        new_html = IMG_TAG.sub(img_sub, new_html)
        if new_html != html:
            path.write_text(new_html, encoding='utf-8', errors='surrogateescape')
        pages += 1
    print(f'optimize-build: {pages} pages, {rewritten} image tags optimized, {twitter_removed} eager X widget(s) removed')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
