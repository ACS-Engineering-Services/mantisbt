/*
 * Report Issue: the stock form in two tabs. "New form" groups the same rows into sections;
 * "Old form" is the stock table. Both are one <form>, so each row moves into the open tab:
 * values, required checks, the file drop zone and plugin fields come along, and none is sent twice.
 */
( function() {
	'use strict';

	// Rows go to a section by their key: the field label's "for", else the first control's id or name.
	// Rows not listed (custom fields, plugin fields, clone relationship) go to "More details", so none is lost.
	// grid: the section's fields sit side by side, 4 to a row on wide screens; wide: fields that take two places
	var SECTIONS = [
		{ title: 'Details', grid: true, wide: [ 'tag_string', 'profile_id', 'platform' ], fields: [
			'category_id', 'severity', 'priority', 'reproducibility',
			'handler_id', 'product_version', 'target_version', 'view_state',
			'eta', 'due_date', 'build', 'monitors', 'status', 'resolution', // shown only on some setups
			'tag_string', 'profile_id', 'platform' ] },
		{ title: 'Describe the issue', fields: [ 'summary', 'description', 'steps_to_reproduce', 'additional_info' ] },
		{ title: 'More details', fields: [] },
		{ title: 'Attachments', fields: [ 'ufile[]' ] }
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
						tr.classList.toggle( 'mt-report-wide', ( section.wide || [] ).indexOf( key ) >= 0 );
					}
				} );
				track( tr, tables[index].tBodies[0], rank );
			} );
		} );

		var newForm = document.createElement( 'div' );
		newForm.id = 'mt-report-new';
		SECTIONS.forEach( function( section, i ) {
			var used = moves.some( function( move ) { return move.home === tables[i].tBodies[0]; } );
			if( used ) { // a section shows only if the project uses one of its fields
				tables[i].classList.toggle( 'mt-report-fields--grid', !!section.grid );
				newForm.appendChild( C.cardContent( { title: section.title, body: tables[i] } ) );
			}
		} );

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

		// The project the issue goes to, top right beside the tabs (from ModernTheme.php)
		var source = document.getElementById( 'mt-report-project' );
		if( source ) {
			var project = JSON.parse( source.textContent );
			var tag = document.createElement( 'div' );
			tag.className = 'mt-report-project';
			var label = document.createElement( 'span' );
			label.textContent = project.label + ':';
			var name = document.createElement( 'strong' );
			name.textContent = project.name;
			tag.appendChild( label );
			tag.appendChild( name );
			tabs.bar.appendChild( tag );
		}
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
