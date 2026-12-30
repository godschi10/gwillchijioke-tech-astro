/**
 * Comments: flat /api client, guest submissions, plain-text rendering, and
 * a redaction pass for credential-shaped strings.
 */
(function () {
  'use strict';

  var commentRoot = document.getElementById('comments');
  var dataset = commentRoot ? commentRoot.dataset : {};
  var cfg = window.__GWILL_COMMENTS__ || (dataset.postId ? {
    postId: dataset.postId,
    apiOrigin: dataset.apiOrigin,
    commentsApi: dataset.commentsApi
  } : null);
  if (!cfg || !cfg.postId) return;

  // CSP-safe replacement for the old inline onerror attribute on avatars.
  document.addEventListener('error', function (event) {
    var image = event.target;
    if (image && image.classList && image.classList.contains('comment-avatar')) image.remove();
  }, true);

  var postId = String(cfg.postId);
  var apiOrigin = String(cfg.apiOrigin || '').replace(/\/$/, '');
  var commentsApi = String(cfg.commentsApi || '').replace(/\/$/, '');
  var U = window.GwillCommentsUtils || {};
  var REACTIONS = U.REACTIONS || [];
  function esc(value) { return U.esc ? U.esc(value) : String(value == null ? '' : value); }
  function redact(value) { return U.redact ? U.redact(value) : String(value || ''); }
  function plainText(html) { return U.plainText ? U.plainText(html) : ''; }
  function dateLabel(iso) { return U.dateLabel ? U.dateLabel(iso) : ''; }
  // MD-5: 401 guest_required / guest_invalid are diagnostics — the UI shows a
  // plain-language line instead of the raw server message.
  var GUEST_FRIENDLY = "Couldn't verify this browser — reload the page and try again.";
  function guestFriendly(status, data) {
    if (status === 401 || (data && (data.error === 'guest_required' || data.error === 'guest_invalid'))) return GUEST_FRIENDLY;
    return '';
  }

  // Server 400 messages → plain sentences (designer/researcher call). The API
  // keeps its own wording for other consumers; the UI never shows plumbing.
  function humanMessage(msg) {
    var k = String(msg || '').trim().toLowerCase();
    if (!k) return '';
    if (k === 'parent not found') return 'That comment is no longer there.';
    if (k === 'unknown post') return "Comments aren't open on this page.";
    if (k === 'valid email required') return 'Enter a valid email address.';
    if (k === 'content required') return 'Write a comment first.';
    if (k === 'that name is reserved') return 'That name is reserved.';
    if (k === 'author required') return 'Add your name.';
    if (k.indexOf('too long (max ') === 0) return 'That comment is too long — 2,000 characters max.';
    return '';
  }
  // Each node slices its own counts/mine out of the thread maps inside
  // commentMarkup (ctx = whole maps) — a reply never inherits its parent's.
  function commentMarkup(comment, depth) { return U.commentMarkup ? U.commentMarkup(comment, depth, { counts: state.counts, mine: state.mine }) : ''; }


  var openBtn = document.getElementById('comments-open');
  var openLabel = document.getElementById('comments-open-label');
  var closeBtn = document.getElementById('comments-close');
  var panel = document.getElementById('comments-panel');
  var list = document.getElementById('comment-list');
  var empty = document.getElementById('comments-empty');
  var toolbar = document.getElementById('comments-toolbar');
  var searchEl = document.getElementById('comments-search');
  var headingCount = document.getElementById('comments-heading-count');
  var form = document.getElementById('comment-form');
  var nameEl = document.getElementById('comment-author');
  var emailEl = document.getElementById('comment-email');
  var bodyEl = document.getElementById('comment-content');
  var parentEl = document.getElementById('comment-parent');
  var submitEl = document.getElementById('comment-submit');
  var statusEl = document.getElementById('comment-status');
  var replyTitle = document.getElementById('comment-reply-title');
  var charCount = document.getElementById('comment-char-count');
  var moreBtn = document.getElementById('comments-more');
  var sortButtons = Array.prototype.slice.call(document.querySelectorAll('[data-sort]'));

  var threadCache = { at: 0, comments: [], total: 0, page: 0, totalPages: 1 };
  // Pages arrive oldest-first (so a reply never precedes its parent). A large
  // page keeps the newest comments from hiding behind "Load more".
  var PER_PAGE = 100;
  // The open inline reply form: the reader's unsent text, kept across re-renders.
  var replyDraft = null;

  var state = {
    opened: false,
    loaded: false,
    loading: false,
    comments: [],
    counts: {},
    mine: {},
    sort: 'newest',
    query: '',
    total: null,
    page: 0,
    totalPages: 1,
    loadingMore: false,
    replyId: 0,
    replyName: '',
    formTs: 0,
    syncing: {},
    guest: storedGuest()
  };
  // Own reactions survive reload via the per-post localStorage mirror.
  state.mine = rxMirrorRead();


  function storedGuest() {
    try { return localStorage.getItem('gwill_comment_guest_token') || ''; } catch (e) { return ''; }
  }

  function storeGuest(token) {
    try { localStorage.setItem('gwill_comment_guest_token', token); } catch (e) {}
  }

  /* ── reaction mirror ────────────────────────────────────────────────────────
   * One localStorage entry per post: gwill:rx:{postId} = {commentId: kind}.
   * ONE kind per comment (never a set/array). Old shapes (arrays, sets, whole
   * per-post maps with array values) are migrated on read — last valid kind
   * wins; anything else is dropped. */
  function rxMirrorKey() { return 'gwill:rx:' + postId; }

  function rxMirrorRead() {
    var out = {};
    try {
      var raw = localStorage.getItem(rxMirrorKey());
      if (!raw) return out;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;
      Object.keys(parsed).forEach(function (cid) {
        var v = parsed[cid];
        if (Object.prototype.toString.call(v) === '[object Object]') {
          // older shape: {kind: true} map — first valid key wins
          var keys = Object.keys(v).filter(function (k) { return U.validKind ? U.validKind(k) && v[k] : false; });
          v = keys[0] || '';
        }
        if (Array.isArray(v)) {
          v = v.filter(function (k) { return U.validKind ? U.validKind(k) : false; }).slice(-1)[0] || '';
        }
        if (U.validKind && U.validKind(v)) out[String(cid)] = v;
      });
    } catch (e) { /* storage is an enhancement, never a blocker */ }
    return out;
  }

  function rxMirrorWrite() {
    var out = {};
    Object.keys(state.mine).forEach(function (cid) {
      var kind = state.mine[cid];
      if (kind && U.validKind && U.validKind(kind)) out[String(cid)] = kind;
    });
    try { localStorage.setItem(rxMirrorKey(), JSON.stringify(out)); } catch (e) { /* ignore */ }
  }

  function fetchGuestToken() {
    return fetchWithTimeout(api('/api/guest'), {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    }).then(function (res) {
      if (!res.ok) throw new Error('guest token HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || !data.token) throw new Error('guest token missing');
      storeGuest(data.token);
      return data.token;
    });
  }

  // Single-flight guest identity + adopt-the-echo (MD-5). ensureGuest() shares
  // ONE in-flight /api/guest promise (page load used to mint twice); the
  // stored token is shape-checked on read so a stale value is re-minted once.
  var guestMgr = U.createGuestManager ? U.createGuestManager({
    read: storedGuest,
    write: storeGuest,
    fetchToken: fetchGuestToken
  }) : null;
  state.guest = guestMgr ? guestMgr.current() : storedGuest();

  function ensureGuest() {
    if (!guestMgr) return Promise.resolve(state.guest);
    return guestMgr.ensure().then(function (token) { state.guest = token; return token; });
  }

  // Adopt the guest token the server echoed (X-Vibe-Guest header, or JSON
  // `guest`). Without this a stale token made every click a brand-new guest.
  function adoptGuest(res, data) {
    if (!guestMgr) return state.guest;
    state.guest = guestMgr.adopt(res, data);
    return state.guest;
  }


  function api(path) {
    return apiOrigin + path;
  }

  function commentsFetchUrl(path) {
    if (!commentsApi) return api(path);
    var match = /^\/api\/comments\?(.*)$/.exec(path);
    return match ? commentsApi + '?' + match[1] : api(path);
  }

  function fetchWithTimeout(url, options, ms) {
    var opts = options || {};
    if (typeof AbortController === 'undefined') return fetch(url, opts);
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, ms || 10000);
    opts.signal = controller.signal;
    return fetch(url, opts).finally(function () { clearTimeout(timer); });
  }

  function updateOpenLabel() {
    if (!openLabel) return;
    if (state.opened) {
      openLabel.textContent = 'Close comments';
      return;
    }
    if (state.total === null) {
      openLabel.textContent = 'Read comments';
    } else if (state.total === 0) {
      openLabel.textContent = 'Be the first to comment';
    } else {
      openLabel.textContent = 'Open ' + state.total + (state.total === 1 ? ' comment' : ' comments');
    }
  }

  function setCount(total) {
    state.total = Number(total) || 0;
    if (headingCount) headingCount.textContent = state.total > 0 ? '(' + state.total + ')' : '';
    updateOpenLabel();
  }

  function setStatus(message, type) {
    if (!statusEl) return;
    statusEl.className = 'comment-status' + (type ? ' is-' + type : '');
    statusEl.textContent = message || '';
  }

  function markInvalid(field, statusId) {
    if (!field) return;
    field.setAttribute('aria-invalid', 'true');
    if (statusId) field.setAttribute('aria-describedby', statusId);
    field.focus();
  }

  function clearInvalid(fields) {
    (fields || []).forEach(function (field) {
      if (!field) return;
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    });
  }

  function setExpanded(expanded) {
    state.opened = expanded;
    if (panel) panel.hidden = !expanded;
    var rail = document.getElementById('comments');
    if (rail) rail.classList.toggle('is-open', expanded);
    if (openBtn) openBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    updateOpenLabel();
    try {
      if (expanded) history.replaceState(null, '', '#comments');
      else if (location.hash === '#comments') history.replaceState(null, '', location.pathname + location.search);
    } catch (e) { /* hash is a nicety */ }
  }

  function openPanel() {
    setExpanded(true);
    // Server-side time-trap anchor: the form-render timestamp (audit B8).
    if (!state.formTs) state.formTs = Date.now();
    if (!state.loaded) loadComments();
  }

  function closePanel() {
    setExpanded(false);
    if (openBtn) openBtn.focus();
  }

  function skeleton() {
    if (!list) return;
    list.innerHTML =
      '<li class="comments-loading-state" role="status" aria-live="polite">' +
        '<span class="comments-spinner" aria-hidden="true"></span>' +
        '<span class="comments-loading-copy">' +
          '<strong>Loading comments…</strong>' +
        '</span>' +
      '</li>';
    list.classList.add('is-loading');
  }

  function renderError() {
    if (!list) return;
    list.classList.remove('is-loading');
    list.innerHTML =
      '<li class="comments-error-state" role="alert">' +
        '<span class="comments-error-icon" aria-hidden="true">!</span>' +
        '<div class="comments-error-copy">' +
          '<strong>Could not load comments.</strong>' +
          '<p>Or post your comment anyway.</p>' +
          '<div class="comments-error-actions">' +
            '<button type="button" class="comments-retry">Try again</button>' +
            '<a href="' + esc(window.location.pathname.replace(/\/[^/]+\/?$/, '/') + 'all-posts/') + '">Read other posts</a>' +
          '</div>' +
        '</div>' +
      '</li>';
    list.setAttribute('aria-busy', 'false');
  }

  function totalFor(comment) {
    var counts = state.counts[String(comment.id)] || {};
    return REACTIONS.reduce(function (sum, def) { return sum + (Number(counts[def.kind]) || 0); }, 0);
  }

  function sortComments(comments, reverse) {
    return comments.slice().sort(function (a, b) {
      if (state.sort === 'top') {
        var delta = totalFor(b) - totalFor(a);
        if (delta) return delta;
      }
      var da = (U.parseUTC ? U.parseUTC(a.date || 0) : new Date(a.date || 0)).getTime();
      var db = (U.parseUTC ? U.parseUTC(b.date || 0) : new Date(b.date || 0)).getTime();
      var order = state.sort === 'oldest' ? da - db : db - da;
      return reverse ? -order : order;
    });
  }


  // The list is rebuilt on every reaction, sort, search and "load more". The
  // reply form is moved back afterwards (or waits while its comment is filtered out).
  function renderThread() {
    if (!list) return;
    var focused = replyDraft && replyDraft.contains(document.activeElement) ? document.activeElement : null;
    paintThread();
    if (!replyDraft) return;
    var host = list.querySelector('#comment-' + (Number(replyDraft.dataset.parentId) || 0) + ' > .comment-body > .comment-body-inner');
    if (!host) return;
    host.appendChild(replyDraft);
    if (focused) focused.focus({ preventScroll: true });
  }

  function paintThread() {
    if (!list) return;
    var q = state.query.trim().toLowerCase();
    var comments = state.comments;

    if (q) {
      // Search the whole thread: pull the remaining pages first, then re-render.
      if (state.loaded && !state.loadingMore && state.page < state.totalPages) loadMoreComments();
      // Flat results, one row per match (U.searchComments): a matching parent
      // no longer pulls in its non-matching replies and a matching child is
      // not shown twice (audit B15). author_name is already plain text (the
      // server decodes it), so `at&t` matches "AT&T".
      var matching = U.searchComments ? U.searchComments(comments, state.query) : comments.filter(function (comment) {
        var text = plainText(comment.content && comment.content.rendered).toLowerCase();
        return text.indexOf(q) !== -1 || String(comment.author_name || '').toLowerCase().indexOf(q) !== -1;
      }).map(function (comment) {
        var flat = {};
        for (var k in comment) { if (k !== 'children') flat[k] = comment[k]; }
        flat.children = [];
        return flat;
      });
      list.innerHTML = matching.length
        ? matching.map(function (comment) { return commentMarkup(comment, 0); }).join('')
        : '<li class="no-comments">No comments match “' + esc(state.query) + '”.</li>';
      if (empty) empty.hidden = true;
      list.setAttribute('aria-busy', 'false');
      return;
    }

    var byId = {};
    comments.forEach(function (comment) {
      comment.children = [];
      byId[String(comment.id)] = comment;
    });
    var roots = [];
    comments.forEach(function (comment) {
      var parent = comment.parent && byId[String(comment.parent)];
      if (parent && parent !== comment) parent.children.push(comment);
      else if (!comment.parent) roots.push(comment);
    });

    roots = sortComments(roots);
    roots.forEach(function (comment) {
      comment.children = sortComments(comment.children, true);
    });

    if (!roots.length) {
      list.innerHTML = '';
      if (empty) empty.hidden = false;
    } else {
      if (empty) empty.hidden = true;
      list.innerHTML = roots.map(function (comment) { return commentMarkup(comment, 0); }).join('');
    }
    list.setAttribute('aria-busy', 'false');
    if (toolbar) toolbar.hidden = comments.length === 0;
  }

  // List fetch that carries the guest token (X-Vibe-Guest) so the server can
  // mark the caller's own fresh comments with owns:true (Edit/Delete chords).
  function listFetch(url) {
    return ensureGuest().then(function (tok) {
      var h = { Accept: 'application/json' };
      if (tok) h['X-Vibe-Guest'] = tok;
      return fetchWithTimeout(commentsFetchUrl(url), { cache: 'no-store', headers: h }, 10000);
    }).then(function (res) {
      adoptGuest(res);
      return res;
    });
  }

  function fetchReactions(token) {
    return fetchWithTimeout(api('/api/reactions?post_id=' + encodeURIComponent(postId)), {
      cache: 'no-store',
      // The guest token travels in a header, never in the URL (audit B9).
      headers: { Accept: 'application/json', 'X-Vibe-Guest': token }
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        return { res: res, data: res.ok ? data : null };
      });
    });
  }

  function applyReactions(out) {
    // Server truth wins: an id in counts with no mine entry = no reaction;
    // the mirror fills in nothing once the server answered.
    var applied = U.normalizeReactions ? U.normalizeReactions(out.data) : null;
    if (!applied) return;
    state.counts = applied.counts;
    state.mine = applied.mine;
    rxMirrorWrite();
  }

  function loadReactions() {
    return ensureGuest().then(function (token) {
      if (!token) return;
      return fetchReactions(token).then(function (out) {
        var adopted = adoptGuest(out.res, out.data);
        // Stored token rejected: adopt the echoed token and retry once.
        if (out.res.status === 401 && adopted && adopted !== token) {
          return fetchReactions(adopted).then(function (retry) {
            adoptGuest(retry.res, retry.data);
            applyReactions(retry);
          });
        }
        applyReactions(out);
      });
    }).catch(function () { /* reactions are an enhancement, not a blocker */ });
  }
  function updateMore() {
    if (!moreBtn) return;
    var hasMore = state.loaded && state.page < state.totalPages;
    moreBtn.hidden = !hasMore;
    moreBtn.disabled = state.loadingMore;
    moreBtn.textContent = state.loadingMore ? 'Loading more…' : 'Load more comments';
  }

  function rememberThread() {
    threadCache = {
      at: Date.now(),
      comments: state.comments,
      total: state.total || 0,
      page: state.page,
      totalPages: state.totalPages
    };
  }

  function loadComments(force) {
    if (!list || state.loading) return;
    if (!force && state.loaded) { updateMore(); return; }
    if (!force && threadCache.comments.length && Date.now() - threadCache.at < 60000) {
      state.comments = threadCache.comments;
      state.loaded = true;
      state.page = threadCache.page;
      state.totalPages = threadCache.totalPages;
      setCount(threadCache.total);
      loadReactions().then(renderThread);
      updateMore();
      return;
    }

    state.loading = true;
    state.page = 1;
    skeleton();
    if (list) list.setAttribute('aria-busy', 'true');
    if (toolbar) toolbar.hidden = true;
    if (empty) empty.hidden = true;
    if (moreBtn) moreBtn.hidden = true;

    var reactionsPromise = loadReactions();
    listFetch('/api/comments?post=' + encodeURIComponent(postId) + '&per_page=' + PER_PAGE + '&page=1&order=asc&_fields=id,parent,author_name,date,content,author_avatar_urls,is_author,is_edited,owns')
      .then(function (res) {
        if (!res.ok) throw new Error('comments HTTP ' + res.status);
        state.totalPages = Math.max(1, Number(res.headers.get('x-totalpages')) || 1);
        state.total = Math.max(0, Number(res.headers.get('x-total')) || 0);
        return res.json();
      })
      .then(function (data) {
        if (!Array.isArray(data)) throw new Error('bad comments response');
        state.comments = data;
        state.loaded = true;
        setCount(state.total);
        rememberThread();
        return reactionsPromise.then(renderThread);
      })
      .then(updateMore)
      .catch(function (err) {
        renderError();
        console.error('comments:', err);
      })
      .finally(function () { state.loading = false; });
  }

  function loadMoreComments() {
    if (!state.loaded || state.loadingMore || state.page >= state.totalPages) return;
    state.loadingMore = true;
    updateMore();
    var nextPage = state.page + 1;
    listFetch('/api/comments?post=' + encodeURIComponent(postId) + '&per_page=' + PER_PAGE + '&page=' + nextPage + '&order=asc&_fields=id,parent,author_name,date,content,author_avatar_urls,is_author,is_edited,owns')
      .then(function (res) {
        if (!res.ok) throw new Error('comments HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!Array.isArray(data)) throw new Error('bad comments response');
        var seen = {};
        state.comments.forEach(function (comment) { seen[String(comment.id)] = true; });
        data.forEach(function (comment) {
          if (!seen[String(comment.id)]) {
            seen[String(comment.id)] = true;
            state.comments.push(comment);
          }
        });
        state.page = nextPage;
        rememberThread();
        renderThread();
      })
      .catch(function () {
        if (moreBtn) moreBtn.textContent = 'Could not load more. Try again';
      })
      .finally(function () {
        state.loadingMore = false;
        updateMore();
      });
  }

  function loadCount() {
    if (state.loaded || state.loading) return;
    if (threadCache.comments.length && Date.now() - threadCache.at < 60000) {
      setCount(threadCache.total);
      return;
    }
    fetchWithTimeout(commentsFetchUrl('/api/comments?post=' + encodeURIComponent(postId) + '&per_page=' + PER_PAGE + '&page=1&order=asc&_fields=id,parent,author_name,date,content,author_avatar_urls,is_author'), {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    }, 8000)
      .then(function (res) {
        if (!res.ok) throw new Error('count HTTP ' + res.status);
        var total = Number(res.headers.get('x-total'));
        var pages = Math.max(1, Number(res.headers.get('x-totalpages')) || 1);
        return res.json().then(function (data) {
          if (Array.isArray(data)) {
            state.page = 1;
            state.totalPages = pages;
            state.total = total >= 0 ? total : data.length;
            threadCache = {
              at: Date.now(),
              comments: data,
              total: state.total,
              page: 1,
              totalPages: pages
            };
          }
          return total >= 0 ? total : data.length;
        });
      })
      .then(setCount)
      .catch(function () { /* count is a nicety */ });
  }

  function setReply(id, name) {
    state.replyId = Number(id) || 0;
    state.replyName = name || '';
    if (parentEl) parentEl.value = state.replyId ? String(state.replyId) : '';
    if (replyTitle) {
      replyTitle.innerHTML = state.replyId
        ? 'Reply to ' + esc(state.replyName) + ' <button type="button" class="comment-reply-cancel" id="comment-reply-cancel">Cancel</button>'
        : 'Leave a comment';
    }
    if (bodyEl) {
      bodyEl.focus();
      bodyEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function closeInlineReply() {
    replyDraft = null;
    document.querySelectorAll('.comment-reply-form').forEach(function (form) { form.remove(); });
  }

  function openInlineReply(btn) {
    var li = btn.closest('li.comment');
    if (!li) return;
    var parentId = btn.getAttribute('data-reply-id');
    var author = btn.getAttribute('data-reply-name') || 'this comment';
    var host = li.querySelector('.comment-body-inner');
    if (!host) return;
    closeInlineReply();

    var form = document.createElement('form');
    form.className = 'comment-form comment-reply-form';
    form.dataset.parentId = parentId;
    form.innerHTML =
      '<div class="comment-reply-head">Reply to <strong>' + esc(author) + '</strong></div>' +
      '<div class="comment-form-row">' +
        '<p><label for="reply-' + esc(parentId) + '-name">Name <span class="comment-required" aria-hidden="true">*</span></label><input id="reply-' + esc(parentId) + '-name" name="author" type="text" placeholder="Your name" autocomplete="name" maxlength="80" required value="' + esc(nameEl ? nameEl.value : '') + '" /></p>' +
        '<p><label for="reply-' + esc(parentId) + '-email">Email <span class="comment-required" aria-hidden="true">*</span></label><input id="reply-' + esc(parentId) + '-email" name="email" type="email" placeholder="you@example.com" autocomplete="email" maxlength="120" required value="' + esc(emailEl ? emailEl.value : '') + '" /></p>' +
      '</div>' +
      '<p><label for="reply-' + esc(parentId) + '-comment">Reply <span class="comment-required" aria-hidden="true">*</span></label><textarea id="reply-' + esc(parentId) + '-comment" name="comment" rows="3" maxlength="2000" required placeholder="Write your reply…"></textarea></p>' +
      '<input class="gwill-hp" name="gwill_hp" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" />' +
      '<div class="comment-reply-actions">' +
        '<button class="comment-reply-submit" type="submit">Post reply</button>' +
        '<button class="comment-reply-cancel" type="button">Cancel</button>' +
      '</div>' +
      '<div class="comment-status" id="reply-' + esc(parentId) + '-status" role="status" aria-live="polite"></div>';

    host.appendChild(form);
    replyDraft = form;
    var ta = form.querySelector('textarea');
    if (ta) { ta.focus(); ta.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }

    form.querySelector('.comment-reply-cancel').addEventListener('click', function () { replyDraft = null; form.remove(); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form;
      var status = f.querySelector('.comment-status');
      var submit = f.querySelector('.comment-reply-submit');
      var name = (f.querySelector('[name="author"]').value || '').trim();
      var email = (f.querySelector('[name="email"]').value || '').trim();
      var body = (f.querySelector('[name="comment"]').value || '').trim();
      var hp = f.querySelector('[name="gwill_hp"]');
      status.className = 'comment-status';
      status.textContent = '';
      var rn = f.querySelector('[name="author"]');
      var re = f.querySelector('[name="email"]');
      var rc = f.querySelector('[name="comment"]');
      [rn, re, rc].forEach(function (field) { if (field) { field.removeAttribute('aria-invalid'); field.removeAttribute('aria-describedby'); } });
      if (name.length < 2) { status.className = 'comment-status is-error'; status.textContent = 'Add your name.'; markInvalid(rn, status.id); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.className = 'comment-status is-error'; status.textContent = 'That email doesn’t look right.'; markInvalid(re, status.id); return; }
      if (body.length < 2) { status.className = 'comment-status is-error'; status.textContent = 'Write a reply first.'; markInvalid(rc, status.id); return; }
      submit.disabled = true; submit.textContent = 'Posting…';

      // X-Vibe-Guest: the comment must be bound to THIS guest token, otherwise
      // the server mints a fresh one and the new reply is never "owned" (no
      // Edit/Delete chips after a reload).
      ensureGuest().then(function (tok) {
        return fetchWithTimeout(api('/api/comment'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Vibe-Guest': tok || '' },
          body: JSON.stringify({ post_id: postId, parent: Number(parentId) || 0, author: name, email: email, content: body, gwill_hp: hp ? hp.value : '', ts: state.formTs || 0 })
        });
      })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (data) { adoptGuest(res, data); return { ok: res.ok, status: res.status, data: data }; }); })
        .then(function (result) {
          if (!result.ok || result.data.success === false) {
            var msg = guestFriendly(result.status, result.data) || humanMessage(result.data.message) || result.data.message || 'Your reply could not be posted.';
            if (result.status === 429) msg = 'You\'re commenting too fast — try again in a minute.';
            throw new Error(msg);
          }
          if (result.data.status === 'approved') {
            replyDraft = null;
            threadCache.at = 0;
            loadComments(true);
          } else {
            f.querySelector('[name="comment"]').value = '';
            status.className = 'comment-status is-ok';
            status.textContent = result.data.message || 'Reply received — it appears once approved.';
          }
        })
        .catch(function (err) { status.className = 'comment-status is-error'; status.textContent = err.message || 'Your reply could not be posted.'; })
        .finally(function () { submit.disabled = false; submit.textContent = 'Post reply'; });
    });
  }

  // POST /api/reaction with a guest token, keeping the raw response so the
  // caller can adopt X-Vibe-Guest (header) and JSON `guest` (MD-5).
  function postReaction(commentId, kind, token) {
    return fetchWithTimeout(api('/api/reaction'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Vibe-Guest': token },
      body: JSON.stringify({ post_id: postId, comment_id: Number(commentId), kind: kind, guest: token })
    }, 5000).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { res: res, ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function react(commentId, kind, button) {
    var cid = String(commentId);
    if (!U.validKind || !U.validKind(kind)) return;
    // One in-flight toggle per comment (is-syncing tap-block).
    if (state.syncing[cid]) return;
    var prevKind = state.mine[cid] || '';
    var prevCounts = {};
    var cur = state.counts[cid] || {};
    Object.keys(cur).forEach(function (k) { prevCounts[k] = Number(cur[k]) || 0; });
    var nextKind = prevKind === kind ? '' : kind;

    // Optimistic: flip aria-checked / count immediately (one kind per guest
    // per comment — a different kind replaces the old one).
    var optCounts = {};
    Object.keys(prevCounts).forEach(function (k) { optCounts[k] = prevCounts[k]; });
    if (prevKind) optCounts[prevKind] = Math.max(0, (optCounts[prevKind] || 0) - 1);
    if (nextKind) optCounts[nextKind] = (optCounts[nextKind] || 0) + 1;
    state.counts[cid] = optCounts;
    if (nextKind) state.mine[cid] = nextKind; else delete state.mine[cid];
    state.syncing[cid] = true;
    rxMirrorWrite();
    closePickers();
    repaintReactions(cid);
    // Announce the in-flight state on the bar (QA nit: aria-busy was never set).
    var busyBar = list && list.querySelector('.comment-reactions[data-comment-id="' + cid + '"]');
    if (busyBar) busyBar.setAttribute('aria-busy', 'true');

    var sentToken = '';
    ensureGuest().then(function (token) {
      if (!token) throw new Error('Reactions aren’t loading.');
      sentToken = token;
      return postReaction(commentId, kind, token);
    })
      .then(function (result) {
        // Adopt the server's guest echo; on a 401 guest error (missing or
        // malformed token) retry ONCE with the freshly adopted token so the
        // click still lands under one stable guest identity.
        var adopted = adoptGuest(result.res, result.data);
        if (result.status === 401 && adopted && adopted !== sentToken) {
          return postReaction(commentId, kind, adopted).then(function (second) {
            adoptGuest(second.res, second.data);
            return second;
          });
        }
        return result;
      })
      .then(function (result) {
        if (!result.ok || result.data.success === false) throw new Error(guestFriendly(result.status, result.data) || humanMessage(result.data.message) || result.data.message || 'Reaction failed.');
        // Reconcile with the server's answer for THIS comment only.
        state.counts[cid] = result.data.counts || {};
        if (result.data.mine && U.validKind(result.data.mine)) state.mine[cid] = result.data.mine;
        else delete state.mine[cid];
        rxMirrorWrite();
        repaintReactions(cid);
      })
      .catch(function (err) {
        // Visible rollback + inline mono error on this comment's bar.
        state.counts[cid] = prevCounts;
        if (prevKind) state.mine[cid] = prevKind; else delete state.mine[cid];
        repaintReactions(cid);
        rxMirrorWrite();
        showReactError(cid, err && err.message ? err.message : 'Reaction failed — try again.');
      })
      .finally(function () {
        delete state.syncing[cid];
        rxMirrorWrite();
        var wrap = list && list.querySelector('.comment-reactions[data-comment-id="' + cid + '"]');
        if (wrap) { wrap.classList.remove('is-syncing'); wrap.removeAttribute('aria-busy'); }
        if (button && document.contains(button)) button.disabled = false;
      });
  }

  function findComment(commentId, nodes) {
    var cid = String(commentId);
    nodes = nodes || state.comments || [];
    for (var i = 0; i < nodes.length; i++) {
      if (String(nodes[i].id) === cid) return nodes[i];
      var kids = nodes[i].children || [];
      for (var j = 0; j < kids.length; j++) {
        if (String(kids[j].id) === cid) return kids[j];
      }
    }
    return null;
  }

  // Swap ONLY this comment's reaction bar (summary + all four options) with a
  // fresh render from its own counts/mine slice. No thread re-render, so no
  // other comment changes and the scroll position holds.
  function repaintReactions(commentId) {
    if (!list || !U.reactionBar) return;
    var cid = String(commentId);
    var node = list.querySelector('.comment-reactions[data-comment-id="' + cid + '"]');
    if (!node) return;
    var comment = findComment(cid);
    if (!comment) return;
    var holder = document.createElement('div');
    holder.innerHTML = U.reactionBar(comment, state.counts[cid] || {}, state.mine[cid] || '');
    var fresh = holder.firstElementChild;
    if (!fresh) return;
    if (state.syncing[cid]) { fresh.classList.add('is-syncing'); fresh.setAttribute('aria-busy', 'true'); }
    node.replaceWith(fresh);
  }

  function showReactError(commentId, message) {
    if (!list) return;
    var cid = String(commentId);
    var wrap = list.querySelector('.comment-reactions[data-comment-id="' + cid + '"]');
    var slot = wrap && wrap.querySelector('.react-error');
    if (!slot) return;
    slot.hidden = false;
    slot.textContent = message || 'Reaction failed — try again.';
  }
  if (openBtn) openBtn.addEventListener('click', function () {
    if (state.opened) closePanel(); else openPanel();
  });
  if (closeBtn) closeBtn.addEventListener('click', closePanel);
  if (moreBtn) moreBtn.addEventListener('click', loadMoreComments);

  function closePickers(except) {
    document.querySelectorAll('.comment-reactions').forEach(function (wrap) {
      if (wrap === except) return;
      var picker = wrap.querySelector('.reaction-picker');
      var summary = wrap.querySelector('.react-summary');
      var inside = picker && picker.contains(document.activeElement);
      if (picker) picker.hidden = true;
      if (summary) summary.setAttribute('aria-expanded', 'false');
      if (inside && summary) summary.focus();
    });
  }

  if (list) list.addEventListener('click', function (e) {
    var summary = e.target.closest('.react-summary');
    if (summary) {
      e.preventDefault();
      e.stopPropagation();
      var wrap = summary.closest('.comment-reactions');
      var picker = wrap && wrap.querySelector('.reaction-picker');
      if (!picker) return;
      var wasOpen = !picker.hidden;
      closePickers();
      if (!wasOpen) {
        picker.hidden = false;
        summary.setAttribute('aria-expanded', 'true');
        var first = picker.querySelector('.react-option');
        if (first) first.focus();
      }
      return;
    }

    var option = e.target.closest('.react-option');
    if (option) {
      e.preventDefault();
      e.stopPropagation();
      react(option.getAttribute('data-comment-id'), option.getAttribute('data-reaction-kind'), option);
      return;
    }

    var retry = e.target.closest('.comments-retry');
    if (retry) {
      e.preventDefault();
      loadComments();
      return;
    }

    var reply = e.target.closest('.comment-reply-link');
    if (reply) {
      openInlineReply(reply);
      return;
    }

    var editBtn = e.target.closest('.comment-edit-link');
    if (editBtn) {
      e.preventDefault();
      startEdit(editBtn);
      return;
    }
    var delBtn = e.target.closest('.comment-delete-link');
    if (delBtn) {
      e.preventDefault();
      startDelete(delBtn);
      return;
    }
  });

  function commentById(id) {
    for (var i = 0; i < state.comments.length; i++) {
      if (String(state.comments[i].id) === String(id)) return state.comments[i];
    }
    return null;
  }

  // Edit / Delete (own comment inside the 15-minute window): the server answers
  // owns:true only inside the window, so the chips render only while valid.
  function postAction(path, payload, done, fail) {
    ensureGuest().then(function (tok) {
      payload.guest = tok || '';
      return fetchWithTimeout(api(path), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        adoptGuest(res, data);
        if (!res.ok || data.success === false) {
          throw new Error(guestFriendly(res.status, data) || humanMessage(data.message) || data.message || (res.status === 429 ? 'Too many requests — try again shortly.' : 'Try again.'));
        }
        done(data);
      });
    }).catch(function (err) { fail(err.message || 'Try again.'); });
  }

  function startEdit(btn) {
    var li = btn.closest('li.comment');
    if (!li) return;
    var id = btn.getAttribute('data-edit-id');
    var c = commentById(id);
    var body = li.querySelector('.comment-body-inner');
    if (!c || !body || body.querySelector('.comment-edit-box')) return;
    var contentEl = body.querySelector('.comment-content');
    if (contentEl) contentEl.hidden = true;
    var box = document.createElement('div');
    box.className = 'comment-edit-box';
    var ta = document.createElement('textarea');
    ta.className = 'comment-edit-input';
    ta.rows = 3;
    ta.value = plainText(c.content && c.content.rendered);
    ta.setAttribute('aria-label', 'Edit comment');
    var acts = document.createElement('div');
    acts.className = 'comment-edit-actions';
    var save = document.createElement('button');
    save.type = 'button';
    save.className = 'comment-edit-save';
    save.textContent = 'Save';
    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'comment-edit-cancel';
    cancel.textContent = 'Cancel';
    var errEl = document.createElement('p');
    errEl.className = 'comment-edit-error';
    errEl.hidden = true;
    acts.appendChild(save);
    acts.appendChild(cancel);
    box.appendChild(ta);
    box.appendChild(acts);
    box.appendChild(errEl);
    body.insertBefore(box, body.querySelector('.comment-actions') || null);
    ta.focus();
    function close() {
      box.remove();
      if (contentEl) contentEl.hidden = false;
      btn.focus();
    }
    cancel.addEventListener('click', close);
    save.addEventListener('click', function () {
      var text = ta.value.trim();
      if (!text) return;
      save.disabled = true;
      errEl.hidden = true;
      postAction('/api/comment/edit', { id: Number(id), content: text }, function () {
        threadCache.at = 0;
        loadComments(true);
      }, function (msg) {
        save.disabled = false;
        errEl.textContent = msg;
        errEl.hidden = false;
      });
    });
  }

  function startDelete(btn) {
    var li = btn.closest('li.comment');
    if (!li) return;
    var id = btn.getAttribute('data-delete-id');
    var body = li.querySelector('.comment-body-inner');
    if (!body || body.querySelector('.comment-delete-box')) return;
    var box = document.createElement('div');
    box.className = 'comment-delete-box';
    var q = document.createElement('p');
    q.className = 'comment-delete-q';
    q.textContent = 'Delete this comment permanently?';
    var acts = document.createElement('div');
    acts.className = 'comment-edit-actions';
    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'comment-delete-confirm';
    del.textContent = 'Delete';
    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'comment-edit-cancel';
    cancel.textContent = 'Cancel';
    var errEl = document.createElement('p');
    errEl.className = 'comment-edit-error';
    errEl.hidden = true;
    acts.appendChild(del);
    acts.appendChild(cancel);
    box.appendChild(q);
    box.appendChild(acts);
    box.appendChild(errEl);
    body.insertBefore(box, body.querySelector('.comment-actions') || null);
    del.focus();
    cancel.addEventListener('click', function () { box.remove(); btn.focus(); });
    del.addEventListener('click', function () {
      del.disabled = true;
      errEl.hidden = true;
      postAction('/api/comment/delete', { id: Number(id) }, function () {
        threadCache.at = 0;
        loadComments(true);
      }, function (msg) {
        del.disabled = false;
        errEl.textContent = msg;
        errEl.hidden = false;
      });
    });
  }

  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'comment-reply-cancel') {
      setReply(0, '');
      return;
    }
    if (!e.target.closest || !e.target.closest('.comment-reactions')) closePickers();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closePickers(); return; }
    var option = e.target.closest && e.target.closest('.reaction-picker .react-option');
    if (!option) return;
    var picker = option.closest('.reaction-picker');
    if (!picker) return;
    var opts = Array.prototype.slice.call(picker.querySelectorAll('.react-option'));
    var idx = opts.indexOf(option);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      var next = e.key === 'ArrowDown' ? (idx + 1) % opts.length : (idx - 1 + opts.length) % opts.length;
      opts[next].focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      opts[e.key === 'Home' ? 0 : opts.length - 1].focus();
    }
  });

  if (searchEl) {
    var searchTimer;
    searchEl.addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.query = searchEl.value;
        renderThread();
      }, 120);
    });
  }

  sortButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      state.sort = button.getAttribute('data-sort') || 'newest';
      sortButtons.forEach(function (b) {
        b.classList.toggle('is-active', b === button);
        b.setAttribute('aria-pressed', b === button ? 'true' : 'false');
      });
      renderThread();
    });
  });

  if (bodyEl && charCount) {
    bodyEl.addEventListener('input', function () {
      charCount.textContent = String(bodyEl.value.length);
      bodyEl.removeAttribute('aria-invalid');
      bodyEl.removeAttribute('aria-describedby');
    });
  }
  [nameEl, emailEl].forEach(function (field) {
    if (!field) return;
    field.addEventListener('input', function () {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    });
  });

  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (submitEl && submitEl.disabled) return;
    var name = nameEl ? nameEl.value.trim() : '';
    var email = emailEl ? emailEl.value.trim() : '';
    var body = bodyEl ? bodyEl.value.trim() : '';
    var honeypot = document.getElementById('gwill-hp');

    setStatus('', '');
    clearInvalid([nameEl, emailEl, bodyEl]);
    if (name.length < 2) { setStatus('Add your name.', 'error'); markInvalid(nameEl, 'comment-status'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setStatus('That email doesn’t look right.', 'error'); markInvalid(emailEl, 'comment-status'); return; }
    if (body.length < 2) { setStatus('Write a comment first.', 'error'); markInvalid(bodyEl, 'comment-status'); return; }

    if (submitEl) { submitEl.disabled = true; submitEl.value = 'Posting…'; }
    ensureGuest().then(function (tok) {
      return fetchWithTimeout(api('/api/comment'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Vibe-Guest': tok || '' },
        body: JSON.stringify({
          post_id: postId,
          author: name,
          email: email,
          content: body,
          parent: state.replyId || 0,
          gwill_hp: honeypot ? honeypot.value : '',
          ts: state.formTs || 0
        })
      });
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          adoptGuest(res, data);
          return { ok: res.ok, status: res.status, data: data };
        });
      })
      .then(function (result) {
        if (!result.ok || result.data.success === false) {
          var msg = guestFriendly(result.status, result.data) || humanMessage(result.data.message) || result.data.message || 'Your comment could not be posted.';
          if (result.status === 429) msg = 'You\'re commenting too fast — try again in a minute.';
          throw new Error(msg);
        }
        if (bodyEl) { bodyEl.value = ''; if (charCount) charCount.textContent = '0'; }
        setReply(0, '');
        setStatus(result.data.message || (result.data.status === 'approved' ? 'Your comment is live.' : 'Comment received — it appears once approved.'), 'ok');
        if (result.data.status === 'approved') {
          threadCache.at = 0;
          loadComments(true);
        }
      })
      .catch(function (err) { setStatus(err.message || 'Your comment could not be posted.', 'error'); })
      .finally(function () {
        if (submitEl) { submitEl.disabled = false; submitEl.value = 'Post comment'; }
      });
  });

  function observeCount() {
    var section = document.getElementById('comments');
    if (!section) return;
    if (!('IntersectionObserver' in window)) {
      loadCount();
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) {
        observer.disconnect();
        loadCount();
      }
    }, { rootMargin: '300px 0px' });
    observer.observe(section);
  }

  observeCount();
  if (location.hash === '#comments') openPanel();
})();
