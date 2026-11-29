# gwillchijioke tech — Astro

Static Astro port of the GWill tech WordPress theme, deployed on GitHub Pages. The design is intentionally faithful to the WordPress theme; the port adds a working static search, comments, PWA/offline support and post reading tools.

**Live:** https://godschi10.github.io/gwillchijioke-tech-astro/

## Stack

- Astro static build, no runtime server
- GitHub Pages for hosting; GitHub Actions deploy on pushes to `main`
- Self-hosted fonts and images under `public/`
- Comments read/write through the live WordPress REST API; WordPress remains the moderation backend
- PWA manifest + service worker for installability and an offline shell

## Commands

```bash
npm install
npm run build      # redact secrets, generate feeds/search index, build Astro
npm run preview
```

The build runs:

1. `scripts/redact-secrets.py` — strips credential-shaped tokens from captured content
2. `scripts/gen-feeds.mjs` — sitemap and RSS
3. `scripts/gen-search-index.mjs` — full-text search index
4. `astro build`

## Structure

- `src/pages/` — homepage, posts, archives, tools, search, static pages
- `src/data/posts/` — captured post fragments and metadata
- `src/data/pages/`, `src/data/taxonomies/`, `src/data/pagination/` — captured archives and pages
- `src/styles/theme.css` — original theme stylesheet
- `src/styles/premium-borders.css` — border treatment layer
- `src/components/CommentSection.astro` — click-to-open discussion rail
- `public/js/comments.js`, `public/js/share.js`, `public/js/back-to-top.js`, `public/js/reading-progress.js`
- `public/sw.js` — PWA service worker
- `public/search-index.json` — generated search corpus
- `server/gwill-static-comments.php` — WordPress bridge for guest comment submission; deployed separately to the WordPress mu-plugins directory

## Capture and regeneration

Captured surfaces are produced by the scripts in `scripts/`:

- `gen-posts.py` — all published posts from the WordPress sitemap
- `gen-extra-surface.py` — category/tag archives and missed static pages
- `gen-pagination.py` — paginated archives
- `gen-post-tocs.py` — mobile TOC from each post's h2/h3 headings
- `gen-tools.py` — all tool pages plus their CSS/JS

After a fresh capture, regenerate the TOCs and rebuild. Never retype captured markup; rewrite the served bytes.

## Deployment

Push to `main`; `.github/workflows/deploy.yml` builds and deploys to GitHub Pages. The GitLab mirror is pushed when branch protection allows.

## Notes

- Comments use WordPress for storage and moderation; no separate comments service is required.
- The service worker is versioned in `public/sw.js`; bump `VERSION` whenever cached assets change.
- Do not commit secrets. The build redacts captured credential-shaped strings, but check new captures.

## Security baseline

Captured WordPress HTML is treated as untrusted input and sanitized through an allowlist before it is written into the static build. JSON-LD is escaped separately. Comments use inert parsing, reaction guest tokens are server-signed, and embed iframe URLs are restricted to allowlisted HTTPS providers. The site sets a CSP meta policy; response-header controls live in `public/_headers` for an edge host such as Cloudflare or Netlify. GitHub Pages cannot send `X-Frame-Options` or `frame-ancestors`, so a frame-guard fallback is included.

One-off QA probes live in `scripts/audits/`; the production build uses only the scripts named in `package.json`.

Generated RSS, sitemap and search-index files are build outputs. They are generated before Astro copies `public/`, ignored by Git, and should never be hand-edited. Test posts live under `tests/fixtures/posts/` and are excluded from the production post glob.
