// Node unit tests for the comments render helpers (commentMarkup / reactionBar).
// Locks the B1 child-inherit bug: every node must render its OWN reaction slice.
// Run: node --test scripts/comments-reactions.test.mjs  (npm run test:comments)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../public/js/comments-utils.js', import.meta.url), 'utf8');

// comments-utils runs as a classic browser script: give it a window and a
// minimal inert DOMParser (plainText only asks for textContent after removals).
class FakeBody {
  constructor(html) {
    this.textContent = String(html || '').replace(/<[^>]*>/g, '');
  }
  querySelectorAll() { return []; }
}
class FakeDOMParser {
  parseFromString(html) { return { body: new FakeBody(html) }; }
}

function load() {
  const sandbox = { window: {}, DOMParser: FakeDOMParser };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return sandbox.window.GwillCommentsUtils;
}

const U = load();

function node(comment, depth, counts, mine) {
  return { id: String(comment.id), parent: comment.parent || 0, author_name: comment.author_name || 'Guest', content: { rendered: comment.text || 'hi' }, date: '2026-12-28 10:00:00', children: [] };
}

test('commentMarkup slices counts/mine per node (B1 child-inherit lock)', () => {
  // root: 5 likes, mine=like. child 2: 1 heart, none. child 3: fire 2 + laugh 1, mine=fire.
  const child2 = node({ id: 2, parent: 1, author_name: 'Ada', text: 'first reply' });
  const child3 = node({ id: 3, parent: 1, author_name: 'Bayo', text: 'second reply' });
  const root = node({ id: 1, author_name: 'Root', text: 'root comment' });
  root.children = [child2, child3];

  const ctx = {
    counts: {
      1: { like: 5, heart: 0, fire: 0, laugh: 0 },
      2: { like: 0, heart: 1, fire: 0, laugh: 0 },
      3: { like: 0, heart: 0, fire: 2, laugh: 1 }
    },
    mine: { 1: 'like', 3: 'fire' }
  };

  const html = U.commentMarkup(root, 0, ctx);

  // Split per list item so each assertion is scoped to its own node.
  const parts = html.split('<li class="comment');
  const rootHtml = parts[1];
  const child2Html = parts[2];
  const child3Html = parts[3];

  // root: total 5, mine=like (pressed), like option checked
  assert.match(rootHtml, /data-comment-id="1" data-mine="like"/);
  assert.match(rootHtml, /aria-label="React to this comment\. 5 reactions"/);
  assert.match(rootHtml, /class="react-summary"[^>]*aria-pressed="true"/);
  assert.match(rootHtml, /class="react-option" role="menuitemradio" aria-checked="true" data-reaction-kind="like"/);
  assert.match(rootHtml, /<span class="react-total">5<\/span>/);

  // child 2: its OWN slice — total 1, no mine, heart not picked, no 5s, no like
  assert.match(child2Html, /data-comment-id="2" data-mine=""/);
  assert.match(child2Html, /aria-label="React to this comment\. 1 reaction"/);
  assert.match(child2Html, /class="react-summary"[^>]*aria-pressed="false"/);
  assert.match(child2Html, /<span class="react-total">1<\/span>/);
  assert.match(child2Html, /data-reaction-kind="heart" data-comment-id="2" aria-label="Love, 1 reaction"/);
  assert.doesNotMatch(child2Html, /aria-checked="true"/);
  assert.doesNotMatch(child2Html, /<span class="react-total">5<\/span>/);
  // its summary stack is ONLY heart — never the root's like bubble
  const stack2 = child2Html.match(/<span class="react-stack">(.*?)<\/span><span class="react-total">/)[1];
  assert.match(stack2, /react-heart/);
  assert.doesNotMatch(stack2, /react-like/);

  // child 3: total 3, mine=fire (checked), fire+laugh stack ordered by count
  assert.match(child3Html, /data-comment-id="3" data-mine="fire"/);
  assert.match(child3Html, /aria-label="React to this comment\. 3 reactions"/);
  assert.match(child3Html, /<span class="react-total">3<\/span>/);
  assert.match(child3Html, /aria-checked="true" data-reaction-kind="fire"/);
  assert.doesNotMatch(child3Html, /aria-checked="true" data-reaction-kind="laugh"/);
  assert.doesNotMatch(child3Html, /<span class="react-total">5<\/span>/);

  // Stack order inside child 3: fire (2) before laugh (1).
  const stack3 = child3Html.match(/<span class="react-stack">(.*?)<\/span><span class="react-total">/)[1];
  assert.ok(stack3.indexOf('react-fire') < stack3.indexOf('react-laugh'));
  // Only the kinds with count > 0 are in the stack (2 bubbles).
  assert.equal((stack3.match(/react-disc /g) || []).length, 2);
});

test('reactionBar summary: desc by count, max 3 bubbles, aggregate total', () => {
  const c = node({ id: 10 });
  const html = U.reactionBar(c, { like: 2, heart: 7, fire: 4, laugh: 1 }, 'heart');
  const stack = html.match(/<span class="react-stack">(.*?)<\/span><span class="react-total">/)[1];
  assert.equal((stack.match(/react-disc /g) || []).length, 3);
  assert.ok(stack.indexOf('react-heart') < stack.indexOf('react-fire'));
  assert.ok(stack.indexOf('react-fire') < stack.indexOf('react-like'));
  assert.doesNotMatch(stack, /react-laugh/);
  assert.match(html, /<span class="react-total">14<\/span>/);
  assert.match(html, /aria-label="React to this comment\. 14 reactions"/);
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /data-mine="heart"/);
  assert.match(html, /aria-checked="true" data-reaction-kind="heart"/);
  assert.equal((html.match(/aria-checked="true"/g) || []).length, 1);
});

test('reactionBar zero state: + React prompt bubble, default aria-label', () => {
  const c = node({ id: 11 });
  const html = U.reactionBar(c, { like: 0, heart: 0, fire: 0, laugh: 0 }, '');
  assert.match(html, /react-plus/);
  assert.match(html, /<span class="react-total">React<\/span>/);
  assert.match(html, /aria-label="React to this comment\. 0 reactions"/);
  assert.match(html, /aria-pressed="false"/);
  assert.equal((html.match(/aria-checked="true"/g) || []).length, 0);
  assert.match(html, /data-mine=""/);
});

test('reactionBar ignores an invalid/garbage mine key (single key only)', () => {
  const c = node({ id: 12 });
  const html = U.reactionBar(c, { like: 1 }, 'like,heart'); // old set-like shape never paints two
  assert.equal((html.match(/aria-checked="true"/g) || []).length, 0);
  assert.match(html, /aria-pressed="false"/);
  assert.equal(U.validKind('like'), true);
  assert.equal(U.validKind('like,heart'), false);
  assert.equal(U.validKind(undefined), false);
});

test('all four options render with data-reaction-kind and counts', () => {
  const c = node({ id: 13 });
  const html = U.reactionBar(c, { like: 2, heart: 0, fire: 1, laugh: 0 }, 'like');
  for (const kind of ['like', 'heart', 'fire', 'laugh']) {
    assert.match(html, new RegExp(`data-reaction-kind="${kind}"`));
  }
  assert.equal((html.match(/class="react-option"/g) || []).length, 4);
  assert.match(html, /aria-label="Like, 2 reactions"/);
  assert.match(html, /aria-label="Fire, 1 reaction"/);
});
