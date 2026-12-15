/*
 * View Issues: show the issue list again as a data table, below the stock list, so the
 * two can be compared. Built from the server-rendered #buglist, so it holds the same
 * issues as the current page of the stock list.
 */
( function() {
	'use strict';

	// Columns (by their column-* class) that get a select in the Filter dropdown
	var FILTER_COLUMNS = [ 'priority', 'severity', 'status', 'category', 'resolution', 'handler-id',
		'reporter-id', 'project-id', 'view-state', 'version', 'fixed-in-version', 'target-version' ];

	// Labels for the stock list's icon-only headers
	var SHORT_LABELS = { 'bugnotes-count': 'Notes', attachments: 'Files' };

	function columnName( cell ) {
		var match = cell.className.match( /\bcolumn-([\w-]+)/ );
		return match ? match[1] : '';
	}

	// The text a cell sorts, searches and filters by; icon-only cells use the icon's title
	function cellValue( name, td ) {
		if( name === 'status' ) {
			var label = td.querySelector( '.fa-status-box + span' ); // leave out the "(handler)" part
			if( label ) {
				return label.textContent.trim();
			}
		}
		var text = td.textContent.replace( /\s+/g, ' ' ).trim();
		if( text ) {
			return text;
		}
		var titled = td.querySelector( '[title]' );
		return titled ? titled.title : '';
	}

	function init() {
		var list = document.getElementById( 'buglist' );
		var form = document.getElementById( 'bug_action' );
		var C = window.MTComponents;
		if( !list || !form || !C || !C.dataTable || !C.cardContent ) {
			return;
		}

		var columns = [];
		Array.prototype.forEach.call( list.querySelectorAll( 'thead th' ), function( th, index ) {
			var name = columnName( th );
			// Checkboxes belong to the stock list's bulk-action form, so they are not copied
			if( name === 'selection' ) {
				return;
			}
			var titled = th.querySelector( '[title]' );
			var label = th.textContent.trim() || SHORT_LABELS[name] || ( titled ? titled.title : '' );
			columns.push( {
				key: name || 'col' + index,
				index: index,
				label: label,
				sortable: label !== '',
				filter: FILTER_COLUMNS.indexOf( name ) >= 0,
				wrap: name === 'summary',
				align: name === 'edit' ? 'end' : '',
				render: function( row ) {
					var span = document.createElement( 'span' );
					Array.prototype.forEach.call( row.cells[index].childNodes, function( node ) {
						span.appendChild( node.cloneNode( true ) );
					} );
					return span;
				}
			} );
		} );
		// Edit button at the right end of each row
		columns.sort( function( a, b ) { return ( a.key === 'edit' ) - ( b.key === 'edit' ); } );

		var rows = Array.prototype.map.call( list.tBodies[0].rows, function( tr ) {
			var row = { cells: tr.cells };
			columns.forEach( function( column ) {
				var td = tr.cells[column.index];
				row[column.key] = td ? cellValue( column.key, td ) : '';
			} );
			return row;
		} ).filter( function( row ) { return row.id; } ); // skip spacer and message rows

		var table = C.dataTable( { label: 'Issues (data table)', columns: columns, rows: rows, pageSize: 10 } );
		var card = C.cardContent( { title: 'Issues — data table', body: table.element } );
		card.classList.add( 'mt-view-issues-table' );
		form.parentNode.insertBefore( card, form.nextSibling );
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
