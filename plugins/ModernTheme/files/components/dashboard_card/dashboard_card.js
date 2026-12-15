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

	window.MTComponents = window.MTComponents || {};
	window.MTComponents.dashboardCard = dashboardCard;
	window.MTComponents.dashboardGrid = dashboardGrid;
} )();
