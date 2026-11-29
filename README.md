# gwillchijioke tech — Astro

This is the static build of my tech site on GitHub Pages. WordPress is still the design source and comment backend. Search, comments, PWA support and reading tools are the only additions.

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

The build redacts secrets, writes the sitemap/RSS/search index, runs Astro, then optimizes the output.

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

Captured pages come from the scripts in `scripts/`. Never retype the markup; rewrite the served bytes and rebuild.

## Deployment

Push to `main`; `.github/workflows/deploy.yml` builds and deploys to GitHub Pages. The GitLab mirror is pushed when branch protection allows.

## Notes

- Comments use WordPress for storage and moderation; no separate comments service is required.
- The service worker is versioned in `public/sw.js`; bump `VERSION` whenever cached assets change.
- Do not commit secrets. The build redacts captured credential-shaped strings, but check new captures.

## Security baseline

Captured WordPress HTML is sanitized before it reaches the build. JSON-LD is escaped, comments are parsed inertly, reaction tokens are signed, and embed iframes are allowlisted. The CSP meta tag is live. Full response headers belong in `public/_headers` behind Cloudflare or Netlify because GitHub Pages cannot send them.

One-off QA probes live in `scripts/audits/`; the production build uses only the scripts named in `package.json`.

Generated RSS, sitemap and search-index files are build outputs. They are generated before Astro copies `public/`, ignored by Git, and should never be hand-edited. Test posts live under `tests/fixtures/posts/` and are excluded from the production post glob.
