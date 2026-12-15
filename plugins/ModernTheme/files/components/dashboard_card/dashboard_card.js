/*
 * Dashboard card: a stat card with a coloured icon tile, a label, a big number and a caption.
 * Styles: dashboard_card.css (same folder). Both load on every page via ModernTheme.php.
 *
 * Usage:
 *   var grid = MTComponents.dashboardGrid();          // optional wrapper, lays cards out in a row
 *   grid.appendChild( MTComponents.dashboardCard( {
 *       icon: 'fa-inbox',                             // optional: Font Awesome 4 icon shown in a tile
 *       status: 10,                                   // optional: status code whose configured colour fills the tile
 *       label: 'Unassigned',
 *       value: 13,
 *       caption: 'Open issues nobody is assigned to', // optional
 *       href: 'view_all_bug_page.php',                // optional: card is a link
 *       onClick: function() {}                        // optional: card is a button (ignored if href is set)
 *   } ) );
 *
 * Without href or onClick the card is a plain, non-interactive block.
 */
( function() {
	'use strict';

	function part( className, text ) {
		var node = document.createElement( 'span' );
		node.className = className;
		node.textContent = text;
		return node;
	}

	function dashboardCard( options ) {
		var card;
		if( options.href ) {
			card = document.createElement( 'a' );
			card.href = options.href;
		} else if( options.onClick ) {
			card = document.createElement( 'button' );
			card.type = 'button';
			card.addEventListener( 'click', options.onClick );
		} else {
			card = document.createElement( 'div' );
		}
		card.className = 'mt-dash-card';
		if( options.icon ) {
			// status-N-bg comes from MantisBT's css/status_config.php, so the tile follows the configured status colour
			var tile = part( 'mt-dash-card__icon' + ( options.status ? ' status-' + options.status + '-bg' : '' ), '' );
			var glyph = document.createElement( 'i' );
			glyph.className = 'fa ' + options.icon;
			glyph.setAttribute( 'aria-hidden', 'true' );
			tile.appendChild( glyph );
			card.appendChild( tile );
		}
		var body = part( 'mt-dash-card__body', '' );
		body.appendChild( part( 'mt-dash-card__label', options.label ) );
		body.appendChild( part( 'mt-dash-card__value', String( options.value ) ) );
		if( options.caption ) {
			body.appendChild( part( 'mt-dash-card__caption', options.caption ) );
		}
		card.appendChild( body );
		return card;
	}

	function dashboardGrid() {
		var grid = document.createElement( 'div' );
		grid.className = 'mt-dash-grid';
		return grid;
	}

	/*
	 * Cards for the My View issue lists, shown on My View (my_view_tabs.js) and View Issues
	 * (view_issues_table.js). Keys are the My View box ids. Per box: label, caption, icon and
	 * the status code whose configured colour ($g_status_colors) fills the icon tile.
	 */
	var LIST_CARDS = {
		assigned: [ 'Assigned to me', 'Assigned to you, not yet resolved', 'fa-user', 50 ],
		unassigned: [ 'Unassigned', 'Open issues nobody is assigned to', 'fa-inbox', 10 ],
		reported: [ 'Reported by me', 'Issues you reported, not closed', 'fa-flag', 20 ],
		resolved: [ 'Resolved', 'Resolved, not yet closed', 'fa-check', 80 ],
		recent_mod: [ 'Recently modified', 'Changed in the last 30 days', 'fa-history', 30 ],
		monitored: [ 'Monitored by me', 'Issues you are watching', 'fa-eye', 40 ]
	};
	var LIST_CARDS_KEY = 'mt-myview-cards';
	var LIST_CARDS_MAX = 4;
	var LIST_CARDS_DEFAULT = [ 'assigned', 'unassigned', 'resolved', 'recent_mod' ];

	// The box ids picked with My View's "Customize cards" that are among `available`
	function chosenListCards( available ) {
		var ids = null;
		try {
			ids = JSON.parse( localStorage.getItem( LIST_CARDS_KEY ) );
		} catch( e ) { /* missing or broken: use the default */ }
		if( !Array.isArray( ids ) ) {
			ids = LIST_CARDS_DEFAULT;
		}
		return ids.filter( function( id ) { return available.indexOf( id ) >= 0; } ).slice( 0, LIST_CARDS_MAX );
	}

	// Total issues in a My View box, from its "1 - 50 / 134" badge; null when there is none
	function listTotal( box ) {
		var badge = box.querySelector( '.widget-title .badge' );
		var match = badge && badge.textContent.match( /\/\s*(\d+)/ );
		return match ? parseInt( match[1], 10 ) : null;
	}

	window.MTComponents = window.MTComponents || {};
	window.MTComponents.listCards = {
		text: LIST_CARDS,
		storageKey: LIST_CARDS_KEY,
		max: LIST_CARDS_MAX,
		chosen: chosenListCards,
		total: listTotal
	};
	window.MTComponents.dashboardCard = dashboardCard;
	window.MTComponents.dashboardGrid = dashboardGrid;
} )();
