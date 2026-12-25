// ARCHIVE CP-3 — one list engine for /all-posts/ and the six category archives.
//
// Everything is derived from the post records (`category-<leaf>` tokens in
// articleClass) + the taxonomy records, never from the captured card bodies:
//   · chips are LINKS (no client filter): All → /all-posts/, then the six
//     categories in brand taxonomy order (the Android child right after Android);
//   · rows are .post-row 358×81 (9 per page), cover thumb when the post has one
//     else the 36px category glyph tile — never the .media-fallback logo;
//   · pager is the brand 44×44 pager (Page N of M + [‹] [1..M] [›]);
//   · direct-only model (a): a category archive lists only posts whose OWN
//     category slug == that category's leaf, so the Android Tutorials child
//     post stays on /category/android/android-tutorials/ and out of
//     /category/android/. `All` includes the one uncategorised placeholder.
//
// DEVICE DV-4: tag and author archives ride the same row engine.
//   · tag membership has no structured source (post records carry no `tags`
//     field, `fragments.tags` is an empty div), so the captured tag bodies'
//     post anchors are parsed in page order and deduped against posts();
//     tag pages show the full total in the strip and NO chips row;
//   · author pages list archivePosts() in full (41 posts = 9+9+9+9+5) and
//     keep the captured hero (avatar, socials, stat row) above the rows.
import { posts, taxonomies, pages, pagination } from './routes';
import { parsePostByline } from './post-meta';
import { plainText, crumbNavHtml } from './breadcrumbs';
import { local } from './media';
import { catGlyphSvg } from '../data/cat-glyphs';

export const ARCHIVE_PAGE_SIZE = 9;

// Brand order for the top-level categories; nested routes follow their parent
// (android/android-tutorials sits right after android).
const CAT_ORDER = ['web-dev', 'software', 'android', 'gutenberg', 'ai'];
const CAT_NAMES: Record<string, string> = {
  'web-dev': 'Web Dev',
  software: 'Software',
  android: 'Android',
  'android-tutorials': 'Android Tutorials',
  gutenberg: 'Gutenberg',
  ai: 'AI',
};

const esc = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const catsOf = (post: any): string[] =>
  String(post.articleClass || '')
    .split(/\s+/)
    .filter((token) => token.startsWith('category-'))
    .map((token) => token.slice('category-'.length));

const catTax = (): any[] =>
  (taxonomies() as any[]).filter((tax) => tax.kind === 'category' && tax.route);
const routeOf = (tax: any) => String(tax.route || '').replace(/^\/+|\/+$/g, '');
const leafOf = (tax: any) => routeOf(tax).split('/').filter(Boolean).pop() || '';
const hrefOf = (tax: any) => {
  const canonical = String(tax.canonical || `/category/${routeOf(tax)}/`);
  return canonical.startsWith('/') ? canonical : `/${canonical}`;
};
const pretty = (slug: string) =>
  slug
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
const nameOf = (tax: any) => {
  const leaf = leafOf(tax);
  return CAT_NAMES[leaf] || pretty(leaf);
};

export interface ArchiveCategory {
  route: string;
  leaf: string;
  name: string;
  href: string;
  count: number;
}

/** The six categories, brand order, with direct-only counts derived from posts. */
export function archiveCategories(): ArchiveCategory[] {
  const rank = (tax: any) => {
    const parts = routeOf(tax).split('/');
    const index = CAT_ORDER.indexOf(parts[0]);
    return (index >= 0 ? index : CAT_ORDER.length) * 10 + (parts.length > 1 ? 1 : 0);
  };
  const taxes = catTax()
    .slice()
    .sort((a, b) => rank(a) - rank(b) || routeOf(a).localeCompare(routeOf(b)));
  const counts = new Map<string, number>();
  for (const post of posts() as any[]) {
    const own = catsOf(post)[0] || '';
    if (own) counts.set(own, (counts.get(own) || 0) + 1);
  }
  return taxes.map((tax) => {
    const leaf = leafOf(tax);
    return {
      route: routeOf(tax),
      leaf,
      name: nameOf(tax),
      href: hrefOf(tax),
      count: counts.get(leaf) || 0,
    };
  });
}

interface RowCover {
  src: string;
  srcset: string;
}

interface RowPost {
  slug: string;
  title: string;
  href: string;
  day: string;
  dateText: string;
  read: string;
  /** The post's OWN first category token ('' = uncategorised placeholder). */
  cat: string;
  cover: RowCover | null;
}

/** The post's own cover <img> (post fragments.cover), or null when it has none. */
function coverOf(post: any): RowCover | null {
  const tag = (String(post.fragments?.cover || '').match(/<img\b[^>]*>/i) || [''])[0];
  if (!tag) return null;
  const attr = (name: string) =>
    (tag.match(new RegExp(`\\b${name}="([^"]*)"`, 'i')) || [])[1] || '';
  const candidates = attr('srcset')
    .replaceAll('%BASE%', '')
    .split(',')
    .map((part) => {
      const [path, desc] = part.trim().split(/\s+/);
      return { path: path || '', desc: desc || '' };
    })
    .filter((candidate) => candidate.path);
  const small = candidates.find((candidate) => candidate.desc === '300w') || candidates[0];
  const srcPath = String(small ? small.path : attr('src').replace(/^%BASE%/, '')).replace(/^\/+/, '');
  if (!srcPath) return null;
  const srcset = candidates
    .map((candidate) => {
      const path = local(`/${candidate.path.replace(/^\/+/, '')}`);
      return candidate.desc ? `${path} ${candidate.desc}` : path;
    })
    .join(', ');
  return { src: local(`/${srcPath}`), srcset };
}

/** Newest first (byline day desc, slug asc), optionally direct-only filtered. */
function archivePosts(leaf?: string): RowPost[] {
  const all = (posts() as any[])
    .map((post) => {
      const byline = parsePostByline(String(post.fragments?.header || ''));
      const cats = catsOf(post);
      const canonical = String(post.canonical || post.url || `/${post.slug}/`);
      return {
        slug: String(post.slug),
        title: plainText(post.title),
        href: local(canonical),
        day: String(byline.bylineDate || '').slice(0, 10),
        dateText: byline.dateText,
        read: byline.read,
        cat: cats[0] || '',
        cover: coverOf(post),
      };
    })
    .sort((a, b) => b.day.localeCompare(a.day) || a.slug.localeCompare(b.slug));
  return leaf ? all.filter((post) => post.cat === leaf) : all;
}

const rowHtml = (post: RowPost) => {
  const media = post.cover
    ? `<img class="post-row__thumb" src="${esc(post.cover.src)}"${post.cover.srcset ? ` srcset="${esc(post.cover.srcset)}"` : ''} sizes="56px" width="56" height="56" alt="" loading="lazy" decoding="async">`
    : `<span class="post-row__glyph" aria-hidden="true">${catGlyphSvg(post.cat, 18)}</span>`;
  const meta = post.read
    ? `${esc(post.dateText)} · ${esc(post.read)}`
    : esc(post.dateText);
  return `<a class="post-row" href="${esc(post.href)}"><span class="post-row__lead">${media}</span><span class="post-row__main"><span class="post-row__title">${esc(post.title)}</span><span class="post-row__meta">${meta}</span></span><span class="post-row__chev" aria-hidden="true">›</span></a>`;
};

const chipHtml = (label: string, count: number, href: string, active: boolean) =>
  `<a class="arch-chip${active ? ' is-active' : ''}" href="${esc(href)}" aria-label="${esc(`${label} ${count}`)}"${active ? ' aria-current="page"' : ''}>${esc(label)} <span class="arch-chip__n">${count}</span></a>`;

function chipsHtml(activeRoute: string | null): string {
  const categories = archiveCategories();
  const total = (posts() as any[]).length;
  const items = [
    chipHtml('All', total, local('/all-posts/'), activeRoute === null),
    ...categories.map((category) =>
      chipHtml(category.name, category.count, local(category.href), activeRoute === category.route),
    ),
  ];
  return `<nav class="arch-chips" aria-label="Browse categories">${items.join('\n')}</nav>`;
}

function pagerHtml(page: number, totalPages: number, basePath: string): string {
  const hrefFor = (num: number) =>
    local(num === 1 ? basePath : `${basePath}page/${num}/`);
  const prev = page > 1
    ? `<a class="arch-pager__btn arch-pager__prev" href="${esc(hrefFor(page - 1))}" rel="prev" aria-label="Previous page">‹</a>`
    : `<span class="arch-pager__btn arch-pager__prev is-disabled" aria-disabled="true" aria-label="Previous page">‹</span>`;
  const next = page < totalPages
    ? `<a class="arch-pager__btn arch-pager__next" href="${esc(hrefFor(page + 1))}" rel="next" aria-label="Next page">›</a>`
    : `<span class="arch-pager__btn arch-pager__next is-disabled" aria-disabled="true" aria-label="Next page">›</span>`;
  const nums: string[] = [];
  for (let num = 1; num <= totalPages; num += 1) {
    nums.push(num === page
      ? `<span class="arch-pager__btn is-active" aria-current="page">${num}</span>`
      : `<a class="arch-pager__btn" href="${esc(hrefFor(num))}" aria-label="Page ${num}">${num}</a>`);
  }
  return `<nav class="arch-pager" aria-label="Pagination">
<span class="arch-pager__count">Page ${page} of ${totalPages}</span>
<span class="arch-pager__nav">${prev}<span class="arch-pager__nums">${nums.join('')}</span>${next}</span>
</nav>`;
}

export interface ArchiveBodyOptions {
  kind: 'all' | 'category' | 'tag' | 'author';
  /** Taxonomy route without slashes, e.g. "web-dev" or "android/android-tutorials". */
  catRoute?: string;
  /** Tag slug, e.g. "devops" (kind 'tag'). */
  tagSlug?: string;
  page?: number;
}

// DEVICE DV-4 — tag + author helpers -----------------------------------------

const TAG_NAMES: Record<string, string> = {
  android: 'Android',
  devops: 'DevOps',
  linux: 'Linux',
  performance: 'Performance',
  tutorial: 'Tutorial',
  'web-dev': 'Web Dev',
};
const tagNameOf = (slug: string): string => TAG_NAMES[slug] || pretty(slug);

/**
 * Posts carrying a tag, in captured archive order (page 1, then page 2…),
 * deduped. Membership is parsed from the captured tag records' post anchors:
 * every card links its post 2× (image + title) plus once more on the CTA, and
 * the bodies are the only place the tag → post relation exists.
 */
function tagPosts(slug: string): RowPost[] {
  const all = archivePosts();
  const bySlug = new Map<string, RowPost>();
  for (const post of all) bySlug.set(post.slug, post);
  const sources: any[] = [];
  const tax = (taxonomies() as any[]).find((t) => t.kind === 'tag' && String(t.route || '') === slug);
  const first = tax || (pages() as any[]).find((p) => String(p.canonical || '') === `/tag/${slug}/`);
  if (first) sources.push(first);
  const rest = (pagination() as any[])
    .filter((p) => String(p.canonical || '').startsWith(`/tag/${slug}/page/`))
    .sort((a, b) => Number((String(a.canonical).match(/page\/(\d+)\/$/) || [])[1] || 0)
      - Number((String(b.canonical).match(/page\/(\d+)\/$/) || [])[1] || 0));
  sources.push(...rest);
  const seen = new Set<string>();
  const rows: RowPost[] = [];
  for (const source of sources) {
    for (const match of String(source.body || '').matchAll(/<a\b[^>]*\bhref="%BASE%\/([^"]*)"[^>]*>/gi)) {
      const path = match[1].replace(/^\/+|\/+$/g, '');
      let post = bySlug.get(path);
      if (!post) {
        try { post = bySlug.get(decodeURIComponent(path)); } catch { post = undefined; }
      }
      if (!post || seen.has(post.slug)) continue;
      seen.add(post.slug);
      rows.push(post);
    }
  }
  return rows;
}

/** Trail for the author archive: Home → G-will Chijioke → Page N. */
function authorCrumbs(page: number) {
  const trail = [
    { name: 'Home', path: '/' },
    { name: 'G-will Chijioke', path: '/author/gwill/' },
  ];
  if (page > 1) trail.push({ name: `Page ${page}`, path: `/author/gwill/page/${page}/` });
  return trail;
}

/**
 * /author/gwill/ hero + stat row lifted from the captured record so the
 * avatar, socials and `.about-stat` markup stay byte-identical (applySiteStats
 * owns the numbers at render). The intro paragraph drops its inline 56ch cap
 * (606px at 17px) for the 680 measure carried by `.author-intro`.
 */
function authorHero(): string {
  const record = (pages() as any[]).find((p) => String(p.canonical || '') === '/author/gwill/');
  const body = String(record?.body || '');
  const start = body.indexOf('<div class="about-hero">');
  if (start < 0) return '';
  const stats = body.indexOf('<div class="about-stats">', start);
  if (stats < 0) return body.slice(start);
  const block = body.slice(stats).match(/^<div class="about-stats">[\s\S]*?<\/div>\s*<\/div>/);
  return body.slice(start, stats + (block ? block[0].length : 0)).replace(
    '<p style="font-size:17px;color:var(--mid);line-height:1.7;max-width:56ch">',
    '<p class="author-intro">',
  );
}

/** The full archive body: visible head → chips → 9 rows → brand pager. */
export function archiveBody(options: ArchiveBodyOptions): string {
  const page = Math.max(1, Number(options.page || 1));
  const categories = archiveCategories();
  let basePath = '/all-posts/';
  let activeRoute: string | null = null;
  let rows: RowPost[];
  let head = '';
  let chips = true;
  let label = '';

  if (options.kind === 'tag') {
    const slug = String(options.tagSlug || '').replace(/^\/+|\/+$/g, '');
    const name = tagNameOf(slug);
    basePath = `/tag/${slug}/`;
    chips = false;
    rows = tagPosts(slug);
    const total = rows.length;
    head = `<section class="section-sm" style="padding-top:var(--sp-6);padding-bottom:0;position:relative">
<div class="wrap">
<nav class="breadcrumb" style="margin-bottom:var(--sp-4)" aria-label="Breadcrumb"><ol class="breadcrumb-list"></ol></nav>
<div class="arch-hero">
<p class="arch-kicker">&gt;_ /tag/${esc(slug)}</p>
<h1 class="arch-title">${esc(name)}</h1>
<p class="arch-strip"><span class="arch-strip__prompt">&gt;_</span> ${total} ${total === 1 ? 'post' : 'posts'} tagged ${esc(name)}</p>
</div>
</div>
</section>`;
  } else if (options.kind === 'author') {
    basePath = '/author/gwill/';
    chips = false;
    rows = archivePosts();
    label = `<p class="label" style="margin-bottom:var(--sp-5)">All posts by G-will Chijioke</p>
<h2 class="screen-reader-text">Posts by this author</h2>`;
    head = `<section class="section-sm" style="padding-top:var(--sp-6);padding-bottom:0;position:relative">
<div class="wrap">
${crumbNavHtml(authorCrumbs(page))}
${authorHero()}
</div>
</section>`;
  } else if (options.kind === 'category') {
    const route = String(options.catRoute || '').replace(/^\/+|\/+$/g, '');
    const tax = catTax().find((record) => routeOf(record) === route);
    const leaf = tax ? leafOf(tax) : (route.split('/').pop() || '');
    const name = tax ? nameOf(tax) : (CAT_NAMES[leaf] || pretty(leaf));
    basePath = `/category/${route}/`;
    activeRoute = route;
    rows = archivePosts(leaf);
    const total = rows.length;
    head = `<section class="section-sm" style="padding-top:var(--sp-6);padding-bottom:0;position:relative">
<div class="wrap">
<nav class="breadcrumb" style="margin-bottom:var(--sp-4)" aria-label="Breadcrumb"><ol class="breadcrumb-list"></ol></nav>
<div class="arch-hero">
<p class="arch-kicker">&gt;_ /category/${esc(route)}</p>
<h1 class="arch-title">${esc(name)}</h1>
<p class="arch-strip"><span class="arch-strip__prompt">&gt;_</span> ${total} ${total === 1 ? 'post' : 'posts'} in ${esc(name)}</p>
</div>
</div>
</section>`;
  } else {
    rows = archivePosts();
    const total = rows.length;
    head = `<section class="section-sm" style="padding-top:var(--sp-6);padding-bottom:0;position:relative">
<div class="wrap">
<nav class="breadcrumb" style="margin-bottom:var(--sp-4)" aria-label="Breadcrumb"><ol class="breadcrumb-list"></ol></nav>
<div class="about-hero">
<p class="label label-green reveal">&gt;_ /all-posts</p>
<div class="about-intro">
<div class="about-text">
<h1 class="h1 reveal reveal-d1" style="margin:16px 0;font-size:clamp(28px,4vw,44px);font-weight:800;line-height:1.1;letter-spacing:-.03em">All posts</h1>
<p class="reveal reveal-d2" style="font-size:17px;color:var(--mid);line-height:1.7;max-width:56ch">Every post published on this site.</p>
<div class="blog-stats reveal reveal-d3">
<span class="blog-stat"><strong>${total}</strong> posts</span>
<span class="blog-stat"><strong>${categories.length}</strong> categories</span>
</div>
</div>
</div>
</div>
</div>
</section>`;
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / ARCHIVE_PAGE_SIZE));
  const start = (page - 1) * ARCHIVE_PAGE_SIZE;
  const slice = rows.slice(start, start + ARCHIVE_PAGE_SIZE);
  const listTop = options.kind === 'all'
    ? 'padding-top:var(--sp-8)'
    : options.kind === 'author' ? 'padding-top:0' : 'padding-top:var(--sp-6)';

  return `${head}
<section class="section-sm" style="${listTop};padding-bottom:var(--sp-8)">
<div class="wrap">${chips ? `\n${chipsHtml(activeRoute)}` : ''}${label ? `\n${label}` : ''}
<div class="arch-rows">
${slice.map(rowHtml).join('\n')}
</div>
${pagerHtml(page, totalPages, basePath)}
</div>
</section>`;
}
