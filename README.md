# gwillchijioke tech — Astro

This is the static build of my tech site on GitHub Pages. The WordPress content is captured into JSON at build time; WordPress remains the comment backend. Search, comments, PWA support and reading tools are the only additions. See `docs/DATA-SOURCES.md` for the source/freshness contract.

**Live:** https://godschi10.github.io/gwillchijioke-tech-astro/

## Stack

- Astro static build, no runtime server
- GitHub Pages for hosting; GitHub Actions deploy on pushes to `main`
- Self-hosted fonts and images under `public/`
- Comments read/write through the live WordPress REST API; WordPress remains the moderation backend
- PWA manifest + service worker for installability and an offline shell

## SEO contract

- Every indexable page has one canonical URL under `https://godschi10.github.io/gwillchijioke-tech-astro/`.
- `sitemap.xml` is generated from pages with a canonical and no `noindex`; search, 404, offline and demo/test posts are excluded.
- BlogPosting JSON-LD carries dates, author, publisher and image; captured page types carry BreadcrumbList plus WebPage/CollectionPage/ProfilePage.
- Captured root-relative links are base-prefixed at build time; a GitHub Pages project site must never emit `/contact/` for `/gwillchijioke-tech-astro/contact/`.

## Requirements

- Node.js **22.23.4 or newer** (Astro 7 requires it)
- npm
- Python **3.10 or newer** for the two build-time scripts

## Commands

```bash
npm ci
npm run build      # redact secrets, generate feeds/search index, build Astro
npm run preview
```

The build redacts secrets, writes the sitemap/RSS/search index/robots file, runs Astro, then optimizes the output.

## Environment

The build defaults to the current GitHub Pages project. For any other host or a custom domain, export the values before building. They are public URLs, not secrets.

```bash
export SITE_ORIGIN=https://example.com
export BASE_PATH=/                    # root domain
# export BASE_PATH=/blog/             # subdirectory deployment
export PUBLIC_COMMENTS_ORIGIN=https://comments.example.com
export PUBLIC_CMS_ORIGIN=https://cms.example.com
export SITE_NAME="G-will Chijioke"
npm run build
```

`SITE_ORIGIN` must be an origin with no path. `BASE_PATH=/` is supported and tested. `.env.example` lists the same values; the build scripts read exported environment variables, not `.env` automatically.

`PUBLIC_COMMENTS_ORIGIN` is the WordPress API origin used by the comments client and CSP. `PUBLIC_CMS_ORIGIN` is the origin stripped from captured media URLs. Changing either does not require editing generated HTML.

The Comments bridge also accepts additional CORS origins through the `GWILL_COMMENTS_ALLOWED_ORIGINS` environment variable as a comma-separated list.


## Structure

- `src/pages/` — homepage, posts, archives, tools, search, static pages
- `src/data/content/` — captured posts, pages, taxonomies, pagination, tools and home data
- `src/data/site/` — nav, footer, tab bar, ads and comment-origin config
- `src/components/NavList.astro`, `src/components/PostMedia.astro` — shared desktop/mobile nav and post media
- `src/styles/theme.css` — original theme stylesheet
- `src/styles/premium-borders.css` — border treatment layer
- `src/components/CommentSection.astro` — click-to-open discussion rail
- `public/js/comments.js`, `public/js/share.js`, `public/js/back-to-top.js`, `public/js/reading-progress.js`
- `public/sw.js` — PWA service worker
- `public/search-index.json` — generated search corpus
- `server/gwill-static-comments.php` — WordPress bridge for guest comment submission; deployed separately to the WordPress mu-plugins directory

| Script | Purpose | In `npm run build` |
| --- | --- | --- |
| `scripts/redact-secrets.py` | Removes credential-shaped strings from captured JSON | yes |
| `scripts/gen-feeds.mjs` | Writes sitemap, RSS and robots from config | yes |
| `scripts/gen-search-index.mjs` | Writes the static search corpus | yes |
| `scripts/site-env.mjs` | Parses and validates deployment config | imported by config/check/build scripts |
| `scripts/optimize-build.py` | WebP rewrite, metadata cleanup, sitemap, edge headers | yes |
| `scripts/minify-js.mjs` | Minifies shipped public JS and CSS | yes |
| `scripts/health-probe.mjs` | Post-deploy probe for home, search index, robots and SW | no (`npm run health`) |
| `scripts/gen-*.py` | One-off capture/generation tools for new WordPress dumps | no |
| `scripts/audits/*.cjs` | One-off QA probes against live/port | no |

## Capture and regeneration

Captured pages come from the scripts in `scripts/`. Never retype the markup; rewrite the served bytes, review the JSON diff and rebuild.

The JSON corpus is a frozen snapshot, not a live WordPress sync. Editing a WordPress post or page does not update this static site until the capture pipeline is re-run and the resulting commit is deployed. The current ownership and freshness contract is in `docs/DATA-SOURCES.md`.

## Deployment

Push to `main`; `.github/workflows/deploy.yml` builds and deploys to GitHub Pages. The GitLab mirror is pushed when branch protection allows.

## Notes

- Comments use WordPress for storage and moderation; no separate comments service is required.
- The service worker is versioned in `public/sw.js`; bump `VERSION` whenever cached assets change.
- Do not commit secrets. The build redacts captured credential-shaped strings, but check new captures.

## Cloudflare Pages deployment

`wrangler.toml` is the source of truth for a Cloudflare Pages project named `gwillchijioke-tech-astro`. Build command is `npm run build`, output is `dist/`, and the production branch is `main`. `.github/workflows/deploy-cloudflare.yml` deploys production and same-repo PR previews with SHA-pinned actions. Production needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as deploy secrets plus `CF_SITE_ORIGIN` for the canonical custom domain. Preview builds use Cloudflare's `CF_PAGES_URL` and `CF_PAGES_BRANCH` automatically.

`public/_headers` carries security headers and cache rules for hosts that honour it. `functions/api/comments.ts` provides an optional short-lived edge cache for public comment reads when `PUBLIC_COMMENTS_API_PATH=/api/comments` is set; GitHub Pages keeps the direct WordPress REST path. `npm run health -- <origin>` is the post-deploy probe.

## Security baseline

Captured WordPress HTML is sanitized before it reaches the build. JSON-LD is escaped, comments are parsed inertly, reaction tokens are signed, and embed iframes are allowlisted. The CSP meta tag is live. Full response headers belong in `public/_headers` behind Cloudflare or Netlify because GitHub Pages cannot send them.

One-off QA probes live in `scripts/audits/`; the production build uses only the scripts named in `package.json`.

Generated RSS, sitemap and search-index files are build outputs. They are generated before Astro copies `public/`, ignored by Git, and should never be hand-edited. Test posts live under `tests/fixtures/posts/` and are excluded from the production post glob.
