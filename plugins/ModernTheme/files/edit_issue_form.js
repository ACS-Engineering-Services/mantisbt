/*
 * Edit Issue (bug_update_page.php): the stock form in two tabs, like Report Issue. "Old form" is the stock
 * table. "New form" moves the same label / field cells into section cards: Status & assignment, Details,
 * Describe the issue, More details, Add a note. One <form> holds both, so values, the security token,
 * custom and plugin fields come along and none is sent twice. Edit from the Old view opens Old form (#old).
 *
 * Change Status (bug_change_status_page.php): opened from the New view (#new, Close / Reopen), only the
 * status form shows; the copy of the issue under it is hidden.
 */
( function() {
	'use strict';

	// Cells go to a section by their key: the label's "for", else the first control's name, else the label text.
	// Anything not listed (custom fields, plugin fields) goes to "More details", so none is lost.
	var SECTIONS = [
		{ title: 'Status & assignment', grid: true, fields: [ 'status', 'resolution', 'handler_id', 'fixed_in_version' ] },
		{ title: 'Details', grid: true, fields: [
			'category_id', 'priority', 'severity', 'reproducibility', 'view_state', 'Reporter', 'reporter_id',
			'version', 'target_version', 'due_date', 'eta', 'projection', 'platform', 'os', 'os_build', 'build',
			'ID', 'Project', 'Date Submitted', 'Last Update' ] },
		{ title: 'Describe the issue', fields: [ 'summary', 'description', 'steps_to_reproduce', 'additional_information' ] },
		{ title: 'More details', fields: [] },
		{ title: 'Add a note (optional)', fields: [ 'bugnote_text', 'private', 'time_tracking' ] }
	];
	var MORE = 3;

	function text( node ) {
		return node ? node.textContent.replace( /\s+/g, ' ' ).trim() : '';
	}

	function cellKey( label, field ) {
		var forLabel = label.querySelector( 'label[for]' );
		if( forLabel ) {
			return forLabel.htmlFor;
		}
		var control = field.querySelector( 'input:not([type="hidden"]), select, textarea' );
		return control ? control.id || control.name : text( label );
	}

	// Label / field pairs of the stock table, in order. Rows of <th><td> pairs, and the stock "titles row"
	// of <td> labels followed by a row of their values (ID, Project, Category, View Status, dates).
	function pairs( table ) {
		var list = [];
		var rows = Array.prototype.slice.call( table.tBodies[0].rows );
		rows.forEach( function( tr, i ) {
			var cells = Array.prototype.slice.call( tr.cells );
			var next = rows[i + 1];
			var titles = cells.length > 1 && cells.every( function( cell ) { return cell.tagName === 'TD'; } )
				&& next && next.cells.length === cells.length && !tr.dataset.mtValues;
			if( titles ) {
				next.dataset.mtValues = '1';
				cells.forEach( function( cell, c ) {
					cell.classList.add( 'mt-edit-label' );
					list.push( { label: cell, field: next.cells[c] } );
				} );
				return;
			}
			cells.forEach( function( cell, c ) {
				if( cell.tagName === 'TH' && cells[c + 1] && cells[c + 1].tagName === 'TD' ) {
					list.push( { label: cell, field: cells[c + 1] } );
				}
			} );
		} );
		return list;
	}

	function fieldsTable() {
		var table = document.createElement( 'table' );
		table.className = 'mt-report-fields';
		table.appendChild( document.createElement( 'tbody' ) );
		return table;
	}

	function initEdit( form ) {
		var C = window.MTComponents;
		var box = form.querySelector( '.widget-box' );
		var table = box && box.querySelector( '.widget-main table' );
		if( !table || !C || !C.tabContent || !C.cardContent ) {
			return;
		}

		// moves: { node, mark: its place in the stock form, home: its place in New form, rank }
		var moves = [];
		function track( node, home, rank ) {
			var mark = document.createComment( 'mt-edit-cell' );
			node.parentNode.insertBefore( mark, node );
			moves.push( { node: node, mark: mark, home: home, rank: rank } );
		}

		var tables = SECTIONS.map( fieldsTable );
		pairs( table ).forEach( function( pair, order ) {
			var key = cellKey( pair.label, pair.field );
			var index = MORE, rank = 1000 + order;
			SECTIONS.forEach( function( section, i ) {
				if( section.fields.indexOf( key ) >= 0 ) {
					index = i;
					rank = section.fields.indexOf( key );
				}
			} );
			var tr = document.createElement( 'tr' );
			tables[index].tBodies[0].appendChild( tr );
			track( pair.label, tr, rank );
			track( pair.field, tr, rank );
		} );

		var newForm = document.createElement( 'div' );
		newForm.id = 'mt-edit-new';

		// Header: id and summary, Cancel (the stock "Back to Issue" link) and Update
		var bugId = form.querySelector( 'input[name="bug_id"]' );
		var summary = form.querySelector( '#summary' );
		var back = box.querySelector( '.widget-toolbar a' );
		var submit = form.querySelector( 'input[type="submit"]' );
		var head = document.createElement( 'div' );
		head.className = 'mt-edit-head';
		var title = document.createElement( 'h2' );
		title.className = 'mt-edit-head__title';
		var idText = document.createElement( 'span' );
		idText.className = 'mt-edit-head__id';
		idText.textContent = bugId ? '#' + ( '000000' + bugId.value ).slice( -7 ) : '';
		title.appendChild( idText );
		title.appendChild( document.createTextNode( ' ' + ( summary ? summary.value : '' ) ) );
		var buttons = document.createElement( 'div' );
		buttons.className = 'mt-edit-head__actions';
		if( back ) {
			var cancel = document.createElement( 'a' );
			cancel.className = 'btn btn-white btn-round';
			cancel.href = back.href;
			cancel.textContent = 'Cancel';
			buttons.appendChild( cancel );
		}
		var update = document.createElement( 'button' );
		update.type = 'submit';
		update.className = 'btn btn-primary btn-round';
		update.textContent = submit ? submit.value : 'Update';
		buttons.appendChild( update );
		head.appendChild( title );
		head.appendChild( buttons );
		newForm.appendChild( head );

		SECTIONS.forEach( function( section, i ) {
			var used = moves.some( function( move ) { return move.home.parentNode === tables[i].tBodies[0]; } );
			if( used ) { // a section shows only if the project uses one of its fields
				tables[i].classList.toggle( 'mt-report-fields--grid', !!section.grid );
				newForm.appendChild( C.cardContent( { title: section.title, body: tables[i] } ) );
			}
		} );

		// Bottom: the stock bottom Update button
		var toolboxes = box.querySelectorAll( ':scope > .widget-toolbox' );
		if( toolboxes.length ) {
			var footer = document.createElement( 'div' );
			footer.className = 'mt-report-footer';
			track( toolboxes[toolboxes.length - 1], footer, 0 );
			newForm.appendChild( footer );
		}

		// The note box stays small until used, like the issue page's comment box
		var note = form.querySelector( '#bugnote_text' );

		// The stock notes list under the form: Old form only
		var notes = document.getElementById( 'bugnotes' );
		var notesBox = notes && notes.closest( '.col-md-12' );

		// New form fills each section in the listed order; stable sort keeps the stock order for ties
		var ordered = moves.slice().sort( function( a, b ) { return a.rank - b.rank; } );
		// Rows of a section follow its rank too
		tables.forEach( function( t ) {
			var rows = Array.prototype.slice.call( t.tBodies[0].rows );
			rows.sort( function( a, b ) { return rankOf( a ) - rankOf( b ); } );
			rows.forEach( function( row ) { t.tBodies[0].appendChild( row ); } );
		} );
		function rankOf( row ) {
			var move = moves.filter( function( m ) { return m.home === row; } )[0];
			return move ? move.rank : 0;
		}

		box.id = box.id || 'mt-edit-old';
		var parent = box.parentNode, next = box.nextSibling;
		var tabs = C.tabContent( {
			label: 'Edit issue form layouts',
			tabs: [ { label: 'New form', panel: newForm }, { label: 'Old form', panel: box } ],
			onSelect: function( index ) {
				if( index === 0 ) {
					ordered.forEach( function( move ) { move.home.appendChild( move.node ); } );
				} else {
					moves.forEach( function( move ) { move.mark.parentNode.insertBefore( move.node, move.mark ); } );
				}
				if( note ) {
					note.placeholder = index === 0 ? 'Write a note...' : '';
					note.classList.toggle( 'mt-edit-note', index === 0 );
				}
				if( notesBox ) {
					notesBox.hidden = index === 0;
				}
			}
		} );
		parent.insertBefore( tabs.element, next );
		tabs.select( location.hash === '#old' ? 1 : 0 );
	}

	function initStatus( form ) {
		if( location.hash !== '#new' ) {
			return;
		}
		var column = form.closest( '.col-md-12' );
		for( var node = column && column.nextElementSibling; node; node = node.nextElementSibling ) {
			node.hidden = true;
		}
	}

	function init() {
		var edit = document.getElementById( 'update_bug_form' );
		var status = document.getElementById( 'bug-change-status-form' );
		if( edit ) {
			initEdit( edit );
		} else if( status ) {
			initStatus( status );
		}
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
