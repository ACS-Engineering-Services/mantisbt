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
	var PANEL_PREFIX = 'mt-panel-';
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
	function addCards( column, ids, labels, counts, select ) {
		var chosen = loadCardIds( ids );
		var current = -1;

		var grid = window.MTComponents.dashboardGrid();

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
			label.appendChild( document.createTextNode( ' ' + labels[i] ) );
			panel.appendChild( label );
			return box;
		} );
		var hint = document.createElement( 'p' );
		hint.className = 'mt-card-picker-hint';
		hint.setAttribute( 'aria-live', 'polite' );
		panel.appendChild( hint );
		picker.appendChild( panel );
		// Customize cards goes top right, in the card header
		var wrap = window.MTComponents.cardContent( { title: 'Dashboard', actions: [ picker ], body: grid } );
		wrap.classList.add( 'mt-myview-cards' );

		function render() {
			grid.textContent = '';
			ids.forEach( function( id, i ) {
				if( chosen.indexOf( id ) < 0 ) {
					return;
				}
				var text = CARD_TEXT[id] || [ labels[i], '', 'fa-list', 10 ];
				var card = window.MTComponents.dashboardCard( {
					label: text[0],
					value: counts[i] === null ? '–' : counts[i],
					caption: text[1],
					icon: text[2],
					status: text[3],
					onClick: function() { select( i, false ); }
				} );
				card.setAttribute( 'aria-controls', PANEL_PREFIX + id );
				card.dataset.index = i;
				grid.appendChild( card );
			} );
			grid.parentNode.hidden = chosen.length === 0; // no cards: just the header with the picker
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

	function text( node ) {
		return node ? node.textContent.trim() : '';
	}

	function iconWithText( iconNode, label ) {
		var span = document.createElement( 'span' );
		span.className = 'mt-dt-icon-text';
		if( iconNode ) {
			span.appendChild( iconNode.cloneNode( true ) );
		}
		span.appendChild( document.createTextNode( ' ' + label ) );
		return span;
	}

	/*
	 * Build a data table from a box's two-column issue list (ID cell and summary cell per
	 * issue), with one column per detail, so each can be sorted, searched and filtered.
	 * Returns the table element, or null when the box has no issues.
	 */
	function toDataTable( box, label ) {
		var wrap = box.querySelector( '.table-responsive' );
		var trs = wrap ? wrap.querySelectorAll( 'tr.my-buglist-bug' ) : [];
		if( !trs.length ) {
			return null;
		}
		var rows = Array.prototype.map.call( trs, function( tr ) {
			var idCell = tr.cells[0], sumCell = tr.cells[1];
			var status = idCell.querySelector( '.fa-status-box' );
			// shortcut: reads the priority icon's title; with $g_show_priority_text ON the column stays empty
			var priority = idCell.querySelector( ':scope > i[title]:not(.fa-status-box):not(.fa-lock)' );
			var link = sumCell.querySelector( 'a' );
			var spans = sumCell.querySelectorAll( ':scope > span' );
			var project = spans.length && !spans[0].querySelector( 'a' ) ? text( spans[0] ).replace( /^\[|\]$/g, '' ) : '';
			var small = sumCell.querySelectorAll( '.small' );

			// ID cell keeps the issue link and the attachment and private icons; edit gets its own column
			var idTools = idCell.cloneNode( true );
			Array.prototype.forEach.call(
				idTools.querySelectorAll( 'br, .fa-status-box, :scope > i[title]:not(.fa-lock), a.edit' ),
				function( node ) { node.remove(); }
			);
			return {
				id: text( idCell.querySelector( 'a' ) ),
				status: status ? status.title : '',
				priority: priority ? priority.title : '',
				summary: text( link ),
				project: project,
				category: text( small[0] ),
				updated: text( small[1] ).replace( /^-\s*/, '' ),
				recent: !!( small[1] && small[1].querySelector( 'strong' ) ),
				nodes: { id: idTools, status: status, priority: priority, summary: link, edit: idCell.querySelector( 'a.edit' ) }
			};
		} );

		var columns = [
			{ key: 'id', label: 'ID', render: function( row ) {
				var span = document.createElement( 'span' );
				span.className = 'mt-dt-id';
				Array.prototype.forEach.call( row.nodes.id.childNodes, function( node ) {
					span.appendChild( node.cloneNode( true ) );
				} );
				return span;
			} },
			{ key: 'status', label: 'Status', filter: true, render: function( row ) {
				return iconWithText( row.nodes.status, row.status );
			} },
			{ key: 'priority', label: 'Priority', filter: true, render: function( row ) {
				return iconWithText( row.nodes.priority, row.priority );
			} },
			{ key: 'summary', label: 'Summary', wrap: true, render: function( row ) {
				return row.nodes.summary ? row.nodes.summary.cloneNode( true ) : row.summary;
			} },
			{ key: 'category', label: 'Category', filter: true },
			{ key: 'updated', label: 'Updated', render: function( row ) {
				var node = document.createElement( row.recent ? 'strong' : 'span' );
				node.textContent = row.updated;
				return node;
			} },
			{ key: 'edit', label: '', sortable: false, align: 'end', render: function( row ) {
				return row.nodes.edit ? row.nodes.edit.cloneNode( true ) : '';
			} }
		];
		// Project column only when the list spans several projects
		if( rows.some( function( row ) { return row.project; } ) ) {
			columns.splice( 3, 0, { key: 'project', label: 'Project', filter: true } );
		}

		var table = window.MTComponents.dataTable( { label: label, columns: columns, rows: rows, pageSize: 10 } );
		return table.element;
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

		var C = window.MTComponents;
		if( !C || !C.tabContent || !C.cardContent || !C.dashboardCard ) {
			return; // a component failed to load: keep the stock layout
		}
		var column = boxes[0].parentNode;
		if( !timeline ) {
			// no timeline: boxes were split over two columns, gather them in one
			column.className = 'col-xs-12';
		}

		var ids = [], labels = [], counts = [];
		var items = boxes.map( function( box ) {
			var link = box.querySelector( '.widget-title a' );
			var label = link ? link.textContent.trim() : box.id;
			var count = totalFromBadge( box );
			ids.push( box.id );
			labels.push( label );
			counts.push( count );

			// open every box: collapsing makes no sense inside a tab
			box.classList.remove( 'collapsed' );
			var body = box.querySelector( '.widget-body' );
			if( body ) {
				body.style.display = '';
			}
			if( count === 0 && body ) {
				var empty = document.createElement( 'p' );
				empty.className = 'mt-tab-empty';
				empty.textContent = 'No issues in "' + label + '" right now.';
				body.appendChild( empty );
				var table = body.querySelector( '.table-responsive' );
				if( table ) {
					table.hidden = true;
				}
			}
			// The data table goes straight into the card body, which lets it own the scrolling;
			// the stock box it was built from is no longer needed
			var content = count !== 0 && C.dataTable ? toDataTable( box, label ) : null;
			if( content ) {
				box.parentNode.removeChild( box );
			}

			var actions = [];
			if( link ) {
				var viewAll = document.createElement( 'a' );
				viewAll.className = 'btn btn-primary btn-white btn-sm';
				viewAll.href = link.getAttribute( 'href' );
				viewAll.textContent = 'View Issues';
				actions.push( viewAll );
			}
			var panel = C.cardContent( { title: label, actions: actions, body: content || box } );
			panel.id = PANEL_PREFIX + box.id;
			return { label: label, count: count, panel: panel };
		} );

		var markCard = function() {};
		var tabs = C.tabContent( {
			label: 'My View lists',
			tabs: items,
			onSelect: function( index ) {
				markCard( index );
				try {
					localStorage.setItem( STORAGE_KEY, ids[index] );
				} catch( e ) { /* storage blocked: just don't remember */ }
			}
		} );

		// drop the spacer divs left between the boxes
		Array.prototype.forEach.call( row.querySelectorAll( '.space-10' ), function( el ) {
			el.parentNode.removeChild( el );
		} );
		column.insertBefore( tabs.element, column.firstChild );
		column.classList.add( 'mt-myview-tabs-col' );

		var saved = null;
		try {
			saved = localStorage.getItem( STORAGE_KEY );
		} catch( e ) { /* ignore */ }
		var start = ids.indexOf( saved );
		markCard = addCards( column, ids, labels, counts, tabs.select );
		tabs.select( start < 0 ? 0 : start, false );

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
