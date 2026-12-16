/*
 * Toast: a short message in the top right corner that closes itself after a while
 * (it waits while the pointer or focus is on it) or with its close button.
 * Styles: toast.css (same folder). Both load on every page via ModernTheme.php.
 *
 * Usage:
 *   MTComponents.toast( 'Saved.' );                     // type: 'info' (default) or 'error'
 *   MTComponents.toast( 'Issue 12 not found.', 'error' );
 *
 * Errors: ModernTheme.php answers a failed request with a page that puts the message in
 * sessionStorage "mt-toast" and goes back; the page it lands on shows it here.
 */
( function() {
	'use strict';

	var DURATION = 8000;

	function region() {
		var node = document.getElementById( 'mt-toasts' );
		if( !node ) {
			node = document.createElement( 'div' );
			node.id = 'mt-toasts';
			node.className = 'mt-toasts';
			document.body.appendChild( node );
		}
		return node;
	}

	function toast( message, type ) {
		var item = document.createElement( 'div' );
		item.className = 'mt-toast mt-toast--' + ( type || 'info' );
		// Errors are announced at once; other messages wait for the screen reader to finish
		item.setAttribute( 'role', type === 'error' ? 'alert' : 'status' );
		var icon = document.createElement( 'i' );
		icon.className = 'fa ' + ( type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle' ) + ' mt-toast__icon';
		icon.setAttribute( 'aria-hidden', 'true' );
		var text = document.createElement( 'div' );
		text.className = 'mt-toast__text';
		text.textContent = message;
		var close = document.createElement( 'button' );
		close.type = 'button';
		close.className = 'mt-toast__close';
		close.setAttribute( 'aria-label', 'Close' );
		close.innerHTML = '<i class="fa fa-times" aria-hidden="true"></i>';
		item.appendChild( icon );
		item.appendChild( text );
		item.appendChild( close );
		region().appendChild( item );

		var timer = null;
		function remove() {
			clearTimeout( timer );
			if( item.parentNode ) {
				item.parentNode.removeChild( item );
			}
		}
		function wait() {
			clearTimeout( timer );
			timer = setTimeout( remove, DURATION );
		}
		close.addEventListener( 'click', remove );
		item.addEventListener( 'mouseenter', function() { clearTimeout( timer ); } );
		item.addEventListener( 'mouseleave', wait );
		item.addEventListener( 'focusin', function() { clearTimeout( timer ); } );
		item.addEventListener( 'focusout', wait );
		wait();
		return item;
	}

	// pageshow also fires when Back restores the page from the browser cache, where scripts do not rerun
	window.addEventListener( 'pageshow', function() {
		var pending = null;
		try {
			pending = JSON.parse( sessionStorage.getItem( 'mt-toast' ) || 'null' );
			sessionStorage.removeItem( 'mt-toast' );
		} catch( e ) {
			return;
		}
		if( pending && pending.message ) {
			toast( pending.message, pending.type );
		}
	} );

	window.MTComponents = window.MTComponents || {};
	window.MTComponents.toast = toast;
} )();
