/*
 * Dashboard card: a dark stat card with a label, a big number and a caption.
 * Styles: dashboard_card.css (same folder). Both load on every page via ModernTheme.php.
 *
 * Usage:
 *   var grid = MTComponents.dashboardGrid();          // optional wrapper, lays cards out in a row
 *   grid.appendChild( MTComponents.dashboardCard( {
 *       label: 'Unassigned',                          // shown in caps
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
		card.appendChild( part( 'mt-dash-card__label', options.label ) );
		card.appendChild( part( 'mt-dash-card__value', String( options.value ) ) );
		if( options.caption ) {
			card.appendChild( part( 'mt-dash-card__caption', options.caption ) );
		}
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
