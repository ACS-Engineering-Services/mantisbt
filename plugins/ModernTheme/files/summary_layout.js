/*
 * Summary: a New view with a Quick view card and one data table that "View by" switches between
 * the stock tables, and the stock page in an Old view tab. Built from the server-rendered
 * tables, so it holds the same numbers as the stock page.
 */
( function() {
	'use strict';

	// "View by" option groups: label, stock tables by their position on the page
	var VIEWS = [
		[ 'Overview', [ 0, 1, 2, 10, 9, 3 ] ],
		[ 'Activity', [ 6, 7, 8, 4 ] ],
		[ 'People', [ 5, 11, 12, 13, 14 ] ]
	];
	var BY_STATUS = 1, TIME_STATS = 4, BY_DATE = 6;

	var QUICK_CARDS = [
		// id, label, caption, icon, status whose colour fills the tile
		[ 'total', 'Issues', 'In this summary', 'fa-list', 0 ],
		[ 'open', 'Open', 'Not yet resolved', 'fa-folder-open', 30 ],
		[ 'resolved', 'Resolved', 'Not yet closed', 'fa-check', 80 ],
		[ 'closed', 'Closed', 'Finished', 'fa-lock', 90 ],
		[ 'average', 'Average days', 'To resolve an issue', 'fa-clock-o', 40 ],
		[ 'longest', 'Longest days', 'Slowest issue to resolve', 'fa-hourglass-half', 10 ],
		[ 'time', 'Total days', 'All resolved issues', 'fa-calendar', 20 ]
	];

	function text( node ) {
		return node ? node.textContent.replace( /\s+/g, ' ' ).trim() : '';
	}

	// A table with no rows has no tbody
	function bodyRows( table ) {
		return Array.prototype.slice.call( table.tBodies[0] ? table.tBodies[0].rows : [] );
	}

	// One stock table as a data table
	function dataTable( table, byDate ) {
		var C = window.MTComponents;
		var heads = table.tHead.rows[0].cells;
		var trs = bodyRows( table );
		var title = text( heads[0] );
		var columns = Array.apply( null, Array( trs.length ? trs[0].cells.length : heads.length ) ).map( function( unused, i ) {
			var label = text( heads[i] );
			return {
				key: 'c' + i,
				label: label,
				// By Date's balance: the table's sort ignores minus signs
				sortable: label !== '' && !( byDate && i === heads.length - 1 ),
				wrap: i === 0,
				align: i ? 'end' : '',
				render: function( row ) {
					var td = row.cells[i];
					var span = document.createElement( 'span' );
					[ 'red', 'green' ].forEach( function( colour ) {
						if( td.classList.contains( colour ) ) {
							span.className = colour;
						}
					} );
					Array.prototype.forEach.call( td.childNodes, function( node ) {
						span.appendChild( node.cloneNode( true ) );
					} );
					return span;
				}
			};
		} );
		var rows = trs.map( function( tr ) {
			var row = { cells: tr.cells };
			columns.forEach( function( column, i ) { row[column.key] = text( tr.cells[i] ); } );
			return row;
		} );

		return C.dataTable( {
			label: title, columns: columns, rows: rows, pageSize: 10,
			menu: [ { label: 'Download shown rows (CSV)', icon: 'fa-download', csv: 'summary.csv' } ]
		} ).element;
	}

	// The table card; "View by" picks which stock table it shows
	function tableCard( tables ) {
		var select = document.createElement( 'select' );
		select.id = 'mt-summary-by';
		select.className = 'form-control';
		VIEWS.forEach( function( view ) {
			var group = document.createElement( 'optgroup' );
			group.label = view[0];
			view[1].forEach( function( i ) {
				group.appendChild( new Option( text( tables[i].tHead.rows[0].cells[0] ), i ) );
			} );
			select.appendChild( group );
		} );
		var label = document.createElement( 'label' );
		label.className = 'mt-summary-by';
		label.textContent = 'View by';
		label.appendChild( select );

		var card = window.MTComponents.cardContent( { actions: [ label ] } );
		card.id = 'mt-summary-table';
		var built = []; // a data table's document listeners are never removed: build each one once

		function show() {
			var i = Number( select.value );
			built[i] = built[i] || dataTable( tables[i], i === BY_DATE );
			card.querySelector( '.mt-card-content__title' ).textContent = select.options[select.selectedIndex].text;
			var body = card.querySelector( '.mt-card-content__body' );
			body.textContent = '';
			body.appendChild( built[i] );
		}

		select.addEventListener( 'change', show );
		show();
		return card;
	}

	// Totals for the Quick view: the status table's columns added up, and the time stats
	function figures( tables ) {
		var statusRows = bodyRows( tables[BY_STATUS] );
		function sum( cell ) {
			return statusRows.reduce( function( n, tr ) { return n + ( parseInt( text( tr.cells[cell] ), 10 ) || 0 ); }, 0 ); // '-' counts as 0
		}
		var time = bodyRows( tables[TIME_STATS] ); // the issue, longest, average, total
		return {
			open: sum( 1 ), resolved: sum( 2 ), closed: sum( 3 ), total: sum( 4 ),
			longest: text( time[1].cells[1] ), average: text( time[2].cells[1] ), time: text( time[3].cells[1] )
		};
	}

	// The Quick view card; "Customize cards" picks which figures show, saved per browser
	function quickView( values ) {
		var C = window.MTComponents;
		var grid = C.dashboardGrid();
		var picker = C.cardPicker( {
			options: QUICK_CARDS.map( function( card ) { return { id: card[0], label: card[1] }; } ),
			defaults: [ 'total', 'open', 'resolved', 'average' ],
			storageKey: 'mt-summary-cards',
			onChange: render
		} );
		var wrap = C.cardContent( { title: 'Quick view', actions: [ picker.element ], body: grid } );
		wrap.classList.add( 'mt-view-issues-cards', 'mt-summary-quick' );

		function render() {
			var chosen = picker.chosen();
			grid.textContent = '';
			QUICK_CARDS.forEach( function( card ) {
				if( chosen.indexOf( card[0] ) >= 0 ) {
					grid.appendChild( C.dashboardCard( {
						label: card[1], value: values[card[0]], caption: card[2], icon: card[3], status: card[4]
					} ) );
				}
			} );
			grid.parentNode.hidden = chosen.length === 0; // no cards: just the header with the picker
		}

		render();
		return wrap;
	}

	function init() {
		var C = window.MTComponents;
		var main = document.querySelector( '.col-md-12 .widget-main.no-padding' );
		var column = main && main.closest( '.col-md-12' );
		var tables = column ? column.querySelectorAll( 'table' ) : [];
		if( tables.length !== 15 || !C || !C.dataTable || !C.cardContent || !C.tabContent
				|| !C.dashboardCard || !C.dashboardGrid || !C.cardPicker ) {
			return;
		}

		// Build the New view first: it reads the stock markup
		var quick = quickView( figures( tables ) );
		var fresh = document.createElement( 'div' );
		fresh.id = 'mt-summary-new';
		fresh.appendChild( tableCard( tables ) );

		var old = document.createElement( 'div' );
		old.id = 'mt-summary-old';
		while( column.firstChild ) {
			old.appendChild( column.firstChild );
		}

		var tabs = C.tabContent( {
			label: 'Summary views',
			tabs: [ { label: 'New view', panel: fresh }, { label: 'Old view', panel: old } ]
		} );
		column.appendChild( quick );
		column.appendChild( tabs.element );
		tabs.select( 0 );
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
