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

		var slideTimer = null;
		toggle.addEventListener( 'click', function() {
			var target = window.innerWidth >= DESKTOP ? desktopBtn : phoneBtn;
			// theme.css animates the sidebar only while this class is on, so page loads don't slide
			document.body.classList.add( 'mt-sidebar-sliding' );
			clearTimeout( slideTimer );
			slideTimer = setTimeout( function() {
				document.body.classList.remove( 'mt-sidebar-sliding' );
			}, 400 );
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

	/*
	 * Search box in the top bar (MantisBT's issue-jump form, moved out of the
	 * breadcrumb bar). Focusing it opens a panel with the recently visited
	 * issues, filtered as you type. A number jumps to that issue; other text
	 * runs a View Issues text search instead of MantisBT's "Invalid bug id".
	 */
	function addSearch( navList ) {
		var form = document.querySelector( '#breadcrumbs .form-search' );
		if( !form ) {
			return;
		}
		var input = form.querySelector( 'input[name="bug_id"]' );
		input.placeholder = 'Search issues or #';
		input.setAttribute( 'aria-label', 'Search issues, or type an issue number' );
		input.setAttribute( 'aria-expanded', 'false' );
		input.setAttribute( 'aria-controls', 'mt-search-panel' );

		// Recently visited links: text is the id, title is "[status] summary"
		var recent = Array.prototype.map.call( document.querySelectorAll( '#breadcrumbs .nav-recent a' ), function( a ) {
			var match = ( a.getAttribute( 'title' ) || '' ).match( /^\[(.*?)\]\s*(.*)$/ ) || [ '', '', '' ];
			return { href: a.getAttribute( 'href' ), id: a.textContent.trim(), status: match[1], summary: match[2] };
		} );

		var item = el( 'li', 'mt-nav-search' );
		item.appendChild( form );
		var panel = el( 'div', 'mt-search-panel' );
		panel.id = 'mt-search-panel';
		panel.hidden = true;
		item.appendChild( panel );
		navList.insertBefore( item, navList.firstChild );

		function links() {
			return Array.prototype.slice.call( panel.querySelectorAll( 'a' ) );
		}

		function render() {
			var query = input.value.trim().toLowerCase();
			panel.textContent = '';
			panel.appendChild( el( 'div', 'mt-search-heading', 'Recently visited' ) );
			var shown = recent.filter( function( r ) {
				return !query || ( r.id + ' ' + r.summary ).toLowerCase().indexOf( query.replace( /^#/, '' ) ) >= 0;
			} );
			shown.forEach( function( r ) {
				var a = el( 'a', 'mt-search-item' );
				a.href = r.href;
				a.appendChild( el( 'span', 'mt-search-id', r.id ) );
				a.appendChild( el( 'span', 'mt-search-summary', r.summary || 'Issue ' + r.id ) );
				if( r.status ) {
					a.appendChild( el( 'span', 'mt-search-status', r.status ) );
				}
				panel.appendChild( a );
			} );
			if( !shown.length ) {
				panel.appendChild( el( 'p', 'mt-search-note', recent.length
					? 'No recent issue matches. Press Enter to search all issues.'
					: 'No recently visited issues yet. Type an issue number or words, then press Enter.' ) );
			} else if( query ) {
				panel.appendChild( el( 'p', 'mt-search-note', 'Press Enter to search all issues.' ) );
			}
		}

		function open() {
			render();
			panel.hidden = false;
			input.setAttribute( 'aria-expanded', 'true' );
		}
		function close() {
			panel.hidden = true;
			input.setAttribute( 'aria-expanded', 'false' );
		}

		input.addEventListener( 'focus', open );
		input.addEventListener( 'click', open );
		input.addEventListener( 'input', open );
		item.addEventListener( 'keydown', function( e ) {
			var list = links();
			var index = list.indexOf( document.activeElement );
			if( e.key === 'Escape' ) {
				close();
				input.focus();
			} else if( e.key === 'ArrowDown' && list.length ) {
				e.preventDefault();
				list[ Math.min( index + 1, list.length - 1 ) ].focus();
			} else if( e.key === 'ArrowUp' && index >= 0 ) {
				e.preventDefault();
				( index === 0 ? input : list[index - 1] ).focus();
			}
		} );
		item.addEventListener( 'focusout', function( e ) {
			if( !item.contains( e.relatedTarget ) ) {
				close();
			}
		} );
		document.addEventListener( 'click', function( e ) {
			if( !item.contains( e.target ) ) {
				close();
			}
		} );

		form.addEventListener( 'submit', function( e ) {
			var text = input.value.trim();
			if( !text ) {
				e.preventDefault();
			} else if( !/[0-9]/.test( text ) ) {
				e.preventDefault();
				window.location.href = 'view_all_set.php?type=1&temporary=y&search=' + encodeURIComponent( text );
			}
		} );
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

	/*
	 * Login, signup and password pages: the AcsDcos logo and the form share one card content
	 * (the logo sits outside the form box in MantisBT's markup).
	 */
	function addLoginCard() {
		var container = document.querySelector( '.login-layout .login-container' );
		if( !container || !window.MTComponents || !window.MTComponents.cardContent ) {
			return;
		}
		var body = el( 'div' );
		while( container.firstChild ) {
			body.appendChild( container.firstChild );
		}
		var card = window.MTComponents.cardContent( { body: body } );
		card.classList.add( 'mt-login-card' );
		container.appendChild( card );
	}

	function init() {
		addLoginCard();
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
		addSearch( navList );
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
