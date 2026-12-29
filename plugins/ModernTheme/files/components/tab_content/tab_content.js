/*
 * Tab content: a row of tabs (with optional count pills) and the panels they switch between.
 * Arrow keys, Home and End move between tabs.
 * Styles: tab_content.css (same folder). Both load on every page via ModernTheme.php.
 *
 * Usage:
 *   var tabs = MTComponents.tabContent( {
 *       label: 'My View lists',                       // accessible name of the tab list
 *       tabs: [
 *           { label: 'Unassigned', count: 3, panel: nodeWithId },  // count optional; null: no pill
 *           ...
 *       ],
 *       onSelect: function( index ) {}                // optional: runs after a tab opens
 *   } );
 *   container.appendChild( tabs.element );
 *   tabs.select( 0 );                                 // open a tab; select( i, true ) also focuses it
 *
 * Every panel needs an id. tabs.bar is the tab row, for extra controls beside the tabs.
 */
( function() {
	'use strict';

	function tabContent( options ) {
		var element = document.createElement( 'div' );
		element.className = 'mt-tab-content';
		var bar = document.createElement( 'div' );
		bar.className = 'mt-tabbar';
		var tablist = document.createElement( 'div' );
		tablist.className = 'mt-tabs';
		tablist.setAttribute( 'role', 'tablist' );
		if( options.label ) {
			tablist.setAttribute( 'aria-label', options.label );
		}
		bar.appendChild( tablist );
		var panels = document.createElement( 'div' );
		panels.className = 'mt-tabpanels';

		var buttons = options.tabs.map( function( item ) {
			var tab = document.createElement( 'button' );
			tab.type = 'button';
			tab.className = 'mt-tab';
			tab.id = 'mt-tab-' + item.panel.id;
			tab.setAttribute( 'role', 'tab' );
			tab.setAttribute( 'aria-controls', item.panel.id );
			var label = document.createElement( 'span' );
			label.textContent = item.label;
			tab.appendChild( label );
			if( item.count !== undefined && item.count !== null ) {
				var pill = document.createElement( 'span' );
				pill.className = 'mt-tab-count' + ( item.count === 0 ? ' mt-tab-count-zero' : '' );
				pill.textContent = item.count;
				tab.appendChild( pill );
			}
			tablist.appendChild( tab );

			item.panel.setAttribute( 'role', 'tabpanel' );
			item.panel.setAttribute( 'aria-labelledby', tab.id );
			item.panel.tabIndex = 0;
			panels.appendChild( item.panel );
			return tab;
		} );

		function select( index, focus ) {
			buttons.forEach( function( tab, i ) {
				var on = i === index;
				tab.setAttribute( 'aria-selected', on ? 'true' : 'false' );
				tab.tabIndex = on ? 0 : -1;
				options.tabs[i].panel.hidden = !on;
			} );
			panels.scrollTop = 0;
			if( focus ) {
				buttons[index].focus();
			}
			if( options.onSelect ) {
				options.onSelect( index );
			}
		}

		tablist.addEventListener( 'click', function( e ) {
			var tab = e.target.closest( '.mt-tab' );
			if( tab ) {
				select( buttons.indexOf( tab ), false );
			}
		} );
		tablist.addEventListener( 'keydown', function( e ) {
			var current = buttons.indexOf( document.activeElement );
			if( current < 0 ) {
				return;
			}
			var next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: buttons.length - 1 }[e.key];
			if( next === undefined ) {
				return;
			}
			e.preventDefault();
			select( ( next + buttons.length ) % buttons.length, true );
		} );

		element.appendChild( bar );
		element.appendChild( panels );
		return { element: element, bar: bar, tabs: buttons, select: select };
	}

	window.MTComponents = window.MTComponents || {};
	window.MTComponents.tabContent = tabContent;
} )();
