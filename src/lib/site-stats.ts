// TA-4a: one source for the counters printed on /about/, /all-posts/ and the
// /author/gwill/ archive pages. Guides come from the same posts() collection
// that feeds the archive; categories from the kept category taxonomies; tools
// from the tools manifest; `since` is the year of the earliest post byline
// (parsePostByline on the post header fragment — 2025 today). The captured
// pages carried page-scoped or stale numbers (37 / 41 / 43 guides, 1/2/4
// years, 2/5 categories, 31 devices) — applySiteStats() rewrites them at
// render.
import { posts, taxonomies, tools } from './routes';
import { parsePostByline } from './post-meta';

export interface SiteStats {
  guides: number;
  categories: number;
  tools: number;
  /** Earliest post year — the year the blog has been writing since. */
  since: number;
}

export function siteStats(): SiteStats {
  const allPosts = posts() as any[];
  const cats = (taxonomies() as any[]).filter((t) => t.kind === 'category' && t.route);
  const allTools = tools() as any[];
  const postYears = allPosts
    .map((p) => {
      const byline = parsePostByline(String(p.fragments?.header || ''));
      return Number((byline.published || byline.bylineDate).slice(0, 4));
    })
    .filter((year) => Number.isFinite(year) && year > 0);
  const since = postYears.length ? Math.min(...postYears) : new Date().getFullYear();
  return { guides: allPosts.length, categories: cats.length, tools: allTools.length, since };
}

const stat = (value: number, label: string) =>
  `<div class="about-stat"><strong>${value}</strong> ${label}</div>`;

export function applySiteStats(html: string): string {
  if (!html) return html;
  const s = siteStats();
  let out = html;
  // about-stats row (author pages) — count word is "posts"
  out = out.replace(/<div class="about-stat"><strong>\d+<\/strong> (?:guides|posts) published<\/div>/g, stat(s.guides, 'posts published'));
  out = out.replace(/<div class="about-stat"><strong>\d+<\/strong> categories<\/div>/g, stat(s.categories, 'categories'));
  // "N years writing" is replaced by the label-first phrase "writing since 2025"
  // — the counter is the earliest post year, not a constant.
  out = out.replace(/<div class="about-stat"><strong>\d+<\/strong> (?:year|years) writing<\/div>/g, `<div class="about-stat">writing since <strong>${s.since}</strong></div>`);
  out = out.replace(/<div class="about-stat"><strong>\d+<\/strong> devices tested on<\/div>/g, stat(s.tools, 'free tools'));
  // "N min of guides" was computed from the page slice; drop it rather than
  // print a number that changes with pagination.
  out = out.replace(/<div class="about-stat"><strong>\d+<\/strong> min of guides<\/div>/g, '');
  // /all-posts/ header counters
  out = out.replace(/<strong>\d+<\/strong> (?:guides|posts)\b/g, `<strong>${s.guides}</strong> posts`);
  out = out.replace(/<strong>\d+<\/strong> categories/g, `<strong>${s.categories}</strong> categories`);
  return out;
}
