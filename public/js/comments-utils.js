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

  function dateLabel(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var options = { month: 'short', day: 'numeric' };
    if (d.getFullYear() !== now.getFullYear()) options.year = 'numeric';
    return d.toLocaleDateString('en-US', options);
  }

  function reactionDisc(def) {
    return '<span class="react-disc react-' + def.kind + '" aria-hidden="true">' + def.glyph + '</span>';
  }

  function reactionBar(comment, counts, mine) {
    var id = String(comment.id);
    var ordered = REACTIONS.filter(function (def) {
      return (Number(counts[def.kind]) || 0) > 0;
    }).sort(function (a, b) {
      return (Number(counts[b.kind]) || 0) - (Number(counts[a.kind]) || 0);
    });
    var total = ordered.reduce(function (sum, def) {
      return sum + (Number(counts[def.kind]) || 0);
    }, 0);
    // Actual reactions only: one reaction = one disc; several = top three.
    // Most-reacted stays first; no reactions = the default three-disc prompt.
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

    var pickerId = 'reaction-picker-' + id;
    return '<div class="comment-reactions" data-comment-id="' + esc(id) + '">' +
      '<button type="button" class="react-summary" data-comment-id="' + esc(id) +
        '" aria-haspopup="menu" aria-expanded="false" aria-controls="' + pickerId + '" aria-label="' + aria + '">' +
        '<span class="react-stack">' + stack + '</span>' +
        '<span class="react-total">' + label + '</span>' +
      '</button>' +
      '<div class="reaction-picker" id="' + pickerId + '" role="menu" hidden>' + options + '</div>' +
    '</div>';
  }

  function commentMarkup(comment, depth, counts, mine) {
    var id = String(comment.id);
    var avatar = comment.author_avatar_urls && (comment.author_avatar_urls['96'] || comment.author_avatar_urls['48']);
    var content = plainText(comment.content && comment.content.rendered);
    var author = comment.author_name || 'Guest';
    var initial = author.trim().charAt(0).toUpperCase() || '?';
    var avatarMarkup = '<span class="comment-avatar-wrap" aria-hidden="true">' +
      '<span class="comment-avatar-fallback">' + esc(initial) + '</span>' +
      (avatar ? '<img class="comment-avatar" src="' + esc(avatar) + '" alt="" width="40" height="40" loading="lazy" decoding="async" />' : '') +
      '</span>';
    var childCount = (comment.children || []).length;
    var children = (comment.children || []).map(function (child) { return commentMarkup(child, depth + 1, counts, mine); }).join('');
    return '<li class="comment' + (depth ? ' is-reply' : ' is-root') + '" data-depth="' + depth + '" id="comment-' + esc(id) + '">' +
      '<article class="comment-body">' +
        avatarMarkup +
        '<div class="comment-body-inner">' +
          '<header class="comment-meta">' +
            '<span class="fn">' + esc(author) + '</span>' +
            (comment.date ? '<time class="comment-date" datetime="' + esc(comment.date) + '">' + esc(dateLabel(comment.date)) + '</time>' : '') +
          '</header>' +
          '<div class="comment-content">' + esc(content).replace(/\n/g, '<br />') + '</div>' +
          '<div class="comment-actions">' + reactionBar(comment, counts, mine) +
            '<button type="button" class="comment-reply-link" data-reply-id="' + esc(id) + '" data-reply-name="' + esc(comment.author_name || 'Guest') + '">Reply</button>' +
          '</div>' +
        '</div>' +
      '</article>' +
      (children ? '<ol class="children">' + children + '</ol>' : '') +
    '</li>';
  }

  window.GwillCommentsUtils = {
    REACTIONS: REACTIONS,
    esc: esc,
    redact: redact,
    plainText: plainText,
    dateLabel: dateLabel,
    reactionBar: reactionBar,
    commentMarkup: commentMarkup
  };
})();
