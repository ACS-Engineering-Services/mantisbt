/*
 * Change Log and Roadmap: a New view with a Quick view card and one data table that "Version"
 * switches between all versions and each one, and the stock page in an Old view tab. Built from
 * the server-rendered version boxes, so it holds the same issues as the stock list. Both pages
 * print the same markup.
 */
( function() {
	'use strict';

	// 'changelog' or 'roadmap': the prefix of the stock box ids and list class
	var PAGE = /roadmap_page\.php/.test( location.pathname ) ? 'roadmap' : 'changelog';
	var BOXES = '.widget-box[id^="' + PAGE + '_"]';

	function text( node ) {
		return node ? node.textContent.replace( /\s+/g, ' ' ).trim() : '';
	}

	function element( tag, className, content ) {
		var node = document.createElement( tag );
		node.className = className;
		if( content !== undefined ) {
			node.textContent = content;
		}
		return node;
	}

	// A <span> holding clones of the nodes
	function copy( nodes ) {
		var span = document.createElement( 'span' );
		nodes.forEach( function( node ) {
			if( node ) {
				span.appendChild( node.cloneNode( true ) );
			}
		} );
		return span;
	}

	// One line of custom_function_default_changelog_print_issue() or its roadmap twin
	function parseIssue( li ) {
		var status = li.querySelector( ':scope > .fa-status-box' );
		var id = li.querySelector( ':scope > a[href*="view.php?id="]' );
		var label = li.querySelector( ':scope > .label' );
		// A site's own print_issue function: keep the whole line as the summary
		if( !id || !label ) {
			return { id: '', status: '', category: '', summary: text( li ), handler: '', level: 0, resolved: false,
				nodes: { id: null, status: null, summary: Array.prototype.slice.call( li.childNodes ), handler: null } };
		}

		// The handler is the last element, in parentheses. A summary may end in parentheses too
		var handler = li.lastElementChild;
		if( !handler.matches( 'a[href*="view_user_page.php"], del' )
				|| !/\($/.test( handler.previousSibling.textContent.trim() )
				|| !handler.nextSibling || handler.nextSibling.textContent.charAt( 0 ) !== ')' ) {
			handler = null;
		}

		var summary = [];
		for( var node = label.nextSibling; node && node !== handler; node = node.nextSibling ) {
			summary.push( node.cloneNode( true ) );
		}
		if( summary.length ) {
			summary[0].textContent = summary[0].textContent.replace( /^\s+/, '' );
			if( handler ) {
				var last = summary[summary.length - 1];
				last.textContent = last.textContent.replace( /\s*\(\s*$/, '' );
			}
		}

		// Child issues are indented with 6 non-breaking spaces per level (36 characters of "&#160;")
		var indent = li.firstChild.nodeType === 3 ? li.firstChild.textContent.match( /^\u00a0*/ )[0].length : 0;

		return {
			id: text( id ),
			status: status ? status.title : '',
			category: text( label ).replace( /^\[|\]$/g, '' ),
			summary: text( copy( summary ) ),
			handler: text( handler ),
			level: Math.round( indent / 6 ),
			resolved: !!li.querySelector( ':scope > s' ),
			nodes: { id: id, status: status, summary: summary, handler: handler }
		};
	}

	// Columns of one version; "All versions" adds Project and Version after ID
	var COLUMNS = [
		{ key: 'id', label: 'ID', render: function( row ) { return copy( [ row.nodes.id ] ); } },
		{ key: 'status', label: 'Status', filter: true, render: function( row ) {
			var span = copy( [ row.nodes.status ] );
			span.className = 'mt-dt-icon-text';
			span.appendChild( document.createTextNode( row.status ) );
			return span;
		} },
		{ key: 'category', label: 'Category', filter: true },
		{ key: 'summary', label: 'Summary', wrap: true, render: function( row ) {
			var span = copy( row.nodes.summary );
			if( row.level ) {
				span.className = 'mt-version-child';
				span.style.paddingLeft = ( 18 * row.level ) + 'px';
				// Names the parent: sorting, filtering and paging move the row away from it
				var marker = element( 'span', 'mt-version-parent', row.parent ? '↳ ' + row.parent : '↳' );
				if( row.parent ) {
					marker.title = 'Child of ' + row.parent;
				}
				span.insertBefore( document.createTextNode( ' ' ), span.firstChild );
				span.insertBefore( marker, span.firstChild );
			}
			return span;
		} },
		{ key: 'handler', label: 'Assigned to', render: function( row ) { return copy( [ row.nodes.handler ] ); } }
	];

	// The Roadmap's progress bar with "x of y issue(s) resolved" beside it
	function progress( box, label ) {
		var stock = box.querySelector( '.widget-main .progress' );
		var caption = box.querySelector( '.widget-header > .widget-toolbar[title]' );
		if( !stock || !caption ) {
			return null;
		}
		var bar = stock.cloneNode( true );
		bar.setAttribute( 'role', 'progressbar' );
		bar.setAttribute( 'aria-valuemin', '0' );
		bar.setAttribute( 'aria-valuemax', '100' );
		bar.setAttribute( 'aria-valuenow', parseInt( bar.getAttribute( 'data-percent' ), 10 ) );
		bar.setAttribute( 'aria-label', label );
		var wrap = element( 'div', 'mt-version-progress' );
		wrap.appendChild( bar );
		wrap.appendChild( element( 'span', '', caption.title ) );
		return wrap;
	}

	// One stock version box: its names and issues
	function readVersion( box ) {
		var rows = Array.prototype.map.call( box.querySelectorAll( 'ul.' + PAGE + ' > li' ), parseIssue );
		// The stock title is "Project - Version", both links
		var title = text( box.querySelector( '.widget-title' ) );
		var links = box.querySelectorAll( '.widget-title a' );
		var project = links.length > 1 ? text( links[0] ) : '';
		var name = links.length > 1 ? text( links[1] ) : title;
		rows.forEach( function( row, i ) {
			row.project = project;
			row.version = name;
			// A child's parent is the nearest earlier row with a lower level, in the stock order
			for( var j = i - 1; row.level && j >= 0; j-- ) {
				if( rows[j].level < row.level ) {
					row.parent = rows[j].id;
					break;
				}
			}
		} );
		return { box: box, title: title, project: project, name: name, rows: rows };
	}

	function table( label, columns, rows ) {
		return window.MTComponents.dataTable( {
			label: label, columns: columns, rows: rows, pageSize: 10,
			menu: [ { label: 'Download shown rows (CSV)', icon: 'fa-download', csv: PAGE + '.csv' } ]
		} ).element;
	}

	// One version: its date, description, progress and stock buttons above its table
	function versionView( version ) {
		var box = version.box;
		var meta = element( 'div', 'mt-version-meta' );
		var date = box.querySelector( '.widget-toolbox > .pull-left' ); // empty when dates are turned off
		if( text( date ) ) {
			meta.appendChild( copy( Array.prototype.slice.call( date.childNodes ) ) );
		}
		var description = box.querySelector( '.widget-main > .alert' );
		if( description ) {
			var block = copy( Array.prototype.slice.call( description.childNodes ) );
			block.className = 'mt-version-description';
			meta.appendChild( block );
		}
		var done = progress( box, version.title ); // the Change Log has none
		if( done ) {
			meta.appendChild( done );
		}
		var buttons = copy( Array.prototype.slice.call( box.querySelectorAll( '.widget-toolbox .btn-toolbar a' ) ) );
		buttons.className = 'mt-version-actions';
		meta.appendChild( buttons );

		var node = element( 'div', '' );
		node.appendChild( meta );
		node.appendChild( table( version.title, COLUMNS, version.rows ) );
		return { title: version.title, node: node };
	}

	// Every version's issues in one table, in the stock order
	function allView( versions, rows ) {
		var names = [ { key: 'version', label: 'Version', filter: true } ];
		if( unique( versions, 'project' ).length > 1 ) {
			names.unshift( { key: 'project', label: 'Project', filter: true } );
		}
		var columns = COLUMNS.slice( 0, 1 ).concat( names, COLUMNS.slice( 1 ) );
		return { title: 'All versions', node: table( 'All versions', columns, rows ) };
	}

	// The table card; "Version" picks all versions or one, grouped by project
	function versionsCard( versions, rows ) {
		var groups = [];
		if( versions.length > 1 ) {
			groups.push( { options: [ { value: 'all', label: 'All versions' } ] } );
		}
		versions.forEach( function( version, i ) {
			if( !i || versions[i - 1].project !== version.project ) {
				groups.push( { label: version.project, options: [] } );
			}
			groups[groups.length - 1].options.push( { value: i, label: version.name } );
		} );
		return window.MTComponents.viewCard( {
			id: 'mt-version-table', selectId: 'mt-version-by', label: 'Version', groups: groups,
			show: function( value ) {
				return value === 'all' ? allView( versions, rows ) : versionView( versions[value] );
			}
		} );
	}

	// cards: dashboardCard options
	function quickView( cards ) {
		var C = window.MTComponents;
		var grid = C.dashboardGrid();
		cards.forEach( function( card ) { grid.appendChild( C.dashboardCard( card ) ); } );
		var wrap = C.cardContent( { title: 'Quick view', body: grid } );
		wrap.classList.add( 'mt-view-issues-cards' );
		return wrap;
	}

	// Each value once, blanks left out
	function unique( rows, key ) {
		var values = rows.map( function( row ) { return row[key]; } );
		return values.filter( function( value, i ) { return value && values.indexOf( value ) === i; } );
	}

	// Quick view cards of each page; an issue listed in two versions counts once
	function changelogCards( versions, rows, projects ) {
		var cards = [
			{ label: 'Versions', value: versions, caption: 'With fixed issues', icon: 'fa-tags', status: 50 },
			{ label: 'Issues fixed', value: unique( rows, 'id' ).length, caption: 'In these versions', icon: 'fa-check', status: 80 }
		];
		if( projects > 1 ) {
			cards.push( { label: 'Projects', value: projects, caption: 'With a change log', icon: 'fa-folder-open', status: 30 } );
		}
		var people = unique( rows, 'handler' ).length;
		if( people ) {
			cards.push( { label: 'People', value: people, caption: 'Assigned to these issues', icon: 'fa-users', status: 20 } );
		}
		return cards;
	}

	function roadmapCards( versions, rows ) {
		var planned = unique( rows, 'id' ).length;
		var resolved = unique( rows.filter( function( row ) { return row.resolved; } ), 'id' ).length;
		return [
			{ label: 'Versions', value: versions, caption: 'Not yet released', icon: 'fa-road', status: 50 },
			{ label: 'Issues planned', value: planned, caption: 'In these versions', icon: 'fa-list', status: 30 },
			{ label: 'Resolved', value: resolved, caption: 'Done so far', icon: 'fa-check', status: 80 },
			{ label: 'Remaining', value: planned - resolved, caption: 'Still to do', icon: 'fa-folder-open', status: 10 }
		];
	}

	function init() {
		var C = window.MTComponents;
		var found = document.querySelector( BOXES ) || document.querySelector( 'p.lead' );
		var column = found && found.closest( '.col-md-12' );
		if( !column || !C || !C.dataTable || !C.cardContent || !C.viewCard || !C.tabContent
				|| !C.dashboardCard || !C.dashboardGrid ) {
			return;
		}

		// Build the New view first: it reads the stock markup
		var fresh = element( 'div', '' );
		fresh.id = 'mt-version-new';
		var versions = Array.prototype.map.call( column.querySelectorAll( BOXES ), readVersion );
		var rows = [].concat.apply( [], versions.map( function( version ) { return version.rows; } ) );
		var projects = column.querySelectorAll( '.page-header' ).length;
		fresh.appendChild( versions.length
			? versionsCard( versions, rows )
			: C.cardContent( { body: element( 'p', 'mt-tab-empty', text( column.querySelector( 'p.lead' ) ) ) } ) );

		var old = document.createElement( 'div' );
		old.id = 'mt-version-old';
		while( column.firstChild ) {
			old.appendChild( column.firstChild );
		}

		if( versions.length ) {
			column.appendChild( quickView( PAGE === 'roadmap'
				? roadmapCards( versions.length, rows )
				: changelogCards( versions.length, rows, projects ) ) );
		}

		var tabs = C.tabContent( {
			label: PAGE === 'roadmap' ? 'Roadmap views' : 'Change log views',
			tabs: [ { label: 'New view', panel: fresh }, { label: 'Old view', panel: old } ]
		} );
		column.appendChild( tabs.element );
		tabs.select( 0 );
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
