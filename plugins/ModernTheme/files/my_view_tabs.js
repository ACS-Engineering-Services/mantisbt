/*
 * My View: show the issue boxes as tabs with counts, and let the page fill
 * the screen height (tab content and the timeline scroll on their own).
 * Works on the server-rendered markup, so without JavaScript the page keeps
 * its stock layout.
 */
( function() {
	'use strict';

	var STORAGE_KEY = 'mt-myview-tab';
	var CARDS_KEY = 'mt-myview-cards';
	var MAX_CARDS = 4;
	var DEFAULT_CARDS = [ 'assigned', 'unassigned', 'resolved', 'recent_mod' ];

	// Label, caption, icon and status code per built-in box. The icon tile takes that
	// status's configured colour ($g_status_colors). Other boxes fall back to their title.
	var CARD_TEXT = {
		assigned: [ 'Assigned to me', 'Assigned to you, not yet resolved', 'fa-user', 50 ],
		unassigned: [ 'Unassigned', 'Open issues nobody is assigned to', 'fa-inbox', 10 ],
		reported: [ 'Reported by me', 'Issues you reported, not closed', 'fa-flag', 20 ],
		resolved: [ 'Resolved', 'Resolved, not yet closed', 'fa-check', 80 ],
		recent_mod: [ 'Recently modified', 'Changed in the last 30 days', 'fa-history', 30 ],
		monitored: [ 'Monitored by me', 'Issues you are watching', 'fa-eye', 40 ]
	};

	function loadCardIds( available ) {
		var ids = null;
		try {
			ids = JSON.parse( localStorage.getItem( CARDS_KEY ) );
		} catch( e ) { /* missing or broken: use the default */ }
		if( !Array.isArray( ids ) ) {
			ids = DEFAULT_CARDS;
		}
		return ids.filter( function( id ) { return available.indexOf( id ) >= 0; } ).slice( 0, MAX_CARDS );
	}

	/*
	 * Up to four dashboard cards above the tabs; clicking one opens its tab.
	 * "Customize cards" picks which lists get a card, saved per browser.
	 */
	function addCards( column, boxes, tabs, counts, select ) {
		if( !window.MTComponents || !window.MTComponents.dashboardCard ) {
			return function() {};
		}
		var ids = boxes.map( function( b ) { return b.id; } );
		var chosen = loadCardIds( ids );
		var current = -1;

		var wrap = document.createElement( 'div' );
		wrap.className = 'mt-myview-cards';
		var grid = window.MTComponents.dashboardGrid();
		wrap.appendChild( grid );

		// Picker: a <details> disclosure with one checkbox per list
		var picker = document.createElement( 'details' );
		picker.className = 'mt-card-picker';
		var summary = document.createElement( 'summary' );
		summary.className = 'btn btn-white btn-sm';
		summary.innerHTML = '<i class="fa fa-sliders" aria-hidden="true"></i> Customize cards';
		picker.appendChild( summary );
		var panel = document.createElement( 'fieldset' );
		panel.className = 'mt-card-picker-panel';
		var legend = document.createElement( 'legend' );
		legend.textContent = 'Show up to ' + MAX_CARDS + ' cards';
		panel.appendChild( legend );
		var checks = ids.map( function( id, i ) {
			var label = document.createElement( 'label' );
			var box = document.createElement( 'input' );
			box.type = 'checkbox';
			box.value = id;
			label.appendChild( box );
			label.appendChild( document.createTextNode( ' ' + tabs[i].firstChild.textContent ) );
			panel.appendChild( label );
			return box;
		} );
		var hint = document.createElement( 'p' );
		hint.className = 'mt-card-picker-hint';
		hint.setAttribute( 'aria-live', 'polite' );
		panel.appendChild( hint );
		picker.appendChild( panel );
		// In the tab row, before "View Issues"
		var bar = column.querySelector( '.mt-tabbar' );
		bar.insertBefore( picker, bar.querySelector( '.mt-tabs-viewall' ) );

		function render() {
			grid.textContent = '';
			ids.forEach( function( id, i ) {
				if( chosen.indexOf( id ) < 0 ) {
					return;
				}
				var text = CARD_TEXT[id] || [ tabs[i].firstChild.textContent, '', 'fa-list', 10 ];
				var card = window.MTComponents.dashboardCard( {
					label: text[0],
					value: counts[i] === null ? '–' : counts[i],
					caption: text[1],
					icon: text[2],
					status: text[3],
					onClick: function() { select( i, false ); }
				} );
				card.setAttribute( 'aria-controls', id );
				card.dataset.index = i;
				grid.appendChild( card );
			} );
			grid.hidden = chosen.length === 0;
			checks.forEach( function( box ) {
				box.checked = chosen.indexOf( box.value ) >= 0;
				box.disabled = !box.checked && chosen.length >= MAX_CARDS;
			} );
			hint.textContent = chosen.length >= MAX_CARDS
				? 'Maximum of ' + MAX_CARDS + ' reached. Untick one to choose another.'
				: chosen.length + ' of ' + MAX_CARDS + ' shown.';
			markCurrent( current );
		}

		function markCurrent( index ) {
			current = index;
			Array.prototype.forEach.call( grid.children, function( card ) {
				card.classList.toggle( 'mt-dash-card--current', +card.dataset.index === index );
			} );
		}

		panel.addEventListener( 'change', function() {
			// keep the tab order, not the click order
			chosen = checks.filter( function( b ) { return b.checked; } ).map( function( b ) { return b.value; } );
			try {
				localStorage.setItem( CARDS_KEY, JSON.stringify( chosen ) );
			} catch( e ) { /* not saved: lasts for this page only */ }
			render();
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

		column.insertBefore( wrap, column.firstChild );
		render();
		return markCurrent;
	}

	function totalFromBadge( box ) {
		var badge = box.querySelector( '.widget-title .badge' );
		var match = badge && badge.textContent.match( /\/\s*(\d+)/ );
		return match ? parseInt( match[1], 10 ) : null;
	}

	function init() {
		var row = document.querySelector( '.page-content > .row' );
		var timeline = document.getElementById( 'timeline' );
		var boxes = Array.prototype.filter.call(
			row ? row.querySelectorAll( '.widget-box' ) : [],
			function( box ) { return box !== timeline && box.id; }
		);
		if( boxes.length < 2 ) {
			return;
		}

		var column = boxes[0].parentNode;
		if( !timeline ) {
			// no timeline: boxes were split over two columns, gather them in one
			column.className = 'col-xs-12';
		}

		var bar = document.createElement( 'div' );
		bar.className = 'mt-tabbar';
		var tablist = document.createElement( 'div' );
		tablist.className = 'mt-tabs';
		tablist.setAttribute( 'role', 'tablist' );
		tablist.setAttribute( 'aria-label', 'My View lists' );
		var viewAll = document.createElement( 'a' );
		viewAll.className = 'btn btn-primary btn-white btn-sm mt-tabs-viewall';
		viewAll.textContent = 'View Issues';
		bar.appendChild( tablist );
		bar.appendChild( viewAll );

		var panels = document.createElement( 'div' );
		panels.className = 'mt-tabpanels';

		var counts = [];
		var tabs = boxes.map( function( box ) {
			var link = box.querySelector( '.widget-title a' );
			var count = totalFromBadge( box );
			counts.push( count );

			var tab = document.createElement( 'button' );
			tab.type = 'button';
			tab.className = 'mt-tab';
			tab.id = 'mt-tab-' + box.id;
			tab.setAttribute( 'role', 'tab' );
			tab.setAttribute( 'aria-controls', box.id );
			tab.dataset.href = link ? link.getAttribute( 'href' ) : '';
			var label = document.createElement( 'span' );
			label.textContent = link ? link.textContent.trim() : box.id;
			tab.appendChild( label );
			if( count !== null ) {
				var pill = document.createElement( 'span' );
				pill.className = 'mt-tab-count' + ( count === 0 ? ' mt-tab-count-zero' : '' );
				pill.textContent = count;
				tab.appendChild( pill );
			}
			tablist.appendChild( tab );

			// open every box: collapsing makes no sense inside a tab
			box.classList.remove( 'collapsed' );
			var body = box.querySelector( '.widget-body' );
			if( body ) {
				body.style.display = '';
			}
			box.setAttribute( 'role', 'tabpanel' );
			box.setAttribute( 'aria-labelledby', tab.id );
			box.tabIndex = 0;
			if( count === 0 && body ) {
				var empty = document.createElement( 'p' );
				empty.className = 'mt-tab-empty';
				empty.textContent = 'No issues in "' + label.textContent + '" right now.';
				body.appendChild( empty );
				var table = body.querySelector( '.table-responsive' );
				if( table ) {
					table.hidden = true;
				}
			}
			panels.appendChild( box );
			return tab;
		} );

		// drop the spacer divs left between the boxes
		Array.prototype.forEach.call( row.querySelectorAll( '.space-10' ), function( el ) {
			el.parentNode.removeChild( el );
		} );
		column.insertBefore( panels, column.firstChild );
		column.insertBefore( bar, panels );
		column.classList.add( 'mt-myview-tabs-col' );

		var markCard = function() {};
		function select( index, focus ) {
			markCard( index );
			tabs.forEach( function( tab, i ) {
				var on = i === index;
				tab.setAttribute( 'aria-selected', on ? 'true' : 'false' );
				tab.tabIndex = on ? 0 : -1;
				boxes[i].hidden = !on;
			} );
			viewAll.href = tabs[index].dataset.href;
			viewAll.hidden = !tabs[index].dataset.href;
			panels.scrollTop = 0;
			if( focus ) {
				tabs[index].focus();
			}
			try {
				localStorage.setItem( STORAGE_KEY, boxes[index].id );
			} catch( e ) { /* storage blocked: just don't remember */ }
		}

		tablist.addEventListener( 'click', function( e ) {
			var tab = e.target.closest( '.mt-tab' );
			if( tab ) {
				select( tabs.indexOf( tab ), false );
			}
		} );
		tablist.addEventListener( 'keydown', function( e ) {
			var current = tabs.indexOf( document.activeElement );
			if( current < 0 ) {
				return;
			}
			var next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 }[e.key];
			if( next === undefined ) {
				return;
			}
			e.preventDefault();
			select( ( next + tabs.length ) % tabs.length, true );
		} );

		var saved = null;
		try {
			saved = localStorage.getItem( STORAGE_KEY );
		} catch( e ) { /* ignore */ }
		var start = boxes.map( function( b ) { return b.id; } ).indexOf( saved );
		markCard = addCards( column, boxes, tabs, counts, select );
		select( start < 0 ? 0 : start, false );

		if( timeline ) {
			timeline.classList.remove( 'collapsed' );
			var tbody = timeline.querySelector( '.widget-body' );
			if( tbody ) {
				tbody.style.display = '';
			}
			timeline.parentNode.classList.add( 'mt-myview-timeline-col' );
		}

		// Fill the screen: everything from the top of the row to the window bottom
		function fit() {
			var top = row.getBoundingClientRect().top + window.pageYOffset;
			row.style.setProperty( '--mt-row-top', top + 'px' );
		}
		document.body.classList.add( 'mt-myview' );
		fit();
		window.addEventListener( 'resize', fit );
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
