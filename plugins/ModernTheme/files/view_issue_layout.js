/*
 * View Issue: the stock page in two tabs. "New view" lays the same parts out as a main column
 * (one issue card: id, title, badges, actions, description and the other texts; then
 * attachments, notes, history) and a sidebar (details, tags, relationships, monitors). "Old view" is the stock page. Nothing is copied but the header
 * badges: each part moves into the open tab, so forms, ids, anchors and plugin rows keep working.
 */
( function() {
	'use strict';

	var TEXT_FIELDS = [ 'bug-description', 'bug-steps-to-reproduce', 'bug-additional-information' ];
	var SIDE_BOXES = [ 'relationships', 'monitors' ];

	function el( tag, className, text ) {
		var node = document.createElement( tag );
		node.className = className || '';
		if( text ) {
			node.textContent = text;
		}
		return node;
	}

	function fieldsTable( className ) {
		var table = el( 'table', className );
		table.appendChild( document.createElement( 'tbody' ) );
		return table;
	}

	function text( node ) {
		return node ? node.textContent.trim() : '';
	}

	function init() {
		var C = window.MTComponents;
		var idCell = document.querySelector( 'td.bug-id' );
		var box = idCell && idCell.closest( '.widget-box' );
		var table = box && box.querySelector( 'table' );
		var row = box && box.closest( '.row' );
		if( !table || !row || !C || !C.tabContent || !C.cardContent ) {
			return; // not the issue page we know, or components missing: the stock page stays
		}

		// moves: { node, mark: its place in the stock page, home: its place in the new view }
		var moves = [];
		function track( node, home ) {
			var mark = document.createComment( 'mt-issue-part' );
			node.parentNode.insertBefore( mark, node );
			moves.push( { node: node, mark: mark, home: home } );
		}

		// Header: display copies of id, summary and the three badges
		var head = el( 'div', 'mt-issue-head' );
		var idText = text( idCell );
		var summary = text( table.querySelector( 'td.bug-summary' ) );
		if( idText && summary.indexOf( idText + ': ' ) === 0 ) {
			summary = summary.slice( idText.length + 2 );
		}
		if( idText ) {
			head.appendChild( el( 'span', 'mt-issue-id', '#' + idText ) );
		}
		head.appendChild( el( 'h1', 'mt-issue-title', summary || document.title ) );
		var badges = el( 'div', 'mt-issue-badges' );
		[ 'bug-status', 'bug-priority', 'bug-severity' ].forEach( function( field ) {
			var cell = table.querySelector( 'td.' + field );
			if( text( cell ) ) {
				var badge = el( 'span', 'mt-issue-badge mt-issue-badge--' + field.slice( 4 ) );
				badge.innerHTML = cell.innerHTML; // stock markup: escaped label, status colour icon
				badges.appendChild( badge );
			}
		} );
		head.appendChild( badges );

		// Actions: the stock toolbox (reminder, jump links, prev/next) and the action buttons
		var actions = el( 'div', 'mt-issue-actions noprint' );
		var toolbox = box.querySelector( '.widget-toolbox' );
		if( toolbox ) {
			track( toolbox, actions );
		}
		var buttons = table.querySelector( 'tfoot td' );
		if( buttons ) {
			Array.prototype.slice.call( buttons.childNodes ).forEach( function( node ) { track( node, actions ); } );
		}

		var main = el( 'div', 'mt-issue-main' );
		var side = el( 'div', 'mt-issue-side' );
		var details = fieldsTable( 'mt-issue-details' );
		var tags = fieldsTable( 'mt-issue-fields' );
		var attachments = fieldsTable( 'mt-issue-fields mt-issue-attachments' );
		var texts = fieldsTable( 'mt-issue-fields mt-issue-text' );
		var attachmentsTitle = '';

		function pair( th, td ) {
			if( !text( th ) || !td ) {
				return; // field hidden for this user or project
			}
			var tr = document.createElement( 'tr' );
			details.tBodies[0].appendChild( tr );
			track( th, tr );
			track( td, tr );
		}

		var header = table.querySelector( 'tr.bug-header' );
		var headerData = table.querySelector( 'tr.bug-header-data' );
		if( header && headerData ) {
			Array.prototype.slice.call( header.cells ).forEach( function( th, i ) {
				pair( th, headerData.cells[i] );
			} );
		}

		Array.prototype.slice.call( table.tBodies[0].rows ).forEach( function( tr ) {
			if( tr === header || tr === headerData || tr.classList.contains( 'spacer' ) ) {
				return;
			}
			var value = tr.querySelector( 'td' );
			var field = TEXT_FIELDS.filter( function( name ) { return value && value.classList.contains( name ); } )[0];
			if( field ) {
				track( tr, texts.tBodies[0] );
			} else if( value && value.classList.contains( 'bug-summary' ) ) {
				// shown as the header title
			} else if( value && ( value.classList.contains( 'bug-tags' ) || ( value.classList.contains( 'bug-attach-tags' ) && value.querySelector( 'form' ) ) ) ) {
				track( tr, tags.tBodies[0] );
			} else if( value && value.classList.contains( 'bug-attach-tags' ) ) {
				// core gives Attached Files the attach-tags class too; it has no form
				attachmentsTitle = text( tr.querySelector( 'th' ) );
				track( tr, attachments.tBodies[0] );
			} else {
				// everything else is label/value pairs: core fields, custom fields, plugin rows
				Array.prototype.slice.call( tr.cells ).forEach( function( cell ) {
					if( cell.tagName === 'TH' ) {
						pair( cell, cell.nextElementSibling );
					}
				} );
			}
		} );

		function used( table ) {
			return moves.some( function( move ) { return move.home === table.tBodies[0]; } );
		}
		// One issue card: id, title and badges, the actions, then description and the other texts
		var issue = el( 'div', 'mt-issue-card' );
		issue.appendChild( head );
		issue.appendChild( actions );
		if( used( texts ) ) {
			issue.appendChild( texts );
		}
		main.appendChild( C.cardContent( { body: issue } ) );
		if( used( attachments ) ) {
			main.appendChild( C.cardContent( { title: attachmentsTitle || 'Attachments', body: attachments } ) );
		}
		if( details.tBodies[0].rows.length ) {
			side.appendChild( C.cardContent( { title: 'Details', body: details } ) );
		}
		if( used( tags ) ) {
			side.appendChild( C.cardContent( { title: text( table.querySelector( 'th.bug-tags' ) ) || 'Tags', body: tags } ) );
		}

		// The other stock boxes (relationships, monitors, notes, add note, history, plugin boxes)
		var boxCol = box.closest( '.row > *' );
		Array.prototype.slice.call( row.children ).forEach( function( col ) {
			if( col === boxCol ) {
				return;
			}
			var inner = col.querySelector( '.widget-box[id]' );
			track( col, inner && SIDE_BOXES.indexOf( inner.id ) >= 0 ? side : main );
		} );

		var grid = el( 'div', 'mt-issue-grid' );
		grid.appendChild( main );
		grid.appendChild( side );
		var newView = el( 'div' );
		newView.id = 'mt-issue-new';
		newView.appendChild( grid );

		row.id = row.id || 'mt-issue-old';
		var parent = row.parentNode, next = row.nextSibling;
		var tabs = C.tabContent( {
			label: 'Issue view layouts',
			tabs: [ { label: 'New view', panel: newView }, { label: 'Old view', panel: row } ],
			onSelect: function( index ) {
				if( index === 0 ) {
					moves.forEach( function( move ) { move.home.appendChild( move.node ); } );
				} else {
					moves.forEach( function( move ) { move.mark.parentNode.insertBefore( move.node, move.mark ); } );
				}
			}
		} );
		parent.insertBefore( tabs.element, next );
		tabs.select( 0 );

		// Links to a note (#c12) or a box (#history) scrolled before the parts moved
		var target = location.hash && document.getElementById( location.hash.slice( 1 ) );
		if( target ) {
			target.scrollIntoView();
		}
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
