## 0.9.118

- Five new tools (King's picks): Base64 Encoder & Decoder, SHA-256 Hash Checker (SHA-256/SHA-1/SHA-512, no MD5), Favicon & App Icon Generator (6-tile grid, favicon-pack.zip 8 entries), OG Image Generator (canvas 1200×630 → og-card.png, text only), Contrast Checker (WCAG 2.2, three verdict chips, nearest AA-safe/AAA). Pages 88 → 93, /tools/ 18 → 23, search index 40 → 45. Tool CSS `?v=` versioned too.

## 0.9.117

- Author profile image switched to the real Gravatar: hash `6f6a6d0e…` (no Gravatar account → robohash fallback) replaced with the md5 of the author's Gravatar email (`073cce2c…`) across post entry meta, author box, AuthorCard, about page and author pages (51 files, 99 occurrences; comments already use the same hash).

## 0.9.116

- Privacy §05 now discloses the hash→Gravatar step: `Avatars come from Gravatar: when you comment with an email address, a hash of it — not the address — is sent to Gravatar to load your avatar.` Author avatars use the configured author email's gravatar hash (md5) for all `is_author` comments.

## 0.9.115

- MD-9 client: inline reply draft survives re-render (replyDraft node re-appended + focus restored); PER_PAGE 100 on the list; pending-parent reply line `Replied to #<id> — visible once the comment is approved.` (approved parents keep `…now live.`).

## 0.9.114

- `?v=<build>` on every local `/js/*` script (asset() helper + build-time stamping of `__BUILD_ID__` into dist HTML and sw.js VERSION) — the service worker's cache-first asset branch keys on the full URL, so a new token is a cache miss and the first load after a deploy fetches the fresh script; the stale-cached-client window (old comments.js against a new server → "guest token invalid") is closed for all 19 script tags in 6 templates.
- Validation copy mapped in comments.js: parent not found → `That comment is no longer there.`, unknown post → `Comments aren't open on this page.`, valid email required → `Enter a valid email address.`, content required → `Write a comment first.`, that name is reserved → `That name is reserved.`, author required → `Add your name.`, too long → `That comment is too long — 2,000 characters max.`

## 0.9.113

- Reaction bar busy state: `.comment-reactions` carries `aria-busy="true"` while a reaction toggle is in flight and clears it at settle (previously only the comment list had aria-busy).

## 0.9.112

- MD-5 client: guest identity manager (`createGuestManager` single-flight, shape-check, adopt echo), adopt `X-Vibe-Guest` echo on list/reactions/reaction/post responses (one retry on 401), clear the reaction mirror on adoption, per-bar in-flight tap lock, inline reaction 429 line, friendly 401 line `Couldn't verify this browser — reload the page and try again.` (never `guest token invalid`).

## 0.9.111

- Guest ownership on submit: both the main form and inline-reply `POST /api/comment` now send `X-Vibe-Guest` (before, the server minted a fresh guest per submit so a guest never owned their own comment and never saw Edit/Delete). Paired with the server's `is_edited` list field, the owned flow works end to end (chips only when `owns`, editor, `(edited)` marker, delete confirm).

## 0.9.110

- P2 guest edit/delete UI: `Edit` / `Delete` 44px chips on comments the guest owns (`owns` from the list, `X-Vibe-Guest` + `_fields=…,is_edited,owns`), inline editor (textarea 3 rows, `Save`/`Cancel` 44), Delete confirm `Delete this comment permanently?` + `Delete`/`Cancel`, `(edited)` marker after the date, strings from the API (`Comment updated.` / `Comment deleted.`); reload after action.

## 0.9.109

- v2 client merge + API rename: comments.js/comments-utils.js now call `/api/comments`, `/api/guest`, `/api/reactions`, `/api/comment`, `/api/reaction` (no `/wp-json` paths left). Per-comment reactions fixed by construction: `commentMarkup(comment, depth, ctx)` slices each node's own counts/mine (replies no longer inherit the root's); reaction mirror in localStorage; `X-Vibe-Guest` header for the reactions GET; `ts` time-trap stamp; UTC date parse; search dedupe + full-thread; inline-reply refresh; AUTHOR pill (22px) with `is_author`; Edit/Delete chips + `(edited)`; CSS + tests (node --test).

## 0.9.108

- Reaction counts still not shown on load: the `/wp-json/gwill/v1/reactions` GET returns `{counts, mine}` without a `success` key, and `loadReactions()` only applied the payload `if (data.success)` — so `state.counts` was never populated until a reaction POST. Now applies whenever `data.counts` is present.

## 0.9.107

- Comment reactions rendered nothing: `comments.js` passed the whole `state.counts` / `state.mine` maps (keyed by comment id) into `GwillCommentsUtils.commentMarkup`, which expects the per-comment `{kind: count}` object and the `mine` kind string — so every reaction bar read `counts[def.kind]` as undefined and always showed 0/empty (the POST itself worked: 200, counts returned, then the re-render still showed nothing). Both helpers now pass `state.counts[id] || {}` and `state.mine[id] || ''`.

## 0.9.106

- P4 analytics live: Umami script tag (id c279254a…, `data-domains="godschi10.github.io"`) on the 57 real pages; CSP `script-src`/`connect-src` add `https://stats.gwillchijioke.qzz.io` (inline hashes unchanged 57/57); cookie dialog sentence → "No cookies. A self-hosted, cookieless counter (Umami) records page views — no personal data."; privacy gains the Analytics section (page path/referrer/browser/OS/device/country, no cookies, 90 days, own server); `no analytics` 0.

## 0.9.105

- SR-1 — `/search/` upgraded to the row-engine grammar: mono strip `>_ 30 results for “word”` (singular `1 result`, `searching…`, `0 results`), 48px search input + 44px Search button, results as `/all-posts/` `.post-row` rows 358/720/950/960×81 with 56×56 glyph lead (category glyph / `>_` tool / `/` page), title suffix ` - G-will Chijioke` stripped, meta `Web Dev · 27 Jul 2026` / `Tool` / `Page`, type chips All/Posts/Tools/Pages (aria-pressed, client-side filter, no refetch), empty + no-query states. docH 5,439 → 3,820 @390; 1 index fetch; no `reveal`.

## 0.9.104

- Search results rendered blank: the search card template carried `class="card reveal"` — `.reveal` starts at `opacity:0` and is revealed by premium.js's IntersectionObserver, which runs at load before the client-rendered results exist, so the 30 cards stayed invisible. Removed `reveal` from the search-client card template (both the results page and the dropdown share it); results now render immediately.

## 0.9.103

- P3 follow-up: the deploy workflows set `PUBLIC_COMMENTS_ORIGIN` explicitly (old WP host) and overrode the code default — fallback updated to `https://comments.gwillchijioke.qzz.io` in `deploy.yml` + `deploy-cloudflare.yml` (CMS_ORIGIN untouched) so CI builds carry the self-hosted comments origin.

## 0.9.102

- P3 comments cutover — comment client now points at the self-hosted API `comments.gwillchijioke.qzz.io` (`COMMENTS_ORIGIN` + optimize-build/post-build defaults + site-env synced; 13 pages `data-api-origin`); CSP `connect-src`/`form-action` gain the host (legacy qzz.io kept for the read-only week); comment strings: 429 line, pending fallbacks, load-error block `Could not load comments.` / `Or post your comment anyway.` / `Try again`; `.comments-retry` 34 → 44px. Privacy §03/§05/§06 updated to the self-hosted API wording (hashed email/IP; new host).

## 0.9.101

- Security audit tidy: CSP `img-src` origin dedupe (`CMS_ORIGIN`/`COMMENTS_ORIGIN` share the default host — `new Set` in Base.astro, one qzz.io per page); last two repo-side `/home/` strings redacted (the CHANGELOG note now says "absolute home-directory path literals"; the held gutenberg record's captured comment excerpt uses `<local-path>/…`). 88/88 CSP, 57/57 hashes, build 88 pages.

## 0.9.100

- Security audit (neutral prompt, tech site) — fixes: CSP `script-src` dropped the unused `https://platform.twitter.com` allowance (no published page loads X widgets; the only X embed lived in the unpublished Gutenberg showcase); CSP meta added to the 30 redirect stubs and `offline.html` (`default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'`) so all 88 pages carry a policy (was 57). Re-hashed: 57 inline scripts, 0 unmatched. Recorded (no code fix possible/needed): build-tool npm advisories (astro→svgo, wrangler→miniflare; breaking-downgrade only, no runtime exposure), GitHub Pages header ceiling (meta CSP + meta referrer + `_headers` for Cloudflare/Netlify), comment guest token in localStorage (anonymous, no privilege), 163 history commits with the old Gmail (rewrite = King's call).

## 0.9.99

- Security audit report-1 pass on this repo: internal machine paths redacted from all tracked files (26 files: 7 Python generators, 18 audit scripts, CHANGELOG) — absolute home-directory path literals replaced with `os.path.expanduser("~")` / `process.env.HOME` so the scripts stay portable; repo commit email → GitHub noreply; `.gitignore` hardened with `*.pem`, `*.key`, `id_rsa*`, `.DS_Store`.
- Verified in the same pass: CSP meta on all 57 real pages with 57/57 inline-script hashes matching on a fresh build; no untrusted feed/href path (comments escaped, search index local); no `allowScripts`; secrets scan 0.

## 0.9.98

- Article byline dates normalised to the short form across all 13: `shortCapturedDates()` is now whitespace-tolerant and runs on every fragment (header included) — `27 Jul 2026`, `UPDATED 11 Aug 2026` instead of the captured `July 27, 2026`; cards/rails unchanged; 0 long-form dates in dist.

## 0.9.97

- A+2 — the 12 short notes are merged as full articles: fragments.body ← the drafted HTML (571–756 words, 4–5 H2s, /contact/ CTA each), descriptions updated (127–147), read-times set (3 min ×11, redis 4 min), home.json band reads/excerpts synced. TOC present on 12/12; `1 min read` gone from dist.

## 0.9.96

- A+1 (King's A+ call) — the 28 held posts unpublished (24 template + 3 placeholders + Gutenberg showcase): 13 posts remain (Web Dev 8 · Android 2 · Software 3) · 3 categories · 18 tools. Filter in routes.ts/posts()/taxonomies/pagination + held-aware search index & feeds; 28 held URLs → 200 redirect stubs to /all-posts/ (noindex, follow); removed archives (gutenberg, ai, android-tutorials, page-2s) gone; all-posts/author 9+4 (2 pages); single-page archives print no pager; related block needs ≥2 cards; /category/ 3 tiles 3-up from 768 (no wide tile); home re-curated to 3 bands (3/3/2) + single Cloudflare hero; counts 13/3/18 everywhere; build 88 pages.

## 0.9.95

- HD-5 header spacing — CTA moved inside `.header-actions`; ≥1024 `.header-row` is a three-zone grid (`auto 1fr auto`, column-gap 24) with the nav centred (`justify-self:center`, margins zeroed): logo→nav equals nav→CTA at every width (51/51 @1024, 72/72 @1066, 134/134 @1280), CTA→search 10, nav 542, header 64.
- FO-2 footer spacing — brand column 280 + 40 gap to the columns; `.ft-cols` even `repeat(4,1fr)` with 24 gaps (no more space-between); chips margin-top 28, bottom bar padding-top 20; phone rhythm 12/16/20/20 with padding-bottom 76; 768 cols gap 24 margin-top 20. Footer 519 @≥1024, 613 @768, 639 @390.

## 0.9.94

- King: the green line under the sticky header when scrolling is gone — removed `.site-header.is-scrolled` `box-shadow: 0 1px 0 rgba(0,255,145,.14)` (theme.css); the scrolled state keeps its darker bg + blur + grey hairline only.

## 0.9.93

- FOOTER FO-1 polish — desktop chip row: `.ft-socials` moved out of the brand column to its own grid child; at ≥1024 the grid areas `"brand cols" / "socials socials"` put the 5 chips on one full-width row below the columns (was 2 rows in the 269 column). Footer 463 at ≥1024 (≤500); 768 unchanged (597, one row in flow); 390 unchanged (591, 3+2, accordion closed).

## 0.9.92

- FOOTER FO-1 — native `Footer.astro` in `.ft-*` (captured `footer.html` + `gen-footer.py` retired): brand block (logo, tagline, mono `>_ 41 posts · 6 categories · since 2025` from siteStats, 5 text chips GitHub/X/Pinterest/YouTube/Threads, 0 SVG), one heading grammar `>_ EXPLORE …` (mono 10.5/700 green), dual render from one GROUPS const — 4 columns with the 4 H2s at ≥768 (168 @768, 154 @1024, 180 @1280; no orphan), 4 closed `<details>` accordions at ≤767 (summaries 44, rows 44); bottom bar © + `>_ back to top ↑` (ft-top js-to-top data-to-top, 44) with the credit and Back-to-home dropped → 20 visible anchors; border-top .09. Footer 1,070 → 591 @390, 838 → 597 @768, 399 @desktop; footer HTML −1.5 KB gz.

## 0.9.91

- Author AU-1 nit: `.au-role` gets `text-wrap: balance` — the role line wraps as two balanced lines on phone instead of leaving `LAGOS` as an orphan.

## 0.9.90

- AUTHOR AU-1 — `/author/gwill/` (all 5 pages via `authorHero()`): native `.au-hero` (old captured hero gone): kicker → identity row (72/88 avatar s=180 no srcset + green dot, H1, mono role line `>_ web developer & android tester · lagos`) → trimmed bio → 3 text chips (GitHub/X/LinkedIn, 44px) → one mono stats line (`>_ 41 posts · 6 categories · writing since 2025`, from siteStats(), 22px) → label → rows. First post row at y451 @390 (was 834), hero 253 (was 704); page −2.9 KB raw / −1.06 KB gz; avatar −6.2 KB (s=180); `aria-hidden` prompts.

## 0.9.89

- Search close no longer jerks the page: `closeOnly()` (X and Escape) and the open/clear focus calls now use `focus({ preventScroll: true })` — the sticky-header toggle focus was letting the browser scroll the page up (3000 -> 2550 at 1280, 3000 -> 2582 at 390); closing now leaves scrollY untouched.

## 0.9.88

- HEADER HD-4 — search polish (CSS only): result titles 2-line clamp (`.sr-title` no longer nowrap/ellipsis — the Redis Sentinel title reads whole, row grows ~122); clear = plain dim glyph inside the field; search close at ≥768 speaks the drawer's `ESC ✕` language (::before `esc`, width auto) while ≤767 stays a 44×44 ✕ tile. Closes the header programme (HD-1 → HD-4).

## 0.9.87

- HEADER HD-3 — search dropdown in the brand grammar: panel 520 wide right-aligned to the header content edge (`top: header-h + 8` = 72) at ≥768, phone sheet x12 w366 top 65; 48px input with green `>_` prompt, 44×44 close, 11.5 mono helper, radius 14 hairline panel `#0f1013` + shadow; result badges now the green brand badge (24 / 10.5 / r6) instead of the old purple/teal palette, `aria-selected` green; drawer close at ≤767 becomes a 44×44 ✕ (`ESC ✖` kept 768–1023). Index still lazy (0 bytes at load).

## 0.9.86

- HEADER HD-2 — phone hamburger: `.site-header .hamburger` re-enabled `display:flex` (44×44, right of search) at ≤767 — header = logo · search · hamburger (57); tab bar 4 → 3 items (Home · Categories · Tools; the Menu tab goes — the hamburger opens the same `#mob-nav` drawer); drawer Esc/close now returns focus to the visible header toggle (was BODY).

## 0.9.85

- HEADER HD-1 — single-row header at ≥768: 64px bar (was 102 two-tier — `.header-row-2` gone), ≥1024 logo · 7-link nav (13/600, 44px tall, gap 20, active green + underline + aria-current) · `Start here ›` CTA (44px) · search; 768–1023 logo · search · hamburger with no links; breakpoints width-only (pointer special-cases overridden); active state fixed (base stripped in Header.astro, aria-current in NavList); `--header-h` var (56/64) drives chips-bar top (was 45px behind the header), TOC strip default, search top (64/72) and additive anchor offsets (scroll-padding var(--header-h) + scroll-margin 12 → landing 68/76).

## 0.9.84

- 404 H1 punctuation: `This page doesn't exist — or moved.` (em dash; the last ` - ` left on the page).

## 0.9.83

- DEVICE DV-5 (last device leg) — /404/ rebuilt as a native page on the hero grammar (fluid H1 28→44, intro 15.5/1.65, standard 358/710/950/1116 wrap ladder, 44px chips with the three `… posts` labels, noindex); /tools/json-formatter/ indent segmented control 37 → 44px; final 24-surface × 4-width sweep: 0 overflow, 0 console errors, CLS 0 everywhere except json-formatter 0.0627 @1024 (pre-existing tool-JS shift, under the 0.1 threshold).

## 0.9.82

- DEVICE DV-4 — tag (12 pages) and author (5 pages) archives moved onto the CP-3 row engine (last old card grid gone): tag pages kicker `>_ /tag/<slug>`, H1 tag name, strip `>_ N posts tagged <Name>` (totals 10/11/11/15/10/15), 358×81 rows, pager, no chips; author archive rebuilt over all 41 posts (9+9+9+9+5) — restores the 4 missing survivor posts — with the stat row kept and the intro capped 680; rows cap 960 at ≥1024.

## 0.9.81

- DEVICE DV-2 fix (tablet 768): hero split 55/45 → 52/48 (768 cover 374 / text 326; 1024 494 / 436; 1280 580 / 516), hero H2 clamp 4 at ≥768 so the title no longer clips at 768 (was 106 vs 79 — needed 4 lines), HERO_SIZES → `(max-width: 420px) 358px, (max-width: 767px) 100vw, (max-width: 1023px) 374px, (max-width: 1200px) 494px, 600px` — DPR2 picks 768w / 1024w / full, 1 request.

## 0.9.80

- DEVICE DV-3 — desktop (≥1024) grids + tablet stats: /tools/ media 3-up (QR, Password, APK as column tiles, flagship full width), /category/ 3-col (AI spans 2), /resources/ 2-col, /about/ stats 4-up at ≥768 + cover cards 3-up, /start-here/ cards 3-up, archive rows and /search/ copy capped 960 at 1280; .ab-card__desc clamp 2 → 3 so About descriptions no longer cut mid-word at 390/1024. 390/768 unchanged otherwise.

## 0.9.79

- DEVICE DV-2 — home hero splits at ≥768 into a full-wrap 2-col grid (cover 55% | text 1fr, gap 20): 768 680×~285, 1024 950×295, 1280 1116×347 (no caps, no empty wrap); excerpt 3-line clamp at ≥768 so the sentence isn't cut on tablet; phone hero 358×443 untouched.
- HERO_SIZES → `(max-width: 420px) 358px, (max-width: 767px) 100vw, (max-width: 1023px) 374px, (max-width: 1200px) 512px, 614px` (preload == img sizes) — DPR2 picks: 768 → 768w (10.5 KB), 1024 → 1024w (17.9 KB), 1280 → full; 1 hero request at every width.

## 0.9.78

- DEVICE DV-1 — tablet (768–1023) gets its own layout: article collapses to a single 680 column (`#top > .wrap` 728, sidebar + toc-sidebar hidden), the sticky TOC strip serves 768–1023 (hidden only ≥1024) and the top `<details>` TOC is shown at 768–1023 (.toc-mobile display block); legal pages capped at 680 content at every ≥768 (728/744 wrap). 1024/1280 two-column untouched; 390 untouched.

## 0.9.77

- ARTICLE BL-5 — AuthorCard v2 + Post-nav v2 (King: the two blocks "blend but are ugly"): card is a green-glow gradient panel (radius 16) with a 64px avatar + 8px console dot, name 18/800, a derived `41 posts · since 2025` stat line and a real 44px `All posts ›` button (plain "More posts by…" link removed); prev/next are 358×86 rows with mirrored 44px arrow tiles, mono `Previous` / `Next` labels (glyph aria-hidden), hover nudge, no badges.
- Keeps `<aside class="ac-card">` so the sticky TOC strip still hides when the card enters view (and stays `display:none` ≥768). Build 106 pages, `npm run check` OK; 0 overflow, CLS 0.

## 0.9.76

- Sticky TOC strip fixes (King): it now hides when the author card (.ac-card / .author-box) enters view — the JS was still querying .author-box, which BL-2 replaced, so it never hid; also hides once the prose bottom passes the bar. On >=768 (sidebar TOC present) the strip is display:none.

## 0.9.75

- BL-4 tidy: in-prose Gutenberg <details> block (showcase) on the hairline grammar — bg rgba(255,255,255,.02), border rgba(240,237,230,.09), radius 10, summary 48px 14/600 inherit text colour padding 0 16; Spotify façade tile restyled to the same tokens (border .09, bg .02, radius 12, label rgba(0,255,145,.92) mono 12.5/700, ▶ kept).

## 0.9.74

- ARTICLE BL-4 — Spotify iframe on the Gutenberg showcase becomes a click-to-load façade (`▶ Play Spotify`, 358×152, data-gwill-src path reused, no JS change): pre-click 0 iframes, full scroll 0 requests to spotifycdn/encore (was 21, ~2.67 MB); showcase scroll bytes 3.33 MB → ~0.6 MB; click loads 1 Spotify iframe.
- Privacy §05 updated in the same ship: "Videos, Spotify players and X posts are click-to-load…", the "One exception: the Gutenberg elements showcase…" sentence removed.

## 0.9.73

- ARTICLE BL-3 — prose block polish: `pre` border rgba(240,237,230,.09); prose `<details> summary` 48px, radius 10, subtle bg + border, 14/600; blockquote 2px green rule + subtle bg, radius 12, 15.5/1.6; tables scroll wrapper, 14px cells, hairlines; inline code 13.5 mono on .06 radius 5; figcaption 12px dim.
- TOC details 48 + sticky strip, AuthorCard 237, post-nav rows 72 untouched across 41 articles; 0 overflow, CLS 0. Build 106 pages, `npm run check` OK.

## 0.9.72

- ARTICLE BL-2 — end stack: native AuthorCard on all 41 articles (`.ac-card` 358×237: `>_ whoami`, 64×64 avatar s=160 lazy, name + "Web developer & Android tester · Lagos", the real 103-char bio, 44px "More posts by G-will Chijioke ›" → /author/gwill/, no social icons); the captured authorBox fragment (leaked prompt bio) no longer renders; post-nav parsed into two stacked 358×72 rows with mono `← Previous` / `Next →` labels and no badges.
- Copy fix in the same ship: the leaked prompt bio replaced on the /author/gwill/ page and its 5 records with the real bio sentence.
- Build 106 pages, `npm run check` OK; CLS 0, 0 overflow; share/related/newsletter/comments/TOC untouched.

## 0.9.71

- ARTICLE BL-1 — header & cover to the brand grammar: global `.badge-cat` override (one green 24px mono badge, computed rgb(0,255,145), sitewide incl. home and listing pages); H1 30/800 line-height 1.2; cover 16:9 358×201 radius 14 border rgba(240,237,230,.09) for all 41 (9 image + 32 placeholder boxes); caption 12px/1.5 dim, 8px below.
- TOC details 48px + sticky strip untouched; byline/dek/share untouched. Build 106 pages, `npm run check` OK; 0 overflow, CLS 0.

## 0.9.70

- LEGAL DS-1→DS-3 — /disclaimer/ rewritten in the LP grammar with truthful copy: sub "No affiliates, no ads — where the information comes from, and what this page is not.", 01 Affiliate links (none exist), 02 Advertising (no ads), 03 Content accuracy (new conditional wording), 04 No professional advice; LAST UPDATED 24 DEC 2026; 4×44 TOC, H2 20/800 with ids d-1..4 on the H2s, head description 115 chars (meta==og==tw==LD).
- Bundled eight-family guide→post pass: Read guide → Read post (109 rendered), Tagged guides → Tagged posts, related guides → related posts, Guides by this author → Posts by this author, guides that go deeper → posts…, question about a guide → a post, Find a guide → Find a post, 404 labels → posts; plus comments/search JS strings. guide now survives only on the 24 held template posts + 22 listings of them; dist/js and 404/offline are 0.
- Build 106 pages, `npm run check` OK; 0 images, 11 requests; 0 overflow; CLS 0.

## 0.9.69

- LEGAL LP-1→LP-3 — /privacy-policy/ rewritten as a truthful policy (8 sections: What this site is · What I collect · Comments · Cookies & consent · Embeds & third parties · How long · Your rights · Changes), replacing the WordPress boilerplate (login page / upload images / who we share are gone); LAST UPDATED 24 Dec 2026; single-column TOC card 8×44px; H2s 20/800 with mono numbers at x16 and ids moved to the H2s (scroll-margin 76); prose 15.5/1.65; storage keys as inline code; /contact/ linked from Your rights.
- Chrome cleanup: cookie banner → "No cookies, no analytics. This notice only records that you've seen it." with one 44px "Got it" button (decline button removed, same cc=1 key); search placeholder → Search posts…; privacy.json description rewritten (meta==og==tw==LD).
- Build 106 pages, `npm run check` OK; 0 images, 11 requests; 0 overflow; CLS 0.

## 0.9.68

- /start-here/ strip trim: `>_ 41 posts · 18 tools` (drops the `3 tracks` echo — the sub already says "Three tracks" and the H2 is "Choose your track").

## 0.9.67

- START-HERE SH-1→SH-3 — /start-here/ native rewrite: H2 "Choose your track" is now a real visible heading (was sr-only 18×1), sub with em dash, strip `>_ 3 tracks · 41 posts · 18 tools`; three rs-card track cards with 24px green badges (ANDROID / WEB DEV / SOFTWARE), card 2's claim fixed ("server configs I run on my own sites"), third CTA fixed to `Explore Software ›` → /category/software/ (was "See resources →" pointing there); new `>_ next` band with three 44px chips → /tools/, /resources/, /about/.
- Main links 4 → 7; 0 old badge-* classes; 0 `See resources` / `behind this site` / `guides` in main; docH 2,420 → 2,195; 11 requests, 0 images; CLS 0.

## 0.9.66

- /author/gwill/ avatar trim: the 2x Gravatar source drops from s=360 (35.9 KB) to s=240 (~21 KB) for the 116px box — the last oversized avatar on the site.

## 0.9.65

- ABOUT AB-1→AB-3 — /about/ native rewrite: 72px author strip (Gravatar s=160, 12.9 KB, was 36.8 KB), 4 stat tiles 2×2 (41 posts · 18 tools from siteStats; `2025` writing since; 0 sponsored), What I cover as 3 numbered cards → /category/android/, /category/web-dev/, /resources/, §03 prose trimmed of the universal claim, stack callout rewritten ("The stack I write about is the stack I run…"), CTA H2 + 48px Get in touch → /contact/ + 44px ghosts → /services/ and /tools/ (main links 2 → 7).
- `siteStats().years` → `since` derived from the earliest post (2025); /author/gwill/ row now `writing since 2025`; `4 years writing` gone.
- `SITE.description`, /about/ meta and home sr-only H1 cleaned — "method stated in each one" 0 in dist, CP-4 parity holds, guide heads still only the 24 held template posts.
- docH 3,188 → 2,790; 12 requests, 1 image; CLS 0, 0 overflow.

## 0.9.64

- RESOURCES RS-1→RS-3 — /resources/ rebuilt natively as "the shelf": hero strip `>_ 9 tools · 3 tracks · 0 affiliate links`; the home `/tools` door extracted to `ToolsDoor.astro` and reused; three track band heads (H2 `>_ /android` · `>_ /web-dev` · `>_ /infra`, `3 tools`, blurbs kept); nine tool cards (H3 15/700 + 24px brand badge, 1 FREE (ADB) / 8 OPEN SOURCE, desc 3-line clamp, 44px `Learn more ›` _blank + noopener noreferrer).
- Replaces the 10 purple `badge-*` badges and the `Free / Open Source` string; ADB link now the final `developer.android.com/tools/adb`; "infrastructure guides" → "posts" in two descriptions; heading outline fixed (17 H2 → 7 H2 + 9 H3).
- docH 5,243 → 3,615; 0 images, 11 requests, 8.2 KB gz; CLS 0, 0 overflow.

## 0.9.63

- /contact/ intro copy nit: "pick a category below" → "pick a category in the form" (the chips sit under the intro now; the select is in the form).

## 0.9.62

- CONTACT CT-1→CT-3 — /contact/ rebuilt natively: hero keeps H1 "I read every message personally.", intro ends "…pick a category below and send it over." (em dash, no reply promise), two 44px chips → /search/ and /start-here/.
- Form sits in a `.console` card (40px bar `>_ contact` + green dot): labels 12.5/600 above fields, placeholders as hints, 48px fields (textarea 140) radius 10, custom select chevron, green focus ring, full-width 48px solid-green `Send a message`; native validation kept (required, type=email, autocomplete, rows=5; no novalidate); all form hooks/ids/honeypot unchanged.
- Tips card `>_ before you write` (mono 11.5/700 green) with numbered rows 01–03; contact.json description now promise-free (meta == og == twitter == WebPage LD); "Replies personally" gone from the head.
- docH 2,319 → 2,446; 11 requests, 0 images, 7.6 KB gz; CLS 0; 0 overflow.

## 0.9.61

- Newsletter bands relabelled to a list (the worker has no subscriber-facing send and no unsubscribe route, so "weekly", "one email a week" and "unsubscribe anytime" were unkeepable): home band heading "Get the Monday dispatch when it launches.", copy "Leave your email and you're on the list. No issues are going out yet - you'll get one when the dispatch starts.", note "No spam. One email when it starts.", status `list`, button "Join the list"; article compact band "Join the Monday list" + "Join the list".
- `newsletterOk` stays "You're on the list." (final). No weekly/inbox/unsubscribe promises remain in the built HTML.
- Build 106 pages, `npm run check` OK.

## 0.9.60

- SERVICES SV-1→SV-3 — /services/ rebuilt as the services door: H1 + promise line + `What I build`, four numbered service cards (01–04, 358×278, one-liners, 5 green ticks each, 44px `Get a quote ›` → /contact/), a `>_ /portfolio` band tile 358×92 → the portfolio site (new tab), CTA block `Start a project →` 48px → /contact/ and `See case studies →` 44px → portfolio /work/. No "Our Services" duplication; no reply-time promise.
- Split funnel: 5 internal contact links + 2 external portfolio links, 0 links to portfolio-astro/contact/.
- Dead-host + promise cleanup: footer Network → portfolio site / finance-astro, credit → portfolio site, colophon → "© 2026 G-will Chijioke", mailto hello@gwillchijioke.com and the 24-48h row removed from /contact/, forms.js success strings → "Message sent — thanks for getting in touch." and "You're on the list." 0 gwillchijioke.com hrefs/mailto in dist.
- docH 3,447 → 3,035 (content ends 2,199); 0 images, 11 requests, 7,669 B gz; CLS 0, 0 overflow.

## 0.9.59

- ARCHIVE CP-4 — head descriptions now come from ONE source per page: `description` record drives meta, og:description, twitter:description and page JSON-LD (`PAGE_DESCRIPTIONS` + the tag meta-only rewrite in optimize-build.py deleted). meta == og == twitter on all 105 pages, 0 over 160.
- "guide(s)" → "posts" across heads: 13 page/category descriptions, the tag template, `SITE.description` (home + Organization/WebSite schema), and the two `og:image:alt` / `twitter:image:alt` strings. 80 pages now carry 0 "guide" in `<head>`; the only 24 remaining are the held template posts (clear with the A call).
- 15 tool descriptions rewritten to complete ≤160-char sentences (was 180-332 chars, meta truncated mid-sentence while schema kept the full text) — meta == page JSON-LD on all 18 tools; the only remaining mismatch is the held `image-showcase`.
- Build 106 pages, `npm run check` OK; no CSS, no layout, no new requests.

## 0.9.58

- ARCHIVE CP-3 — one list engine for `/all-posts/` and the six category archives: chips are links (44px, `All 41 · Web Dev 16 · Software 11 · Android 10 · Android Tutorials 1 · Gutenberg 1 · AI 1`), rows 358×81 (56×56 cover or 36px category glyph, title 13.5/600, meta 11.5, chevron, no `.media-fallback`), brand pager (`Page 1 of 5` + 44px [‹][1]…[›], prev/next only at ≤359).
- Category archives: kicker `>_ /category/<slug>`, H1 name, strip `>_ N posts in <Name>`, same chips (active on current), direct-only listing — Android 10 (9 + page 2 = 1), `image-showcase` only on Android Tutorials; counts reconcile with the chips (16+11+10+1+1+1 = 40, `All 41` includes the uncategorised post).
- Build 106 pages, `npm run check` OK; 0 overflow, CLS 0.

## 0.9.57

- ARCHIVE CP-2 — `/category/` rebuilt as the brand's topic index: subtitle `>_ 6 categories · 40 posts` (tile sum, derived; kills the "47 guides" claim), 2-up glyph tiles in brand surface (no per-category colour dots, 36px glyphs from cat-glyphs.ts, chevron, name 15/700, count, researcher's one-line descriptions), AI tile spans wide, **Android Tutorials as a 44px child row inside the Android tile** (`↳ Android Tutorials · 1 ›` → /category/android/android-tutorials/, stretched-link markup, 2 tab stops), whole tile = link, no "Browse X →" buttons.
- docH 2,675 → 1,914; 0 images, 11 requests, CLS 0, 0 overflow.
- Build 106 pages, `npm run check` OK.

## 0.9.56

- ARCHIVE CP-1 — breadcrumbs now derive from the route (`crumbsFor(path)`), feeding the visible nav and the BreadcrumbList JSON-LD from one array: `/category/<a>/` → `Home › Categories › <Name>`, nested `Home › Categories › Android › Android Tutorials`, paginated `… › Page N`, posts `Home › Categories › <Category> › <Title>` (child-category posts use the leaf crumb; uncategorised → `Home › All posts › <Title>`), tags `Home › <Tag>`. Fixes 55 wrong `All posts` trails and 34 `…`-truncated schema names.
- Full titles in DOM + schema (CSS-only ellipsis on the last crumb); current crumb plain `var(--text)`, no inline category colour; AR-1 `li:nth-child(n+4)` hide rule replaced by `data-crumbs` / `data-crumb="categories"` (hide only Categories at ≥4 segments ≤640).
- Build 106 pages, `npm run check` OK; 0 overflow at 390/360/320.

## 0.9.55

- HOME leg H4 — media honesty + newsletter console: the featured post renders once (hero only; band lead is now the next card), images are deduped by resolved URL (redis-768 once), image-less leads use a text-led variant (no 16:9 hole, no `.media-fallback`), non-lead rows carry 36px category glyph tiles (`cat-glyphs.ts`), card images get the phone `sizes` clause.
- Excerpt guard: template descriptions (`This comprehensive guide…`) are omitted and ellipsis-truncated excerpts are cut back to the last complete sentence — 0 `…` and 0 template lines in home excerpts.
- Newsletter band: compact console treatment (`nl-console`, 215px at 390 / 239 at 320, was ~495): `>_ newsletter · weekly` kicker, same form wiring.
- Build 106 pages, `npm run check` OK; CLS 0, 0 overflow; 14 requests; docH 4,328.

## 0.9.54

- HOME leg H3 — section grammar matches the hub: band heads are H2 `>_ /web-dev` (lowercase) + category count (`16 posts` / `11 posts` / `10 posts`) + `All ›` at 44px; each band = lead card + two text-only rows (358×81, no thumbnails, no excerpts, title + meta), replacing the 2-up card grid.
- Bands with fewer than 2 posts are not rendered (`/gutenberg`, `/ai` gone); the "Across the blog" filter section is removed; `>_ latest` and `>_ /tools` labels are proper H2s — outline H1 → featured H2 → latest H2 → tools H2 → category H2s → newsletter, no skips.
- Page: docH 8,089 → 4,884; requests 19 → 13; `circuit-board` 0 in HTML and 0 requests on full scroll.
- Build 106 pages, `npm run check` OK; CLS 0, 0 overflow at 390/360/320.

## 0.9.53

- HOME leg H2 — the `/tools` door: after the Latest rail (24px) a `>_ /tools` band (head `18 tools · All ›`, 44px link) with one wide tile 358×92 (`18 free in-browser tools` / "Compress images, make QR codes, format JSON, clean .htaccess — nothing uploaded.") linking to `/tools/`, reusing the hub's `.tool-card` grammar; 320 wraps cleanly (288×101).
- No new requests, CLS 0, 0 overflow at 390/360/320. Build 106 pages, `npm run check` OK.

## 0.9.52

- HOME leg H1 — the homepage's carousel is gone; a static featured hero replaces it: one `<a class="hero-feature">` card (358 wide, radius 18), 16:9 cover on top (Cloudflare Worker AI 768w = 10.5 KB; was the 74 KB circuit-board slide), kicker `>_ featured · WEB DEV`, H2 22/800, 2-line excerpt (`…a 50-line bridge worker fixes it.`), byline `UPDATED 11 Aug 2026 · 6 min read` (no avatar), `Read ›`.
- New stat strip `>_ 41 posts · 18 tools · 6 categories` (from siteStats) and a `>_ latest` rail: 2 rows at 52px (newest survivor posts excluding a 28-slug build-time `held.json` and the featured slug; today the two 22 Aug posts), `All posts ›` link now 44px tall.
- Carousel removed: `HeroCarousel.astro`, `public/js/hero-carousel.js` deleted, `hero-carousel` JS not requested (13 fewer requests), `.hc-*` reservation rules removed from premium-borders.css/ta3.css (theme.css dead selectors left), no circuit-board request on the hero fold.
- Wording: "guides" → "posts" on `/about/`, `/all-posts/`, author page.
- Build 106 pages, `npm run check` OK; 0 overflow, CLS 0.

## 0.9.51

- TOOLS leg D — related graph + missing FAQs: `GROUPS` moved to `src/data/tools-groups.ts` (shared by the hub and the tool pages); related blocks now generated from same-category peers (exclude self, first 3 in GROUPS order) — all 18 tools show `>_ /related — 3 tools` with 3 same-category tiles, 0 self-links (replaces the arbitrary captured pairs; the 7 tools that had no block get one appended).
- 2-item FAQ added for the 7 tools that had none (debug-log-analyzer, htaccess-generator, nginx-config-generator, cron-expression-generator, bulk-htaccess-redirect, sqlite-mysql-converter, docker-compose-validator); the other 11 keep theirs. Summaries 48px, green +.
- Hub unchanged (18 rows, 4/9/5 media-first). Build 106 pages, `npm run check` OK; 0 overflow.

## 0.9.50

- TOOLS leg C — the upgrade completed across all 18 tools: console shell (badge row `IN-BROWSER` · `NO UPLOAD` · `OFFLINE AFTER 1ST VISIT`, `.console` card, 40px `>_ <slug> · local` bar) on every tool page; old bottom trust footer removed everywhere.
- Related blocks → hub-style compact tiles (`>_ /related — N tools`, 174×107 tiles, 2-up + odd span) on the 11 tools that had one; FAQ restyled (`<details>` 48px summary, green `+`).
- Image Compressor: `#imc-panel` settings now visible in the empty state (389px on load, stays visible after files); no clear control exists in the tool so no clear step.
- Hub tidy: H1 mb 8, strip mt 6, search wrapper mt 12, chips bar mt 8, first band label mt 18 → flagship 625–788 at 390, `Open ›` row 750–773, 15px clear of the tab bar; CLS 0, sticky unchanged.
- Band heads on the hub and tool related blocks: space added between label and count in the DOM (`/media 4 tools`, `/related — 4 tools`) so screen readers don't run them together.
- Build 106 pages, `npm run check` OK; 0 overflow / 0 console errors at 390/320.

## 0.9.49

- TOOLS leg B — "the Console" shell on the 4 media tools (`image-compressor`, `qr-generator`, `password-generator`, `apk-size-analyzer`): 3-badge row under the description (`IN-BROWSER` · `NO UPLOAD` · `OFFLINE AFTER 1ST VISIT`, 24px, mono 10.5/700 green), console card (radius 16, `#0f1013`) with 40px title bar `>_ <slug>` + green dot + `local`, body 14px, restyled drop zone (solid border, 60px icon box), full-width 48px solid-green `Choose images` CTA, old bottom trust line removed.
- Console wrapper + badges applied via `[slug].astro` build transform with the slug→prefix map; per-tool JS/CSS untouched. Non-media tools unchanged (leg C).
- Badge copy shortened to `OFFLINE AFTER 1ST VISIT` so the row holds one line at 360 on every font (measured 16→337 of 344); still wraps to two clean rows at 320.
- Build 106 pages, `npm run check` OK; 0 overflow, 0 console errors; image-compressor smoke test: file → panel/results → 0 errors.

## 0.9.48

- TOOLS leg A — `/tools/` hub rebuilt as the media-first Arsenal: hero strip `>_ 18 tools · 4 media · 0 uploads · free`, search (48px, aria-label "Search tools") in flow, chips row (44px, `All 18 · Media 4 · WordPress 9 · Code & data 5`) as the only sticky row (top 57, 61px band), bands in order `>_ /media` → `>_ /wordpress` → `>_ /code & data` → "Why these tools?".
- Media band on top: flagship Image Compressor & WebP Converter 358×156 (green gradient, `>_ webp · jpg · png · batch`, `Open ›`), QR + Password 174×132 tiles, APK Size Analyzer wide 358×92 (renamed from "Site/APK Size Analyzer"). Other groups: icon cards 174×104, no descriptions; 18 inline SVG icons.
- Filter: `data-cat` on cards, chips `aria-pressed`, combined query+chip predicate; four status strings; empty state names the active chip (`No Media tools match “json”. Clear the Media filter or try another word.`).
- Head: `<title>` "Free Online Tools: Image, QR, JSON & More - G-will Chijioke" (59), meta description 97 chars, CollectionPage JSON-LD follows the same strings, `&#038;` fixed.
- Build 106 pages, `npm run check` OK; hub 11.0 KB gz, 0 new requests, 0 overflow, CLS 0.

## 0.9.47

- Post meta: the original mobile values from the King's 720@2x screenshots — at ≤767 `.article-meta { font-size: 12px; gap: 11px }` (theme.css's 13px/14px are the desktop values). 360 plain-date post → one line, block 32px, read edge 338.9 (5.1px slack); 360 updated post → 43px wrapped groups; 320 plain 43px / updated 64.8px; desktop 1280 stays 13/14. Avatar 32 with green ring + halo, mono 11px green UPDATED caps, long dates, s=80, guard intact.
- The showcase's `3 min read` stays (body 551 words — deliberate correction from the screenshot's 2 min).
- Build 106 pages, `npm run check` OK; 0 overflow at 360/390/320/1280.

## 0.9.46

- Post meta: back to the EXACT original captured design (King: "still not identical to the images I shared"). The AR-1/v0.9.44/v0.9.45 meta rebuilds are removed.
- `src/pages/[slug].astro` no longer restructures `.article-meta` — the captured markup renders as-is (avatar 32×32 with the theme's green ring + 3px halo, name link, `·`, `<time itemprop="dateModified"><span class="meta-updated">updated</span> August 11, 2026</time>`, `·`, `6 min read`); only the Gravatar size is bumped 52→80 (same 32px box).
- `src/styles/ta3.css`: the t_8dd meta override block (22px avatar, 12px type, space-between, neutral ring, 10.5px UPDATED) is gone — theme.css's original rules apply again: `.article-meta { display:flex; align-items:center; gap:14px; font-size:13px }`, `.meta-updated` mono 11px/700 uppercase green, `.article-meta .avatar` 32px with green border + 0 0 0 3px green halo.
- Date is the long form from the capture ("August 11, 2026"); posts without a modified date show the published date.
- Kept from the earlier legs: the dek, the 2-segment mobile breadcrumb, and the plain `.article-meta` flex row on every viewport.
- Build 106 pages, `npm run check` OK; 0 overflow at 390/360.

## 0.9.45

- Post meta rebuilt as the old three-group spread row the King asked for: `[avatar 22] G-will Chijioke · UPDATED 11 Aug 2026 · 6 min read` — `.article-meta` is `display:flex; justify-content:space-between; nowrap; column-gap 6px`, three inline-flex groups (author / date / read) pinned left-centre-right.
- 390: one row 24px — author 16–143, date 153.7–298.4, read 309.1–374 (10.7px air each side). 360 (the King's 720@2x phone): one row 34px, avatar left of the two-line name (author 16–135.2 h31; `flex-wrap:nowrap` on the author group only), date 141.2–277, read 283–344. 320: one row 34px, no overflow.
- Type: avatar 22×22 (ring + fill kept, attrs 22, s=80), name 12/700, `UPDATED` 10.5/700 uppercase green, date + read 12/400 dim, dots as aria-hidden spans; plain-date posts `21 Jul 2026 · 3 min read` with `<time itemprop="datePublished">`.
- Guard: "Updated" prints only when dateModified exists and differs (day-compared) from datePublished — today's 11 updated / 30 plain split unchanged, recapture-safe.
- Removed the v0.9.44 compact-line gap hacks; desktop gets the same spread row.
- Build 106 pages, `npm run check` OK; 0 overflow at 390/360/320/1280.

## 0.9.44

- King (screenshots): post meta back on one straight line; footer top padding.
- Article byline is one row again (≤767 and desktop): `[avatar 24] G-will Chijioke · UPDATED 11 Aug 2026 · 6 min read` — avatar 24×24 (ring + fill, attrs 24, s=80), name 12/700, `UPDATED` green caps 10.5/700, date + read 12/400 dim, `·` separators as aria-hidden spans (no pseudo dot); gaps tightened (outer col-gap 3, author 4, line 3) → 11/11 max-length posts end at 364.6 with 9.4px slack at 390; 320 wraps cleanly (line at x16); no-updated posts read `21 Jul 2026 · 3 min read`; desktop single row too.
- Footer air: `.footer-grid` padding-top 28 / bottom 0; tagline margin 12; socials 16; brand divider 22/18; first label 24; `.footer-bottom` padding-top 20 — footer 1070 (390) / 1116 (320), was 1002/1048. Desktop footer untouched.
- Build 106 pages, `npm run check` OK; 0 overflow / 0 console errors at 390/320/1280.

## 0.9.43

- Entry meta byline (King: "looks ugly"): rebuilt as one aligned block. `.article-meta` is a 36px/1fr grid (col gap 10, row gap 3): avatar spans both rows centred; name 14/700 and the `Updated 11 Aug 2026 · 6 min read` line both start at x62 under the avatar column (was x16 under the avatar). Whole line 400 weight ("Updated" no longer 600).
- Avatar: 36×36 attrs (were 32), Gravatar `s=80` (was 52), ring 1px neutral, `box-shadow:none` (kills the theme's 3px green glow), faint fill `rgba(226,232,240,.08)` for the pre-load state; fixed the duplicate-alt malformed `<img>` emitted by optimize-build's avatar patch.
- Desktop now two-tier aligned too (was the same unscoped AR-1 column); post without an updated date reads `21 Jul 2026 · 3 min read`.
- Build 106 pages, `npm run check` OK; 0 overflow / 0 console errors.

## 0.9.42

- Dek clamp removed: `.article-dek` is now `display:block; overflow:visible; -webkit-line-clamp:unset` — the 160-char description cap keeps it bounded, so the standfirst runs its full sentence (4 lines / 102px at 390, 5 lines / 128px at 320 instead of clipping at 3 lines with an ellipsis).
- `og:image:width`/`og:image:height` now derived from the actual `og:image` file (sharp metadata at build; fallback 1200×630): showcase 1024×683, cloudflare/redis 1200×675, default 1200×630 — 103/103 built pages match their real file dimensions (was hard-coded 1200×630 everywhere).
- Build 106 pages, `npm run check` OK; 0 overflow.

## 0.9.41

- Article dek fix (King screenshot): the dek inherited the post's 160-char meta description, which ended mid-word ("Scroll through: t…" on the showcase, "Full se…" on the Cloudflare post).
- Rewrote the two surviving posts' descriptions as complete sentences: Gutenberg showcase -> "Headings, quotes, tables, code, galleries and embeds: every Gutenberg block on one showcase page, styled by the theme's own CSS."; Cloudflare -> "Cloudflare's REST endpoint isn't OpenAI-compatible. Here's a 50-line bridge worker that translates Hermes' chat completions into env.AI.run()."
- Meta descriptions and schema description follow the same two fields (no separate edit). The two remaining ellipsis deks belong to unpublish candidates (ai-post-1, image-showcase).
- Build 106 pages, `npm run check` OK.

## 0.9.40

- AR-4 (article-page audit, builder pass): article image delivery — last article leg.
- `sizes` phone clause: any body `<img>` whose `sizes` had `100vw` and no `auto` now reads `(max-width: 420px) 358px, (max-width: 1200px) 100vw, 1200px` — phones pick the 768w file (showcase image bytes 250 KB → 177 KB; circuit-board 54.7→36 KB, redis-vps 32.4→17 KB, code-editor 24.9→16 KB, matrix-code 47→33 KB); desktop 1280 still picks 1200w.
- Hidden sidebar images (`div.sidebar-sticky`, `display:none` on phones) get `loading="lazy" decoding="async"` — 2 `code-screen` files (25.5 KB) no longer fetched on phones.
- Two post-build transforms in `scripts/optimize-build.py` (9 HTML pages affected, 4 images on the showcase); existing `auto,` sizes untouched; `server-rack` recompress skipped (768w already used on phones).
- Build 106 pages, `npm run check` OK; 0 overflow / 0 console errors.

## 0.9.39

- AR-3 (article-page audit): sticky "current section" strip + TOC bottom sheet; short-date formatter; related badges hidden.
- Sticky strip: 44px bar at `top: 57px`, appears only once the top TOC clears the header and hides again when the author box enters view; `>_ On this page · <current H2> ▾` button (aria-expanded), current section from an IntersectionObserver on `.prose h2[id]`, hash jumps sync immediately; hidden state is `visibility:hidden; pointer-events:none`.
- TOC sheet: bottom sheet (60vh, 506px at 844), 15 links (14 H2 + 1 H3), H3 indented 14px at 13.5px, active row green; close `✕` 44×44 (`aria-label="Close table of contents"`), Esc and backdrop close — all return focus to the strip button; link jump lands at y136 and closes.
- Top-TOC h3 indent 14px; `premium.js` guard so its scrollspy doesn't double-run.
- Related cards: category badge hidden inside the related block (cards 124 → 92px); short dates (`5 May 2025`) via `src/lib/dates.ts` applied to home, related and archive cards; fixed 15 home.json cards whose `author`/`read` were swapped (`3 min · · 21 Jul 2026`).
- Build 106 pages, `npm run check` OK; 0 overflow / 0 console errors at 390/320.

## 0.9.38

- AR-2 (article-page audit, designer spec): end-of-article stack rebuilt.
- New order after the prose: share → author → post-nav → related → newsletter (compact) → comments (newsletter no longer interrupts before share).
- Share trimmed to 4 visible (Copy link · WhatsApp · X · LinkedIn, 44px) + `More ▾` disclosure (Telegram, Threads, Facebook, Reddit, Pinterest) — 279px → 105px closed.
- Related posts `>_ MORE IN <CATEGORY>`: up to min(3, category size − 1) compact cards (112×122 thumb, 124px rows); none when the category has only the current post.
- Article newsletter is a compact one-row form (130px, was the 351px band), same `.nl-form`/worker wiring; home band untouched.
- Build 106 pages, `npm run check` OK; 0 overflow / 0 console errors at 390 and 320.

## 0.9.37

- AR-1 (article-page audit): article header restructure + small fixes.
- Breadcrumb at ≤640 reduced to `Home › <Category>` (desktop keeps the full trail).
- Two-tier article meta: 36px avatar + author 14px/700 on line 1; `Updated 19 Aug 2026 · 3 min read` at 12.5px dim on line 2 (title-case "Updated", no caps transform). Dek from `post.description` (16.5px/1.55, 3-line clamp) under the H1; skipped for the 24 template posts.
- Cover image `:focus-visible` ring (2px green, inset shadow to survive the cover's clip); 44px bumps: prose social icons 40→44, tweet "View on X", file-block link, author-box link 41→44.
- Showcase: read time 2→3 min (551 words); dangling `[1]` ref to `#fn-1` removed; BlogPosting headline/description spaced colon fixed (also in `post-schema.ts` / `optimize-build.py`); `og:image` + BlogPosting `image` → `circuit-board-1024x683.jpg.webp` (was a 105 KB 1013×675 JPEG).
- `id="top"` added to the article top (harmless — `#top` is a valid HTML Standard fragment anyway).
- Build 106 pages, `npm run check` OK; 0 overflow / 0 console errors at 320/390/768/1280.

## 0.9.36

- King 4th footer report (2026-12-22, 360px phone): footer not arranged neatly.
- Phone footer (≤767) is now one strict single-column grid: the 3-col Explore rule and the 2-col Site/Legal rule are gone — all four link lists are one column, every link at x=20 (same left edge as the 01–04 labels), 16px/600, 44px rows, no arrows. Label spacing 24px (first) / 18px above, 0 below. `.footer-actions { margin-left: auto }` keeps the `Back to top ↑` pill right-aligned when the bottom row wraps at 360/320. Hover `::after` arrow kill at equal specificity (no `→` on hover, Network `↗` kept).
- Footer height 1002 (390) / 1048 (360, 320); desktop 1280 footer untouched. Build 106 pages, `npm run check` OK; 0 overflow / 0 console errors.

## 0.9.35

- King 3rd report (2026-12-21): compact-card cover must fill the whole left corner; footer still read cheap.
- Compact cards: `.card-media` now fills the `.card-link` block (112×121 at 390, 100×143 at 320) flush to the card's top, left and bottom edges — no centred 112×63 strip. Fallback SVG centred in the full block. Lead card, hero and article cover untouched.
- Focal square assets for the two surviving covers: `gwill-cloudflare-worker-ai-square-300/600.jpg.webp` (crop centred ~30%) and `gwill-redis-vps-square-300/600.jpg.webp` (crop ~22%, left-aligned) — new filenames, originals untouched; compact cards use `sizes="112px"` + square srcset; leads keep 16:9.
- Phone footer rebuilt as a signature block + quiet numbered index: wordmark 20px/800, tagline, 44px circular socials, one divider; `01 EXPLORE · 02 SITE · 03 LEGAL · 04 NETWORK` labels via CSS counters (no `>_`, no hairlines under labels); links 16px/600 at 46px rows in 2 columns (Explore 3-up on one row); Network single column with `↗`; `Back to top ↑` 44px pill, `Back to home` dropped; footer 832px (was 946).
- Build 106 pages, `npm run check` OK; 0 overflow / 0 console errors at 390 and 320.

## 0.9.34

- King 2nd report (2026-12-21): compact card thumbs on the home feed were still square, and the phone footer still read disjointed.
- Compact cards: the 16:9 thumb box (112×63 at 390, 100×56 ≤359) now applies to every `.card:not(.card-lead)` on every page — the `body.archive`/`body.blog` scoping is gone, home included. Fallback unified: home cards now render the same terminal-window SVG (`media-fallback`, 78×44) as the archive — `.card-emoji` letter tiles gone (11 → 0).
- Phone footer: `.footer-grid` is a single full-width stack — brand block, then Explore (2-col), Site (2-col), Legal (2-col), Network single-column full-width (both domains on one line, `sw == cw`); 18px between sections, hairline under each `>_` label, no boxes, no arrows, 44px rows; 946px tall at 390 and 320.
- Build 106 pages, `npm run check` OK; 0 overflow / 0 console errors at 390 and 320.

## 0.9.33

- King phone reports (2026-12-21): flat phone footer + landscape archive thumbnails (from kanban tasks t_49425caf, t_8a73b012).
- Footer ≤767: card boxes gone (`.footer-col` border 0, bg none, padding 0); Explore + Legal in column 1, Site spanning column 2, Network full width — balanced columns, no dead boxes; NETWORK domains show in full (`scrollWidth == clientWidth` at 390 and 320); no `→` arrows on footer links; 44px rows, 14px type; footer height 883px (was 1,613 at TA-3, 1,118 at TA-4a).
- Archive cards ≤767: thumbnail box 96×96 square → **112×63 (16:9)** (100×56 at ≤359) — matches the source art so `object-fit: cover` crops nothing on the surviving images; fallback tile shows the terminal-window SVG 78×44 centred; rows stay 123px; home cards and article hero untouched.
- Verified: build 106 pages, `npm run check` OK, 0 overflow / 0 console errors at 390 and 320.

## 0.9.32

- TA-4a (tech-astro audit, King order 2026-12-21): content truth + taxonomy mechanics that don't wait on the open content calls.
- Tags pruned: the 12 single-post tags deleted (ai, api, cloudflare, docker, edge, hermes, kotlin, llama, redis, security, serverless, workers), chips + tag-cloud anchors stripped; 6 remain. Tag titles `Android articles | G-will Chijioke` (page N suffix), H1 `Android` (no #).
- Author pages: `Posts by G-will Chijioke — Page N` (doubled brand gone). Category label `Web-Dev` → `Web Dev` everywhere (nav, footer, H1, chips, breadcrumbs, redirect stub).
- One stats source (`src/lib/site-stats.ts`): `/about/` 41 guides published · 18 free tools · 4 years writing · 0 sponsored posts; `/all-posts/` 41 guides · 6 categories; every author page 41 guides · 6 categories · 4 years writing (was 37/43 and 1/2 years page-scoped; "N min of guides" row dropped).
- `/about/` copy: H1 "What I've tested, and how I checked it.", new sub and rule paragraph; no "I test everything" / "31 devices tested". Disclaimer §03 now the conditional wording.
- 14 hand-written descriptions; description pipeline no longer pads short text with template filler (18 dangling "The full." → 0); home/about/all-posts meta de-claimed.
- Held for the King: the 24 templated posts (fabricated benchmarks, randomized categories — unpublish or rewrite), the 3 placeholders, emoji slugs/H1s, 3 single-post categories, archive page-1 split, read-time formula.

## 0.9.31

- TA-3 (tech-astro audit): phone chrome, hierarchy, scanability and the services CTA — designer's spec, built.
- Chrome: one menu trigger on phones (header Search only; hamburger ≥768), search hint `Tap a result, or search for all results` (no Esc kbd on ≤767), compact cookie bar (<=140px, clears the bottom nav), dead bell removed, carousel dots not created ≤767, duplicate `>_` label removed above tool H1s, QR Clear 44px, 12px card meta with `·` (no double dots when author empty), 44px card title links.
- Bottom tab bar: dead `Notify` tab replaced by `Tools` (`/tools/`), `aria-current="page"` on the active tab (Home · Categories · Tools · Menu).
- Hierarchy: article H1 30px at ≤480; home featured title 26px (32px ≥768).
- `/tools/` hub: 18 compact rows (69px) in three groups (WordPress 9 · Code & data 5 · Web & media 4) + live filter (46px `type=search`, "18 of 18" status) — main 2,271px, was ~10,395.
- Archives: `/all-posts/` cards 123px rows (96px thumb, no excerpt, 2-line title clamp), pill row edge mask; footer 2-column grid (924px, was 1,613); 18+ links intact.
- `/services/`: CTA band `Start a conversation →` (`/contact/`) + `See case studies →` (`/case-studies/`), 49px.
- Copy: cookie sentence "analytics show me which guides get read." (no ads claim), footer tagline (was a placeholder riddle) → "Android, web engineering and the stack underneath both.", hub lede → "18 tools, including a JSON formatter.", home newsletter copy trimmed (single "No spam" line).

## 0.9.30

- TA-6 site half: the contact + newsletter forms now submit to the gwill-tech-forms Worker instead of GitHub Pages' admin-ajax (405).
- `public/js/forms.js` (new): one `submit` listener on `.gwill-form--routed` (contact) and `.nl-form` (newsletter); fetch JSON to `https://gwill-tech-forms.gwill.workers.dev/contact`; loading/success/429/400/network states in the existing `role="alert"` status node; button width frozen while loading.
- `sanitize.ts` allow-list: `textarea`/`select` names survive (`name="gwill_message"`, `name="gwill_inquiry_type"`) — they had been dropped by sanitize-html, so the message and topic were never posted; topic sent as `topic` (worker accepts it).
- CSP `connect-src` adds the forms worker origin; `FORMS_ORIGIN` in site-config (env-overridable).
- Home newsletter band: the "Coming soon" hold removed (Subscribe enabled, hold copy gone) — same worker as the article bands.

## 0.9.29

- TA-2 (tech-astro audit): dead ads removed; CLS fixed.
- Removed `AdSticky` (5 mounts) and `AdSlot` (10 mounts), `public/js/sticky-ad.js`, `ad-slots.json`, the ad-slot data check; `stripAdSlots()` in `src/lib/sanitize.ts` now strips the 205 captured `<div class="ad-slot">` blocks from post/page/tool bodies.
- `.ad-sticky-visible` body class gone; cookie/footer/bell offsets rebase to the bottom-tab height alone (cookie clears the bottom nav by 10px; footer padding-bottom 76px).
- Residual CLS from the hero carousel controls (84px jump when `.hc-js` lands) reserved at first paint in `premium-borders.css`.
- Disclaimer §02 now reads "This site does not currently run third-party ad networks."
- Home CLS 0.0815 → 0.0000 at 390 (4× CPU, cache off); 0 `.ad-slot` in the built HTML; nav offsets and hero intact.

## 0.9.28

- TA-1 (tech-astro audit, King order 2026-12-21): canonical + pagination meta + redirect stubs.
- `<link rel="canonical">` now renders on every page (was gated off by the site-wide noindex flag): 116/116 built pages, from `data.canonical` or `Astro.url` against `Astro.site`, base-prefixed.
- `rel="prev"` / `rel="next"` from the pagination manifest on all 28 paginated pages (all-posts 5 pages, author 5, 3 categories × 2, 6 tags × 2).
- Page-numbered descriptions (`Page N of M: …`) for archive pages 2+; 0 duplicate descriptions across the build (was 5× /all-posts/ + 4× author).
- Redirect stubs for legacy URLs that `_redirects` cannot serve on GitHub Pages: `/author/` → `/author/gwill/`, `/category/development/` → `/category/web-dev/` (meta refresh 0 + canonical + visible link + noindex, follow).

## 0.9.27

- Vision review (all 18 tools at 390 + 1280) + Firefox 10-round pass.
- Fixed: bulk-htaccess-redirect review table on mobile — the 2 column inputs were 76px wide and truncated every URL. At ≤700px each row now stacks: status pill + delete on top, then full-width Old URL / New URL fields with visible labels; row spacing and input padding increased. Desktop layout unchanged.
- Vision false positives verified against DOM and dismissed: full-page screenshot bottom-nav artifact, `→` misread as `₦`, empty textarea fields, ad placeholder duplicates.
- Harness: browser-param (`BROWSER=firefox`), Chromium-only clipboard permission guard, Firefox webp new-tab download handling. Chromium pass 18/18 · 201 checks · 0 fails.

## 0.9.26

- Tool audit round 2 — 10+ checks per tool across all 18 tools (load errors, axe, responsive overflow at 320/360/390/768/1280, labels, keyboard focus, field affordance, button names, interaction errors, happy path, variation, invalid input, reset). All 18 pass 10-12 checks each, 0 failures.
- Fixed the one real finding: bulk-htaccess-redirect row inputs (`col-old`/`col-new`) had only placeholders, no accessible names — added aria-label "Old URL"/"New URL" and aria-label "Remove row" to the row delete button.
- Harness: `scripts/tool-deep-audit.mjs` (repeatable 10-round per-tool audit) + JSON results in `<local-work>/audits/`.

## 0.9.25

- Tool audit follow-up (the King asked "are you sure" — and was right to). Deep verification found three more real QR-generator bugs the smoke test missed:
  - The vendored `qrcode-generator.js` (MIT, Kazuhiko Arase) was never ported from the WordPress theme → `window.qrcode` undefined → the QR tool rendered a blank canvas. Restored `public/assets/js/vendor/qrcode-generator.js` and load it before the tool script on `qr-generator` only.
  - `debounced` refreshed `renderQR` without re-reading the input — `state.value` stayed stale, so typing never changed the code. Now calls `rebuild()` (reads the active field, then renders).
  - `FIELD_CONF` key `tel` did not match the handler name `phone` — selecting "Phone" crashed. Renamed to `phone`.
  - Removed a stray `>` after the URL input (`value="">>` rendered a literal `>` in the page — present in the WP original too).
- Sanitizer allow-list: added `canvas` and SVG `text` (with the attributes the fallback artwork uses) — both were being stripped, which had removed the `<canvas id="qr-canvas">` element and the `>_` + `gwillchijioke` text from every media-fallback card (406 `<text>` uses).
- Verified: QR renders a genuine matrix on all 6 content types (each input → distinct pixel hash), EC/size controls update, PNG download works, stray `>` gone, fallback SVG text restored, 18/18 tools 0 console errors, axe CLEAN.

## 0.9.24

- Sanitizer: sanitize-html v2.18.2 silently drops the boolean `hidden` attribute during allowedAttributes filtering (it keeps disabled/required/aria-hidden but not hidden). Captured tool markup uses `hidden` for progressive disclosure — empty output panes, status messages, panels that start closed. The strip left four empty visible boxes on serialize-unserialize and the same latent hazard on 12 other tools (45 attributes). Fixed at the root: a `*` transformTags hook stashes `hidden` onto `data-gwh` (which survives filtering) and the sanitizer restores it after. Runs on parsed attribs, so it never touches the word "hidden" inside attribute values or text.
- Verified: serialize-unserialize `#out`/`#outmsg`/`#changed`/`#mb` now `display:none` on boot; all 18 tools re-tested — 0 console errors, no functional regressions; axe CLEAN on the affected tools; fix-flow (demo→fix) still emits corrected serialization.

## 0.9.23

- A11y: added accessible names to 4 empty author byline links (serious `link-name` violations cleared).
- A11y: replaced nested `<main>` with `<div>` on 7 tool pages (21 `landmark-*` violations cleared).
- A11y: removed invalid `role="button"` from 2 `<label>` drop zones (`aria-allowed-role`).
- A11y: added screen-reader text to 1 empty table header (`empty-table-header`).
- Audit: full 115-route sweep — 0 console errors, 0 page errors, 0 failed requests, 0 broken links; body-overflow finding confirmed false positive (inert fixed-position mobile nav drawer).

## 0.9.22

- Indexing: the deployment is now deliberately non-indexed. Every HTML route emits `noindex, nofollow`; robots.txt disallows all crawlers; the sitemap is an empty valid urlset; RSS is no longer published; `_headers` carries `X-Robots-Tag`. Flip `src/data/site/indexing.ts` to re-enable indexing later.

## 0.9.21

- Footer bottom bar: copyright + credit are now one meta group; Back to top + Back to home are one action group with a divider. On mobile the meta stacks cleanly and the two actions sit side by side instead of four loose centred rows.

## 0.9.20

- Reading progress bar: fades out once it reaches 100%, and comes back if the reader scrolls up. Reduced-motion users get an instant hide instead of a fade.

## 0.9.19

- SEO: BreadcrumbList now parses the visible trail on every page type; 114/114 structured breadcrumb sets match the rendered names, including truncated archive/post labels.
- SEO: tool breadcrumbs use the visible short tool label; no more full marketing title in the trail.
- SEO: post SEO titles strip emoji and decoded entities before the 60-character cap, removing the misleading ellipsis on the Android storage guide.

## 0.9.18

- SEO: About meta/OG/Twitter description now says 41 tested guides, not 240+; source and search index corrected.
- SEO: BreadcrumbList now mirrors the visible trail on archive/tag/all-posts/author pagination (Home > All posts > Category > Page N), not just Home + page name.
- SEO: noindex the five archives whose only posts are noindexed (`/category/ai/`, `/category/gutenberg/`, `/category/android/android-tutorials/`, `/tag/docker/`, `/tag/redis/`); sitemap 97 -> 92.
- SEO: all 92 indexable descriptions normalized to 150-160 characters with no mid-word ellipsis; About description fixed at 160.
- SEO: sitemap lastmod now emitted only for posts with a real datePublished (25/92), not build mtimes.
- SEO: Pinterest share media points at the page OG image; WebSite SearchAction targets `/search/?s=`; RSS excludes noindexed posts.
- SEO: remove emoji from the Android storage SEO title where it was forcing an ellipsis.

## 0.9.17

- SEO: noindex all 15 posts under 400 words (including four demo captures and the 96-word case-study post); sitemap 109 -> 97. Content stays live for existing links but is not offered for indexing.
- SEO: rebuild `/case-studies/` as a real portfolio hub with the law-firm challenge, strategy, four reported results and service/contact links.
- SEO: expand tag archive descriptions from ~70 to ~146 characters; add `<lastmod>` to every sitemap URL (97/97).
- SEO: keep the `noindex, follow` and self-canonical contract on the remaining 97 indexable routes.

## 0.9.16

- SEO: base-prefix captured root-relative links (`/contact/`, `/category/...`, `/search/`, `/disclaimer/`) so GitHub Pages no longer serves them as domain-root 404s; 41 broken internal links -> 0 real broken links.
- SEO: noindex the search results, 404 and offline pages; remove the search page from the sitemap. Sitemap 114 -> 109 URLs.
- SEO: noindex the four demo/test posts (`ai-post-1`, `deepseek-harness`, `gutenberg-elements-showcase`, image showcase) and remove them from the sitemap.
- SEO: link the orphaned `/services/` page from the footer; every page now links to it.
- Schema: BlogPosting now carries datePublished/dateModified from the captured header; BreadcrumbList is emitted server-side because captured inline JSON-LD was stripped by the sanitizer.
- Schema: WebPage/CollectionPage/ProfilePage/Person on page types; SoftwareApplication on tool pages.
- SEO: invalid `?gwill_og=` social images fall back to the article cover or the branded default; zero `gwill_og` OG URLs remain.
- SEO: titles capped at 60 characters without a truncated brand suffix; unique descriptions retained; about page claim corrected from 240+ to the actual 41 guides.
- Content: removed the Gutenberg demo's dead monthly-archive links from the rendered page.
## 0.9.15

- Performance: retained the external theme stylesheet after a live inline trial regressed home to 58 / 3.3 s TBT; inlined the clickjacking guard with its CSP hash.
- Performance: preload the homepage hero image and article cover image from the real `srcset`/`sizes` candidates.
- Performance: remove the initial hero fade so the first slide paints immediately; animate only slide changes.
- Performance: register the service worker during idle rather than the load event.
## 0.9.14

- Cross-browser audit fixes: Safari <15 card-thumbnail aspect-ratio fallback; Safari <16 overflow:clip fallback that preserves sticky headers.
- Longhand top/right/bottom/left before the remaining bare `inset:0` rules (comment avatars, JSON highlight layer).
- iOS: all tool text-like controls now 16px at ≤767px; the four native `type=search` fields use `type=text` + `inputmode`/`enterkeyhint` so iOS cannot inflate their height.
- Lightbox uses `80dvh`/`70dvh` with `vh` fallbacks; bell on-state keeps a `--green-dim` fallback before `color-mix`.
- Sanitizer preserves `enterkeyhint`, `spellcheck` and `autocapitalize` on captured tool inputs.
## 0.9.13

- Fixed the WCAG 2.2 AA audit findings: captured `label[for]` survives sanitisation; remaining tool controls have explicit names.
- Named the drawer submenu buttons; config language control is a labelled group with pressed states; comment sort exposes its selected state.
- Skip link now focuses main; search Escape returns focus to the toggle; bottom-bar Menu exposes its dialog state; Notify's name includes its visible text.
- Raised tool code-comment contrast to 4.82:1 and functional control borders to >=3:1 (`--border-control`).
- Tool previews are labelled focusable regions; JSON's hidden highlight layer is no longer focusable; wp-config gained its H2.
- Carousel dots are a labelled group with `aria-current`; the reaction picker has `aria-controls`, first-item focus and arrow keys; empty category badges are spans; every button has an explicit type.
## 0.9.12

- Restore the WordPress-style footer ending: one centred column for copyright, credit, Back to top and Back to home.
- The credit link no longer inherits the full-width 44px footer-link rule, so "Designed & built by G-will Chijioke" stays on one centred line.
- Back to top and Back to home keep 44px touch targets; desktop footer row stays a single aligned row.
## 0.9.11

- Responsive audit fixes: 1024px coarse-pointer tablets now get the mobile drawer and split-tap submenus instead of the desktop hover nav.
- Raised the brand link, category/tag badges, footer utility links, comment close/sort/reaction/reply controls and comment search to 44px targets.
- Comment search is 16px; htaccess tool inputs and textareas are 16px with 12px field labels and 13px descriptions.
- Added hero `srcset` and card `sizes` so phones download the 300px variant instead of the 1024px master.
- Card excerpts are 14px on phones; documented the canonical responsive breakpoint contract in `docs/RESPONSIVE-BREAKPOINTS.md`.
## 0.9.10

- Footer bottom utility links now share a two-column 44px grid on phones, preserving a compact footer while keeping the touch targets clear.
## 0.9.9

- Disabled newsletter CTA now reads "Coming soon" with a muted control state; no active-looking dead button.
- Mobile touch targets: section links, footer links and author socials now meet 44px; phone carousel drops the crowded dot row and keeps 44px arrows plus pause.
- Carousel dots use roving tabindex and Left/Right/Home/End keys, so keyboard users no longer tab through every dot.
- Removed the unshipped Space Grotesk display token; page titles and card titles now use the mono family consistently.
- Unified icon controls at 44x44 with the 8px control radius.
- Taxonomy pages hide the duplicate terminal eyebrow.
- Tool checkboxes are custom 24px controls; the sanitizer now preserves `checked`, so defaults generate output again.
- Tool adds a jump-to-output link; homepage card copy has no em dashes; a build gate prevents them returning.

## 0.9.8

- Documented the data-source/freshness contract and declared captured content a frozen build-time snapshot.
- Reduced the search index to 2,000-character snippets and stopped forcing revalidation on static index fetches.
- Removed the dead WordPress REST search fallback; failed indexes now show the existing search error state.
- Comments now use 20-item pages with Load more, derive the total from `X-WP-Total`, and fetch reactions in parallel with the first thread request.
- Added client and Pages Function timeouts; removed the global Cloudflare `purge_everything` hook in favour of the 60-second comments TTL.
- Search index is now network-first in the service worker; cache names use the package version + commit build ID.
- Comment bridge 1.3.0.

## 0.9.7

- Added a checked-in Cloudflare Pages configuration, deploy workflow, preview-aware origins, and post-deploy health probe.
- Added explicit edge/browser cache rules for HTML, hashed Astro assets, uploads, generated feeds, the service worker, and `/api/*`.
- Added an optional cached comments Pages Function plus WordPress cache-purge hooks and preview-origin CORS.
- Removed executable inline scripts; CSP now hashes JSON-LD and uses data attributes for search/comments config.
- Restored the mobile drawer `Start here` CTA, moved the footer outside the sticky-header container, and restored the sticky-ad close control.
- Added `offline.html`, canonical redirects for legacy paths, and `_redirects`/cache headers in the build output.
- Service worker v58.

## 0.9.6

- Centralized route generation and validated captured JSON with Zod; duplicate slugs/routes now fail the build.
- Split content data from site config, moved raw HTML fragments to `.html` files, and added strict TypeScript config.
- Extracted shared nav/media components and removed dead component props.
- Scoped client scripts to the pages that use them; comments helpers split into a utils module.
- Added shared search client, disabled the unavailable newsletter form accessibly, moved carousel `aria-live` to a dedicated region, and restored cookie-banner focus.
- Minified shipped CSS and added build gates for image dimensions and stale content origins.
- Service worker v57.

## 0.9.5

- Store each post's WordPress comment ID explicitly in its JSON and prefer that value over scraping the captured `articleClass`.
- Comments stay attached to the correct thread after a WordPress re-import or content migration.
- Service worker v56.

## 0.9.4

- Portable deployment config: `SITE_ORIGIN`, `BASE_PATH`, `PUBLIC_COMMENTS_ORIGIN`, `PUBLIC_CMS_ORIGIN` and `SITE_NAME` now flow through Astro, feeds, search, optimization and edge headers.
- Fixed `BASE_PATH=/` root-domain builds. The search index no longer produces a protocol-relative base, and WebP optimization works at root.
- Captured content now uses deployment tokens instead of absolute qzz URLs; generated links, media, share URLs and JSON-LD resolve to the active site.
- Comments API origin, CSP and CORS are configurable; the optimizer no longer forces the old qzz origin.
- Generated `robots.txt`, domain-neutral manifest/RSS/page titles, and Node/Python requirements documented.
- Service worker v55.

## 0.9.3

- Fixed the HTML sanitizer stripping SVG geometry and casing. `viewBox`, `preserveAspectRatio`, line coordinates, circle radii and rect dimensions are now preserved.
- Restores the mobile Menu hamburger, footer social icons, post share icons, author-box icons and every other sanitized SVG on the site.
- Service worker v54.

## 0.9.2

- Optional native X post now uses X's official widget renderer on demand. It calculates its own iframe height and keeps its dark theme, so no white band or dead space remains below the tweet.
- The custom card remains the default and still makes zero X requests until Load original is pressed.
- CSP allows the X widget only for that explicit opt-in.
- Service worker v53.

## 0.9.1

- X embeds now use X's `twttr.private.resize` message to set the iframe to its real height, removing the white band below short tweets.
- Rewrote the comments, error, cookie, search and README copy in a plainer human voice.
- Disabled the notification bell and mobile Notify tab until a real push backend ships.
- Tightened stale code comments and removed the server em-dash message.
- Service worker v52.

## 0.9.0

- Cleanup batch.
- Moved test and playground posts to `tests/fixtures/posts/`; removed their cards and post-nav links from production listings.
- Removed the unfinished speed-test route and its generator/output references.
- Removed legacy `post.json`, `post-body.html`, unused `search.json`, dead category-filter JS/CSS and the `theme.css.orig-live` backup.
- Removed 8 duplicate font weights, old `gwill-brand` OG cache, old OG defaults, the empty Nginx log and compiled Python cache.
- Replaced the 264 KB demo WAV with a 36 KB MP3 and updated the demo post.
- Moved one-off QA scripts to `scripts/audits/`; added a working `npm run check`.
- Generated RSS, sitemap and search-index files are now ignored build outputs; the sitemap is rebuilt at 114 URLs.
- Enabled HTML compression and fixed stale comments and broken author/category links.
- Service worker v51.

## 0.8.0

- Security hardening batch.
- Captured WordPress HTML is sanitized through a strict allowlist before `set:html`, including posts, captured pages, tools, footer, tab bar and ad variants. Scripts, event handlers, dangerous URLs and invalid iframes are removed.
- JSON-LD uses an escaped serializer for `<`, `>` and `&`.
- Comments parse HTML with inert `DOMParser`; comment and category-filter responses no longer pass untrusted HTML straight into `innerHTML`.
- Embed iframe URLs are restricted to HTTPS allowlisted providers.
- X cards keep the custom dark design; the optional native X post is a direct dark-themed iframe, not a third-party script.
- Comment bridge adds signed guest tokens, per-IP and per-post rate limits, Cloudflare-aware client IPs, generic error responses and production CORS origins only.
- Added CSP and referrer meta, a frame-guard fallback, and `_headers` for Cloudflare/Netlify edge deployment.
- GitHub Actions pinned to commit SHAs; checkout credentials are not persisted.
- Service worker v50.

## 0.7.2

- X card now uses the official X logo SVG instead of a text glyph.
- Native X embed is forced to X's dark theme with `data-theme="dark"` before the optional load. Verified iframe URL carries `theme=dark`.
- Native X internals remain cross-origin and cannot be CSS-overridden from this site.
- Service worker v49.

## 0.7.1

- X/Twitter: replaced the click-to-load facade with a permanent custom dark tweet card. Each card shows the handle, tweet text, date, a View on X link and an optional Load original button.
- The native X widget, which is light-only, loads only after the optional button is pressed. Default page load makes zero X requests.
- Added URL scheme validation for tweet links and a Back to compact card control after loading the native widget.
- Service worker v48.

## 0.7.0

- SEO: all 122 pages now self-canonicalize to the live GitHub Pages URL instead of the old WordPress host.
- SEO: rewrote all 611 internal old-host links, schema URLs and media URLs to the live site.
- SEO: added robots.txt with sitemap reference; generated a 116-URL canonical sitemap covering posts, pages, categories and tags.
- SEO: added BlogPosting JSON-LD to posts, cleaned titles/descriptions, removed broken entities and em dashes from metadata, added missing avatar alt text, differentiated tag archive titles and noindexed test pages.
- Removed the empty exposed file-manager backup page.
- Service worker v47.

## 0.6.10

- Removed remaining user-visible em dashes from search fallback and comment success messages.
- Service worker v46.

## 0.6.9

- Removed the em dash from the default OG card copy and the OG/Twitter alt text.
- Moved the corrected card to /og-default-v3.png for social cache busting.
- Service worker v45.

## 0.6.8

- Replaced the hideous default OG card with a 1200×630 terminal-editorial card: correct tech.gwillchijioke.com domain, no server IP, no truncated headline, strong thumbnail legibility.
- Added a cache-busting /og-default-v2.png path and updated OG/Twitter alt text.
- Service worker v44.

## 0.6.7

- Accessibility: tag-cloud links now sit above an overlapping in-content ad target; post Accessibility reaches 100.
- Accessibility: mobile Notify label-in-name, duplicate link names, and facade/author accessible names are clean.
- Verified Lighthouse: home Accessibility 100, post Accessibility 100. Home Best Practices 96 remains only because the supplied mobile ad creative is 320×100 while its slot expects 432×135 at DPR 1.5; a higher-res creative is required.

## 0.6.6

- Accessibility: mobile Notify accessible name now includes its visible label ("Notify: enable notifications").
- Accessibility: removed self-added aria-labels from author/external/facade links so the visible text remains the accessible name; kept distinct "View all <category> guides" labels for duplicate section links.
- Accessibility: tag-cloud links are raised above adjacent ad overlays so their 44px targets remain fully clickable.
- Service worker v42.

## 0.6.5

- Accessibility: fixed the mobile Notify tab contrast failure — it was using the 6%-opacity `--green-dim` token as text; now solid green with an accessible blocked state.
- Accessibility: duplicate "View all" section links and the two G-will Chijioke links now have distinct accessible names.
- Service worker v41.

## 0.6.4

- Performance: post cover image is preloaded before the stylesheet and decoded synchronously for LCP; verified the 768px WebP candidate is the LCP resource with no duplicate fetch.
- Performance: remaining third-party iframe (Spotify) is lazy-loaded, so it does not fire on the initial article load.
- Service worker v40.

## 0.6.3

- Performance: added layout/style containment to repeated cards and ad slots; isolated layout recalculation without changing page height or reveal behavior.
- Verified home document height unchanged at 14,752px; offscreen cards still wait for IntersectionObserver.
- Service worker v39.

## 0.6.2

- Performance: minified all 16 hand-written scripts (148 KB → 62 KB) at build time using esbuild; generated Astro bundles were already minified.
- Build pipeline now runs `scripts/minify-js.mjs` after the image/embed optimizer.
- Service worker v38.

## 0.6.1

- Performance: card image rings only animate while the image is near the viewport and loading; loaded images stop the animation.
- Performance: ad-slot rings are now static (six empty slots were animating forever offscreen). The "Ad loading…" label stays.
- Reduced running animations on home from 18 to 5; SW v37.

## 0.6.0

- Performance: removed the duplicate immediate `.reveal` animation. Every offscreen card was layerizing and animating on load; reveal now runs only when IntersectionObserver marks the element visible.
- This targets the measured home/post layout + paint blocking time without changing the reveal feature.
- Service worker v35.

## 0.5.9

- Performance: X/Twitter embeds are now click-to-load facades. The eager `platform.x.com/widgets.js` is stripped at build time and loaded only when a reader opens the tweet (removes ~350 KB and a third-party iframe from initial load).
- Performance: local article images now point at their existing `.webp` variants (2,360 image tags rewritten); JPEG originals remain for direct URLs/social metadata.
- Build adds `scripts/optimize-build.py` after Astro so every deploy gets the same treatment.
- Service worker v34.

## 0.5.8

- Avatar fallbacks: missing/blocked profile images now show the author initial in a stable circle.
- Dates omit the redundant year for same-year comments.
- Thread rails simplified: removed T-junction elbows that read as tangled; kept one clean rail per depth plus indentation, with more breathing room between replies.
- Service worker v33.

## 0.5.7

- Comments design polish: reaction pills now show actual reactions and counts (no misleading three-disc filler), stay in one pill shell, and keep the most-reacted disc on top.
- Reply action is now a muted secondary action instead of neon green.
- Thread hierarchy is rail-led: removed redundant parent labels and reply counters that competed with the rail; child avatars are smaller and deep indentation is capped.
- Service worker v32.

## 0.5.6

- Reaction summary stack now paints the first / most-reacted disc on top (`z-index` 3-2-1) while keeping counts sorted descending.
- Comment hierarchy: removed nested reply boxes, added a subtle threaded rail + elbow connectors, smaller child avatars, and a dedicated `↳ Reply to <parent>` line above the author.
- Deep replies remain indented without card-inside-card clutter.
- Service worker v31.

## 0.5.5

- Collapsed the comment loading state to one compact spinner row (the previous three skeleton rows painted almost invisible and left a ~300px blank gap).
- Tightened the comment form gap below the loading/thread area.
- Removed the WordPress-named fallback from the error card; it now links to this site's guides.
- Service worker v30.

## 0.5.4

- Fixed invisible comment loading skeleton: undefined `--surface-3` made the gradient transparent; skeleton now uses a visible white-alpha shimmer and hairline border.
- Removed the WordPress-named fallback from the comment error card; it now offers Retry and "Read other guides" on this site.
- Service worker v29.

## 0.5.3

- Premium comments loading state: neon spinner, "Loading discussion…" label and three comment skeletons.
- Failure state with Retry and "Open on WordPress" fallback; retry restores the thread without a reload.
- `aria-busy` set during loading and cleared on success/error.
- Service worker v28.

## 0.5.2

- Inline reply: Reply now opens a compact form inside the comment being answered, posting with that comment as its parent.
- Reaction discs get a consistent inner padding ring; thumbs-up and flame received small optical offsets so all white glyphs sit centered without clipping.
- Laugh tears adjusted to cheek height, clear of the mouth.
- Service worker v26.

# Changelog

All notable releases for the gwillchijioke tech Astro port.

## 0.5.1

- Adjusted laugh tears upward and outward to cheek height so they no longer read as a moustache or touch the mouth.
- Added this changelog and a project README.
- Service worker cache bumped to v24.

## 0.5.0

- Lowered and reduced laugh tears; kept spaced closed eyes, white upper teeth and pink tongue.
- Service worker v23.

## 0.4.9

- Spaced the laugh eyes: width reduced from 3.6 to 2.4 units with a 2.8-unit gap, removing the X/dead-face read.
- Service worker v22.

## 0.4.8

- Ported the mobile table of contents from each post's h2/h3 headings; 36 posts now have a working mobile TOC.
- Added a reliable back-to-top handler that lands at exactly scroll position 0 and clears the hash.
- Refined laugh geometry against the reference (eyes, mouth, teeth, tongue).
- Service worker v21.

## 0.4.7

- Added a content-scoped reading progress bar on posts only; it completes at the post-content footer, not the site footer.
- Made the laugh upper teeth white; retained pink tongue.
- Service worker v19.

## 0.4.6

- Fixed the share row: Copy link now copies the current page and shows a green check with "Copied link".
- Repointed all share targets (X, LinkedIn, Facebook, WhatsApp, Telegram, Threads, Reddit, Pinterest) to the current published URL.
- Deploy workflow no longer cancels concurrent runs; duplicate push/manual runs had produced false red checks.
- Service worker v18.

## 0.4.5

- Rest reaction summary shows three discs (like, love, fire); laugh appears only when it ranks in the top three, and always in the picker.
- Service worker v17.

## 0.4.4

- Replaced separate reaction buttons with a Facebook-style overlapping disc summary and compact picker.
- Lazy comment loading: no comment count until the rail nears the viewport, no thread until opened, comments CSS on post pages only.
- Service worker v15.

## 0.4.3

- Reworked the laugh glyph to closed chevron eyes, tears, open mouth with upper teeth and tongue.
- Fixed the mobile toolbar flex-basis bug that created a 220px void between search and sort.
- Removed the redundant closed-rail bottom reserve.

## 0.4.0

- Click-to-open discussion rail: closed trigger with count, sort (newest/oldest/top), thread search, nested replies and guest composer.
- WordPress reactions added through commentmeta.
- Service worker v5.

## 0.3.1

- PWA native install prompt no longer suppressed; service worker registration hardened.
- Service worker v4.

## 0.3.0

- Comments on every post using approved WordPress comments and a scoped guest submit endpoint.
- Installable PWA: manifest, service worker and install registration.
- Initial secret redaction and lazy-loaded comment section.

## 0.2.2

- Search results page updates live as you type with URL sync, no reload.
- WordPress `?s=` / `?q=` support.

## 0.2.1

- Search upgraded to full-text ranking with Damerau-Levenshtein typo tolerance, stemming, compound matching and editorial weighting.

## 0.2.0

- Restored all 101 WordPress sitemap URLs: 47 posts, categories, tags, case studies, services, speed test and pagination.
- Added working header/dropdown search and `/search/` page with an 81-item index.

## 0.1.0

- Initial Astro port of the GWill tech theme at exact document-height parity.
- All 18 tools ported with their verbatim per-tool CSS and JS.
