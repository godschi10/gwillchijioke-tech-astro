// HOME leg H4 — category glyph tiles. Same 24x24 / 1.5-stroke / round-cap
// icon language as the /tools hub icon set (src/pages/tools/index.astro);
// `braces` and `code` are the hub's own paths, the category glyphs are drawn
// in the same grammar.
const GLYPHS: Record<string, string> = {
  braces: '<path d="M9 4C7 4 7 6 7 8s-.5 3-2 4c1.5 1 2 2 2 4s0 4 2 4M15 4c2 0 2 2 2 4s.5 3 2 4c-1.5 1-2 2-2 4s0 4-2 4"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9l2.5 2.5L7 14M12.5 14H17"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  blocks: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  spark: '<path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7z"/>',
  code: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 10l-2 2 2 2M16 10l2 2-2 2M13 9l-2 6"/>',
};

// web-dev -> braces, software -> terminal, android -> phone,
// gutenberg -> blocks, ai -> spark. Unknown categories get the hub's `code`.
const CAT_KEY: Record<string, string> = {
  'web-dev': 'braces',
  webdev: 'braces',
  software: 'terminal',
  android: 'phone',
  gutenberg: 'blocks',
  ai: 'spark',
};

export function catGlyphKey(cat: string): string {
  const normalized = String(cat || '').trim().toLowerCase().replace(/\s+/g, '-');
  if (CAT_KEY[normalized]) return CAT_KEY[normalized];
  return GLYPHS[normalized] ? normalized : 'code';
}

export function catGlyphSvg(cat: string, size = 18): string {
  const key = catGlyphKey(cat);
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${GLYPHS[key]}</svg>`;
}
