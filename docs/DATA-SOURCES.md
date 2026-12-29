# Data Sources

The site has one deliberately narrow dynamic surface: public comments and reactions. Everything else is a build-time snapshot.

## Source contract

| Source | Location | Fetch phase | Changes | Owner |
| --- | --- | --- | --- | --- |
| Posts, pages, taxonomies, pagination, tools, home | `src/data/content/**/*.json` | Astro build | Only when the capture pipeline is re-run and a new commit is deployed | Content |
| Navigation, ads, footer and tab bar config | `src/data/site/**` | Astro build | On a code change | Front end |
| Search index | `scripts/gen-search-index.mjs` → `dist/search-index.json` | Build, then fetched once per browser session | On every content deploy | Build |
| Sitemap, RSS, robots, manifest | Build scripts → `dist/` | Build | On every deploy | Build |
| Public comments (GET) | Comments API `GET /api/comments` (comments.gwillchijioke.qzz.io) | Browser, when the comments panel opens | Continuously | Self-hosted comments service |
| Comment submission / guest token | Comments API `POST /api/comment`, `GET /api/guest` | Browser, on submit or reaction | Continuously | Self-hosted comments service |
| Reactions (GET/POST) | Comments API `GET /api/reactions` and `POST /api/reaction` | Browser, after comments load | Continuously | Self-hosted comments service |
| Optional comments edge cache | `functions/api/comments.ts` | Cloudflare request time when `PUBLIC_COMMENTS_API_PATH=/api/comments` | 60-second TTL | Cloudflare |
| Service-worker offline cache | `public/sw.js` | Browser install/activate/fetch | On build ID change | Front end |

## Ownership boundary

- **Captured content uses `src/lib/routes.ts` + Zod schemas, not Astro content collections.** That is deliberate for this byte-captured port; the route loader is the content layer and must stay the only entry point for posts, pages, taxonomies, pagination and tools.
- **Build-time content is a frozen capture.** Comments are served at runtime by the self-hosted comments service; the captured content files are not a live mirror of any CMS. The content owner must run the capture scripts, review the JSON diff, and deploy.
- **Comments are runtime data.** Never bake comment counts or threads into HTML; the site would serve stale or private data.
- **No user-specific data enters shared HTML.** Guest tokens and reaction identity stay in `localStorage`.
- **Search is static data with a client engine.** The index is generated at build time; it is not a live search API.

## Refresh expectations

| Data | Expected freshness |
| --- | --- |
| Posts/pages/tools/home | At deploy time; manual capture is the update trigger |
| Search index | At deploy time; service worker is network-first for this file |
| Comments/reactions | Live, with a 60-second optional edge cache on Cloudflare |
| Comment count | Same live path; derived from the same comments request where possible |
