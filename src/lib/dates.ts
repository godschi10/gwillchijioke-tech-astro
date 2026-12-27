// AR-3b: one short date form for article cards — "5 May 2025", the same shape
// the article header meta uses ("Updated 19 Aug 2026"). Used by Card.astro
// (home + related), RelatedPosts.astro and CapturedPage.astro (archives).
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function shortDate(value: string | undefined | null): string {
  const s = String(value || '').trim();
  if (!s) return '';
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const mon = MONTHS[Number(iso[2]) - 1];
    return mon ? `${Number(iso[3])} ${mon} ${iso[1]}` : s;
  }
  const m = s.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const idx = MONTHS.findIndex((x) => x.toLowerCase() === m[1].toLowerCase().slice(0, 3));
    if (idx >= 0) return `${Number(m[2])} ${MONTHS[idx]} ${m[3]}`;
  }
  return s;
}

// Captured archive markup: <time datetime="2026-08-27T17:01:00+00:00">August 27, 2026</time>
// Header fragments carry whitespace / an inner <span class="meta-updated">updated</span>
// around the date text, so the whole <time> inner is searched (lazy, any markup).
export function shortCapturedDates(html: string): string {
  return String(html || '').replace(
    /(<time\b[^>]*datetime="(\d{4})-(\d{2})-(\d{2})[^"]*"[^>]*>)([\s\S]*?)(<\/time>)/g,
    (all, open: string, y: string, mo: string, d: string, inner: string, close: string) => {
      const mon = MONTHS[Number(mo) - 1];
      if (!mon) return all;
      const short = `${Number(d)} ${mon} ${y}`;
      const next = inner.replace(/[A-Z][a-z]+ \d{1,2}, \d{4}/, short);
      return `${open}${next}${close}`;
    },
  );
}
