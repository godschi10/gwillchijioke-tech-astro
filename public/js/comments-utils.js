/**
 * Pure helpers for the comments surface. Loaded before comments.js as a
 * classic script; no framework or shared mutable state.
 */
(function () {
  'use strict';

  var REACTIONS = [
    {
      kind: 'like', label: 'Like',
      glyph: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v10H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h3z"/><path d="M7 10l4-7a2 2 0 0 1 3 1.8V9h4.2a2 2 0 0 1 2 2.3l-1 7A2 2 0 0 1 17.2 20H7"/></svg>'
    },
    {
      kind: 'heart', label: 'Love',
      glyph: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>'
    },
    {
      kind: 'fire', label: 'Fire',
      glyph: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path d="M12.1 22.5c4.2 0 7.6-3.3 7.6-7.4 0-3.1-2.1-5.7-3.9-7.5-.3 1.7-1.1 2.9-2.3 3.7.2-2.7-1-5.5-2.6-7.6-.4 3.3-2.4 5-3.6 6.9-.8 1.3-1.3 2.7-1.3 4.3 0 4.1 3.2 7.6 6.1 7.6z"/></svg>'
    },
    {
      kind: 'laugh', label: 'Haha',
      glyph: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.2 7.3l2.4 1.5-2.4 1.5M15.8 7.3l-2.4 1.5 2.4 1.5"/><path d="M7.2 12.3h9.6c0 3.4-2.2 5.9-4.8 5.9s-4.8-2.5-4.8-5.9z" fill="currentColor" stroke="none"/><path d="M8.9 12.6h6.2v0.7c-1 .3-2 .5-3.1.5s-2.1-.2-3.1-.5z" fill="#ffffff" stroke="none"/><path d="M10.1 16.8c.5-.6 1.2-.9 1.9-.9s1.4.3 1.9.9c-.5.6-1.2.9-1.9.9s-1.4-.3-1.9-.9z" fill="#f87171" stroke="none"/><path class="tear" d="M5.7 9.9c-.5.8-.9 1.4-.9 1.9a.9.9 0 0 0 1.8 0c0-.5-.3-1.1-.9-1.9z" fill="currentColor" stroke="none"/><path class="tear" d="M18.3 9.9c.5.8.9 1.4.9 1.9a.9.9 0 0 1-1.8 0c0-.5.3-1.1.9-1.9z" fill="currentColor" stroke="none"/></svg>'
    }
  ];

  // Zero-state glyph (inside the summary pill): a plain plus disc.
  var PLUS_GLYPH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';

  function validKind(k) {
    for (var i = 0; i < REACTIONS.length; i++) {
      if (REACTIONS[i].kind === k) return true;
    }
    return false;
  }

  var SECRET_PATTERNS = [
    /\b[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,40}\b/g,
    /\b\d{6,12}:[A-Za-z0-9_-]{30,45}\b/g,
    /\bsk-[A-Za-z0-9]{20,}\b/g,
    /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
    /\bAKIA[0-9A-Z]{16}\b/g,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g
  ];

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function redact(text) {
    var value = String(text || '');
    SECRET_PATTERNS.forEach(function (pattern) { value = value.replace(pattern, '[redacted]'); });
    return value;
  }

  function plainText(html) {
    // Parse in an inert document. DOMParser does not execute scripts or load
    // resources, unlike assigning untrusted HTML to a live/detached div.
    var parsed = new DOMParser().parseFromString(String(html || ''), 'text/html');
    var holder = parsed.body;
    holder.querySelectorAll('script,style,iframe,object,embed,form,img,svg').forEach(function (el) {
      el.remove();
    });
    holder.querySelectorAll('br').forEach(function (el) { el.replaceWith('\n'); });
    holder.querySelectorAll('p,div,li,blockquote,h1,h2,h3,h4').forEach(function (el) { el.append('\n'); });
    return redact(holder.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function parseUTC(iso) {
    var s = String(iso == null ? '' : iso).trim();
    // "YYYY-MM-DD HH:MM:SS" is UTC (GMStamp); browsers would read it as local
    // time without the Z, shifting the calendar day near midnight (audit B14).
    if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(s)) return new Date(s.replace(' ', 'T') + 'Z');
    return new Date(s);
  }

  function dateLabel(iso) {
    var d = parseUTC(iso);
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var options = { month: 'short', day: 'numeric' };
    if (d.getFullYear() !== now.getFullYear()) options.year = 'numeric';
    return d.toLocaleDateString('en-US', options);
  }

  function reactionDisc(def) {
    return '<span class="react-disc react-' + def.kind + '" aria-hidden="true">' + def.glyph + '</span>';
  }

  // mine is ONE kind key for this comment ("" = none) — never a set. counts is
  // this comment's own {kind: n} slice. Every render repaints all four options
  // from those two values so a stale highlight can never survive a switch.
  function reactionBar(comment, counts, mine) {
    counts = counts || {};
    var id = String(comment.id);
    var mineKind = validKind(mine) ? mine : '';
    var ordered = REACTIONS.filter(function (def) {
      return (Number(counts[def.kind]) || 0) > 0;
    }).sort(function (a, b) {
      return (Number(counts[b.kind]) || 0) - (Number(counts[a.kind]) || 0);
    });
    var total = ordered.reduce(function (sum, def) {
      return sum + (Number(counts[def.kind]) || 0);
    }, 0);

    // Summary pill: up to 3 overlapping bubbles, most-reacted first (desc by
    // count). Zero state = a single "+ React" prompt bubble, no count.
    var stack = total > 0
      ? ordered.slice(0, 3).map(reactionDisc).join('')
      : '<span class="react-disc react-neutral react-plus" aria-hidden="true">' + PLUS_GLYPH + '</span>';
    var totalLabel = total > 0 ? String(total) : 'React';
    var aria = 'React to this comment. ' + total + ' reaction' + (total === 1 ? '' : 's');

    var options = REACTIONS.map(function (def) {
      var count = Number(counts[def.kind]) || 0;
      var picked = mineKind === def.kind;
      var label = def.label + (count > 0 ? ', ' + count + ' reaction' + (count === 1 ? '' : 's') : '');
      return '<button type="button" class="react-option" role="menuitemradio" aria-checked="' +
        (picked ? 'true' : 'false') + '" data-reaction-kind="' + def.kind +
        '" data-comment-id="' + esc(id) + '" aria-label="' + esc(label) + '">' +
        reactionDisc(def) +
        '<span class="react-option-count" aria-hidden="true">' + (count > 0 ? String(count) : '') + '</span>' +
        '</button>';
    }).join('');

    var pickerId = 'reaction-picker-' + id;
    return '<div class="comment-reactions' + (mineKind ? ' is-mine' : '') + '" data-comment-id="' + esc(id) + '" data-mine="' + mineKind + '">' +
      '<button type="button" class="react-summary" data-comment-id="' + esc(id) + '"' +
        ' aria-haspopup="menu" aria-expanded="false" aria-controls="' + pickerId + '"' +
        ' aria-pressed="' + (mineKind ? 'true' : 'false') + '"' +
        ' aria-label="' + esc(aria) + '">' +
        '<span class="react-stack">' + stack + '</span>' +
        '<span class="react-total">' + esc(totalLabel) + '</span>' +
      '</button>' +
      '<div class="reaction-picker" id="' + pickerId + '" role="menu" aria-label="Reactions" hidden>' + options + '</div>' +
      '<span class="react-error" role="status" aria-live="polite" hidden></span>' +
    '</div>';
  }

  // normalizeReactions(data) reads the reactions GET response
  // {counts:{id:{kind:n}}, mine:{id:kind}} — a flat object with NO `success`
  // wrapper (the regression fixture: such a response must still apply).
  // Returns {counts, mine} with mine filtered to valid kinds, or null when the
  // payload has no counts map.
  function normalizeReactions(data) {
    if (!data || !data.counts) return null;
    var counts = data.counts || {};
    var serverMine = data.mine || {};
    var mine = {};
    Object.keys(counts).forEach(function (cid) {
      var kind = serverMine[cid];
      if (kind && validKind(kind)) mine[cid] = kind;
    });
    return { counts: counts, mine: mine };
  }

  // ── guest identity (MD-5) ────────────────────────────────────────────────
  // The guest token is the visitor's credential. It must be adopted from the
  // server's echo (X-Vibe-Guest header or JSON `guest`) whenever it differs,
  // and ensure() must be single-flight: concurrent callers share one
  // /api/guest mint (a double mint at load created two guests per visitor).
  var GUEST_TOKEN_RE = /^[A-Za-z0-9_.:-]{8,128}$/;

  function validGuestToken(tok) {
    return typeof tok === 'string' && GUEST_TOKEN_RE.test(tok.trim());
  }

  function guestTokenFromResponse(res, data) {
    var tok = '';
    try {
      if (res && res.headers && typeof res.headers.get === 'function') {
        tok = res.headers.get('X-Vibe-Guest') || '';
      }
    } catch (e) { tok = ''; }
    if (!tok && data && typeof data.guest === 'string') tok = data.guest;
    tok = String(tok || '').trim();
    return validGuestToken(tok) ? tok : '';
  }

  function createGuestManager(opts) {
    opts = opts || {};
    var read = typeof opts.read === 'function' ? opts.read : function () { return ''; };
    var write = typeof opts.write === 'function' ? opts.write : function () {};
    var fetchToken = typeof opts.fetchToken === 'function' ? opts.fetchToken : function () { return Promise.resolve(''); };
    var held = '';
    try { held = read(); } catch (e) { held = ''; }
    var state = { guest: validGuestToken(held) ? held.trim() : '', promise: null };

    function current() { return state.guest; }

    function ensure() {
      if (state.guest) return Promise.resolve(state.guest);
      if (state.promise) return state.promise;
      state.promise = Promise.resolve().then(fetchToken).then(function (tok) {
        state.promise = null;
        tok = String(tok || '').trim();
        if (validGuestToken(tok)) { state.guest = tok; write(tok); }
        return state.guest;
      }, function (err) {
        state.promise = null;
        throw err;
      });
      return state.promise;
    }

    // adopt(res, data): keep the token the server echoed when it differs from
    // the one held (X-Vibe-Guest header wins; JSON `guest` is the fallback).
    function adopt(res, data) {
      var tok = guestTokenFromResponse(res, data);
      if (tok && tok !== state.guest) { state.guest = tok; write(tok); }
      return state.guest;
    }

    return { current: current, ensure: ensure, adopt: adopt };
  }

  // searchComments(comments, query): flat, de-duplicated matches over the
  // loaded thread (audit B15). Each result is a shallow copy without children,
  // so a matching parent never drags its non-matching replies along and a
  // matching child is listed once, not twice (under the parent and as a row).
  // Author and text match against decoded plain text ("at&t" finds "AT&T").
  function searchComments(comments, query) {
    var q = String(query == null ? '' : query).trim().toLowerCase();
    if (!q) return [];
    return (comments || []).filter(function (comment) {
      var text = plainText(comment.content && comment.content.rendered).toLowerCase();
      return text.indexOf(q) !== -1 || String(comment.author_name || '').toLowerCase().indexOf(q) !== -1;
    }).map(function (comment) {
      var flat = {};
      for (var k in comment) { if (k !== 'children') flat[k] = comment[k]; }
      flat.children = [];
      return flat;
    });
  }

  function commentMarkup(comment, depth, ctx) {
    // ctx = {counts: {id: {kind: n}}, mine: {id: kind}} — the WHOLE thread's
    // maps. Each node slices its own entry by id; children recurse with the
    // same ctx, so a reply can never inherit its parent's counts or highlight
    // (B1 child-inherit bug: root slices were previously passed down).
    ctx = ctx || {};
    var id = String(comment.id);
    var counts = (ctx.counts && ctx.counts[id]) || {};
    var mine = (ctx.mine && ctx.mine[id]) || '';
    var avatar = comment.author_avatar_urls && (comment.author_avatar_urls['96'] || comment.author_avatar_urls['48']);
    var content = plainText(comment.content && comment.content.rendered);
    var author = comment.author_name || 'Guest';
    // is_author comes from the list (true only for desk replies) — the
    // AUTHOR pill tells readers which comments are the site owner's (audit B2).
    var isAuthor = comment.is_author === true || comment.is_author === 1 || comment.is_author === '1';
    var initial = author.trim().charAt(0).toUpperCase() || '?';
    var avatarMarkup = '<span class="comment-avatar-wrap" aria-hidden="true">' +
      '<span class="comment-avatar-fallback">' + esc(initial) + '</span>' +
      (avatar ? '<img class="comment-avatar" src="' + esc(avatar) + '" alt="" width="40" height="40" loading="lazy" decoding="async" />' : '') +
      '</span>';
    var children = (comment.children || []).map(function (child) { return commentMarkup(child, depth + 1, ctx); }).join('');
    return '<li class="comment' + (depth ? ' is-reply' : ' is-root') + '" data-depth="' + depth + '" id="comment-' + esc(id) + '">' +
      '<article class="comment-body">' +
        avatarMarkup +
        '<div class="comment-body-inner">' +
          '<header class="comment-meta">' +
            '<span class="fn' + (isAuthor ? ' is-author-fn' : '') + '">' + esc(author) + '</span>' +
            (isAuthor ? '<span class="comment-author-badge">AUTHOR</span>' : '') +
            (comment.date ? '<time class="comment-date" datetime="' + esc(comment.date) + '">' + esc(dateLabel(comment.date)) + '</time>' : '') +
            (comment.is_edited ? ' <span class="comment-edited">(edited)</span>' : '') +
          '</header>' +
          '<div class="comment-content">' + esc(content).replace(/\n/g, '<br />') + '</div>' +
          '<div class="comment-actions">' + reactionBar(comment, counts, mine) +
            '<button type="button" class="comment-reply-link" data-reply-id="' + esc(id) + '" data-reply-name="' + esc(comment.author_name || 'Guest') + '">Reply</button>' +
            (comment.owns ? '<button type="button" class="comment-edit-link" data-edit-id="' + esc(id) + '">Edit</button>' +
              '<button type="button" class="comment-delete-link" data-delete-id="' + esc(id) + '">Delete</button>' : '') +
          '</div>' +
        '</div>' +
      '</article>' +
      (children ? '<ol class="children">' + children + '</ol>' : '') +
    '</li>';
  }

  window.GwillCommentsUtils = {
    REACTIONS: REACTIONS,
    validKind: validKind,
    esc: esc,
    redact: redact,
    plainText: plainText,
    parseUTC: parseUTC,
    dateLabel: dateLabel,
    normalizeReactions: normalizeReactions,
    searchComments: searchComments,
    reactionBar: reactionBar,
    commentMarkup: commentMarkup,
    validGuestToken: validGuestToken,
    guestTokenFromResponse: guestTokenFromResponse,
    createGuestManager: createGuestManager
  };
})();
