/*
 * App shell: the top bar sits inside the content area, next to a full-height
 * sidebar (positioning is in theme.css). This script adds the pieces CSS
 * can't: the sidebar toggle and page title on the left of the top bar, and a
 * Timeline button on the right that opens the timeline in a dropdown panel.
 */
( function() {
	'use strict';

	var DESKTOP = 992; // ACE switches the sidebar to its phone mode below this

	function el( tag, className, text ) {
		var node = document.createElement( tag );
		if( className ) {
			node.className = className;
		}
		if( text ) {
			node.textContent = text;
		}
		return node;
	}

	function addSidebarToggle( container ) {
		var sidebar = document.getElementById( 'sidebar' );
		var desktopBtn = document.getElementById( 'sidebar-btn' ); // ACE collapse, remembers state in a cookie
		var phoneBtn = document.getElementById( 'menu-toggler' );   // ACE slide-in on phones
		if( !sidebar ) {
			return;
		}
		if( phoneBtn ) {
			// Still rendered (see theme.css) but replaced by our toggle
			phoneBtn.setAttribute( 'tabindex', '-1' );
			phoneBtn.setAttribute( 'aria-hidden', 'true' );
		}

		var toggle = el( 'button', 'mt-sidebar-toggle' );
		toggle.type = 'button';
		toggle.setAttribute( 'aria-label', 'Toggle sidebar' );
		toggle.setAttribute( 'aria-controls', 'sidebar' );
		toggle.appendChild( el( 'i', 'fa fa-columns' ) ).setAttribute( 'aria-hidden', 'true' );

		function isOpen() {
			return window.innerWidth >= DESKTOP
				? !sidebar.classList.contains( 'menu-min' )
				: sidebar.classList.contains( 'display' );
		}
		function sync() {
			toggle.setAttribute( 'aria-expanded', isOpen() ? 'true' : 'false' );
		}

		toggle.addEventListener( 'click', function() {
			var target = window.innerWidth >= DESKTOP ? desktopBtn : phoneBtn;
			if( target ) {
				target.click();
			}
			sync();
		} );
		new MutationObserver( sync ).observe( sidebar, { attributes: true, attributeFilter: [ 'class' ] } );
		window.addEventListener( 'resize', sync );
		sync();

		var title = el( 'span', 'mt-page-title', document.title.split( ' - ' )[0] );
		container.insertBefore( title, container.firstChild );
		container.insertBefore( toggle, title );
	}

	function labelIconMenus() {
		var project = document.querySelector( '#dropdown_projects_menu > a' );
		if( project ) {
			var name = project.textContent.trim();
			project.setAttribute( 'title', 'Project: ' + name );
			project.setAttribute( 'aria-label', 'Project: ' + name );
		}
		var userInfo = document.querySelector( '#navbar .user-info' );
		if( userInfo ) {
			var account = userInfo.parentNode;
			account.setAttribute( 'title', 'Account: ' + userInfo.textContent.trim() );
			account.classList.add( 'mt-account-toggle' );
		}
	}

	function addThemeToggle( navList, before ) {
		var root = document.documentElement;
		var item = el( 'li', 'mt-nav-theme' );
		var button = el( 'a' );
		button.href = '#';
		button.setAttribute( 'role', 'button' );
		var icon = el( 'i', 'ace-icon fa' );
		icon.setAttribute( 'aria-hidden', 'true' );
		button.appendChild( icon );
		item.appendChild( button );
		navList.insertBefore( item, before );

		function sync() {
			var dark = root.getAttribute( 'data-mt-theme' ) === 'dark';
			icon.className = 'ace-icon fa ' + ( dark ? 'fa-sun-o' : 'fa-moon-o' );
			var label = dark ? 'Switch to light mode' : 'Switch to dark mode';
			button.setAttribute( 'aria-label', label );
			button.setAttribute( 'title', label );
		}
		button.addEventListener( 'click', function( e ) {
			e.preventDefault();
			var mode = root.getAttribute( 'data-mt-theme' ) === 'dark' ? 'light' : 'dark';
			root.setAttribute( 'data-mt-theme', mode );
			try {
				localStorage.setItem( 'mt-theme', mode );
			} catch( err ) {} // not saved: the choice lasts for this page only
			sync();
		} );
		sync();
	}

	function addTimeline( navList ) {
		var pageTimeline = document.getElementById( 'timeline' );
		var loaded = false;

		var item = el( 'li', 'mt-nav-timeline' );
		var button = el( 'a', 'dropdown-toggle' );
		button.href = '#';
		button.setAttribute( 'data-toggle', 'dropdown' );
		button.setAttribute( 'role', 'button' );
		button.setAttribute( 'aria-haspopup', 'true' );
		button.setAttribute( 'aria-label', 'Timeline' );
		button.setAttribute( 'title', 'Timeline' );
		button.appendChild( el( 'i', 'ace-icon fa fa-clock-o' ) ).setAttribute( 'aria-hidden', 'true' );

		var panel = el( 'div', 'dropdown-menu dropdown-menu-right mt-timeline-panel' );
		panel.appendChild( el( 'div', 'mt-timeline-heading', 'Timeline' ) );
		var body = el( 'div', 'mt-timeline-body' );
		panel.appendChild( body );
		// Links inside go to other pages; other clicks should not close the panel
		panel.addEventListener( 'click', function( e ) {
			if( !e.target.closest( 'a' ) ) {
				e.stopPropagation();
			}
		} );

		item.appendChild( button );
		item.appendChild( panel );
		navList.insertBefore( item, document.getElementById( 'dropdown_projects_menu' ) || navList.lastElementChild );

		function fill( source ) {
			body.textContent = '';
			if( source ) {
				while( source.firstChild ) {
					body.appendChild( source.firstChild );
				}
			} else {
				body.appendChild( el( 'p', 'mt-timeline-note', 'The timeline isn\'t available for your account.' ) );
			}
		}

		if( pageTimeline ) {
			// On My View the timeline is already on the page: move it into the panel
			fill( pageTimeline.querySelector( '.widget-body' ) );
			var column = pageTimeline.parentNode;
			column.parentNode.removeChild( column );
			loaded = true;
			return;
		}

		// Elsewhere, load it from My View the first time the panel opens
		window.jQuery( item ).on( 'show.bs.dropdown', function() {
			if( loaded ) {
				return;
			}
			loaded = true;
			body.textContent = '';
			body.appendChild( el( 'p', 'mt-timeline-note', 'Loading the timeline…' ) );
			fetch( 'my_view_page.php', { credentials: 'same-origin' } )
				.then( function( response ) {
					if( !response.ok ) {
						throw new Error( response.status );
					}
					return response.text();
				} )
				.then( function( html ) {
					var doc = new DOMParser().parseFromString( html, 'text/html' );
					fill( doc.querySelector( '#timeline .widget-body' ) );
				} )
				.catch( function() {
					loaded = false; // let the next open try again
					body.textContent = '';
					body.appendChild( el( 'p', 'mt-timeline-note', 'Couldn\'t load the timeline. Close and open this panel to try again.' ) );
				} );
		} );
	}

	function init() {
		var container = document.getElementById( 'navbar-container' );
		var navList = document.querySelector( '#navbar .ace-nav' );
		if( !container || !navList ) {
			return; // login and other pages without the app shell
		}
		document.body.classList.add( 'mt-shell' );
		addSidebarToggle( container );
		labelIconMenus();
		addTimeline( navList );
		addThemeToggle( navList, navList.querySelector( '.mt-nav-timeline' ) );
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
