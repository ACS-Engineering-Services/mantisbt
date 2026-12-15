/*
 * Data table: sortable columns, a search box, a Filter dropdown, rows per page and
 * page buttons. Everything runs in the browser over the rows it is given.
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
 *       pageSizes: [ 5, 10, 25, 50 ]              // optional, choices in "Rows per page"
 *   } );
 *   container.appendChild( table.element );
 *
 * Row values are strings: they are what gets sorted, searched and filtered. render( row )
 * may return a node or a string for the cell; without it the cell shows the value.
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
		var state = { query: '', sortKey: null, sortDir: 1, filters: {}, page: 1, size: options.pageSize || 10 };
		var pageSizes = options.pageSizes || [ 5, 10, 25, 50 ];
		if( pageSizes.indexOf( state.size ) < 0 ) {
			pageSizes = pageSizes.concat( state.size ).sort( function( a, b ) { return a - b; } );
		}

		var element = el( 'div', 'mt-data-table' );

		// Toolbar: search on the left, Filter on the right
		var toolbar = el( 'div', 'mt-dt-toolbar' );
		var search = el( 'label', 'mt-dt-search' );
		search.appendChild( icon( 'fa-search' ) );
		var input = el( 'input', 'form-control mt-dt-control' );
		input.type = 'search';
		input.placeholder = 'Search';
		input.setAttribute( 'aria-label', 'Search ' + ( options.label || 'table' ) );
		search.appendChild( input );
		toolbar.appendChild( search );

		var filterColumns = columns.filter( function( c ) { return c.filter; } );
		var filter = null, filterCount = null, selects = [];
		if( filterColumns.length ) {
			filter = el( 'details', 'mt-dt-filter' );
			var summary = el( 'summary', 'btn btn-white btn-sm' );
			summary.appendChild( icon( 'fa-filter' ) );
			summary.appendChild( document.createTextNode( ' Filter' ) );
			filterCount = el( 'span', 'mt-dt-filter-count' );
			summary.appendChild( filterCount );
			filter.appendChild( summary );

			var panel = el( 'div', 'mt-dt-filter-panel' );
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
			var reset = el( 'button', 'btn btn-white btn-sm', 'Reset' );
			reset.type = 'button';
			var apply = el( 'button', 'btn btn-primary btn-sm', 'Apply' );
			apply.type = 'button';
			buttons.appendChild( reset );
			buttons.appendChild( apply );
			panel.appendChild( buttons );
			filter.appendChild( panel );
			toolbar.appendChild( filter );

			var close = function() {
				filter.open = false;
				summary.focus();
			};
			apply.addEventListener( 'click', function() {
				state.filters = {};
				selects.forEach( function( s ) {
					if( s.value ) {
						state.filters[s.dataset.key] = s.value;
					}
				} );
				state.page = 1;
				render();
				close();
			} );
			reset.addEventListener( 'click', function() {
				selects.forEach( function( s ) { s.value = ''; } );
				state.filters = {};
				state.page = 1;
				render();
				close();
			} );
			// Opening shows the filters in use, not choices left unapplied last time
			filter.addEventListener( 'toggle', function() {
				if( filter.open ) {
					selects.forEach( function( s ) { s.value = state.filters[s.dataset.key] || ''; } );
				}
			} );
			// The panel is position: fixed so a scrolling card can't clip it; place it under the
			// button before it opens (click comes before the toggle), and close it on any scroll
			summary.addEventListener( 'click', function() {
				var box = summary.getBoundingClientRect();
				panel.style.top = box.bottom + 'px';
				panel.style.right = ( document.documentElement.clientWidth - box.right ) + 'px';
				panel.style.maxHeight = ( window.innerHeight - box.bottom - 14 ) + 'px';
			} );
			window.addEventListener( 'scroll', function( e ) {
				if( filter.open && !panel.contains( e.target ) ) {
					filter.open = false;
				}
			}, true );
			window.addEventListener( 'resize', function() {
				filter.open = false;
			} );
			filter.addEventListener( 'keydown', function( e ) {
				if( e.key === 'Escape' && filter.open ) {
					close();
				}
			} );
			document.addEventListener( 'click', function( e ) {
				if( filter.open && !filter.contains( e.target ) ) {
					filter.open = false;
				}
			} );
		}
		element.appendChild( toolbar );

		// Table
		var scroll = el( 'div', 'mt-dt-scroll' );
		var table = el( 'table', 'table table-hover mt-dt-table' );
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
			var button = el( 'button', 'mt-dt-sort', column.label );
			button.type = 'button';
			button.dataset.key = column.key;
			button.appendChild( icon( 'fa-sort' ) );
			th.appendChild( button );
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
			var button = el( 'button', 'btn btn-white btn-sm mt-dt-page' );
			button.type = 'button';
			button.dataset.page = page;
			button.disabled = disabled;
			if( typeof content === 'string' ) {
				button.textContent = content;
			} else {
				button.appendChild( content );
			}
			if( label ) {
				button.setAttribute( 'aria-label', label );
			}
			return button;
		}

		function render() {
			var list = visibleRows();
			var pages = Math.max( 1, Math.ceil( list.length / state.size ) );
			state.page = Math.min( Math.max( 1, state.page ), pages );
			var start = ( state.page - 1 ) * state.size;
			var shown = list.slice( start, start + state.size );

			tbody.textContent = '';
			shown.forEach( function( row ) {
				var tr = el( 'tr' );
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
				td.colSpan = columns.length;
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
				var button = pageButton( String( n ), n, 'Page ' + n, false );
				if( n === state.page ) {
					button.setAttribute( 'aria-current', 'page' );
				}
				nav.appendChild( button );
			} );
			nav.appendChild( pageButton( icon( 'fa-chevron-right' ), state.page + 1, 'Next page', state.page === pages ) );

			if( filterCount ) {
				var active = Object.keys( state.filters ).length;
				filterCount.textContent = active ? active : '';
				filterCount.hidden = !active;
			}
		}

		input.addEventListener( 'input', function() {
			state.query = input.value.trim().toLowerCase();
			state.page = 1;
			render();
		} );
		thead.addEventListener( 'click', function( e ) {
			var button = e.target.closest( '.mt-dt-sort' );
			if( !button ) {
				return;
			}
			var key = button.dataset.key;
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
		sizeSelect.addEventListener( 'change', function() {
			state.size = parseInt( sizeSelect.value, 10 );
			state.page = 1;
			render();
		} );
		nav.addEventListener( 'click', function( e ) {
			var button = e.target.closest( '.mt-dt-page' );
			if( !button || button.disabled ) {
				return;
			}
			var label = button.getAttribute( 'aria-label' );
			state.page = parseInt( button.dataset.page, 10 );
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
