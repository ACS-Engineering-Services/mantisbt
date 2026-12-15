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

	/*
	 * Select: the stock list's own bulk actions (Move, Assign, Close, ...). Applying ticks the
	 * same issues in the stock form and submits it, so Mantis asks to confirm as usual.
	 * None when the user may not run bulk actions (the stock list then has no checkboxes).
	 */
	function bulkActions( form ) {
		var action = form.querySelector( 'select[name="action"]' );
		if( !action ) {
			return null;
		}
		return Array.prototype.map.call( action.options, function( option ) {
			return {
				label: option.text,
				run: function( rows ) {
					var ids = rows.map( function( row ) { return row.bugId; } );
					Array.prototype.forEach.call( form.querySelectorAll( 'input[name="bug_arr[]"]' ), function( box ) {
						box.checked = ids.indexOf( box.value ) >= 0;
					} );
					action.value = option.value;
					form.submit();
				}
			};
		} );
	}

	/*
	 * Actions: the stock list's Print / CSV / Excel / Summary buttons, the Filters box menu
	 * (Simple or Advanced Filters, Create Permalink), plus a CSV of the rows shown here
	 */
	var MENU_ICONS = { print_all_bug_page: 'fa-print', csv_export: 'fa-file-text-o',
		excel_xml_export: 'fa-file-excel-o', summary_page: 'fa-bar-chart' };

	function menuItems( form ) {
		var items = Array.prototype.map.call( form.querySelectorAll( '.widget-toolbox .btn-group.pull-left a' ), function( link ) {
			var page = ( link.pathname.match( /([\w-]+)\.php$/ ) || [] )[1];
			return { label: link.textContent.trim(), href: link.href, icon: MENU_ICONS[page] };
		} );
		Array.prototype.forEach.call( document.querySelectorAll( '.widget-header .widget-menu .dropdown-menu a' ), function( link ) {
			var faIcon = link.querySelector( '.fa' );
			var name = faIcon && ( faIcon.className.match( /\bfa-[\w-]+/ ) || [] )[0];
			items.push( { label: link.textContent.trim(), href: link.href, icon: name } );
		} );
		items.push( { label: 'Download shown rows (CSV)', icon: 'fa-download', csv: 'issues.csv' } );
		return items;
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

		// Issue rows only: the sticky separator and the "no issues" row are one wide cell
		var trs = Array.prototype.filter.call( list.tBodies[0].rows, function( tr ) { return tr.cells.length > 1; } );
		var rows = trs.map( function( tr ) {
			var box = tr.querySelector( 'input[name="bug_arr[]"]' );
			var row = { cells: tr.cells, bugId: box ? box.value : '' };
			columns.forEach( function( column ) {
				var td = tr.cells[column.index];
				// unlabelled columns (Edit) hold only buttons: nothing to search or export
				row[column.key] = td && column.label ? cellValue( column.key, td ) : '';
			} );
			return row;
		} );

		var table = C.dataTable( {
			label: 'Issues (data table)', columns: columns, rows: rows, pageSize: 10,
			selection: bulkActions( form ),
			menu: menuItems( form ),
			rowLabel: function( row ) { return 'issue ' + ( row.id || row.bugId ); }
		} );
		var card = C.cardContent( { title: 'Issues — data table', body: table.element } );
		card.id = 'mt-view-issues-table';
		if( !C.tabContent ) {
			form.parentNode.insertBefore( card, form.nextSibling ); // tabs failed to load: one under the other
			addDashboard( card );
			return;
		}
		// Tabs: the new table first and open; the second tab holds the stock Filters box and the
		// stock list (its whole form). Note the form's place first: the tabs move it
		var parent = form.parentNode, next = form.nextSibling;
		var old = document.createElement( 'div' );
		old.id = 'mt-old-table';
		var filterBox = document.querySelector( '.filter-box' );
		if( filterBox ) {
			var filterCol = filterBox.parentNode;
			old.appendChild( filterBox );
			if( !filterCol.children.length ) {
				filterCol.parentNode.removeChild( filterCol ); // its column is empty now
			}
		}
		old.appendChild( form );
		var tabs = C.tabContent( {
			label: 'Issue list views',
			tabs: [ { label: 'New table', panel: card }, { label: 'Old table', panel: old } ]
		} );
		parent.insertBefore( tabs.element, next );
		tabs.select( 0 );
		addDashboard( tabs.element );
	}

	/*
	 * Dashboard cards above the tables: the ones My View shows, with the same "Customize cards"
	 * choice. Counts and links are read from My View's lists, fetched in the background, so they
	 * always match My View. Clicking a card opens that list here.
	 */
	function addDashboard( before ) {
		var C = window.MTComponents, cards = C.listCards;
		if( !cards || !C.dashboardGrid ) {
			return;
		}
		function cardFor( id, value, href, title ) {
			var text = cards.text[id] || [ title, '', 'fa-list', 10 ];
			return C.dashboardCard( {
				label: text[0], value: value, caption: text[1], icon: text[2], status: text[3], href: href
			} );
		}
		// Placeholders straight away, so the tables below don't jump down when the counts arrive
		var grid = C.dashboardGrid();
		cards.chosen( Object.keys( cards.text ) ).forEach( function( id ) {
			grid.appendChild( cardFor( id, '–' ) );
		} );
		var wrap = C.cardContent( { title: 'Dashboard', body: grid } );
		wrap.classList.add( 'mt-view-issues-cards' );
		wrap.hidden = !grid.children.length;
		before.parentNode.insertBefore( wrap, before );

		fetch( 'my_view_page.php', { credentials: 'same-origin' } )
			.then( function( response ) {
				if( !response.ok ) {
					throw new Error( 'My View: HTTP ' + response.status );
				}
				return response.text();
			} )
			.then( function( html ) {
				var doc = new DOMParser().parseFromString( html, 'text/html' );
				var boxes = {};
				Array.prototype.forEach.call( doc.querySelectorAll( '.page-content .widget-box[id]' ), function( box ) {
					if( box.id !== 'timeline' ) {
						boxes[box.id] = box;
					}
				} );
				grid.textContent = '';
				// Lists the user can't see (e.g. "Assigned to me" without handle access) are not in My View either
				cards.chosen( Object.keys( boxes ) ).forEach( function( id ) {
					var link = boxes[id].querySelector( '.widget-title a' );
					var total = cards.total( boxes[id] );
					grid.appendChild( cardFor( id, total === null ? '–' : total,
						link ? link.getAttribute( 'href' ) : null, link ? link.textContent.trim() : id ) );
				} );
				wrap.hidden = !grid.children.length;
			} )
			.catch( function( error ) {
				console.warn( 'View Issues dashboard cards:', error ); // the placeholders stay
			} );
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
