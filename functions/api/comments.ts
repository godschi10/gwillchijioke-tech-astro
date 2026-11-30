/**
 * Cloudflare Pages Function: cached public comment thread reads.
 *
 * The browser keeps the direct WordPress REST path for GitHub Pages and for
 * POST/guest-token calls. When built on Cloudflare, PUBLIC_COMMENTS_API_PATH
 * points the comments UI at this function, which adds a short edge cache with
 * stale-while-revalidate and stale-if-error behaviour.
 */
const DEFAULT_COMMENTS_ORIGIN = 'https://gwillchijioke.qzz.io';
const CACHE_TTL_SECONDS = 60;
const STALE_ERROR_SECONDS = 604800;

function json(body: unknown, status: number, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extra,
    },
  });
}

function cacheKey(upstream: URL): URL {
  return new URL(upstream.pathname + upstream.search, 'https://gwill-comments-cache.internal');
}

function withState(response: Response, state: string): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Gwill-Comments-Cache', state);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function cacheableCopy(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', `public, max-age=${CACHE_TTL_SECONDS}, stale-if-error=${STALE_ERROR_SECONDS}`);
  headers.delete('Set-Cookie');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function onRequestGet(context: any): Promise<Response> {
  const request = context.request as Request;
  const env = context.env || {};
  const incoming = new URL(request.url);
  const post = incoming.searchParams.get('post') || '';

  if (!/^\d+$/.test(post)) {
    return json({ error: 'A numeric post id is required.' }, 400);
  }

  const commentsOrigin = String(env.PUBLIC_COMMENTS_ORIGIN || DEFAULT_COMMENTS_ORIGIN).replace(/\/$/, '');
  const upstream = new URL(`${commentsOrigin}/wp-json/wp/v2/comments`);
  upstream.searchParams.set('post', post);
  for (const key of ['per_page', 'order', 'orderby', 'parent', 'page', '_fields']) {
    const value = incoming.searchParams.get(key);
    if (value) upstream.searchParams.set(key, value);
  }
  if (!upstream.searchParams.has('_fields')) {
    upstream.searchParams.set(
      '_fields',
      'id,parent,author_name,date,content,author_avatar_urls',
    );
  }

  const cache = (globalThis as any).caches?.default;
  const key = cacheKey(upstream);
  const cached = cache ? await cache.match(key) : null;

  const fetchFresh = async (): Promise<Response | null> => {
    const response = await fetch(upstream.toString(), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'GWillTech-Pages-Comments/1.0',
      },
      cf: { cacheTtl: CACHE_TTL_SECONDS },
      signal: AbortSignal.timeout(5000),
    } as any);
    if (!response.ok) return null;
    if (cache) await cache.put(key, cacheableCopy(response.clone()));
    return response;
  };

  if (cached) {
    context.waitUntil(fetchFresh().catch(() => null));
    return withState(cached, 'HIT-SWR');
  }

  try {
    const fresh = await fetchFresh();
    if (fresh) return withState(fresh, 'MISS');
  } catch (error) {
    // Fall through to the stale response below.
  }

  if (cached) return withState(cached, 'STALE-ERROR');
  return json({ error: 'Comments are temporarily unavailable.' }, 502);
}
