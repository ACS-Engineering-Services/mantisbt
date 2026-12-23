/*
 * Data table: sortable columns, a search box, a Filter dropdown, rows per page and
 * page buttons. Optional: a Select button to pick rows and run an action on them, and an
 * Actions button with a menu (export, print, ...). Everything runs in the browser over the
 * rows it is given.
 * Styles: data_table.css (same folder). Both load on every page via ModernTheme.php.
 *
 * Usage:
 *   var table = MTComponents.dataTable( {
 *       label: 'Assigned to me',                  // accessible name of the table
 *       columns: [
 *           { key: 'id', label: 'ID' },
 *           { key: 'status', label: 'Status', filter: true },     // filter: gets a select in the Filter dropdown
 *           { key: 'summary', label: 'Summary', render: function( row ) { return someNode; } },
 *           { key: 'edit', label: '', sortable: false }           // sortable: false, no sort button
 *           // cells stay on one line (the table scrolls sideways); wrap: true lets a long column wrap
 *           // align: 'end' right-aligns a column and keeps it narrow (for buttons such as Edit)
 *       ],
 *       rows: [ { id: '0001', status: 'new', summary: 'Crash on save' }, ... ],
 *       pageSize: 10,                             // optional, default 10
 *       pageSizes: [ 5, 10, 25, 50 ],             // optional, choices in "Rows per page"
 *       selection: [                              // optional: Select button; the user ticks rows,
 *           { label: 'Close', run: function( rows ) {} }   // picks one of these and clicks Apply
 *       ],
 *       menu: [                                   // optional: Actions button with these items
 *           { label: 'Print', icon: 'fa-print', href: 'print.php' },
 *           { label: 'Download shown rows (CSV)', icon: 'fa-download', csv: 'issues.csv' },
 *           { label: 'Something', run: function( rows ) {} }
 *       ],                                        // csv and run get the rows that match the
 *                                                 // search and filters, in sort order, all pages
 *       rowLabel: function( row ) { return 'Issue ' + row.id; },  // optional: names a row's checkbox
 *       plain: true                               // optional: no toolbar or footer; headers still sort
 *   } );
 *   container.appendChild( table.element );
 *
 * Row values are strings: they are what gets sorted, searched, filtered and exported.
 * render( row ) may return a node or a string for the cell; without it the cell shows the value.
 */
( function() {
	'use strict';

	var uid = 0;
	var collator = new Intl.Collator( undefined, { numeric: true, sensitivity: 'base' } );

	function el( tag, className, text ) {
		var node = document.createElement( tag );
		if( className ) {
			node.className = className;
		}
		if( text !== undefined ) {
			node.textContent = text;
		}
		return node;
	}

	function icon( name ) {
		var i = el( 'i', 'fa ' + name );
		i.setAttribute( 'aria-hidden', 'true' );
		return i;
	}

	function button( className, text, iconName ) {
		var b = el( 'button', className );
		b.type = 'button';
		if( iconName ) {
			b.appendChild( icon( iconName ) );
			b.appendChild( document.createTextNode( ' ' ) );
		}
		b.appendChild( document.createTextNode( text ) );
		return b;
	}

	/*
	 * A button that opens a panel under it: a <details> whose panel is position: fixed, so a
	 * scrolling card can't clip it. Closes on Escape, a click outside, scrolling and resizing.
	 */
	function dropdown( label, iconName, panel ) {
		var details = el( 'details', 'mt-dt-dropdown' );
		var summary = el( 'summary', 'btn btn-white btn-sm' );
		summary.appendChild( icon( iconName ) );
		summary.appendChild( document.createTextNode( ' ' + label ) );
		panel.classList.add( 'mt-dt-panel' );
		details.appendChild( summary );
		details.appendChild( panel );

		function close() {
			details.open = false;
			summary.focus();
		}
		// place the panel before it opens (click comes before the toggle)
		summary.addEventListener( 'click', function() {
			var box = summary.getBoundingClientRect();
			panel.style.top = box.bottom + 'px';
			panel.style.right = ( document.documentElement.clientWidth - box.right ) + 'px';
			panel.style.maxHeight = ( window.innerHeight - box.bottom - 14 ) + 'px';
		} );
		details.addEventListener( 'keydown', function( e ) {
			if( e.key === 'Escape' && details.open ) {
				close();
			}
		} );
		document.addEventListener( 'click', function( e ) {
			if( details.open && !details.contains( e.target ) ) {
				details.open = false;
			}
		} );
		window.addEventListener( 'scroll', function( e ) {
			if( details.open && !panel.contains( e.target ) ) {
				details.open = false;
			}
		}, true );
		window.addEventListener( 'resize', function() {
			details.open = false;
		} );
		return { element: details, summary: summary, close: close };
	}

	// Save rows as a CSV file, one column per labelled column
	function downloadCsv( filename, columns, rows ) {
		var used = columns.filter( function( c ) { return c.label; } );
		function cell( value ) {
			value = value === undefined || value === null ? '' : String( value );
			// a leading = + - @ would run as a formula in a spreadsheet
			if( /^[=+\-@\t\r]/.test( value ) ) {
				value = "'" + value;
			}
			return '"' + value.replace( /"/g, '""' ) + '"';
		}
		var lines = [ used.map( function( c ) { return cell( c.label ); } ).join( ',' ) ];
		rows.forEach( function( row ) {
			lines.push( used.map( function( c ) { return cell( row[c.key] ); } ).join( ',' ) );
		} );
		// BOM so Excel reads the file as UTF-8
		var blob = new Blob( [ '﻿' + lines.join( '\r\n' ) ], { type: 'text/csv;charset=utf-8' } );
		var link = el( 'a' );
		link.href = URL.createObjectURL( blob );
		link.download = filename;
		document.body.appendChild( link );
		link.click();
		link.remove();
		setTimeout( function() { URL.revokeObjectURL( link.href ); }, 0 );
	}

	// Page numbers to show: all up to 7 pages, else first, last and the current one's
	// neighbours, with null for a gap
	function pageList( page, pages ) {
		var list = [], i;
		if( pages <= 7 ) {
			for( i = 1; i <= pages; i++ ) {
				list.push( i );
			}
			return list;
		}
		var from = Math.max( 2, page - 1 ), to = Math.min( pages - 1, page + 1 );
		list.push( 1 );
		if( from > 2 ) {
			list.push( null );
		}
		for( i = from; i <= to; i++ ) {
			list.push( i );
		}
		if( to < pages - 1 ) {
			list.push( null );
		}
		list.push( pages );
		return list;
	}

	function dataTable( options ) {
		var id = 'mt-dt-' + ( ++uid );
		var columns = options.columns;
		var rows = options.rows;
		var state = { query: '', sortKey: null, sortDir: 1, filters: {}, page: 1, size: options.pageSize || 10, selecting: false };
		var selected = new Set();
		var shown = []; // rows on the current page
		var pageSizes = options.pageSizes || [ 5, 10, 25, 50 ];
		if( pageSizes.indexOf( state.size ) < 0 ) {
			pageSizes = pageSizes.concat( state.size ).sort( function( a, b ) { return a - b; } );
		}

		var element = el( 'div', 'mt-data-table' );

		// Toolbar: search on the left, Select, Filter and Actions on the right
		var toolbar = el( 'div', 'mt-dt-toolbar' );
		var search = el( 'label', 'mt-dt-search' );
		search.appendChild( icon( 'fa-search' ) );
		var input = el( 'input', 'form-control mt-dt-control' );
		input.type = 'search';
		input.placeholder = 'Search';
		input.setAttribute( 'aria-label', 'Search ' + ( options.label || 'table' ) );
		search.appendChild( input );
		toolbar.appendChild( search );
		var tools = el( 'div', 'mt-dt-tools' );
		toolbar.appendChild( tools );

		// Select: toggles a checkbox column and a bar to run an action on the ticked rows
		var selectButton = null, selectBar = null, selectCount, selectAction, selectApply, checkAll, checkHead;
		if( options.selection && options.selection.length ) {
			selectButton = button( 'btn btn-white btn-sm', 'Select', 'fa-check-square-o' );
			selectButton.setAttribute( 'aria-pressed', 'false' );
			tools.appendChild( selectButton );

			selectBar = el( 'div', 'mt-dt-selectbar' );
			selectBar.hidden = true;
			selectCount = el( 'span', 'mt-dt-selectcount' );
			selectCount.setAttribute( 'aria-live', 'polite' );
			selectAction = el( 'select', 'form-control mt-dt-control' );
			selectAction.setAttribute( 'aria-label', 'Action for the selected rows' );
			options.selection.forEach( function( action, i ) {
				selectAction.appendChild( new Option( action.label, i ) );
			} );
			selectApply = button( 'btn btn-primary btn-sm', 'Apply' );
			var selectClear = button( 'btn btn-white btn-sm', 'Clear selection' );
			selectBar.appendChild( selectCount );
			selectBar.appendChild( selectAction );
			selectBar.appendChild( selectApply );
			selectBar.appendChild( selectClear );

			checkHead = el( 'th', 'mt-dt-check' );
			checkHead.scope = 'col';
			checkAll = el( 'input' );
			checkAll.type = 'checkbox';
			checkAll.setAttribute( 'aria-label', 'Select all rows on this page' );
			checkHead.appendChild( checkAll );

			selectButton.addEventListener( 'click', function() {
				state.selecting = !state.selecting;
				selected.clear();
				selectButton.setAttribute( 'aria-pressed', String( state.selecting ) );
				selectButton.classList.toggle( 'active', state.selecting );
				selectBar.hidden = !state.selecting;
				render();
			} );
			selectClear.addEventListener( 'click', function() {
				selected.clear();
				render();
			} );
			selectApply.addEventListener( 'click', function() {
				options.selection[selectAction.value].run( rows.filter( function( row ) { return selected.has( row ); } ) );
			} );
			checkAll.addEventListener( 'change', function() {
				shown.forEach( function( row ) {
					if( checkAll.checked ) {
						selected.add( row );
					} else {
						selected.delete( row );
					}
				} );
				render();
			} );
		}

		// Filter dropdown: one select per filter column, applied with the Apply button
		var filterColumns = columns.filter( function( c ) { return c.filter; } );
		var filterCount = null, selects = [];
		if( filterColumns.length ) {
			var panel = el( 'div', 'mt-dt-filter-panel' );
			var filter = dropdown( 'Filter', 'fa-filter', panel );
			filterCount = el( 'span', 'mt-dt-filter-count' );
			filter.summary.appendChild( filterCount );
			selects = filterColumns.map( function( column ) {
				var label = el( 'label', '', column.label );
				var select = el( 'select', 'form-control mt-dt-control' );
				select.dataset.key = column.key;
				select.appendChild( new Option( 'All', '' ) );
				var values = [];
				rows.forEach( function( row ) {
					var value = row[column.key];
					if( value && values.indexOf( value ) < 0 ) {
						values.push( value );
					}
				} );
				values.sort( collator.compare ).forEach( function( value ) {
					select.appendChild( new Option( value, value ) );
				} );
				label.appendChild( select );
				panel.appendChild( label );
				return select;
			} );
			var buttons = el( 'div', 'mt-dt-filter-buttons' );
			var reset = button( 'btn btn-white btn-sm', 'Reset' );
			var apply = button( 'btn btn-primary btn-sm', 'Apply' );
			buttons.appendChild( reset );
			buttons.appendChild( apply );
			panel.appendChild( buttons );
			tools.appendChild( filter.element );

			apply.addEventListener( 'click', function() {
				state.filters = {};
				selects.forEach( function( s ) {
					if( s.value ) {
						state.filters[s.dataset.key] = s.value;
					}
				} );
				state.page = 1;
				render();
				filter.close();
			} );
			reset.addEventListener( 'click', function() {
				selects.forEach( function( s ) { s.value = ''; } );
				state.filters = {};
				state.page = 1;
				render();
				filter.close();
			} );
			// Opening shows the filters in use, not choices left unapplied last time
			filter.element.addEventListener( 'toggle', function() {
				if( filter.element.open ) {
					selects.forEach( function( s ) { s.value = state.filters[s.dataset.key] || ''; } );
				}
			} );
		}

		// Actions menu: links, CSV download of the matching rows, or callbacks
		if( options.menu && options.menu.length ) {
			var list = el( 'div', 'mt-dt-menu' );
			list.setAttribute( 'role', 'menu' );
			var menu = dropdown( 'Actions', 'fa-ellipsis-v', list );
			options.menu.forEach( function( item ) {
				var entry;
				if( item.href ) {
					entry = el( 'a', 'mt-dt-menu-item' );
					entry.href = item.href;
					if( item.icon ) {
						entry.appendChild( icon( item.icon ) );
					}
					entry.appendChild( document.createTextNode( ' ' + item.label ) );
				} else {
					entry = button( 'mt-dt-menu-item', item.label, item.icon );
					entry.addEventListener( 'click', function() {
						menu.close();
						if( item.csv ) {
							downloadCsv( item.csv, columns, visibleRows() );
						} else {
							item.run( visibleRows() );
						}
					} );
				}
				entry.setAttribute( 'role', 'menuitem' );
				list.appendChild( entry );
			} );
			tools.appendChild( menu.element );
		}
		element.appendChild( toolbar );
		if( selectBar ) {
			element.appendChild( selectBar );
		}

		// Table
		var scroll = el( 'div', 'mt-dt-scroll' );
		var table = el( 'table', 'table table-hover mt-dt-table' );
		if( options.plain ) {
			element.classList.add( 'mt-dt-plain' );
		}
		if( options.label ) {
			table.setAttribute( 'aria-label', options.label );
		}
		var headRow = el( 'tr' );
		var heads = columns.map( function( column ) {
			var th = el( 'th', column.align === 'end' ? 'mt-dt-end' : '' );
			th.scope = 'col';
			if( column.sortable === false ) {
				th.textContent = column.label;
				return th;
			}
			var sort = el( 'button', 'mt-dt-sort', column.label );
			sort.type = 'button';
			sort.dataset.key = column.key;
			sort.appendChild( icon( 'fa-sort' ) );
			th.appendChild( sort );
			return th;
		} );
		heads.forEach( function( th ) { headRow.appendChild( th ); } );
		var thead = el( 'thead' );
		thead.appendChild( headRow );
		var tbody = el( 'tbody' );
		table.appendChild( thead );
		table.appendChild( tbody );
		scroll.appendChild( table );
		element.appendChild( scroll );

		// Footer: rows per page, range, page buttons
		var footer = el( 'div', 'mt-dt-footer' );
		var sizeLabel = el( 'label', 'mt-dt-size', 'Rows per page' );
		var sizeSelect = el( 'select', 'form-control mt-dt-control' );
		sizeSelect.id = id + '-size';
		pageSizes.forEach( function( n ) {
			sizeSelect.appendChild( new Option( n, n, false, n === state.size ) );
		} );
		sizeLabel.appendChild( sizeSelect );
		var info = el( 'span', 'mt-dt-info' );
		info.setAttribute( 'aria-live', 'polite' );
		var nav = el( 'nav', 'mt-dt-pages' );
		nav.setAttribute( 'aria-label', 'Pages' + ( options.label ? ', ' + options.label : '' ) );
		footer.appendChild( sizeLabel );
		footer.appendChild( info );
		footer.appendChild( nav );
		element.appendChild( footer );

		function matches( row ) {
			for( var key in state.filters ) {
				if( row[key] !== state.filters[key] ) {
					return false;
				}
			}
			if( !state.query ) {
				return true;
			}
			return columns.some( function( c ) {
				return String( row[c.key] || '' ).toLowerCase().indexOf( state.query ) >= 0;
			} );
		}

		function visibleRows() {
			var list = rows.filter( matches );
			if( state.sortKey ) {
				var key = state.sortKey, dir = state.sortDir;
				list.sort( function( a, b ) {
					return dir * collator.compare( String( a[key] || '' ), String( b[key] || '' ) );
				} );
			}
			return list;
		}

		function pageButton( content, page, label, disabled ) {
			var b = el( 'button', 'btn btn-white btn-sm mt-dt-page' );
			b.type = 'button';
			b.dataset.page = page;
			b.disabled = disabled;
			if( typeof content === 'string' ) {
				b.textContent = content;
			} else {
				b.appendChild( content );
			}
			if( label ) {
				b.setAttribute( 'aria-label', label );
			}
			return b;
		}

		// Count, Apply and the select-all box follow the ticked rows
		function updateSelection() {
			if( !selectBar ) {
				return;
			}
			selectCount.textContent = selected.size + ' selected';
			selectApply.disabled = selected.size === 0;
			var onPage = shown.filter( function( row ) { return selected.has( row ); } ).length;
			checkAll.checked = shown.length > 0 && onPage === shown.length;
			checkAll.indeterminate = onPage > 0 && onPage < shown.length;
		}

		function render() {
			var list = visibleRows();
			var pages = Math.max( 1, Math.ceil( list.length / state.size ) );
			state.page = Math.min( Math.max( 1, state.page ), pages );
			var start = ( state.page - 1 ) * state.size;
			shown = list.slice( start, start + state.size );

			if( checkHead ) {
				if( state.selecting && !checkHead.parentNode ) {
					headRow.insertBefore( checkHead, headRow.firstChild );
				} else if( !state.selecting && checkHead.parentNode ) {
					headRow.removeChild( checkHead );
				}
			}

			tbody.textContent = '';
			shown.forEach( function( row, i ) {
				var tr = el( 'tr' );
				if( state.selecting ) {
					var check = el( 'input', 'mt-dt-row-check' );
					check.type = 'checkbox';
					check.checked = selected.has( row );
					check.dataset.i = i;
					check.setAttribute( 'aria-label', options.rowLabel ? 'Select ' + options.rowLabel( row ) : 'Select row ' + ( start + i + 1 ) );
					var cell = el( 'td', 'mt-dt-check' );
					cell.appendChild( check );
					tr.appendChild( cell );
					tr.classList.toggle( 'mt-dt-selected', check.checked );
				}
				columns.forEach( function( column ) {
					var td = el( 'td', ( column.wrap ? 'mt-dt-wrap ' : '' ) + ( column.align === 'end' ? 'mt-dt-end' : '' ) );
					var content = column.render ? column.render( row ) : row[column.key];
					if( content instanceof Node ) {
						td.appendChild( content );
					} else {
						td.textContent = content === undefined || content === null ? '' : content;
					}
					tr.appendChild( td );
				} );
				tbody.appendChild( tr );
			} );
			if( !shown.length ) {
				var tr = el( 'tr' );
				var td = el( 'td', 'mt-dt-empty', rows.length ? 'No rows match your search or filters.' : 'No rows.' );
				td.colSpan = columns.length + ( state.selecting ? 1 : 0 );
				tr.appendChild( td );
				tbody.appendChild( tr );
			}

			heads.forEach( function( th, i ) {
				var key = columns[i].key;
				var sortIcon = th.querySelector( '.fa' );
				if( !sortIcon ) {
					return;
				}
				var dir = state.sortKey === key ? state.sortDir : 0;
				sortIcon.className = 'fa ' + ( dir === 1 ? 'fa-sort-asc' : dir === -1 ? 'fa-sort-desc' : 'fa-sort' );
				th.classList.toggle( 'mt-dt-sorted', dir !== 0 );
				if( dir ) {
					th.setAttribute( 'aria-sort', dir === 1 ? 'ascending' : 'descending' );
				} else {
					th.removeAttribute( 'aria-sort' );
				}
			} );

			info.textContent = list.length
				? ( start + 1 ) + '–' + ( start + shown.length ) + ' of ' + list.length
				: '0 of ' + rows.length;

			nav.textContent = '';
			nav.appendChild( pageButton( icon( 'fa-chevron-left' ), state.page - 1, 'Previous page', state.page === 1 ) );
			pageList( state.page, pages ).forEach( function( n ) {
				if( n === null ) {
					nav.appendChild( el( 'span', 'mt-dt-gap', '…' ) );
					return;
				}
				var b = pageButton( String( n ), n, 'Page ' + n, false );
				if( n === state.page ) {
					b.setAttribute( 'aria-current', 'page' );
				}
				nav.appendChild( b );
			} );
			nav.appendChild( pageButton( icon( 'fa-chevron-right' ), state.page + 1, 'Next page', state.page === pages ) );

			if( filterCount ) {
				var active = Object.keys( state.filters ).length;
				filterCount.textContent = active ? active : '';
				filterCount.hidden = !active;
			}
			updateSelection();
		}

		input.addEventListener( 'input', function() {
			state.query = input.value.trim().toLowerCase();
			state.page = 1;
			render();
		} );
		thead.addEventListener( 'click', function( e ) {
			var sort = e.target.closest( '.mt-dt-sort' );
			if( !sort ) {
				return;
			}
			var key = sort.dataset.key;
			// ascending, then descending, then back to the original order
			if( state.sortKey !== key ) {
				state.sortKey = key;
				state.sortDir = 1;
			} else if( state.sortDir === 1 ) {
				state.sortDir = -1;
			} else {
				state.sortKey = null;
			}
			render();
		} );
		// Ticking a row updates in place, so keyboard focus stays on the checkbox
		tbody.addEventListener( 'change', function( e ) {
			var check = e.target.closest( '.mt-dt-row-check' );
			if( !check ) {
				return;
			}
			var row = shown[check.dataset.i];
			if( check.checked ) {
				selected.add( row );
			} else {
				selected.delete( row );
			}
			check.closest( 'tr' ).classList.toggle( 'mt-dt-selected', check.checked );
			updateSelection();
		} );
		sizeSelect.addEventListener( 'change', function() {
			state.size = parseInt( sizeSelect.value, 10 );
			state.page = 1;
			render();
		} );
		nav.addEventListener( 'click', function( e ) {
			var b = e.target.closest( '.mt-dt-page' );
			if( !b || b.disabled ) {
				return;
			}
			var label = b.getAttribute( 'aria-label' );
			state.page = parseInt( b.dataset.page, 10 );
			render();
			// buttons are rebuilt: keep focus on the same control, or the current page if it is now disabled
			var again = nav.querySelector( '[aria-label="' + label + '"]:not(:disabled)' ) ||
				nav.querySelector( '[aria-current="page"]' );
			again.focus();
		} );

		render();
		return { element: element, render: render };
	}

	window.MTComponents = window.MTComponents || {};
	window.MTComponents.dataTable = dataTable;
} )();
