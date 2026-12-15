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
 *
 * Card picker: a "Customize cards" button whose panel has one checkbox per card, up to `max`.
 * The choice is saved per browser.
 *   var picker = MTComponents.cardPicker( {
 *       options: [ { id: 'open', label: 'Open' }, ... ], // every card that can be shown, in display order
 *       defaults: [ 'open' ],                            // shown until the user picks
 *       storageKey: 'mt-my-page-cards',                  // localStorage key, one per page
 *       max: 4,                                          // optional, default 4
 *       onChange: function() {}                          // after each pick: redraw from picker.chosen()
 *   } );
 *   picker.element   // the button and its panel; put it in a card header (cardContent actions)
 *   picker.chosen()  // chosen ids, in options order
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

	function cardPicker( options ) {
		var max = options.max || 4;
		var saved = null;
		try {
			saved = JSON.parse( localStorage.getItem( options.storageKey ) );
		} catch( e ) { /* missing or broken: use the default */ }
		if( !Array.isArray( saved ) ) {
			saved = options.defaults;
		}
		var chosen = options.options
			.map( function( o ) { return o.id; } )
			.filter( function( id ) { return saved.indexOf( id ) >= 0; } )
			.slice( 0, max );

		var picker = document.createElement( 'details' );
		picker.className = 'mt-card-picker';
		var summary = document.createElement( 'summary' );
		summary.className = 'btn btn-white btn-sm';
		summary.innerHTML = '<i class="fa fa-sliders" aria-hidden="true"></i> Customize cards';
		picker.appendChild( summary );
		var panel = document.createElement( 'fieldset' );
		panel.className = 'mt-card-picker-panel';
		var legend = document.createElement( 'legend' );
		legend.textContent = 'Show up to ' + max + ' cards';
		panel.appendChild( legend );
		var checks = options.options.map( function( option ) {
			var label = document.createElement( 'label' );
			var box = document.createElement( 'input' );
			box.type = 'checkbox';
			box.value = option.id;
			label.appendChild( box );
			label.appendChild( document.createTextNode( ' ' + option.label ) );
			panel.appendChild( label );
			return box;
		} );
		var hint = document.createElement( 'p' );
		hint.className = 'mt-card-picker-hint';
		hint.setAttribute( 'aria-live', 'polite' );
		panel.appendChild( hint );
		picker.appendChild( panel );

		function sync() {
			checks.forEach( function( box ) {
				box.checked = chosen.indexOf( box.value ) >= 0;
				box.disabled = !box.checked && chosen.length >= max;
			} );
			hint.textContent = chosen.length >= max
				? 'Maximum of ' + max + ' reached. Untick one to choose another.'
				: chosen.length + ' of ' + max + ' shown.';
		}

		panel.addEventListener( 'change', function() {
			// keep the options order, not the click order
			chosen = checks.filter( function( b ) { return b.checked; } ).map( function( b ) { return b.value; } );
			try {
				localStorage.setItem( options.storageKey, JSON.stringify( chosen ) );
			} catch( e ) { /* not saved: lasts for this page only */ }
			sync();
			options.onChange();
		} );
		picker.addEventListener( 'keydown', function( e ) {
			if( e.key === 'Escape' && picker.open ) {
				picker.open = false;
				summary.focus();
			}
		} );
		document.addEventListener( 'click', function( e ) {
			if( picker.open && !picker.contains( e.target ) ) {
				picker.open = false;
			}
		} );
		sync();

		return {
			element: picker,
			chosen: function() { return chosen.slice(); }
		};
	}

	window.MTComponents = window.MTComponents || {};
	window.MTComponents.cardPicker = cardPicker;
	window.MTComponents.dashboardCard = dashboardCard;
	window.MTComponents.dashboardGrid = dashboardGrid;
} )();
