/**
 * MD-5 guest identity tests: single-flight ensureGuest, adopt-the-echo
 * (X-Vibe-Guest header / JSON `guest`), and the comments.js load path
 * (one /api/guest mint on load, stored legacy token carried on requests).
 *
 * Run: node --test tests/
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const UTILS = readFileSync(new URL('../public/js/comments-utils.js', import.meta.url), 'utf8');
const COMMENTS = readFileSync(new URL('../public/js/comments.js', import.meta.url), 'utf8');

function loadUtils() {
  const sandbox = { window: {}, DOMParser: class { parseFromString() { return { body: { querySelectorAll: () => [], textContent: '' } }; } } };
  vm.createContext(sandbox);
  vm.runInContext(UTILS, sandbox);
  return sandbox.window.GwillCommentsUtils;
}

const U = loadUtils();

const LEGACY = 'old-token-123';
const FRESH = 'minted-token-0123456789abcdef0123456789';

function response(status, headers, body) {
  const h = {};
  Object.keys(headers || {}).forEach((k) => { h[k.toLowerCase()] = headers[k]; });
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => h[String(name).toLowerCase()] ?? null },
    json: async () => body
  };
}

test('createGuestManager: ensure() is single-flight (two callers, one mint)', async () => {
  let fetches = 0;
  const writes = [];
  const mgr = U.createGuestManager({
    read: () => '',
    write: (t) => writes.push(t),
    fetchToken: () => { fetches += 1; return new Promise((r) => setTimeout(() => r(FRESH), 5)); }
  });
  assert.equal(mgr.current(), '');
  const [a, b] = await Promise.all([mgr.ensure(), mgr.ensure()]);
  assert.equal(a, FRESH);
  assert.equal(b, FRESH);
  assert.equal(fetches, 1, 'two concurrent callers must share one /api/guest mint');
  assert.deepEqual(writes, [FRESH]);
  // A later call resolves the held token without another mint.
  assert.equal(await mgr.ensure(), FRESH);
  assert.equal(fetches, 1);
});

test('createGuestManager: shape-valid legacy token is kept, not re-minted', async () => {
  let fetches = 0;
  const mgr = U.createGuestManager({
    read: () => LEGACY,
    write: () => {},
    fetchToken: () => { fetches += 1; return Promise.resolve(FRESH); }
  });
  assert.equal(mgr.current(), LEGACY);
  assert.equal(await mgr.ensure(), LEGACY);
  assert.equal(fetches, 0);
});

test('createGuestManager: malformed stored token is dropped and re-minted once', async () => {
  let fetches = 0;
  const mgr = U.createGuestManager({
    read: () => 'x',
    write: () => {},
    fetchToken: () => { fetches += 1; return Promise.resolve(FRESH); }
  });
  assert.equal(mgr.current(), '');
  assert.equal(await mgr.ensure(), FRESH);
  assert.equal(fetches, 1);
});

test('adopt(): header wins, JSON guest is the fallback, invalid echoes are ignored', () => {
  const writes = [];
  const mgr = U.createGuestManager({ read: () => '', write: (t) => writes.push(t), fetchToken: () => Promise.resolve(FRESH) });
  // header echo
  assert.equal(mgr.adopt(response(200, { 'X-Vibe-Guest': LEGACY }), {}), LEGACY);
  assert.equal(mgr.current(), LEGACY);
  // same token → no write
  mgr.adopt(response(200, { 'X-Vibe-Guest': LEGACY }), null);
  assert.deepEqual(writes, [LEGACY]);
  // JSON guest fallback when the header is absent
  assert.equal(mgr.adopt(response(200, {}, { guest: 'json-guest-token-1' }), { guest: 'json-guest-token-1' }), 'json-guest-token-1');
  // malformed / empty echo → keep the held token
  assert.equal(mgr.adopt(response(200, { 'X-Vibe-Guest': '!!' }), null), 'json-guest-token-1');
  assert.equal(mgr.adopt(null, null), 'json-guest-token-1');
  assert.deepEqual(writes, [LEGACY, 'json-guest-token-1']);
});

test('createGuestManager: a failed mint clears the in-flight promise so the next call retries', async () => {
  let fetches = 0;
  const mgr = U.createGuestManager({
    read: () => '',
    write: () => {},
    fetchToken: () => { fetches += 1; return fetches === 1 ? Promise.reject(new Error('boom')) : Promise.resolve(FRESH); }
  });
  await assert.rejects(mgr.ensure(), /boom/);
  assert.equal(await mgr.ensure(), FRESH);
  assert.equal(fetches, 2);
});

/* ── comments.js load path (minimal fake DOM + fake fetch) ───────────────── */

function fakeElement() {
  return {
    dataset: {},
    hidden: false,
    innerHTML: '',
    className: '',
    textContent: '',
    value: '',
    disabled: false,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, removeAttribute() {},
    addEventListener() {}, removeEventListener() {},
    querySelector: () => null, querySelectorAll: () => [],
    focus() {}, closest: () => null
  };
}

function loadComments({ storedGuest, handler }) {
  const store = new Map();
  if (storedGuest !== undefined) store.set('gwill_comment_guest_token', storedGuest);
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); }
  };
  const calls = [];
  const fetch = (url, opts) => {
    const headers = (opts && opts.headers) || {};
    calls.push({ url: String(url), method: (opts && opts.method) || 'GET', headers: { ...headers } });
    return Promise.resolve(handler(String(url), opts, calls.length));
  };
  const list = fakeElement();
  const root = fakeElement();
  const document = {
    getElementById: (id) => (id === 'comments' ? root : id === 'comment-list' ? list : null),
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: () => fakeElement()
  };
  class FakeIO { observe() {} disconnect() {} }
  const window = {
    __GWILL_COMMENTS__: { postId: '98', apiOrigin: 'https://comments.example' },
    IntersectionObserver: FakeIO
  };
  const sandbox = {
    window, document, localStorage, fetch,
    location: { hash: '#comments', pathname: '/x/', search: '' },
    history: { replaceState() {} },
    IntersectionObserver: FakeIO,
    DOMParser: class { parseFromString() { return { body: { querySelectorAll: () => [], textContent: '' } }; } },
    AbortController, setTimeout, clearTimeout, console
  };
  vm.createContext(sandbox);
  vm.runInContext(UTILS, sandbox);
  vm.runInContext(COMMENTS, sandbox);
  return { calls, store, list };
}

const flush = (ms = 30) => new Promise((r) => setTimeout(r, ms));

function defaultHandler(overrides = {}) {
  return (url, opts) => {
    if (url.endsWith('/api/guest')) {
      return response(200, { 'X-Vibe-Guest': FRESH }, { token: FRESH });
    }
    if (url.includes('/api/reactions?')) {
      const sent = ((opts && opts.headers) || {})['X-Vibe-Guest'] || '';
      if (overrides.reactions) return overrides.reactions(url, opts, sent);
      return response(200, { 'X-Vibe-Guest': sent }, { counts: { '7': { like: 0, heart: 0, fire: 0, laugh: 0 } }, mine: {} });
    }
    if (url.includes('/api/comments?')) {
      const sent = ((opts && opts.headers) || {})['X-Vibe-Guest'] || '';
      if (overrides.comments) return overrides.comments(url, opts, sent);
      return response(200, { 'X-Total': '1', 'X-TotalPages': '1', ...(sent ? { 'X-Vibe-Guest': sent } : {}) }, []);
    }
    return response(404, {}, {});
  };
}

test('comments.js load: fresh profile mints ONCE (ensureGuest single-flight) and carries the token', async () => {
  const { calls, store } = loadComments({ storedGuest: undefined, handler: defaultHandler() });
  await flush();
  const guestCalls = calls.filter((c) => c.url.endsWith('/api/guest'));
  assert.equal(guestCalls.length, 1, 'page load must fire /api/guest exactly once');
  const commentCall = calls.find((c) => c.url.includes('/api/comments?'));
  assert.ok(commentCall, 'list request fired');
  assert.equal(commentCall.headers['X-Vibe-Guest'], FRESH, 'list request carries the minted guest token');
  const rxCall = calls.find((c) => c.url.includes('/api/reactions?'));
  assert.equal(rxCall.headers['X-Vibe-Guest'], FRESH);
  assert.equal(store.get('gwill_comment_guest_token'), FRESH);
});

test('comments.js load: legacy stored token is carried (no mint) and a server echo is adopted', async () => {
  const rotated = 'rotated-guest-token-abcdef123456';
  const { calls, store } = loadComments({
    storedGuest: LEGACY,
    handler: defaultHandler({
      reactions: (url, opts, sent) => response(200, { 'X-Vibe-Guest': rotated }, { counts: {}, mine: {} })
    })
  });
  await flush();
  assert.equal(calls.filter((c) => c.url.endsWith('/api/guest')).length, 0, 'valid-shaped stored token must not mint');
  const rxCall = calls.find((c) => c.url.includes('/api/reactions?'));
  assert.equal(rxCall.headers['X-Vibe-Guest'], LEGACY, 'first request carries the stored legacy token');
  assert.equal(store.get('gwill_comment_guest_token'), rotated, 'echoed X-Vibe-Guest adopted into localStorage');
});

test('comments.js load: malformed stored token is re-minted once', async () => {
  const { calls, store } = loadComments({ storedGuest: 'x', handler: defaultHandler() });
  await flush();
  assert.equal(calls.filter((c) => c.url.endsWith('/api/guest')).length, 1);
  assert.equal(store.get('gwill_comment_guest_token'), FRESH);
  const commentCall = calls.find((c) => c.url.includes('/api/comments?'));
  assert.equal(commentCall.headers['X-Vibe-Guest'], FRESH);
});

test('comments.js load: a 401 reactions read adopts the echoed token and retries once', async () => {
  const fresh = 'fresh-read-token-0123456789abcdef';
  let rxCalls = 0;
  const { calls, store } = loadComments({
    storedGuest: LEGACY,
    handler: defaultHandler({
      reactions: () => {
        rxCalls += 1;
        if (rxCalls === 1) return response(401, { 'X-Vibe-Guest': fresh }, { success: false, error: 'guest_invalid' });
        return response(200, { 'X-Vibe-Guest': fresh }, { counts: {}, mine: {} });
      }
    })
  });
  await flush();
  const rx = calls.filter((c) => c.url.includes('/api/reactions?'));
  assert.equal(rx.length, 2, 'one retry after 401');
  assert.equal(rx[0].headers['X-Vibe-Guest'], LEGACY);
  assert.equal(rx[1].headers['X-Vibe-Guest'], fresh);
  assert.equal(store.get('gwill_comment_guest_token'), fresh);
});
