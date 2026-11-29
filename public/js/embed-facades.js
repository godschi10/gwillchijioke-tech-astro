/**
 * Embed facades - privacy-first lazy players and a static X/Twitter card.
 * Optional native X post loads only on request via a direct dark iframe.
 *
 * Server-side (inc/embeds.php) replaces YouTube/Vimeo oEmbed iframes with
 * `.gwill-embed-facade` buttons so NO third-party request fires until the
 * visitor presses play (zero third-party cookies on page load). This
 * script swaps the facade for the real player on activation.
 *
 * v1.16.83 adds the fullscreen-exit scroll watchdog (event-independent -
 * covers desktop Chromium's smooth-scroll restore AND mobile native
 * players that fire no fullscreenchange).
 * v1.16.84: (1) player load failsafe - if the player host never answers
 * (blocked/throttled network), the facade is replaced with an honest
 * fallback - direct "Open on YouTube/Vimeo" link + Retry - instead of a
 * silent black box; (2) WATCHDOG ANCHOR HARDENING - Android Chrome scrolls
 * the page to the top AT the moment of fullscreen ENTRY (browser-UI
 * reflow); the anchor is now rising-only (play-click is the floor, entry
 * deepens but can never destroy it) and the guard arms at entry too.
 *
 * Listener-bound via document-level delegation - no globals, no
 * inline-onclick, works with cached/async HTML. Deferred + in_footer.
 * The button is a real <button>, so Enter/Space activate it natively.
 */

/*
Table of Contents
1. buildIframe
2. gwillWatchUrl
3. gwillHostName
4. showFallback
5. activate
6. gwillRestorePlayerY
7. gwillArmWatch
8. gwillFsEnter
*/

( function () {
	'use strict';

	// Shared permission allow-list covers both players (unknown permissions
	// are ignored by the browser, so one list is safe).
	var ALLOW = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';

	// Player load timeout - if the host hasn't answered in 10s the network
	// is almost certainly blocking/throttling it (a reachable host answers
	// its document far faster; video buffering does NOT count - the load
	// event fires when the player document loads, not when playback starts).
	var LOAD_TIMEOUT = 10000;

	// ── 1. buildIframe ────────────────────────────────────────
	var EMBED_HOSTS = {
		'www.youtube-nocookie.com': true,
		'www.youtube.com': true,
		'player.vimeo.com': true,
		'open.spotify.com': true,
		'platform.x.com': true,
		'platform.twitter.com': true
	};
	function safeEmbedUrl( value ) {
		try {
			var parsed = new URL( String( value || '' ), window.location.href );
			if ( parsed.protocol !== 'https:' || ! EMBED_HOSTS[ parsed.hostname ] ) return '';
			return parsed.href;
		} catch ( e ) {
			return '';
		}
	}
	function buildIframe( src, title ) {
		var safe = safeEmbedUrl( src );
		if ( ! safe ) return null;
		var iframe = document.createElement( 'iframe' );
		iframe.src = safe;
		iframe.title = title || '';
		iframe.setAttribute( 'frameborder', '0' );
		iframe.setAttribute( 'allow', ALLOW );
		iframe.setAttribute( 'referrerpolicy', 'strict-origin-when-cross-origin' );
		iframe.setAttribute( 'allowfullscreen', '' );
		iframe.className = 'gwill-embed-facade__iframe';
		return iframe;
	}

	// Direct watch URL derived from the privacy-mode player URL.
	// ── 2. gwillWatchUrl ──────────────────────────────────────
	function gwillWatchUrl( src ) {
		var m = src.match( /youtube-nocookie\.com\/embed\/([A-Za-z0-9_-]+)/ );
		if ( m ) { return 'https://www.youtube.com/watch?v=' + m[1]; }
		var v = src.match( /player\.vimeo\.com\/video\/([0-9]+)/ );
		if ( v ) { return 'https://vimeo.com/' + v[1]; }
		return null;
	}

	// ── 3. gwillHostName ──────────────────────────────────────
	function gwillHostName( src ) {
		if ( src.indexOf( 'youtube' ) !== -1 ) { return 'YouTube'; }
		if ( src.indexOf( 'vimeo' ) !== -1 ) { return 'Vimeo'; }
		return null;
	}

	// Honest failure state: the player host never answered. Replace the
	// silent iframe with a direct-link + retry box (v1.16.84).
	// ── 4. showFallback ───────────────────────────────────────
	function showFallback( iframe, src, title ) {
		var l10n = window.gwillEmbedL10n || {};
		var host = gwillHostName( src );

		var box = document.createElement( 'div' );
		box.className = 'gwill-embed-fallback';
		box.setAttribute( 'role', 'alert' );

		var h = document.createElement( 'p' );
		h.className = 'gwill-embed-fallback__title';
		h.textContent = l10n.blockedTitle || 'Video blocked or unreachable';
		box.appendChild( h );

		var t = document.createElement( 'p' );
		t.className = 'gwill-embed-fallback__text';
		t.textContent = l10n.blockedText || 'Your network may be blocking this player - open it directly instead:';
		box.appendChild( t );

		var actions = document.createElement( 'p' );
		actions.className = 'gwill-embed-fallback__actions';

		var watch = gwillWatchUrl( src );
		if ( watch && host ) {
			var a = document.createElement( 'a' );
			a.className = 'btn btn-primary';
			a.href = watch;
			a.target = '_blank';
			a.rel = 'noopener noreferrer';
			a.textContent = ( l10n.openOn || 'Open on %s' ).replace( '%s', host );
			actions.appendChild( a );
		}

		var retry = document.createElement( 'button' );
		retry.type = 'button';
		retry.className = 'btn btn-ghost';
		retry.textContent = l10n.retry || 'Retry';
		retry.addEventListener( 'click', function () {
			var f = buildIframe( src, title );
			if ( ! f ) return;
			box.replaceWith( f );
			f.focus();
			var timer2 = setTimeout( function () {
				showFallback( f, src, title );
			}, LOAD_TIMEOUT );
			f.addEventListener( 'load', function () {
				clearTimeout( timer2 );
			} );
		} );
		actions.appendChild( retry );

		box.appendChild( actions );
		iframe.replaceWith( box );
	}

	// ── 5. activate ───────────────────────────────────────────
	function activate( btn ) {
		var src = btn.getAttribute( 'data-gwill-src' ) || '';
		var title = btn.getAttribute( 'data-gwill-title' ) || '';
		var iframe = buildIframe( src, title );
		if ( ! iframe ) return;
		btn.replaceWith( iframe );
		// Move keyboard focus into the player so keyboard users continue
		// where the facade left off.
		iframe.focus();
		// Remember where the reader started watching - the fullscreen-exit
		// watchdog restores this position if the page ever jumps to top.
		watch.y = window.scrollY || document.documentElement.scrollTop || 0;
		// Player load failsafe (v1.16.84).
		var timer = setTimeout( function () {
			showFallback( iframe, src, title );
		}, LOAD_TIMEOUT );
		iframe.addEventListener( 'load', function () {
			clearTimeout( timer );
		} );
	}

	document.addEventListener( 'click', function ( event ) {
		var target = event.target;
		// Climb to the facade (click may land on the img or play glyph).
		while ( target && target !== document ) {
			if ( target.classList && target.classList.contains( 'gwill-embed-facade' ) ) {
				activate( target );
				return;
			}
			target = target.parentNode;
		}
	} );

	// -----------------------------------------------------------------------
	// Fullscreen-exit scroll watchdog (v1.16.83)
	//
	// The King's report: exiting a YouTube/Vimeo fullscreen ALWAYS scrolls
	// the page to the top - on desktop Chromium the cause is
	// `html { scroll-behavior: smooth }`: the browser's exit-restore is an
	// ANIMATED scroll that lands at 0 (main.js section 05 forces
	// `scroll-behavior: auto` during fullscreen to fix that path). On MOBILE
	// the same symptom has a second, EVENT-FREE cause: iOS Safari presents
	// embedded video in its NATIVE fullscreen player, which fires no
	// fullscreenchange on the page at all - an event-driven fix can never
	// fire there. This watchdog depends on no fullscreen event: it arms
	// whenever a player is opened (and on every fullscreen/viewport signal)
	// and, if the page jumps to the top while a player is in use, snaps the
	// reader straight back.
	//
	// Predicates that prevent false restores: the page must be at the very
	// top (y < 10), the saved position must be genuinely mid-page (> 50),
	// and the top must have been reached in a BURST (a jump is one instant
	// with no scrolling since; a deliberate scroll keeps firing scroll
	// events). Restoring uses an instant scroll so `scroll-behavior: smooth`
	// cannot animate the correction.
	// -----------------------------------------------------------------------

	var watch = { y: 0, until: 0, lastScroll: 0, atTopSince: 0 };

	// ── 6. gwillRestorePlayerY ────────────────────────────────
	function gwillRestorePlayerY() {
		if ( Date.now() > watch.until ) { return; }
		var y = window.scrollY || document.documentElement.scrollTop || 0;
		if ( y < 10 && watch.y > 50 ) {
			if ( watch.atTopSince === 0 ) { watch.atTopSince = Date.now(); }
			// Only restore when the top was hit in a burst and nothing has
			// scrolled since - the fullscreen-exit jump pattern.
			if ( ( Date.now() - watch.lastScroll ) > 250 && ( Date.now() - watch.atTopSince ) > 60 ) {
				watch.until = 0; // disarm before restoring - no restore loops
				var html = document.documentElement;
				var prev = html.style.scrollBehavior;
				html.style.scrollBehavior = 'auto';
				window.scrollTo( 0, watch.y );
				html.style.scrollBehavior = prev;
			}
		} else {
			watch.atTopSince = 0;
		}
	}

	// ── 7. gwillArmWatch ──────────────────────────────────────
	function gwillArmWatch( ms ) {
		watch.until = Date.now() + ms;
		setTimeout( gwillRestorePlayerY, 80 );
		setTimeout( gwillRestorePlayerY, 300 );
		setTimeout( gwillRestorePlayerY, 500 );
		setTimeout( gwillRestorePlayerY, 1000 );
	}

	// ── 8. gwillFsEnter ───────────────────────────────────────
	function gwillFsEnter() {
		var y = window.scrollY || document.documentElement.scrollTop || 0;
		// The anchor only ever RISES. Android Chrome can scroll the page to
		// the top AT the moment of fullscreen entry (viewport reflow when
		// the browser UI hides) - re-capturing that moment would lock in
		// y=0 and destroy the restore. The play-click anchor (activate) is
		// the floor; entry only deepens it.
		if ( y > watch.y ) { watch.y = y; }
		// Arm the guard at entry too: if the page jumped to top on the way
		// in, restore mid-fullscreen so the exit lands on the right spot.
		gwillArmWatch( 2500 );
		// Refresh once the entry scroll-into-view has settled (rising-only).
		setTimeout( function () {
			var y2 = window.scrollY || document.documentElement.scrollTop || 0;
			if ( y2 > watch.y ) { watch.y = y2; }
		}, 120 );
	}

	// Desktop + Android Chromium: the standard fullscreen events.
	document.addEventListener( 'fullscreenchange', function () {
		if ( document.fullscreenElement || document.webkitFullscreenElement ) {
			gwillFsEnter();
		} else {
			gwillArmWatch( 2500 );
		}
	} );
	document.addEventListener( 'webkitfullscreenchange', function () {
		if ( document.fullscreenElement || document.webkitFullscreenElement ) {
			gwillFsEnter();
		} else {
			gwillArmWatch( 2500 );
		}
	} );

	// Event-free safety net (iOS native video player): presenting/dismissing
	// the native player resizes the visual viewport with NO fullscreenchange.
	// While a player is in the DOM, any viewport change briefly re-arms the
	// guard; the burst predicate keeps it inert during ordinary scrolling.
	window.addEventListener( 'resize', function () {
		if ( document.querySelector( '.gwill-embed-facade__iframe' ) ) {
			gwillArmWatch( 4000 );
		}
	}, { passive: true } );

	// ── 9. X/Twitter click-to-load facade ─────────────────────
	// The captured post used to load platform.x.com/widgets.js eagerly. The
	// build strips that script; this turns the blockquote into a static card
	// and only fetches the real widget after the reader asks for it.
	function gwillTweetId(href) {
		var m = String(href || '').match(/\/status\/(\d+)/);
		return m ? m[1] : '';
	}


	function gwillTweetCards() {
		var tweets = document.querySelectorAll( 'blockquote.twitter-tweet' );
		for ( var i = 0; i < tweets.length; i++ ) {
			var bq = tweets[ i ];
			if ( bq.getAttribute( 'data-gwill-card' ) ) { continue; }
			var sourceLink = bq.querySelector( 'a[href*="x.com/"], a[href*="twitter.com/"]' );
			if ( ! sourceLink ) { continue; }

			var href = '';
			try {
				var parsed = new URL( sourceLink.href, window.location.href );
				if ( parsed.protocol === 'https:' || parsed.protocol === 'http:' ) href = parsed.href;
			} catch ( e ) { continue; }
			if ( ! href ) { continue; }

			var p = bq.querySelector( 'p' );
			var text = p ? p.textContent.trim() : bq.textContent.trim();
			var full = bq.textContent.replace( /\s+/g, ' ' ).trim();
			var handleMatch = full.match( /@([A-Za-z0-9_]+)/ );
			var handle = handleMatch ? '@' + handleMatch[ 1 ] : 'X post';
			var nameMatch = full.match( /[\u2014\u2013-]\s*([^()]{2,40}?)\s*\(@/ );
			var displayName = nameMatch ? nameMatch[ 1 ].trim() : handle;
			var dateText = sourceLink.textContent.trim();
			var tweetId = gwillTweetId( href );

			var wrap = document.createElement( 'div' );
			wrap.className = 'gwill-tweet-wrap';
			var card = document.createElement( 'article' );
			card.className = 'gwill-tweet-card';
			var mark = document.createElement( 'span' );
			mark.className = 'gwill-tweet-mark';
			mark.setAttribute( 'aria-hidden', 'true' );
			mark.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.74l7.73-8.835L1.254 2.25H8.08l4.259 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';
			var body = document.createElement( 'div' );
			body.className = 'gwill-tweet-body';
			var head = document.createElement( 'header' );
			head.className = 'gwill-tweet-head';
			var who = document.createElement( 'strong' );
			who.className = 'gwill-tweet-name';
			who.textContent = displayName;
			var handleEl = document.createElement( 'span' );
			handleEl.className = 'gwill-tweet-handle';
			handleEl.textContent = handle;
			var quote = document.createElement( 'p' );
			quote.className = 'gwill-tweet-quote';
			quote.textContent = text;
			var footer = document.createElement( 'footer' );
			footer.className = 'gwill-tweet-footer';
			var date = document.createElement( 'time' );
			date.className = 'gwill-tweet-date';
			date.textContent = dateText;
			var view = document.createElement( 'a' );
			view.className = 'gwill-tweet-link';
			view.href = href;
			view.target = '_blank';
			view.rel = 'noopener noreferrer';
			view.textContent = 'View on X';
			var load = document.createElement( 'button' );
			load.type = 'button';
			load.className = 'gwill-tweet-load';
			load.textContent = 'Load original';
			var original = document.createElement( 'div' );
			original.className = 'gwill-tweet-original';
			original.hidden = true;
			var back = document.createElement( 'button' );
			back.type = 'button';
			back.className = 'gwill-tweet-back';
			back.textContent = 'Back to compact card';

			head.appendChild( who );
			head.appendChild( handleEl );
			body.appendChild( head );
			body.appendChild( quote );
			body.appendChild( footer );
			footer.appendChild( date );
			footer.appendChild( view );
			footer.appendChild( load );
			card.appendChild( mark );
			card.appendChild( body );
			original.appendChild( back );

			bq.setAttribute( 'data-gwill-card', '1' );
			bq.setAttribute( 'data-theme', 'dark' );
			bq.hidden = true;
			bq.parentNode.insertBefore( wrap, bq );
			wrap.appendChild( card );
			wrap.appendChild( original );
			original.appendChild( bq );

			load.addEventListener( 'click', function () {
				card.hidden = true;
				original.hidden = false;
				bq.hidden = true;
				if ( tweetId ) {
					var iframe = document.createElement( 'iframe' );
					iframe.className = 'gwill-tweet-iframe';
					iframe.title = 'X post by ' + handle;
					iframe.loading = 'lazy';
					iframe.referrerPolicy = 'strict-origin-when-cross-origin';
					iframe.setAttribute( 'allow', 'autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share' );
					iframe.src = 'https://platform.twitter.com/embed/Tweet.html?dnt=true&theme=dark&id=' + encodeURIComponent( tweetId ) + '&lang=en&frame=false&hideThread=false';
					original.appendChild( iframe );
				}
			} );
			back.addEventListener( 'click', function () {
				original.hidden = true;
				card.hidden = false;
				bq.hidden = true;
			} );
		}
	}


	// Catch an already-jumped page
	// Catch an already-jumped page and record scroll activity.
	window.addEventListener( 'scroll', function () {
		watch.lastScroll = Date.now();
		gwillRestorePlayerY();
	}, { passive: true } );

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', gwillTweetCards );
	} else {
		gwillTweetCards();
	}
} )();
