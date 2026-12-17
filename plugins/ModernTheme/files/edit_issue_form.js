/*
 * Edit Issue (bug_update_page.php): the stock form in two tabs, like Report Issue. "Old form" is the stock
 * table. "New form" moves the same label / field cells into one column of cards (Classification, What's the
 * issue, Version & environment, More details, Add a note), fields lined up four to a row, and a save bar
 * that stays at the bottom of the screen. Read-only facts (ID, project, dates) stay in the stock table and
 * show as one line under the title. One <form> holds both tabs, so values, the security token, custom and
 * plugin fields come along and none is sent twice. Edit from the Old view opens Old form (#old).
 *
 * Status, resolution and assignee are changed in the issue page's Change Status and Assign dialogs
 * (issue_dialogs.js), so New form leaves them out and does not send them: bug_update.php keeps their
 * values. Old form has every field. New form asks for a note with time spent when the settings do.
 */
( function() {
	'use strict';

	// Cells go to a section by their key: the label's "for", else the first control's name, else the label text.
	// Anything not listed and not read-only (custom fields, plugin fields) goes to "More details", so none is lost.
	// grid: four fields to a row
	var SECTIONS = [
		{ title: 'Classification', grid: true, fields: [
			'category_id', 'priority', 'severity', 'reproducibility', 'view_state', 'Reporter', 'reporter_id',
			'projection', 'eta', 'due_date' ] },
		{ title: 'What\'s the issue', fields: [ 'summary', 'description', 'steps_to_reproduce', 'additional_information' ] },
		{ title: 'Version & environment', grid: true, fields: [
			'version', 'target_version', 'fixed_in_version', 'build', 'platform', 'os', 'os_build' ] },
		{ title: 'More details', fields: [] },
		{ title: 'Add a note (optional)', fields: [ 'bugnote_text', 'private', 'time_tracking' ] }
	];
	var MORE = 3;
	// Changed in the issue page's dialogs: Old form only
	var DIALOG_ONLY = [ 'status', 'resolution', 'handler_id' ];
	// Shown in the line under the title instead of as fields
	var READ_ONLY = [ 'ID', 'Project', 'Date Submitted', 'Last Update' ];
	// Folded behind "+ Add ..." while empty
	var OPTIONAL_TEXT = [ 'steps_to_reproduce', 'additional_information' ];
	var HINTS = { platform: 'e.g. Desktop', os: 'e.g. Windows 11', os_build: 'e.g. 23H2' };

	function text( node ) {
		return node ? node.textContent.replace( /\s+/g, ' ' ).trim() : '';
	}

	function el( tag, className, content ) {
		var node = document.createElement( tag );
		if( className ) {
			node.className = className;
		}
		if( content ) {
			node.textContent = content;
		}
		return node;
	}

	function toArray( list ) {
		return Array.prototype.slice.call( list );
	}

	function readRules() {
		var node = document.getElementById( 'mt-edit-rules' );
		try {
			return node ? JSON.parse( node.textContent ) : null;
		} catch( e ) {
			return null;
		}
	}

	// A hint line under a field, created on first use
	function hint( cell ) {
		var node = cell.querySelector( ':scope > .mt-edit-hint' );
		if( !node ) {
			node = el( 'p', 'mt-edit-hint' );
			node.setAttribute( 'aria-live', 'polite' );
			cell.appendChild( node );
		}
		return node;
	}
	function say( cell, message ) {
		var node = hint( cell );
		node.textContent = message || '';
		node.hidden = !message;
	}

	/*
	 * New form rule on the Edit page: a note with time spent, when the settings ask for it
	 * (bug_update.php refuses time without a note). Returns { on, off }; off() is the stock form (Old form).
	 */
	function noteRule( form, rules ) {
		var note = form.querySelector( '#bugnote_text' );
		var time = form.querySelector( '#time_tracking' );
		if( !rules || !rules.noteWithTime || !note || !time ) {
			return null;
		}
		var active = false;
		var stockRequired = note.required;
		function update() {
			if( active ) {
				var spent = time.value.trim() !== '' && !/^0*[:.]?0*$/.test( time.value.trim() );
				note.required = stockRequired || spent;
				say( time.parentNode, spent ? 'Time spent needs a note.' : '' );
			}
		}
		time.addEventListener( 'input', update );
		time.addEventListener( 'change', update );
		return {
			on: function() {
				active = true;
				update();
			},
			off: function() {
				active = false;
				note.required = stockRequired;
				say( time.parentNode, '' );
			}
		};
	}

	function cellKey( label, field ) {
		var forLabel = label.querySelector( 'label[for]' );
		if( forLabel ) {
			return forLabel.htmlFor;
		}
		var control = field.querySelector( 'input:not([type="hidden"]), select, textarea' );
		return control ? control.id || control.name : text( label );
	}

	function hasControl( cell ) {
		return !!cell.querySelector( 'input:not([type="hidden"]), select, textarea' );
	}

	// Label / field pairs of the stock table, in order:
	// - <th> label + <td> field, several to a row
	// - <td class="category"> label + <td> field (custom fields)
	// - the "titles row": <td> labels only, over a row of their values (ID, Project, Category, View Status, dates)
	function pairs( table ) {
		var list = [];
		var rows = toArray( table.tBodies[0].rows );
		rows.forEach( function( tr, i ) {
			if( tr.dataset.mtValues ) {
				return;
			}
			var cells = toArray( tr.cells );
			var next = rows[i + 1];
			var titles = cells.length > 1 && next && next.cells.length === cells.length
				&& cells.every( function( cell ) { return cell.tagName === 'TD' && !hasControl( cell ); } );
			if( titles ) {
				next.dataset.mtValues = '1';
				cells.forEach( function( cell, c ) {
					cell.classList.add( 'mt-edit-label' );
					list.push( { label: cell, field: next.cells[c] } );
				} );
				return;
			}
			cells.forEach( function( cell, c ) {
				var isLabel = cell.tagName === 'TH' || cell.classList.contains( 'category' );
				if( isLabel && cells[c + 1] && cells[c + 1].tagName === 'TD' && !cells[c + 1].classList.contains( 'category' ) ) {
					list.push( { label: cell, field: cells[c + 1] } );
				}
			} );
		} );
		return list;
	}

	function fieldsTable( section ) {
		var table = el( 'table', 'mt-report-fields' + ( section.grid ? ' mt-report-fields--grid' : '' ) );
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

		// moves: { node, mark: its place in the stock form, home: its row in New form }
		var moves = [];
		function track( node, home ) {
			var mark = document.createComment( 'mt-edit-cell' );
			node.parentNode.insertBefore( mark, node );
			moves.push( { node: node, mark: mark, home: home } );
		}

		var tables = SECTIONS.map( fieldsTable );
		var facts = {};
		var optional = [];
		var dialogOnly = []; // controls sent only from Old form
		pairs( table ).forEach( function( pair, order ) {
			var key = cellKey( pair.label, pair.field );
			if( READ_ONLY.indexOf( key ) >= 0 ) {
				facts[key] = text( pair.field ); // the cells stay in the stock table (Old form)
				return;
			}
			if( DIALOG_ONLY.indexOf( key ) >= 0 ) {
				dialogOnly = dialogOnly.concat( toArray( pair.field.querySelectorAll( 'input, select, textarea' ) ) );
				return;
			}
			if( key === 'Reporter' ) { // its cell also holds the hidden "[Edit]" reporter picker
				facts.Reporter = text( pair.field ).replace( /\s*\[.*$/, '' );
			}
			var index = MORE, rank = 1000 + order;
			SECTIONS.forEach( function( section, i ) {
				if( section.fields.indexOf( key ) >= 0 ) {
					index = i;
					rank = section.fields.indexOf( key );
				}
			} );
			var tr = document.createElement( 'tr' );
			tr.dataset.rank = rank;
			tables[index].tBodies[0].appendChild( tr );
			track( pair.label, tr );
			track( pair.field, tr );
			if( OPTIONAL_TEXT.indexOf( key ) >= 0 ) {
				optional.push( { row: tr, label: text( pair.label ), area: pair.field.querySelector( 'textarea' ) } );
			}
		} );
		tables.forEach( function( t ) { // rows follow the section's listed order; ties keep the stock order
			toArray( t.tBodies[0].rows )
				.sort( function( a, b ) { return a.dataset.rank - b.dataset.rank; } )
				.forEach( function( row ) { t.tBodies[0].appendChild( row ); } );
		} );

		var newForm = el( 'div' );
		newForm.id = 'mt-edit-new';

		// Title says this is an edit, so the page is not mistaken for Report Issue (same tabs and cards);
		// then the summary, then the read-only facts in one line
		var bugId = form.querySelector( 'input[name="bug_id"]' );
		var summary = form.querySelector( '#summary' );
		var head = el( 'div', 'mt-edit-head' );
		var title = el( 'h2', 'mt-edit-head__title', 'Edit issue ' );
		title.appendChild( el( 'span', 'mt-edit-head__id', bugId ? '#' + ( '000000' + bugId.value ).slice( -7 ) : '' ) );
		head.appendChild( title );
		if( summary && summary.value ) {
			head.appendChild( el( 'p', 'mt-edit-head__summary', summary.value ) );
		}
		var meta = [
			facts.Project,
			facts.Reporter && 'reported by ' + facts.Reporter,
			facts['Date Submitted'] && 'submitted ' + facts['Date Submitted'],
			facts['Last Update'] && 'updated ' + facts['Last Update']
		].filter( Boolean );
		if( meta.length ) {
			head.appendChild( el( 'p', 'mt-edit-head__meta', meta.join( ' · ' ) ) );
		}
		newForm.appendChild( head );

		// One column of cards; a card shows only if the project uses one of its fields
		SECTIONS.forEach( function( section, i ) {
			if( tables[i].tBodies[0].rows.length ) {
				newForm.appendChild( C.cardContent( { title: section.title, body: tables[i] } ) );
			}
		} );

		// Empty optional texts fold behind "+ Add ..." buttons, side by side under the description
		var adds = el( 'div', 'mt-edit-adds' );
		optional.forEach( function( item ) {
			if( !item.area ) {
				return;
			}
			var add = el( 'button', 'mt-edit-add', '+ Add ' + item.label.toLowerCase() );
			add.type = 'button';
			add.addEventListener( 'click', function() {
				item.row.hidden = false;
				add.hidden = true;
				item.area.focus();
			} );
			adds.appendChild( add );
			item.fold = function() {
				var empty = !item.area.value.trim();
				item.row.hidden = empty;
				add.hidden = !empty;
			};
		} );
		if( adds.children.length ) {
			optional[0].row.parentNode.parentNode.parentNode.appendChild( adds ); // after the card's table
		}

		// Save bar, stuck to the bottom of the screen: says whether anything changed
		var back = box.querySelector( '.widget-toolbar a' );
		var bar = el( 'div', 'mt-edit-bar' );
		var state = el( 'span', 'mt-edit-bar__state', 'No changes yet' );
		state.setAttribute( 'aria-live', 'polite' );
		var buttons = el( 'div', 'mt-edit-bar__actions' );
		if( back ) {
			var cancel = el( 'a', 'btn btn-white btn-round', 'Cancel' );
			cancel.href = back.href;
			buttons.appendChild( cancel );
		}
		var save = el( 'button', 'btn btn-primary btn-round mt-edit-save', 'Save changes' );
		save.type = 'submit';
		buttons.appendChild( save );
		bar.appendChild( state );
		bar.appendChild( buttons );
		newForm.appendChild( bar );

		var dirty = false, submitting = false;
		function changed() {
			if( !dirty ) {
				dirty = true;
				state.textContent = 'You have unsaved changes';
				bar.classList.add( 'is-dirty' );
			}
		}
		form.addEventListener( 'input', changed );
		form.addEventListener( 'change', changed );
		form.addEventListener( 'submit', function() { submitting = true; } );
		window.addEventListener( 'beforeunload', function( event ) {
			if( dirty && !submitting ) {
				event.preventDefault();
				event.returnValue = ''; // the browser shows its own "leave site?" message
			}
		} );

		// The description grows with its text in New form
		var description = form.querySelector( '#description' );
		function grow() {
			if( description && newForm.contains( description ) ) {
				description.style.height = 'auto';
				description.style.height = Math.max( 140, description.scrollHeight + 2 ) + 'px';
			}
		}
		if( description ) {
			description.addEventListener( 'input', grow );
		}

		var rules = readRules();
		var checks = noteRule( form, rules );
		var note = form.querySelector( '#bugnote_text' );
		// The stock notes list under the form: Old form only
		var notes = document.getElementById( 'bugnotes' );
		var notesBox = notes && notes.closest( '.col-md-12' );

		box.id = box.id || 'mt-edit-old';
		var parent = box.parentNode, next = box.nextSibling;
		var tabs = C.tabContent( {
			label: 'Edit issue form layouts',
			tabs: [ { label: 'New form', panel: newForm }, { label: 'Old form', panel: box } ],
			onSelect: function( index ) {
				var isNew = index === 0;
				moves.forEach( function( move ) {
					if( isNew ) {
						move.home.appendChild( move.node );
					} else {
						move.mark.parentNode.insertBefore( move.node, move.mark );
					}
				} );
				optional.forEach( function( item ) {
					if( item.fold && isNew ) {
						item.fold();
					}
				} );
				if( note ) {
					note.placeholder = isNew ? 'Write a note...' : '';
					note.classList.toggle( 'mt-edit-note', isNew );
				}
				Object.keys( HINTS ).forEach( function( id ) {
					var input = document.getElementById( id );
					if( input ) {
						input.placeholder = isNew ? HINTS[id] : '';
					}
				} );
				if( description ) {
					description.style.height = '';
					grow();
				}
				if( notesBox ) {
					notesBox.hidden = isNew;
				}
				if( checks ) {
					checks[isNew ? 'on' : 'off']();
				}
				dialogOnly.forEach( function( control ) { control.disabled = isNew; } ); // disabled: not sent
			}
		} );
		parent.insertBefore( tabs.element, next );
		tabs.select( location.hash === '#old' ? 1 : 0 );
	}

	function init() {
		var edit = document.getElementById( 'update_bug_form' );
		if( edit ) {
			initEdit( edit );
		}
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
