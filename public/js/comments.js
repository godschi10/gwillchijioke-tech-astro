/**
 * Tech blog discussion rail.
 *
 * Click to open (finance/VibeComments pattern), WordPress REST as the data
 * source, scoped guest submit endpoint, client-side sort/search, threaded
 * replies and comment reactions. Comment bodies are treated as plain text and
 * credential-shaped strings are redacted before rendering.
 */
(function () {
  'use strict';

  var cfg = window.__GWILL_COMMENTS__;
  if (!cfg || !cfg.postId) return;

  var postId = String(cfg.postId);
  var apiOrigin = String(cfg.apiOrigin || '').replace(/\/$/, '');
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

  var NEUTRAL = {
    kind: 'neutral',
    glyph: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M8.5 14c.8 1.5 2 2.3 3.5 2.3s2.7-.8 3.5-2.3"/></svg>'
  };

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
  var sortButtons = Array.prototype.slice.call(document.querySelectorAll('[data-sort]'));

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
    replyId: 0,
    replyName: '',
    guest: getGuest()
  };

  var SECRET_PATTERNS = [
    /\b[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,40}\b/g,
    /\b\d{6,12}:[A-Za-z0-9_-]{30,45}\b/g,
    /\bsk-[A-Za-z0-9]{20,}\b/g,
    /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
    /\bAKIA[0-9A-Z]{16}\b/g,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g
  ];

  function getGuest() {
    var key = 'gwill_comment_guest';
    try {
      var existing = localStorage.getItem(key);
      if (existing && existing.length >= 8) return existing;
      var made = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID().replace(/-/g, '')
        : 'g' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(key, made);
      return made;
    } catch (e) {
      return 'g' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    }
  }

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
    var holder = document.createElement('div');
    holder.innerHTML = String(html || '');
    holder.querySelectorAll('script,style,iframe,object,embed,form,img,svg').forEach(function (el) {
      el.remove();
    });
    holder.querySelectorAll('br').forEach(function (el) { el.replaceWith('\n'); });
    holder.querySelectorAll('p,div,li,blockquote,h1,h2,h3,h4').forEach(function (el) { el.append('\n'); });
    return redact(holder.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function dateLabel(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function api(path) {
    return apiOrigin + path;
  }

  function updateOpenLabel() {
    if (!openLabel) return;
    if (state.opened) {
      openLabel.textContent = 'Close comments';
      return;
    }
    if (state.total === null) {
      openLabel.textContent = 'Open comments';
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
        '<span>Loading discussion…</span>' +
      '</li>' +
      '<li class="comment-skeleton-row"><span class="comment-skeleton-avatar"></span><span class="comment-skeleton-lines"><span class="comment-skeleton-line"></span><span class="comment-skeleton-line is-short"></span></span></li>' +
      '<li class="comment-skeleton-row"><span class="comment-skeleton-avatar"></span><span class="comment-skeleton-lines"><span class="comment-skeleton-line"></span><span class="comment-skeleton-line is-short"></span></span></li>' +
      '<li class="comment-skeleton-row"><span class="comment-skeleton-avatar"></span><span class="comment-skeleton-lines"><span class="comment-skeleton-line"></span><span class="comment-skeleton-line is-short"></span></span></li>';
    list.classList.add('is-loading');
  }

  function renderError() {
    if (!list) return;
    list.classList.remove('is-loading');
    list.innerHTML =
      '<li class="comments-error-state" role="alert">' +
        '<span class="comments-error-icon" aria-hidden="true">!</span>' +
        '<div class="comments-error-copy">' +
          '<strong>Couldn’t load the discussion.</strong>' +
          '<p>Check your connection and try again. Your comment can still be posted.</p>' +
          '<div class="comments-error-actions">' +
            '<button type="button" class="comments-retry">Try again</button>' +
            '<a href="' + esc(window.location.pathname.replace(/\/[^/]+\/?$/, '/') + 'all-posts/') + '">Read other guides</a>' +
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

  function reactionDisc(def) {
    return '<span class="react-disc react-' + def.kind + '" aria-hidden="true">' + def.glyph + '</span>';
  }

  function reactionBar(comment) {
    var id = String(comment.id);
    var counts = state.counts[id] || {};
    var mine = state.mine[id] || '';
    var ordered = REACTIONS.filter(function (def) {
      return (Number(counts[def.kind]) || 0) > 0;
    }).sort(function (a, b) {
      return (Number(counts[b.kind]) || 0) - (Number(counts[a.kind]) || 0);
    });
    var total = ordered.reduce(function (sum, def) {
      return sum + (Number(counts[def.kind]) || 0);
    }, 0);
    // At rest: max three discs. The laugh is not part of the default trio; it
    // only appears when it earns a top-three slot, and always in the picker.
    var restDefaults = REACTIONS.filter(function (def) { return def.kind !== 'laugh'; });
    var stack = (ordered.length ? ordered.slice(0, 3) : restDefaults)
      .map(reactionDisc).join('');
    var label = total > 0 ? String(total) : '';
    var aria = total > 0 ? 'React to this comment. ' + total + ' reaction' + (total === 1 ? '' : 's') : 'React to this comment';
    var options = REACTIONS.map(function (def) {
      var count = Number(counts[def.kind]) || 0;
      return '<button type="button" class="react-option" role="menuitemradio" aria-checked="' +
        (mine === def.kind ? 'true' : 'false') + '" data-reaction-kind="' + def.kind +
        '" data-comment-id="' + esc(id) + '" aria-label="' + def.label + '">' +
        reactionDisc(def) +
        '</button>';
    }).join('');

    return '<div class="comment-reactions" data-comment-id="' + esc(id) + '">' +
      '<button type="button" class="react-summary" data-comment-id="' + esc(id) +
        '" aria-haspopup="menu" aria-expanded="false" aria-label="' + aria + '">' +
        '<span class="react-stack">' + stack + '</span>' +
        '<span class="react-total">' + label + '</span>' +
      '</button>' +
      '<div class="reaction-picker" role="menu" hidden>' + options + '</div>' +
    '</div>';
  }

  function commentMarkup(comment, depth) {
    var id = String(comment.id);
    var avatar = comment.author_avatar_urls && (comment.author_avatar_urls['96'] || comment.author_avatar_urls['48']);
    var content = plainText(comment.content && comment.content.rendered);
    var children = (comment.children || []).map(function (child) { return commentMarkup(child, depth + 1); }).join('');
    return '<li class="comment" id="comment-' + esc(id) + '">' +
      '<article class="comment-body">' +
        (avatar ? '<img class="comment-avatar" src="' + esc(avatar) + '" alt="" width="40" height="40" loading="lazy" decoding="async" />' : '') +
        '<div class="comment-body-inner">' +
          '<header class="comment-meta">' +
            '<span class="fn">' + esc(comment.author_name || 'Guest') + '</span>' +
            (comment.date ? '<time class="comment-date" datetime="' + esc(comment.date) + '">' + esc(dateLabel(comment.date)) + '</time>' : '') +
          '</header>' +
          '<div class="comment-content">' + esc(content).replace(/\n/g, '<br />') + '</div>' +
          '<div class="comment-actions">' + reactionBar(comment) +
            '<button type="button" class="comment-reply-link" data-reply-id="' + esc(id) + '" data-reply-name="' + esc(comment.author_name || 'Guest') + '">Reply</button>' +
          '</div>' +
        '</div>' +
      '</article>' +
      (children ? '<ol class="children">' + children + '</ol>' : '') +
    '</li>';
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
    if (!state.comments.length) return Promise.resolve();
    return fetch(api('/wp-json/gwill/v1/reactions?post_id=' + encodeURIComponent(postId) + '&guest=' + encodeURIComponent(state.guest)), {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (data && data.success) {
          state.counts = data.counts || {};
          state.mine = data.mine || {};
        }
      })
      .catch(function () { /* reactions are an enhancement, not a blocker */ });
  }

  function loadComments() {
    if (!list || state.loading) return;
    state.loading = true;
    skeleton();
    if (list) list.setAttribute('aria-busy', 'true');
    if (toolbar) toolbar.hidden = true;
    if (empty) empty.hidden = true;
    fetch(api('/wp-json/wp/v2/comments?post=' + encodeURIComponent(postId) + '&per_page=50&order=asc&_fields=id,parent,author_name,date,content,author_avatar_urls'), {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    })
      .then(function (res) {
        if (!res.ok) throw new Error('comments HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!Array.isArray(data)) throw new Error('bad comments response');
        state.comments = data;
        state.loaded = true;
        setCount(data.length);
        return loadReactions().then(renderThread);
      })
      .catch(function (err) {
        renderError();
        console.error('comments:', err);
      })
      .finally(function () { state.loading = false; });
  }

  function loadCount() {
    fetch(api('/wp-json/wp/v2/comments?post=' + encodeURIComponent(postId) + '&per_page=1&_fields=id'), {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    })
      .then(function (res) {
        if (!res.ok) throw new Error('count HTTP ' + res.status);
        var total = Number(res.headers.get('x-wp-total'));
        return total >= 0 ? total : res.json().then(function (data) { return data.length; });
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
        '<p><label>Name</label><input name="author" type="text" placeholder="Your name" autocomplete="name" maxlength="80" value="' + esc(nameEl ? nameEl.value : '') + '" /></p>' +
        '<p><label>Email</label><input name="email" type="email" placeholder="you@example.com" autocomplete="email" maxlength="120" value="' + esc(emailEl ? emailEl.value : '') + '" /></p>' +
      '</div>' +
      '<p><label>Reply</label><textarea name="comment" rows="3" maxlength="2000" placeholder="Write your reply…"></textarea></p>' +
      '<input class="gwill-hp" name="gwill_hp" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" />' +
      '<div class="comment-reply-actions">' +
        '<button class="comment-reply-submit" type="submit">Post reply</button>' +
        '<button class="comment-reply-cancel" type="button">Cancel</button>' +
      '</div>' +
      '<div class="comment-status" role="status" aria-live="polite"></div>';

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
      if (name.length < 2) { status.className = 'comment-status is-error'; status.textContent = 'Please enter your name.'; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.className = 'comment-status is-error'; status.textContent = 'Please enter a valid email address.'; return; }
      if (body.length < 2) { status.className = 'comment-status is-error'; status.textContent = 'Please write a reply.'; return; }
      submit.disabled = true; submit.textContent = 'Posting…';

      fetch(api('/wp-json/gwill/v1/comment'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ post_id: postId, parent: Number(parentId) || 0, author: name, email: email, content: body, gwill_hp: hp ? hp.value : '' })
      })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (data) { return { ok: res.ok, status: res.status, data: data }; }); })
        .then(function (result) {
          if (!result.ok || result.data.success === false) {
            var msg = result.data.message || 'Your reply could not be posted.';
            if (result.status === 429) msg = 'Please wait a moment before replying again.';
            throw new Error(msg);
          }
          if (result.data.status === 'approved') {
            loadComments();
          } else {
            f.querySelector('[name="comment"]').value = '';
            status.className = 'comment-status is-ok';
            status.textContent = result.data.message || 'Thanks — your reply is awaiting moderation.';
          }
        })
        .catch(function (err) { status.className = 'comment-status is-error'; status.textContent = err.message || 'Your reply could not be posted.'; })
        .finally(function () { submit.disabled = false; submit.textContent = 'Post reply'; });
    });
  }

  function react(commentId, kind, button) {
    if (button) button.disabled = true;
    fetch(api('/wp-json/gwill/v1/reaction'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ post_id: postId, comment_id: commentId, kind: kind, guest: state.guest })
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

  function closePickers(except) {
    document.querySelectorAll('.comment-reactions').forEach(function (wrap) {
      if (wrap === except) return;
      var picker = wrap.querySelector('.reaction-picker');
      var summary = wrap.querySelector('.react-summary');
      if (picker) picker.hidden = true;
      if (summary) summary.setAttribute('aria-expanded', 'false');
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
    if (e.key === 'Escape') closePickers();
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
      sortButtons.forEach(function (b) { b.classList.toggle('is-active', b === button); });
      renderThread();
    });
  });

  if (bodyEl && charCount) {
    bodyEl.addEventListener('input', function () { charCount.textContent = String(bodyEl.value.length); });
  }

  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (submitEl && submitEl.disabled) return;
    var name = nameEl ? nameEl.value.trim() : '';
    var email = emailEl ? emailEl.value.trim() : '';
    var body = bodyEl ? bodyEl.value.trim() : '';
    var honeypot = document.getElementById('gwill-hp');

    setStatus('', '');
    if (name.length < 2) { setStatus('Please enter your name.', 'error'); nameEl && nameEl.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setStatus('Please enter a valid email address.', 'error'); emailEl && emailEl.focus(); return; }
    if (body.length < 2) { setStatus('Please write a comment.', 'error'); bodyEl && bodyEl.focus(); return; }

    if (submitEl) { submitEl.disabled = true; submitEl.value = 'Posting…'; }
    fetch(api('/wp-json/gwill/v1/comment'), {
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
          if (result.status === 429) msg = 'Please wait a moment before posting again.';
          throw new Error(msg);
        }
        if (bodyEl) { bodyEl.value = ''; if (charCount) charCount.textContent = '0'; }
        setReply(0, '');
        setStatus(result.data.message || (result.data.status === 'approved' ? 'Your comment is live.' : 'Thanks — your comment is awaiting moderation.'), 'ok');
        if (result.data.status === 'approved') loadComments();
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
