/*
 * Report Issue: the stock form in two tabs. "New form" groups the same rows into sections;
 * "Old form" is the stock table. Both are one <form>, so each row moves into the open tab:
 * values, required checks, the file drop zone and plugin fields come along, and none is sent twice.
 */
( function() {
	'use strict';

	// Rows go to a section by their key: the field label's "for", else the first control's id or name.
	// Rows not listed (custom fields, plugin fields, clone relationship) go to "More details", so none is lost.
	var SECTIONS = [
		{ title: 'Describe the issue', column: 'main',
			fields: [ 'summary', 'description', 'steps_to_reproduce', 'additional_info' ] },
		{ title: 'Attachments', column: 'main', fields: [ 'ufile[]' ] },
		{ title: 'More details', column: 'main', fields: [] },
		{ title: 'Classification', column: 'side',
			fields: [ 'category_id', 'severity', 'priority', 'reproducibility', 'eta', 'due_date', 'tag_string' ] },
		{ title: 'Assignment', column: 'side', fields: [ 'handler_id', 'monitors', 'status', 'resolution', 'view_state' ] },
		{ title: 'Versions', column: 'side', fields: [ 'product_version', 'build', 'target_version' ] },
		{ title: 'Environment', column: 'side', fields: [ 'profile_id', 'platform' ] }
	];
	var MORE = 2;
	var FOOTER_FIELDS = [ 'report_stay' ];

	function rowKey( tr ) {
		var label = tr.querySelector( 'th label[for]' );
		if( label ) {
			return label.htmlFor;
		}
		var control = tr.querySelector( 'input:not([type="hidden"]), select, textarea' );
		return control ? control.id || control.name : '';
	}

	function fieldsTable() {
		var table = document.createElement( 'table' );
		table.className = 'mt-report-fields';
		table.appendChild( document.createElement( 'tbody' ) );
		return table;
	}

	function init() {
		var form = document.getElementById( 'report_bug_form' );
		var C = window.MTComponents;
		var box = form && form.querySelector( '.widget-box' );
		var table = box && box.querySelector( 'table' );
		var toolbox = box && box.querySelector( '.widget-toolbox' );
		if( !table || !toolbox || !C || !C.tabContent || !C.cardContent ) {
			return; // project picker step, or components missing: the stock form stays as it is
		}

		// moves: { node, mark: its place in the stock form, home: its place in the new form, rank }
		var moves = [];
		function track( node, home, rank ) {
			var mark = document.createComment( 'mt-report-row' );
			node.parentNode.insertBefore( mark, node );
			moves.push( { node: node, mark: mark, home: home, rank: rank } );
		}

		var tables = SECTIONS.map( fieldsTable );
		var footerTable = fieldsTable();
		Array.prototype.forEach.call( table.tBodies, function( tbody ) {
			// copy first: the live list shrinks as rows move
			Array.prototype.slice.call( tbody.rows ).forEach( function( tr ) {
				var key = rowKey( tr );
				if( FOOTER_FIELDS.indexOf( key ) >= 0 ) {
					track( tr, footerTable.tBodies[0], 0 );
					return;
				}
				var index = MORE, rank = 0;
				SECTIONS.forEach( function( section, i ) {
					if( section.fields.indexOf( key ) >= 0 ) {
						index = i;
						rank = section.fields.indexOf( key );
					}
				} );
				track( tr, tables[index].tBodies[0], rank );
			} );
		} );

		var newForm = document.createElement( 'div' );
		newForm.id = 'mt-report-new';
		var grid = document.createElement( 'div' );
		grid.className = 'mt-report-grid';
		var columns = { main: document.createElement( 'div' ), side: document.createElement( 'div' ) };
		columns.main.className = 'mt-report-main';
		columns.side.className = 'mt-report-side';
		SECTIONS.forEach( function( section, i ) {
			var used = moves.some( function( move ) { return move.home === tables[i].tBodies[0]; } );
			if( used ) { // a section shows only if the project uses one of its fields
				columns[section.column].appendChild( C.cardContent( { title: section.title, body: tables[i] } ) );
			}
		} );
		grid.appendChild( columns.main );
		grid.appendChild( columns.side );
		newForm.appendChild( grid );

		var footer = document.createElement( 'div' );
		footer.className = 'mt-report-footer';
		footer.appendChild( footerTable );
		track( toolbox, footer, 0 );
		newForm.appendChild( footer );

		// New form fills its sections in the listed order; stable sort keeps the stock order for ties
		var ordered = moves.slice().sort( function( a, b ) { return a.rank - b.rank; } );

		box.id = box.id || 'mt-report-old';
		var parent = box.parentNode, next = box.nextSibling;
		var tabs = C.tabContent( {
			label: 'Report issue form layouts',
			tabs: [ { label: 'New form', panel: newForm }, { label: 'Old form', panel: box } ],
			onSelect: function( index ) {
				if( index === 0 ) {
					ordered.forEach( function( move ) { move.home.appendChild( move.node ); } );
				} else {
					moves.forEach( function( move ) { move.mark.parentNode.insertBefore( move.node, move.mark ); } );
				}
			}
		} );
		parent.insertBefore( tabs.element, next );
		tabs.select( 0 );

		// Stock autofocus is Category, far down the New form on narrow screens: the page would jump
		// past the tabs. Summary comes first here; common.js may focus before or after this runs.
		var auto = form.querySelector( '.autofocus' ), summary = document.getElementById( 'summary' );
		if( auto && summary ) {
			auto.classList.remove( 'autofocus' );
			summary.classList.add( 'autofocus' );
			summary.focus( { preventScroll: true } );
			window.scrollTo( 0, 0 );
		}
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
