/**
 * Comments: WordPress data, guest submissions, plain-text rendering, and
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
  function reactionBar(comment) { var cid = String(comment.id); return U.reactionBar ? U.reactionBar(comment, state.counts[cid] || {}, state.mine[cid] || '') : ''; }
  function commentMarkup(comment, depth) { var cid = String(comment.id); return U.commentMarkup ? U.commentMarkup(comment, depth, state.counts[cid] || {}, state.mine[cid] || '') : ''; }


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
    guest: storedGuest()
  };


  function storedGuest() {
    try { return localStorage.getItem('gwill_comment_guest_token') || ''; } catch (e) { return ''; }
  }

  function fetchGuestToken() {
    return fetchWithTimeout(api('/wp-json/gwill/v1/guest'), {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    }).then(function (res) {
      if (!res.ok) throw new Error('guest token HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || !data.token) throw new Error('guest token missing');
      try { localStorage.setItem('gwill_comment_guest_token', data.token); } catch (e) {}
      return data.token;
    });
  }

  function ensureGuest() {
    if (state.guest) return Promise.resolve(state.guest);
    return fetchGuestToken().then(function (token) { state.guest = token; return token; });
  }


  function api(path) {
    return apiOrigin + path;
  }

  function commentsFetchUrl(path) {
    if (!commentsApi) return api(path);
    var match = /^\/wp-json\/wp\/v2\/comments\?(.*)$/.exec(path);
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
      var da = new Date(a.date || 0).getTime();
      var db = new Date(b.date || 0).getTime();
      var order = state.sort === 'oldest' ? da - db : db - da;
      return reverse ? -order : order;
    });
  }


  function renderThread() {
    if (!list) return;
    var q = state.query.trim().toLowerCase();
    var comments = state.comments;

    if (q) {
      var matching = comments.filter(function (comment) {
        var text = plainText(comment.content && comment.content.rendered).toLowerCase();
        return text.indexOf(q) !== -1 || String(comment.author_name || '').toLowerCase().indexOf(q) !== -1;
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

  function loadReactions() {
    return ensureGuest().then(function (token) {
      if (!token) return;
      return fetchWithTimeout(api('/wp-json/gwill/v1/reactions?post_id=' + encodeURIComponent(postId) + '&guest=' + encodeURIComponent(token)), {
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          if (data && data.success) {
            state.counts = data.counts || {};
            state.mine = data.mine || {};
          }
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
    fetchWithTimeout(commentsFetchUrl('/wp-json/wp/v2/comments?post=' + encodeURIComponent(postId) + '&per_page=20&page=1&order=asc&_fields=id,parent,author_name,date,content,author_avatar_urls'), {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    }, 10000)
      .then(function (res) {
        if (!res.ok) throw new Error('comments HTTP ' + res.status);
        state.totalPages = Math.max(1, Number(res.headers.get('x-wp-totalpages')) || 1);
        state.total = Math.max(0, Number(res.headers.get('x-wp-total')) || 0);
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
    fetchWithTimeout(commentsFetchUrl('/wp-json/wp/v2/comments?post=' + encodeURIComponent(postId) + '&per_page=20&page=' + nextPage + '&order=asc&_fields=id,parent,author_name,date,content,author_avatar_urls'), {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    }, 10000)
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
    fetchWithTimeout(commentsFetchUrl('/wp-json/wp/v2/comments?post=' + encodeURIComponent(postId) + '&per_page=20&page=1&order=asc&_fields=id,parent,author_name,date,content,author_avatar_urls'), {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    }, 8000)
      .then(function (res) {
        if (!res.ok) throw new Error('count HTTP ' + res.status);
        var total = Number(res.headers.get('x-wp-total'));
        var pages = Math.max(1, Number(res.headers.get('x-wp-totalpages')) || 1);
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
    var ta = form.querySelector('textarea');
    if (ta) { ta.focus(); ta.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }

    form.querySelector('.comment-reply-cancel').addEventListener('click', function () { form.remove(); });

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

      fetchWithTimeout(api('/wp-json/gwill/v1/comment'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ post_id: postId, parent: Number(parentId) || 0, author: name, email: email, content: body, gwill_hp: hp ? hp.value : '' })
      })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (data) { return { ok: res.ok, status: res.status, data: data }; }); })
        .then(function (result) {
          if (!result.ok || result.data.success === false) {
            var msg = result.data.message || 'Your reply could not be posted.';
            if (result.status === 429) msg = 'You\'re commenting too fast — try again in a minute.';
            throw new Error(msg);
          }
          if (result.data.status === 'approved') {
            loadComments();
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

  function react(commentId, kind, button) {
    if (button) button.disabled = true;
    ensureGuest().then(function (token) {
      if (!token) throw new Error('Reactions aren’t loading.');
      return fetchWithTimeout(api('/wp-json/gwill/v1/reaction'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ post_id: postId, comment_id: commentId, kind: kind, guest: token })
      });
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (result) {
        if (!result.ok || result.data.success === false) throw new Error(result.data.message || 'Reaction failed.');
        state.counts[String(commentId)] = result.data.counts || {};
        state.mine[String(commentId)] = result.data.mine || '';
        renderThread();
      })
      .catch(function (err) {
        setStatus(err.message || 'Reaction failed.', 'error');
        if (button) button.disabled = false;
      });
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
  });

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
    fetchWithTimeout(api('/wp-json/gwill/v1/comment'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        post_id: postId,
        author: name,
        email: email,
        content: body,
        parent: state.replyId || 0,
        gwill_hp: honeypot ? honeypot.value : ''
      })
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          return { ok: res.ok, status: res.status, data: data };
        });
      })
      .then(function (result) {
        if (!result.ok || result.data.success === false) {
          var msg = result.data.message || 'Your comment could not be posted.';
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
