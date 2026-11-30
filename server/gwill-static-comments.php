<?php
/**
 * Plugin Name: GWill Static Comments Bridge
 * Description: Public guest-comment submit endpoint for the static tech port. WordPress remains the moderation source of truth.
 * Version: 1.2.0
 * Author: G-Will
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * CORS: the static site is hosted on GitHub Pages while WordPress is the
 * comment backend. Only these origins may call the endpoint.
 */
function gwill_static_comment_allowed_origins(): array {
	$origins = array(
		'https://godschi10.github.io',
		'https://gwillchijioke.qzz.io',
		'https://www.gwillchijioke.qzz.io',
		'https://tech.gwillchijioke.com',
		'http://127.0.0.1:8099',
		'http://localhost:8099',
	);

	// A new Pages preview or custom domain can be added without editing PHP.
	$extra = getenv( 'GWILL_COMMENTS_ALLOWED_ORIGINS' );
	if ( is_string( $extra ) && '' !== trim( $extra ) ) {
		foreach ( preg_split( '/\s*,\s*/', trim( $extra ) ) as $origin ) {
			$origin = rtrim( $origin, '/' );
			if ( filter_var( $origin, FILTER_VALIDATE_URL ) ) {
				$origins[] = $origin;
			}
		}
	}

	return array_values( array_unique( $origins ) );
}

function gwill_static_comment_is_allowed_origin( string $origin ): bool {
	if ( in_array( $origin, gwill_static_comment_allowed_origins(), true ) ) {
		return true;
	}

	// Cloudflare Pages preview URLs: <branch>.<project>.pages.dev and the
	// project root. Keep this narrow to this project.
	return (bool) preg_match( '#^https://([a-z0-9-]+\.)?gwillchijioke-tech-astro\.pages\.dev$#i', $origin );
}

function gwill_static_comment_cors(): void {
	$origin = isset( $_SERVER['HTTP_ORIGIN'] ) ? (string) $_SERVER['HTTP_ORIGIN'] : '';
	if ( ! gwill_static_comment_is_allowed_origin( $origin ) ) {
		// WordPress core reflects any Origin on REST responses. Remove those
		// headers at the latest priority so the allow-list is authoritative.
		header_remove( 'Access-Control-Allow-Origin' );
		header_remove( 'Access-Control-Allow-Credentials' );
		header_remove( 'Access-Control-Allow-Methods' );
		return;
	}
	header( 'Access-Control-Allow-Origin: ' . $origin );
	header( 'Access-Control-Allow-Methods: GET, POST, OPTIONS' );
	header( 'Access-Control-Allow-Headers: Content-Type' );
	header( 'Vary: Origin' );
}

add_action(
	'rest_api_init',
	static function (): void {
		register_rest_route(
			'gwill/v1',
			'/comment',
			array(
				'methods'             => 'POST',
				'permission_callback' => '__return_true',
				'callback'            => 'gwill_static_comment_submit',
				'args'                => array(
					'post_id' => array( 'required' => true, 'sanitize_callback' => 'absint' ),
					'author'  => array( 'required' => true, 'sanitize_callback' => 'sanitize_text_field' ),
					'email'   => array( 'required' => true, 'sanitize_callback' => 'sanitize_email' ),
					'content' => array( 'required' => true, 'sanitize_callback' => 'sanitize_textarea_field' ),
					'parent'  => array( 'required' => false, 'sanitize_callback' => 'absint' ),
					'gwill_hp'=> array( 'required' => false, 'sanitize_callback' => 'sanitize_text_field' ),
				),
			)
		);

		register_rest_route(
			'gwill/v1',
			'/guest',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true',
				'callback'            => 'gwill_static_guest_token',
			)
		);

		register_rest_route(
			'gwill/v1',
			'/reactions',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true',
				'callback'            => 'gwill_static_reactions_get',
				'args'                => array(
					'post_id' => array( 'required' => true, 'sanitize_callback' => 'absint' ),
					'guest'   => array( 'required' => true, 'sanitize_callback' => 'sanitize_text_field' ),
				),
			)
		);

		register_rest_route(
			'gwill/v1',
			'/reaction',
			array(
				'methods'             => 'POST',
				'permission_callback' => '__return_true',
				'callback'            => 'gwill_static_reaction_toggle',
				'args'                => array(
					'post_id'   => array( 'required' => true, 'sanitize_callback' => 'absint' ),
					'comment_id'=> array( 'required' => true, 'sanitize_callback' => 'absint' ),
					'kind'      => array( 'required' => true, 'sanitize_callback' => 'sanitize_key' ),
					'guest'     => array( 'required' => true, 'sanitize_callback' => 'sanitize_text_field' ),
				),
			)
		);
	}
);

add_action(
	'rest_pre_serve_request',
	static function ( $served ) {
		gwill_static_comment_cors();
		return $served;
	},
	99
);

/**
 * Accept a guest comment through the same WordPress comment pipeline used by
 * the live theme: spam detection, moderation, email notifications and the
 * admin queue all keep working. This endpoint only removes the REST
 * "login required" gate for the static guest experience.
 */
function gwill_static_client_ip(): string {
	$remote = isset( $_SERVER['REMOTE_ADDR'] ) ? (string) $_SERVER['REMOTE_ADDR'] : '';
	if ( isset( $_SERVER['HTTP_CF_CONNECTING_IP'], $_SERVER['HTTP_CF_RAY'] ) ) {
		$cloudflare = filter_var( $_SERVER['HTTP_CF_CONNECTING_IP'], FILTER_VALIDATE_IP );
		if ( $cloudflare ) {
			return $cloudflare;
		}
	}
	return '' !== $remote ? $remote : '0.0.0.0';
}

function gwill_static_base64url_encode( string $value ): string {
	return rtrim( strtr( base64_encode( $value ), '+/', '-_' ), '=' );
}

function gwill_static_base64url_decode( string $value ): string {
	$value = strtr( $value, '-_', '+/' );
	$pad   = strlen( $value ) % 4;
	if ( $pad ) {
		$value .= str_repeat( '=', 4 - $pad );
	}
	return (string) base64_decode( $value, true );
}

function gwill_static_guest_token( WP_REST_Request $request ) {
	$ip   = gwill_static_client_ip();
	$rate = 'gwill_guest_rate_' . md5( $ip );
	if ( get_transient( $rate ) ) {
		return new WP_Error( 'gwill_guest_rate', 'Please wait a moment before requesting a new guest token.', array( 'status' => 429 ) );
	}
	set_transient( $rate, 1, 10 );

	$expires = time() + ( 30 * DAY_IN_SECONDS );
	$nonce   = wp_generate_password( 32, false, false );
	$payload = $expires . '.' . $nonce;
	$sig     = hash_hmac( 'sha256', $payload, wp_salt( 'auth' ) );
	return new WP_REST_Response(
		array(
			'success' => true,
			'token'   => gwill_static_base64url_encode( $payload . '.' . $sig ),
			'expires' => $expires,
		),
		200
	);
}

function gwill_static_guest_valid( string $guest ): bool {
	$decoded = gwill_static_base64url_decode( $guest );
	$parts   = explode( '.', $decoded );
	if ( 3 !== count( $parts ) ) {
		return false;
	}
	$expires = (int) $parts[0];
	if ( $expires < time() ) {
		return false;
	}
	$expected = hash_hmac( 'sha256', $parts[0] . '.' . $parts[1], wp_salt( 'auth' ) );
	return hash_equals( $expected, $parts[2] );
}

function gwill_static_comment_submit( WP_REST_Request $request ) {
	$post_id = absint( $request['post_id'] );
	$post    = get_post( $post_id );

	if ( ! $post || 'post' !== $post->post_type || ! comments_open( $post_id ) ) {
		return new WP_Error( 'gwill_comments_closed', 'Comments are closed on this article.', array( 'status' => 403 ) );
	}

	// Honeypot: silently accept so bots do not learn the shape.
	$honeypot = (string) $request['gwill_hp'];
	if ( '' !== $honeypot ) {
		return new WP_REST_Response( array( 'success' => true, 'status' => 'pending' ), 200 );
	}

	$author = trim( (string) $request['author'] );
	$email  = trim( (string) $request['email'] );
	$body   = trim( (string) $request['content'] );
	$parent = absint( $request['parent'] );

	if ( strlen( $author ) < 2 || strlen( $author ) > 80 ) {
		return new WP_Error( 'gwill_comment_name', 'Please enter your name.', array( 'status' => 400 ) );
	}
	if ( ! is_email( $email ) ) {
		return new WP_Error( 'gwill_comment_email', 'Please enter a valid email address.', array( 'status' => 400 ) );
	}
	if ( strlen( $body ) < 2 ) {
		return new WP_Error( 'gwill_comment_empty', 'Please write a comment.', array( 'status' => 400 ) );
	}
	if ( strlen( $body ) > 2000 ) {
		return new WP_Error( 'gwill_comment_long', 'Comment is too long (maximum 2000 characters).', array( 'status' => 400 ) );
	}

	// One submission per 30 seconds per IP and a per-post ceiling. Cloudflare
	// supplies the real client IP when the request arrives through its edge.
	$ip      = gwill_static_client_ip();
	$ratekey = 'gwill_comment_rate_' . md5( $ip );
	if ( get_transient( $ratekey ) ) {
		return new WP_Error( 'gwill_comment_rate', 'Please wait a moment before posting again.', array( 'status' => 429 ) );
	}
	set_transient( $ratekey, 1, 30 );
	$postkey = 'gwill_comment_post_' . md5( $post_id . '|' . $ip );
	if ( get_transient( $postkey ) ) {
		return new WP_Error( 'gwill_comment_post_rate', 'This post is receiving comments too quickly. Please try again shortly.', array( 'status' => 429 ) );
	}
	set_transient( $postkey, 1, 20 );

	if ( $parent ) {
		$parent_comment = get_comment( $parent );
		if ( ! $parent_comment || (int) $parent_comment->comment_post_ID !== $post_id || '1' !== (string) $parent_comment->comment_approved ) {
			return new WP_Error( 'gwill_comment_parent', 'The comment you are replying to is unavailable.', array( 'status' => 400 ) );
		}
	}

	$data = array(
		'comment_post_ID'      => $post_id,
		'comment_parent'       => $parent,
		'comment_author'       => $author,
		'comment_author_email' => $email,
		'comment_author_url'   => '',
		'comment_content'      => $body,
		'comment_type'         => 'comment',
		'comment_author_IP'    => $ip,
		'comment_agent'        => isset( $_SERVER['HTTP_USER_AGENT'] ) ? substr( (string) $_SERVER['HTTP_USER_AGENT'], 0, 254 ) : '',
	);

	$comment_id = wp_new_comment( $data, true );
	if ( is_wp_error( $comment_id ) ) {
		error_log( 'gwill comment failed: ' . $comment_id->get_error_message() );
		return new WP_Error( 'gwill_comment_failed', 'Your comment could not be posted.', array( 'status' => 400 ) );
	}

	$comment = get_comment( $comment_id );
	$status  = $comment && '1' === (string) $comment->comment_approved ? 'approved' : 'pending';
	$message = 'approved' === $status
		? 'Your comment is live.'
		: 'Thanks. Your comment is awaiting moderation.';

	return new WP_REST_Response(
		array(
			'success' => true,
			'status'  => $status,
			'id'      => (int) $comment_id,
			'message' => $message,
		),
		201
	);
}

/**
 * Reactions are lightweight social proof, not a second identity system.
 * A random browser guest id is hashed into the commentmeta key, so one visitor
 * can toggle one reaction per comment. No email, IP or account is stored here.
 */
function gwill_static_guest_key( string $guest ): string {
	$guest = preg_replace( '/[^A-Za-z0-9_-]/', '', $guest );
	return '_gwill_rx_' . substr( hash( 'sha256', $guest ), 0, 28 );
}

function gwill_static_reactions_for_comment( int $comment_id, string $guest_key ): array {
	$counts = array( 'like' => 0, 'heart' => 0, 'fire' => 0, 'laugh' => 0 );
	$mine   = null;
	foreach ( get_comment_meta( $comment_id ) as $key => $values ) {
		if ( 0 !== strpos( (string) $key, '_gwill_rx_' ) ) {
			continue;
		}
		foreach ( (array) $values as $value ) {
			if ( isset( $counts[ $value ] ) ) {
				$counts[ $value ]++;
			}
		}
	}
	$own = get_comment_meta( $comment_id, $guest_key, true );
	if ( is_string( $own ) && isset( $counts[ $own ] ) ) {
		$mine = $own;
	}
	return array( 'counts' => $counts, 'mine' => $mine );
}

function gwill_static_reactions_get( WP_REST_Request $request ) {
	$post_id = absint( $request['post_id'] );
	$guest   = trim( (string) $request['guest'] );
	if ( ! $post_id || ! gwill_static_guest_valid( $guest ) ) {
		return new WP_Error( 'gwill_rx_bad_request', 'Invalid reaction request.', array( 'status' => 400 ) );
	}
	$guest_key = gwill_static_guest_key( $guest );
	$comment_ids = get_comments(
		array(
			'post_id' => $post_id,
			'status'  => 'approve',
			'fields'  => 'ids',
			'number'  => 0,
		)
	);
	$counts = array();
	$mine   = array();
	foreach ( $comment_ids as $cid ) {
		$state = gwill_static_reactions_for_comment( (int) $cid, $guest_key );
		$counts[ (string) $cid ] = $state['counts'];
		if ( $state['mine'] ) {
			$mine[ (string) $cid ] = $state['mine'];
		}
	}
	return new WP_REST_Response(
		array( 'success' => true, 'counts' => $counts, 'mine' => $mine ),
		200
	);
}

function gwill_static_reaction_toggle( WP_REST_Request $request ) {
	$post_id    = absint( $request['post_id'] );
	$comment_id = absint( $request['comment_id'] );
	$kind       = sanitize_key( (string) $request['kind'] );
	$guest      = trim( (string) $request['guest'] );
	$valid      = array( 'like', 'heart', 'fire', 'laugh' );

	if ( ! in_array( $kind, $valid, true ) || ! gwill_static_guest_valid( $guest ) ) {
		return new WP_Error( 'gwill_rx_bad_request', 'Invalid reaction.', array( 'status' => 400 ) );
	}
	$ip = gwill_static_client_ip();
	$ip_rate = 'gwill_rx_ip_' . md5( $ip );
	if ( get_transient( $ip_rate ) ) {
		return new WP_Error( 'gwill_rx_rate', 'Please wait a moment before reacting again.', array( 'status' => 429 ) );
	}
	set_transient( $ip_rate, 1, 1 );

	$comment = get_comment( $comment_id );
	if ( ! $comment || (int) $comment->comment_post_ID !== $post_id || '1' !== (string) $comment->comment_approved ) {
		return new WP_Error( 'gwill_rx_not_found', 'That comment is unavailable.', array( 'status' => 404 ) );
	}

	// Small per-guest throttle so a held key cannot hammer the DB.
	$rate = 'gwill_rx_rate_' . md5( $guest . '|' . $comment_id );
	if ( get_transient( $rate ) ) {
		return new WP_Error( 'gwill_rx_rate', 'Please wait a moment before reacting again.', array( 'status' => 429 ) );
	}
	set_transient( $rate, 1, 2 );

	$key  = gwill_static_guest_key( $guest );
	$mine = get_comment_meta( $comment_id, $key, true );
	if ( $mine === $kind ) {
		delete_comment_meta( $comment_id, $key );
	} else {
		update_comment_meta( $comment_id, $key, $kind );
	}

	$state = gwill_static_reactions_for_comment( $comment_id, $key );
	return new WP_REST_Response(
		array( 'success' => true, 'counts' => $state['counts'], 'mine' => $state['mine'] ),
		200
	);
}

/**
 * Purge the Cloudflare comments cache when a comment is approved. Credentials
 * are read from the WordPress environment; no value is ever written to disk.
 */
function gwill_static_comments_purge_cache( $comment_id ): void {
	$zone  = getenv( 'CF_ZONE_ID' );
	$token = getenv( 'CF_API_TOKEN' );
	if ( ! $zone || ! $token ) {
		return;
	}

	$comment = get_comment( $comment_id );
	if ( ! $comment || '1' !== (string) $comment->comment_approved ) {
		return;
	}

	wp_remote_post(
		'https://api.cloudflare.com/client/v4/zones/' . rawurlencode( $zone ) . '/purge_cache',
		array(
			'timeout' => 5,
			'headers' => array(
				'Authorization' => 'Bearer ' . $token,
				'Content-Type'  => 'application/json',
			),
			'body'    => wp_json_encode( array( 'purge_everything' => true ) ),
		)
	);
}

add_action(
	'transition_comment_status',
	static function ( $new_status, $old_status, $comment ) {
		if ( 'approved' === $new_status && 'approved' !== $old_status ) {
			gwill_static_comments_purge_cache( $comment->comment_ID );
		}
	},
	10,
	3
);

add_action(
	'wp_insert_comment',
	static function ( $comment_id, $comment ) {
		if ( '1' === (string) $comment->comment_approved ) {
			gwill_static_comments_purge_cache( $comment_id );
		}
	},
	10,
	2
);
