# SR-0 — `/search/` design spec (header, search row, result rows, states, 4 widths)

Design seat: @designer. Spec only — no source file was edited for SR-0.
Measured 2026-12-27 21:26–21:58 GMT with Chromium (ms-playwright 1255) on a local
static server serving a copy of the built tree (`dist/`, base `/gwillchijioke-tech-astro/`),
viewport heights 844, deviceScaleFactor 1, widths **390 / 768 / 1024 / 1280**
(plus 360 / 320 for overflow).

> Note: the builder had already started SR-1 when this spec was written. Sections 1–8
> are the target numbers (they agree with the SR-1 brief almost everywhere). Section 9
> lists the measured deltas between this spec and the SR-1 build (21:22 and 21:39
> snapshots of `dist/`), and section 10 is the QA gate list.

---

## 1. Decisions

| # | Decision | Why |
| --- | --- | --- |
| 1 | **Results are rows, not cards.** The `/all-posts/` `.post-row` engine: 358×81 at 390. | One list grammar for every archive/result surface; 30 results drop from 4,394px of card grid to 2,694px of rows at 390 (page 5,439 → 3,820). Cards measured 358×122 @390, 352×276 @768, 307×276 @1024/1280. |
| 2 | **Header = the LP/hub hero grammar** (same as `/about/`, `/tools/`, `/resources/`, `/start-here/`, `/privacy-policy/`, `/404/`, `/contact/`): `.label label-green` kicker, H1 `clamp(28px,4vw,44px)`, mono count strip in a 22px slot. | Matches the seven newest native pages, 1:1. (The archive pages use the other hero variant: `.arch-kicker` 11.5/14 + `clamp(30px,4vw,44px)`; `/search/` joins the LP/hub family.) |
| 3 | **Search row: 48px field + 48px solid green `Search` button.** | SR-0 asks for "44/48px input, green button". The field is 48px like every other input on the site (contact 48, tools hub 48, header dropdown 48). The button is the page's single primary action, so it is `var(--green)` fill with `var(--on-green)` text — not an outline chip, which is the same grammar as the type chips two rows below it. |
| 4 | **Type chips** (SR-1 addition, accepted): `All · Posts · Tools · Pages`, 44px `.arch-chip`, `aria-pressed`, counts recomputed per query, client-side filter over the already-fetched matches. | Mixed post/tool/page results need a facet; no second index fetch; reuses the archive chip row. |
| 5 | **Types = glyph + meta word.** post → category glyph, meta `{Category} · {DD Mon YYYY}`; tool → `>_` glyph, meta `Tool`; page → `/` glyph, meta `Page`. | The glyph carries kind visually (post glyph = the same category set as archive rows; tool = the brand prompt; page = `/`), the meta word carries it in text. Tool/page titles drop the trailing ` - G-will Chijioke` before highlighting. |
| 6 | **States**: loading (`>_ searching…` + reserved list), results, empty (tile + 2 chips), error (tile + link), initial (6 newest posts, no chips). | See §4. |
| 7 | **No new requests; no new assets.** One `search-index.json` fetch per page load (82,034 B raw / 28,849 B gzip, 40 entries: 13 posts · 18 tools · 9 pages). | `index` must stay the only data source; the dropdown keeps its own renderer and its `gwill-si` sessionStorage cache. |
| 8 | **Header dropdown untouched.** `GwillSearchClient.card()` was only ever called by `search-page.js`; `search-dropdown.js` builds its own `.search-result-item` rows (badge 24px, `.sr-title`, 2-line clamp). | Replacing the `/search/` renderer has zero dropdown blast radius. Verified live: dropdown still returns rows with a 24px green badge after SR-1. |
| 9 | **The per-card `Read post →` CTA is retired on this page** (one row = one link, `›` as the affordance, as in `/all-posts/`). `Read post` is unchanged everywhere else it appears. | A whole-row link with a CTA inside cannot nest anchors; the row engine has no CTA. `results found` is kept in the count line (§4). |
| 10 | **No excerpt in rows.** | The 81px row has room for title + meta only; the index excerpt stays in the data for the dropdown's snippet. Match reason is shown by `<mark>` in the title. |

---

## 2. Header stack — target numbers (390 / 768 / 1024 / 1280)

Reference measurements used for parity: `/category/web-dev/` (rows, hero variant),
`/all-posts/` (rows), `/privacy-policy/` `/about/` `/tools/` `/resources/` `/start-here/`
`/contact/` `/404.html` (LP/hub hero).

| Element | Spec | 390 | 768 | 1024 | 1280 |
| --- | --- | --- | --- | --- | --- |
| wrap content | `.wrap` | 358 (x16) | 720 (x24) | 960 (x32) | 1116 (x82) |
| breadcrumb | 44px row, mb 16, unchanged | y81 h44 | y81 h44 | y81 h44 | y81 h44 |
| kicker `>_ /search` | `.label.label-green` 12/700 mono, lh 1.2, ls .08em, uppercase → 22px box | y141 h22 | y148 h22 | y148 h22 | y148 h22 |
| H1 | `clamp(28px,4vw,44px)` 800, lh 1.1, ls -.03em, margin 16px 0 | 28px, y179 h31 | 30.72px, y186 h34 | 40.96px, y186 h45 | 44px, y186 h48 |
| count line | 11.5 mono, single line, 22px slot (h fixed), `>_` green `aria-hidden`, margin-top 12 | y225 h22 | y235 h22 | y247 h22 | y250 h22 |
| form | flex, gap 8, max-width 640, margin-top 20, h 48 | y267 x16 w358 | y277 x24 w640 | y289 x32 w640 | y292 x82 w640 |
| input | 48px, radius 10, border `rgba(240,237,230,.10)`, bg `rgba(255,255,255,.03)`, `>_` prompt left 13 (36px pad-left), 16px ≤767 / 15px ≥768, mono | 266×48 | 548×48 | 548×48 | 548×48 |
| button `Search` | **48px**, radius 10, bg `var(--green)`, color `var(--on-green)` (#08160f, 13.88:1), 13/700 mono, padding 0 16, width 84 | 84×48 (x290) | 84×48 (x580) | 84×48 (x588) | 84×48 (x638) |
| chips | `.arch-chips` 44 tall, `.arch-chip` 44 pill 22, 12.5/600, gap 6, 16 below form | y347 w358 (fits, sw=cw=358) | y357 w720 | y369 w960 | y372 w1116 |
| list | `.arch-rows` + row gap, 16 below chips | y407 x16 w358 | y417 x24 w720 | y429 x32 w960 | y432 x160 w960 |

Notes
- `#search-page-input:not(:focus) { border-color: rgba(240,237,230,.10) !important }` is required: `premium-borders.css` pins input borders with `!important` (WCAG 1.4.11). Focus keeps the green boundary + `rgba(0,255,145,.05)` wash.
- **Stylesheet order**: the built page links `/css/search-page.css` **before** the Astro bundle `_astro/Base.*.css`. Equal-specificity rules in `search-page.css` lose to `ta3.css`/`theme.css` (measured: `.search-rows{gap:8}` lost to `.arch-rows{gap:10}`). Use a higher-specificity selector (`.arch-rows.search-rows`, `#search-page-input:not(:focus)`) or put shared rules in `ta3.css`.
- `H1` has no clamp; long queries wrap (2 lines @390 = 62px more) and must be set **before first paint** (see §6).

### Row anatomy (the `.post-row` engine, same markup as `archive.ts`)

| Part | Values |
| --- | --- |
| row | `a.post-row`, whole row is the link, min-height 81, padding 12, radius 14, `linear-gradient(160deg,rgba(255,255,255,.045),rgba(255,255,255,.012))`, `box-shadow: inset 0 0 0 1px rgba(240,237,230,.09)`, gap **10** (archive parity) |
| 390 / 768 / 1024 / 1280 | **358×81** x16 · **720×81** x24 · **960×81** x32 · **960×81** x160 (960 cap centred at ≥1024, rides `.arch-rows`) |
| lead | 56×56 slot (x28/36/44/172), inline-flex centred; glyph tile 36×36 (radius 10, border `rgba(0,255,145,.18)`, bg `rgba(0,255,145,.08)`, 18px SVG 1.5 stroke) or `>_` / `/` text glyph 14/700 mono in the same box |
| main | flex 1, min-width 0, gap 4 |
| title | 13.5/600, lh 1.3, 2-line clamp, `overflow-wrap: break-word`; `<mark>` = same as the dropdown's `.sr-title mark` (bg `rgba(0,255,145,.22)`, green text, radius 2, padding 0 1) |
| meta | 11.5 `var(--dim)` (archive value; #7586a0 on tile #171717 = **4.84:1**), nowrap, ellipsis; post `Software · 1 Jun 2025` (short date `DD Mon YYYY` from the ISO `date`), tool `Tool`, page `Page` |
| chevron | `›` 17px `var(--dim)`; hover row = inset green .35 ring + green chev (hover only, `@media (hover:hover)`) |
| focus | `outline: 2px solid var(--green); outline-offset: 2px` |

- Titles for `type !== 'post'` drop the trailing `\s*-\s*G-will Chijioke\s*$` **before** highlight.
  Recommended addition: for `type === 'tool'` also cut at the first ` - ` — every tool title in
  the index is `Name - subtitle - G-will Chijioke` and the hub's `tools-groups.ts` names are exactly
  that prefix (`Debug Log Analyzer`, `APK Size Analyzer`, `.htaccess / Nginx Config Explainer`).
  Pages keep the whole title minus the suffix (`Free Online Tools: Image, QR, JSON & More`).
- No badge, no `Read post →`, no `.reveal` (v0.9.104).

### Type chips row

`All 30 · Posts 9 · Tools 14 · Pages 7` (`?s=word`), 44px, radius 22, 12.5/600, border
`rgba(240,237,230,.10)`, bg `rgba(255,255,255,.02)`, count 10.5 mono 700 opacity .7.
Active `aria-pressed="true"`: green border/bg/text (archive `.is-active` is `.45`/`.10`; the
built .22/.06 is a quieter active — acceptable next to a solid green submit). Zero-count chips
disabled (opacity .45). Hidden when 0 matches or no query.
Widths measured: chip 66 / 80 / 83 / 83 = **347px** → fits 358 @390 (sw=cw=358);
at 360 (328) and 320 (288) it scrolls inside `.arch-chips` with the 28px fade mask. No wrap.

---

## 3. Full-page ladder (`?s=word`, 30 results)

| Width | wrap | rows | row | gap | list top | list height | docH (old build) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 390 | 358 | 30 | 358×81 | 10 | 407 | 2,694 (incl. 32 pb) | **3,820** (was 5,439) |
| 768 | 720 | 30 | 720×81 | 10 | 417 | 2,694 | **3,748** (was 5,259) |
| 1024 | 960 | 30 | 960×81 | 10 | 429 | 2,694 | **3,665** (was 3,923) |
| 1280 | 1116 (rows 960 x160) | 30 | 960×81 | 10 | 432 | 2,694 | **3,669** (was 3,926) |

Overflow: `scrollWidth == clientWidth` at 390 / 360 / 320 / 768 / 1024 / 1280 (measured, old and new builds).

---

## 4. States

### 4.1 Results (`?s=q`, N ≥ 1)
- H1 `Results for “q”` (curly quotes, existing string).
- Count strip: `>_ 30 results found` · singular `>_ 1 result found` (keeps the SR-0 label `results found`; the SR-1 build currently prints `>_ 30 results for “word”` — see §9.3).
- Chips visible with per-query counts; active = All.
- Rows = `smartMatch` order, title/body highlight from the same engine as the dropdown (`<mark>` in title).
- sr-only `#search-page-status` announces `N results found.`

### 4.2 Loading (first paint of a deep link, index not yet resolved)
- Strip in the same 22px slot: `>_ searching…` (`>_` green, `aria-hidden`).
- List container is empty and reserves the fold: `#search-page-results:empty { min-height: 100vh }`
  (100svh + 100vh fallback) so the footer starts below the fold — results landing shifts nothing.
- No skeleton cards, no spinner blocks; the strip is the only loading signal.

### 4.3 Empty (query, 0 matches; e.g. `?s=selinux`)
- Strip `>_ 0 results found`; chips hidden.
- Tile inside the list, **row-tile surface** (radius 14, inset hairline `rgba(240,237,230,.09)`, tile gradient, padding 14; not the old `--surface` + white .16 box):
  - measured today: 358×152 @390 (x16 y347) · 720×125 @768 (x24 y357) · 960×125 @1024 (x32 y369) · 960×125 @1280 (x160 y432).
  - copy: `No matches for “q”. Try a shorter word, or browse the archive.` (existing strings) + two 44px `.arch-chip` links: `All posts ›` → `/all-posts/`, `Tools ›` → `/tools/`.
  - line 1 `No matches for “q”.` 14/600 `var(--text)`; line 2 13.5/1.5 `var(--mid)`.
  - **link check**: both hrefs must be `/gwillchijioke-tech-astro/all-posts/` and `/tools/` (the 21:22 build pointed them at `/search/all-posts/` and `/search/tools/` → 404; fixed at 21:39).

### 4.4 Error (index fetch fails)
- Strip `>_ search unavailable`; tile `Search is temporarily unavailable. Browse all posts instead.` with the link to `/all-posts/`; status `Search unavailable.`; 0 page errors (probed by aborting `search-index.json`).

### 4.5 Initial (no query)
- H1 `Search`; strip hidden; sub-line `Search every post, tool and page on the site.` in the same 22px slot (15.5 `var(--mid)`, single line ellipsis) so the form never moves between states.
- No chips. 6 newest posts (`all.filter(type==='post').slice(0,6)`, index is date-desc then title-asc) as rows from y347 @390 (list 558).
- Input focused on load with `preventScroll` (phone: only safe once the field is ≥16px, §5).
- Optional (recommended if the rows should not read as results): a 44px band head above the 6 rows — `>_ recent posts` left + `All posts ›` (44px) right, the home latest-rail grammar (`home-latest__head`). The sub-line is today's only label.

---

## 5. Phone / iOS specifics

- **Input text 16px at ≤767** (iOS zooms the page when a <16px input takes focus — and the initial state autofocuses the field). 15px at ≥768. The build is 15px at every width today.
- `type="text"` + `inputmode="search"` + `enterkeyhint="search"` + `autocomplete="off"` + `spellcheck="false"` (iOS native search-field inflation law; the build only carries autocomplete/autocapitalize/spellcheck).
- **Placeholder is clipped at every phone width**: `Search the site, tools and pages…` measures **297px** at 15px mono vs 216px available @390 (186 @360, 146 @320) → renders `>_ Search the site, tools a…`. Recommend `Search the site…` (16 chars, 144px, equals the sr-only label) or add `text-overflow: ellipsis`; researcher/manager call since it is copy.
- Tap targets: chip 44, submit 48, input 48, row 81, empty chips 44, band-head links 44.
- Fixed bottom tab bar overlaps the last visible row at 844 — site-wide behaviour, page bottom padding already covers it.

---

## 6. CLS budget (target 0 at all four widths, all states)

Measured on the 21:39 build (snapshot, ws interception of external hosts):

| State | 390 | 768 | 1024 | 1280 |
| --- | --- | --- | --- | --- |
| `?s=word` | 0 | 0 | 0 | 0 |
| `/search/` initial | 0 | 0 | 0 | 0 |
| `?s=selinux` empty | 0.0018 | 0 | 0 | 0 |
| `?s=5g` (1 row) | 0.0018 | 0.0016 | 0.0009 | — |
| long query (H1 wraps) | **0.0286** | **0.014** | **0.017** | **0.0151** |

- The `:empty { min-height: 100vh }` reserve turned the footer shift (`wrap ft-grid`, 0.0036 in the 21:22 build) into 0 for word/initial. The residual ≤0.0018 on 1-row/empty pages is the footer coming back into view when the short list replaces the reserve — keep a viewport-fill min-height on the list container in every state (`min-height: calc(100vh - 347px)`, `100svh` variant) if strict 0 is required for those too.
- **Long query stays non-zero until the H1 is set before first paint.** The heading text is written by `render()` at window load (`Results for “…”`), so a 2–3-line H1 pushes the whole stack down after paint. Fix: emit a tiny inline snippet right after the H1 (same mechanism as `frameGuard` in `Base.astro`: the string is hashed into `scriptHashes` and added to `scriptHashes`), which reads `?s=` and sets `#search-page-heading` (`Results for “q”` / `Search`) and the strip (`>_ searching…`) synchronously. No new request, no new hash plumbing beyond one array entry.
- Do not give rows any `.reveal`/opacity animation (v0.9.104 regression class).

---

## 7. Copy ledger (for @researcher / Manager)

**Kept, unchanged**: `Search` · `Results for “…”` · `results found` / `result found` · `Search the site, tools and pages…` (placeholder) · `Search` (button) · `Search every post, tool and page on the site.` · `No matches for “…”. Try a shorter word, or browse the archive.` · `All posts ›` · `Tools ›` · `Search is temporarily unavailable. Browse all posts instead.` · `Search results` (sr-only H2) · `N results found.` (live region).

**Retired on this page**: `Read post →` (card CTA — rows have none), `Find a post, tool or page.` (static count placeholder), `Search the site, tools and pages…` clipped rendering (see §5).

**Added**: `>_ searching…` (loading strip) · `>_ search unavailable` (error strip) · chip labels `All` `Posts` `Tools` `Pages` + counts · `>_ N results found` strip form.

**Open copy call**: SR-0's brief says keep `results found`; the SR-1 brief specifies `>_ 30 results for “word”`. The echo repeats the H1's query twice in one viewport. Recommendation: `>_ 30 results found` (and `>_ 0 results found` in the empty state).

---

## 8. Weight / requests

| Item | Measured |
| --- | --- |
| `search-index.json` | 82,034 B raw · **28,849 B gzip** (not 82 KB gz) · 40 entries = 13 post · 18 tool · 9 page |
| index requests per `/search/` load | **1** (constant, `?s=word` / `5g` / `selinux` / no query) |
| total requests per load | 16–17 (no new asset, no new host) |
| keystroke fetches | 0 (matching is in memory; chips filter the same array) |
| dropdown regression | `/search/` page + header dropdown both live: dropdown returns `.search-result-item` rows with 24px green badge |

---

## 9. Deltas: this spec vs the SR-1 build (measured)

Snapshots: **21:22** (`dist/search/index.html` md5 `117f3cac…`, `dist/js/search-page.js` md5 `b629519f…`) and **21:39** (`dist/js/search-page.js` md5 `24afe80b…`, `dist/css/search-page.css` md5 `f64dae88…`).

| # | Item | Build | Spec | Severity |
| --- | --- | --- | --- | --- |
| 9.1 | Empty/error links | 21:22: `/search/all-posts/`, `/search/tools/` (404, `root` = `data-gwill-search-home`). **Fixed 21:39**: `root = indexUrl.replace(/[^/]*$/, '')` → `/gwillchijioke-tech-astro/all-posts/`, `/tools/` | must be `/all-posts/`, `/tools/` | fixed — re-verify 200 |
| 9.2 | Submit button | outline chip 84×44, y+2 vs the 48 field; same outline grammar as the type chips directly below | solid green 84×48 flush with the field (`var(--green)` / `var(--on-green)` / radius 10) | **design — primary action reads secondary** |
| 9.3 | Count strip | `>_ 30 results for “word”` (echo of H1) | `>_ 30 results found`; `>_ 1 result found`; `>_ 0 results found` | copy call (SR-0 says keep `results found`) |
| 9.4 | Row gap | 8 (`21:39`) vs archive engine 10 | 10, or apply 8 to archives too | 2px drift in one component |
| 9.5 | Meta type | 11px mono | 11.5 body `--dim` (same as `.post-row__meta` on archives) | minor parity |
| 9.6 | Empty tile | bg `#111318`, border `rgba(255,255,255,.16)`, radius 12, padding 20, 16/27.2 | row tile: radius 14, inset `rgba(240,237,230,.09)`, tile gradient, padding 14, 14/600 + 13.5/1.5 | **reads as the old wireframe box** |
| 9.7 | CLS | word/initial 0; empty/5g ≤0.0018; **long query 0.015–0.029** | 0 everywhere | gate (§6) |
| 9.8 | Placeholder | clipped at 390/360/320 (297px vs 216/186/146) | shorten or ellipsis | phone polish |
| 9.9 | Input font on phone | 15px with autofocus on initial load | 16px at ≤767 (iOS zoom) | phone gate |
| 9.10 | Tool titles | brand suffix stripped, subtitle kept (`WordPress Debug Log Analyzer - Read Error Logs Instantly`) | cut tool titles at the first ` - ` (hub names) | nit |
| 9.11 | Highlight `<mark>` | theme generic `mark` (.14, inherit text) | dropdown `.sr-title mark` (.22 + green text) so the same term looks the same in both surfaces | nit |
| 9.12 | Initial state label | 6 rows unlabelled (sub-line above) | optional 44px `>_ recent posts` head + `All posts ›` | optional |
| 9.13 | Active chip | `aria-pressed` .22/.06 vs archive `.is-active` .45/.10 | keep (quieter beside a solid green submit) or raise to archive values | nit |

---

## 10. QA gate list

1. 390/768/1024/1280 `?s=word`: rows **358×81 / 720×81 / 960×81 / 960×81** (x16 / x24 / x32 / x160), 30 rows, lead 56×56 at x28/36/44/172, title 13.5 clamp 2, no `Chijioke` suffix in any title, meta `Software · 1 Jun 2025` / `Tool` / `Page`.
2. `?s=5g` → 1 row, strip `>_ 1 result found`. `?s=selinux` → 0 rows, strip `>_ 0 results found`, tile, chips `All posts ›` `/all-posts/` and `Tools ›` `/tools/` both 200.
3. `/search/` → H1 `Search`, strip hidden, sub-line in the same 22px slot, 6 rows, input focused (`preventScroll`), chips hidden.
4. Chips: `All 30 · Posts 9 · Tools 14 · Pages 7`; clicking Tools → 14 rows, `aria-pressed=true` moves; Posts 9; Pages 7; All back to 30; zero-count chips disabled.
5. Header numbers: kicker 12px box 22 at y141/148; H1 28 / 30.72 / 40.96 / 44 at y179/186; strip y225/235/247/250 h22; form y267/277/289/292; input 48; button 48; chips y347/357/369/372; list y407/417/429/432.
6. 0 horizontal overflow at 390/360/320/768/1024/1280.
7. CLS 0 at 390/768/1024/1280 for `?s=word`, `?s=5g`, `?s=selinux`, `/search/`, and a long query.
8. Exactly 1 `search-index.json` request per load; no new asset requests; no keystroke fetch.
9. `opacity: 1` and 0 `.reveal` on rows; 0 console/page errors; sr-only live region announces `N results found.`; heading order H1 → sr-only H2 → (rows are not headings).
10. Header dropdown still opens and returns rows with a 24px green badge on `/search/`.

---

## 11. Untested surfaces (honest list)

- No real iOS Safari device/screenshot: the 15px→16px zoom argument is from the site's own recorded iOS input law, not from a device capture taken for this page.
- Chromium 1255 (Linux, arm64) only — no Firefox/Safari/WebKit render pass; no `(pointer: coarse)` touch-context measurement for this page.
- Hover/focus pseudo-states were not screenshot-proven (headless Chromium cannot drive `:hover`); they are the archive engine's rules reused unchanged.
- The error state was probed by aborting the index request once at 390 (tile + strip verified); not at the other three widths.
- 21:39 build numbers were measured on a copied snapshot while the builder's working tree was still moving; re-measure after the builder's final build.
