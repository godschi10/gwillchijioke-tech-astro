/**
 * Unit tests for public/js/comments-utils.js (the pure helpers the comments
 * surface uses). Run with:  node --test tests/    (no browser, no deps).
 *
 * comments-utils.js is a classic-script IIFE that hangs its API on
 * window.GwillCommentsUtils, and plainText() parses through DOMParser. Here it
 * is evaluated in a vm context with a tiny DOMParser shim that only does the
 * HTML→text conversion the fixtures need (strip tags, <br>/block → newline,
 * decode entities) — enough to exercise plainText/commentMarkup end to end.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SRC = readFileSync(new URL('../public/js/comments-utils.js', import.meta.url), 'utf8');

function decodeEntities(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, '&');
}

function htmlToText(html) {
  let s = String(html);
  s = s.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/?(?:p|div|li|blockquote|h[1-4])\b[^>]*>/gi, '\n');
  s = s.replace(/<[^>]+>/g, '');
  return decodeEntities(s);
}

class FakeBody {
  constructor(html) { this.html = html; }
  querySelectorAll() { return []; }
  get textContent() { return htmlToText(this.html); }
}

class ShimDOMParser {
  parseFromString(html) { return { body: new FakeBody(String(html)) }; }
}

function loadUtils() {
  const window = {};
  const sandbox = { window, DOMParser: ShimDOMParser, console };
  vm.runInNewContext(SRC, sandbox, { filename: 'comments-utils.js' });
  return window.GwillCommentsUtils;
}

const U = loadUtils();

// Arrays/objects built inside the vm context have their own prototypes, so
// deepStrictEqual needs plain JSON copies.
const plain = (v) => JSON.parse(JSON.stringify(v));

/* ── entities (audit B4) ──────────────────────────────────────────────────── */

test('esc and plainText: AT&T round-trips once, never double-escaped', () => {
  assert.equal(U.esc('AT&T'), 'AT&amp;T');
  assert.equal(U.plainText('<p>Q&amp;A &lt;x&gt;</p>'), 'Q&A <x>');
  // The server returns author_name as plain text ("AT&T"); commentMarkup
  // escapes it exactly once for the HTML sink.
  const html = U.commentMarkup({ id: 1, author_name: 'AT&T', content: { rendered: '<p>hi</p>' }, date: '' }, 0);
  assert.match(html, />AT&amp;T</);
  assert.ok(!html.includes('AT&amp;amp;T'), 'author name double-escaped');
  assert.ok(html.includes('AT&amp;T'), 'escaped author missing');
});

/* ── AUTHOR pill (audit B2) ───────────────────────────────────────────────── */

test('commentMarkup renders the AUTHOR pill only for is_author', () => {
  const author = U.commentMarkup({ id: 7, author_name: 'G-will Chijioke', is_author: true, content: { rendered: '<p>hi</p>' } }, 0);
  assert.ok(author.includes('<span class="comment-author-badge">AUTHOR</span>'));
  assert.ok(author.includes('fn is-author-fn'));
  for (const v of [false, 0, '0', undefined, null]) {
    const html = U.commentMarkup({ id: 8, author_name: 'Ada', is_author: v, content: { rendered: '<p>hi</p>' } }, 0);
    assert.ok(!html.includes('comment-author-badge'), `pill rendered for is_author=${v}`);
  }
  // String "1" from older payloads counts as true too.
  assert.ok(U.commentMarkup({ id: 9, author_name: 'G', is_author: '1', content: { rendered: '<p>x</p>' } }, 0).includes('AUTHOR'));
});

/* ── reaction slices per comment (MD-3 B1 / audit B13) ────────────────────── */

test('child reactions do not inherit the root slice (per-comment slicing)', () => {
  const thread = {
    id: 1, author_name: 'root', content: { rendered: '<p>root</p>' },
    children: [
      { id: 2, author_name: 'child', content: { rendered: '<p>child</p>' }, children: [] },
      { id: 3, author_name: 'quiet', content: { rendered: '<p>quiet</p>' }, children: [] },
    ],
  };
  const ctx = {
    counts: { '1': { like: 3, heart: 0, fire: 0, laugh: 0 }, '2': { like: 0, heart: 0, fire: 1, laugh: 0 } },
    mine: { '1': 'like', '2': 'fire' },
  };
  const html = U.commentMarkup(thread, 0, ctx);
  const root = html.slice(0, html.indexOf('id="comment-2"'));
  const child2 = html.slice(html.indexOf('id="comment-2"'), html.indexOf('id="comment-3"'));
  const child3 = html.slice(html.indexOf('id="comment-3"'));

  // Root: 3 likes, mine = like.
  assert.ok(root.includes('data-comment-id="1" data-mine="like"'));
  assert.ok(root.includes('aria-label="React to this comment. 3 reactions"'));
  assert.ok(root.includes('<span class="react-total">3</span>'));
  // Child 2: its own fire:1, mine = fire, and none of the root's like:3.
  assert.ok(child2.includes('data-comment-id="2" data-mine="fire"'));
  assert.ok(child2.includes('aria-label="React to this comment. 1 reaction"'));
  assert.ok(child2.includes('<span class="react-total">1</span>'));
  assert.ok(!child2.includes('3 reactions'), 'child inherited the root count');
  assert.ok(child2.includes('data-reaction-kind="fire"') && child2.includes('aria-checked="true"'));
  // Child 3: no counts, no mine → zero state, all four options unpicked.
  assert.ok(child3.includes('data-comment-id="3" data-mine=""'));
  assert.ok(child3.includes('<span class="react-total">React</span>'));
  assert.ok(!child3.includes('aria-checked="true"'));
});

test('reactionBar: one mine key, every option repainted from it', () => {
  const html = U.reactionBar({ id: 5 }, { like: 2, heart: 1 }, 'heart');
  assert.ok(html.includes('data-mine="heart"'));
  assert.ok(!html.includes('data-reaction-kind="like" data-comment-id="5" aria-checked="true" aria-label="Like"'));
  assert.ok((html.match(/aria-checked="true"/g) || []).length === 1, 'exactly one option picked');
  // Invalid mine (or a set-shaped legacy value) is ignored, never crashes.
  assert.ok(U.reactionBar({ id: 5 }, {}, ['like']).includes('data-mine=""'));
});

/* ── UTC parsing (audit B14) ──────────────────────────────────────────────── */

test('parseUTC reads YYYY-MM-DD HH:MM:SS as UTC, not local time', () => {
  // The instant must be exactly 00:30 UTC — the old `new Date(s)` read it as
  // local time, which shifted the calendar day near midnight in any non-UTC zone.
  assert.equal(U.parseUTC('2026-12-29 00:30:00').getTime(), Date.UTC(2026, 11, 29, 0, 30, 0));
  assert.equal(U.parseUTC('2026-12-29 00:30:00').toISOString(), '2026-12-29T00:30:00.000Z');
  assert.equal(U.parseUTC('2026-12-29T00:30:00Z').getTime(), Date.UTC(2026, 11, 29, 0, 30, 0));
  // dateLabel is computed from the UTC instant (same date as the UTC day when
  // the local zone is UTC or ahead; west of UTC it is the previous calendar day
  // by design — local display of a correct instant).
  const d = new Date(Date.UTC(2026, 11, 29, 0, 30, 0));
  const expected = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  assert.equal(U.dateLabel('2026-12-29 00:30:00'), expected);
  assert.equal(U.dateLabel('not-a-date'), '');
});

/* ── reactions response fixture: no `success` key (audit B13 / regression) ── */

test('normalizeReactions accepts the flat GET response with no success key', () => {
  // Exactly what the server's GET reactions returns: counts + mine, no envelope.
  const fixture = { counts: { '1': { like: 2, heart: 0, fire: 0, laugh: 0 }, '2': { like: 0, heart: 0, fire: 1, laugh: 0 } }, mine: { '1': 'like' } };
  assert.ok(!('success' in fixture));
  const applied = U.normalizeReactions(fixture);
  assert.deepEqual(plain(applied.counts), fixture.counts);
  assert.deepEqual(plain(applied.mine), { '1': 'like' });
  // A bogus/unknown kind in mine is dropped (one valid kind per comment only).
  assert.deepEqual(plain(U.normalizeReactions({ counts: { '3': { like: 1 } }, mine: { '3': 'angry' } }).mine), {});
  // No counts map at all → null (caller leaves state as it is).
  assert.equal(U.normalizeReactions({ success: true }), null);
  assert.equal(U.normalizeReactions(null), null);
});

/* ── search dedupe (audit B15) ────────────────────────────────────────────── */

test('searchComments: flat, deduped, decodes entities before matching', () => {
  const thread = [
    { id: 1, parent: 0, author_name: 'Ada', content: { rendered: '<p>Great plan, thanks</p>' }, children: [{ id: 2 }, { id: 3 }] },
    { id: 2, parent: 1, author_name: 'Bob', content: { rendered: '<p>meh</p>' } },
    { id: 3, parent: 1, author_name: 'Cy', content: { rendered: '<p>great plan indeed</p>' } },
    { id: 4, parent: 0, author_name: 'AT&T', content: { rendered: '<p>Q&amp;A: billing</p>' } },
  ];

  const great = U.searchComments(thread, 'great');
  assert.deepEqual(plain(great.map((c) => c.id)), [1, 3], 'parent + matching child, no duplicates');
  for (const c of great) assert.deepEqual(plain(c.children), [], 'results must carry no children');
  // The parent result does not drag its non-matching reply (id 2) along.
  assert.ok(!great.some((c) => c.id === 2));

  // Author match on the decoded name; text match on decoded content.
  assert.deepEqual(plain(U.searchComments(thread, 'at&t').map((c) => c.id)), [4]);
  assert.deepEqual(plain(U.searchComments(thread, 'q&a').map((c) => c.id)), [4]);
  // Case-insensitive, trimmed; empty query → no results.
  assert.deepEqual(plain(U.searchComments(thread, '  GREAT ').map((c) => c.id)), [1, 3]);
  assert.deepEqual(plain(U.searchComments(thread, '   ')), []);
  // A matching parent whose child ALSO matches appears once as a row per comment,
  // never twice.
  const plan = U.searchComments(thread, 'plan');
  assert.equal(plan.length, 2);
  assert.equal(new Set(plan.map((c) => c.id)).size, 2);
});
