/*
 * Edit Issue (bug_update_page.php): the stock form in two tabs, like Report Issue. "Old form" is the stock
 * table. "New form" moves the same label / field cells into one column of cards (Status, Classification,
 * What's the issue, Version & environment, More details, Add a note), fields lined up four to a row, and a
 * save bar that stays at the bottom of the screen. Read-only facts (ID, project, dates) stay in the stock
 * table and show as one line under the title. One <form> holds both tabs, so values, the security token,
 * custom and plugin fields come along and none is sent twice. Edit from the Old view opens Old form (#old).
 *
 * New form also follows the rules bug_update.php checks on save (sent by ModernTheme.php as #mt-edit-rules),
 * so it only offers choices that pass: resolutions that fit the status, no resolved / closed while child
 * issues are open, custom fields required at resolved / closed, a note with time spent.
 *
 * Change Status (bug_change_status_page.php): opened from the New view (#new, Close / Reopen), only the
 * status form shows, without the copy of the issue under it, and its resolutions follow the same rule.
 */
( function() {
	'use strict';

	// Cells go to a section by their key: the label's "for", else the first control's name, else the label text.
	// Anything not listed and not read-only (custom fields, plugin fields) goes to "More details", so none is lost.
	// grid: four fields to a row
	var SECTIONS = [
		{ title: 'Status', grid: true, fields: [ 'status', 'resolution', 'handler_id', 'fixed_in_version' ] },
		{ title: 'Classification', grid: true, fields: [
			'category_id', 'priority', 'severity', 'reproducibility', 'view_state', 'Reporter', 'reporter_id',
			'projection', 'eta', 'due_date' ] },
		{ title: 'What\'s the issue', fields: [ 'summary', 'description', 'steps_to_reproduce', 'additional_information' ] },
		{ title: 'Version & environment', grid: true, fields: [
			'version', 'target_version', 'build', 'platform', 'os', 'os_build' ] },
		{ title: 'More details', fields: [] },
		{ title: 'Add a note (optional)', fields: [ 'bugnote_text', 'private', 'time_tracking' ] }
	];
	var MORE = 4;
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
	 * The resolution rule of bug_update.php: a changed resolution must fit the new status.
	 * Below resolved: "open" (or "reopened" when reopening). Resolved and above: "fixed" or another
	 * completion. Mantis sets "reopened" itself when a resolved issue goes back to the reopen status.
	 * An unchanged resolution passes, so it stays listed while the status is unchanged too.
	 */
	function resolutionAllowed( rules, value, status ) {
		if( status === rules.status && value === rules.resolution ) {
			return true;
		}
		if( rules.status >= rules.resolvedStatus && status <= rules.reopenStatus ) {
			return value === rules.reopenResolution;
		}
		if( value === rules.reopenResolution ) {
			return rules.status >= rules.resolvedStatus && status < rules.resolvedStatus;
		}
		return status >= rules.resolvedStatus ? value >= rules.fixedResolution : value < rules.fixedResolution;
	}

	// Shows only the resolutions that fit; if the chosen one no longer fits, picks the one Mantis would
	function filterResolutions( rules, select, status, statusName ) {
		var hidden = 0;
		toArray( select.options ).forEach( function( option ) {
			var ok = resolutionAllowed( rules, +option.value, status );
			option.hidden = !ok;
			option.disabled = !ok;
			hidden += ok ? 0 : 1;
		} );
		var current = select.options[select.selectedIndex];
		if( current && current.disabled ) {
			var preferred = [ rules.resolution, rules.reopenResolution, rules.fixedResolution ];
			var pick = null;
			preferred.forEach( function( value ) {
				var option = select.querySelector( 'option[value="' + value + '"]' );
				if( !pick && option && !option.disabled ) {
					pick = option;
				}
			} );
			pick = pick || toArray( select.options ).filter( function( option ) { return !option.disabled; } )[0];
			if( pick ) {
				select.value = pick.value;
			}
		}
		say( select.parentNode, hidden
			? 'Only resolutions that fit ' + ( statusName ? 'status “' + statusName + '”' : 'this status' ) + ' are shown.'
			: '' );
	}

	function clearResolutions( select ) {
		toArray( select.options ).forEach( function( option ) {
			option.hidden = false;
			option.disabled = false;
		} );
	}

	/*
	 * New form rules on the Edit page. Returns { on, off }: on() applies them and keeps them current,
	 * off() puts every field back as the stock form has it (Old form).
	 */
	function editRules( form, rules ) {
		var status = form.querySelector( '#status' );
		var resolution = form.querySelector( '#resolution' );
		var handler = form.querySelector( '#handler_id' );
		var note = form.querySelector( '#bugnote_text' );
		var time = form.querySelector( '#time_tracking' );
		var active = false;
		var original = new Map(); // control -> its stock "required"

		function setRequired( control, required ) {
			if( !original.has( control ) ) {
				original.set( control, control.required );
			}
			control.required = original.get( control ) || required;
		}

		function statusValue() {
			return status ? +status.value : rules.status;
		}

		function update() {
			if( !active ) {
				return;
			}
			var value = statusValue();
			var statusName = status && status.selectedIndex >= 0 ? text( status.options[status.selectedIndex] ) : '';

			// Resolved / closed wait for open child issues to be resolved
			if( status && !rules.canResolve ) {
				var blocked = 0;
				toArray( status.options ).forEach( function( option ) {
					var block = +option.value >= rules.resolvedStatus && +option.value !== rules.status;
					option.disabled = block;
					blocked += block ? 1 : 0;
				} );
				say( status.parentNode, blocked ? 'Resolved and closed need the child issues resolved first.' : '' );
			}

			if( resolution ) {
				filterResolutions( rules, resolution, value, statusName );
			}

			// Custom fields required when the issue becomes resolved / closed
			var closing = rules.status < rules.closedStatus && value >= rules.closedStatus;
			var resolving = rules.status < rules.resolvedStatus && value >= rules.resolvedStatus && value < rules.closedStatus;
			( rules.requiredFields || [] ).forEach( function( field ) {
				var needed = closing && field.closed || resolving && field.resolved;
				var controls = toArray( form.querySelectorAll(
					'[name="custom_field_' + field.id + '"], [name="custom_field_' + field.id + '[]"]' ) );
				controls.forEach( function( control ) {
					if( control.type !== 'checkbox' ) { // required on a checkbox would mean "must be ticked"
						setRequired( control, needed );
					}
				} );
				var row = controls[0] && controls[0].closest( 'tr' );
				if( row ) {
					row.classList.toggle( 'mt-edit-needed', needed );
				}
			} );

			// A note with time spent, when the settings ask for it
			if( rules.noteWithTime && note && time ) {
				var spent = time.value.trim() !== '' && !/^0*[:.]?0*$/.test( time.value.trim() );
				setRequired( note, spent );
				say( time.parentNode, spent ? 'Time spent needs a note.' : '' );
			}

			// Mantis sets "assigned" when someone is assigned to an issue below it
			if( handler ) {
				var assigned = status && status.querySelector( 'option[value="' + rules.assignedStatus + '"]' );
				var auto = rules.autoAssign && rules.handler === 0 && +handler.value !== 0
					&& value === rules.status && value < rules.assignedStatus;
				say( handler.parentNode, auto
					? 'Saving will also set the status to “' + ( assigned ? text( assigned ) : 'assigned' ) + '”.'
					: '' );
			}
		}

		[ status, handler, time ].forEach( function( control ) {
			if( control ) {
				control.addEventListener( 'change', update );
				control.addEventListener( 'input', update );
			}
		} );

		return {
			on: function() {
				active = true;
				update();
			},
			off: function() {
				active = false;
				if( status ) {
					toArray( status.options ).forEach( function( option ) { option.disabled = false; } );
				}
				if( resolution ) {
					clearResolutions( resolution );
				}
				original.forEach( function( required, control ) { control.required = required; } );
				toArray( form.querySelectorAll( '.mt-edit-hint' ) ).forEach( function( node ) { node.hidden = true; } );
				toArray( form.querySelectorAll( '.mt-edit-needed' ) ).forEach( function( row ) {
					row.classList.remove( 'mt-edit-needed' );
				} );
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
		pairs( table ).forEach( function( pair, order ) {
			var key = cellKey( pair.label, pair.field );
			if( READ_ONLY.indexOf( key ) >= 0 ) {
				facts[key] = text( pair.field ); // the cells stay in the stock table (Old form)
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
		var checks = rules ? editRules( form, rules ) : null;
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
		var rules = readRules();
		var newStatus = form.querySelector( 'input[type="hidden"][name="status"]' );
		var resolution = form.querySelector( '#resolution' );
		if( rules && newStatus && resolution ) {
			filterResolutions( rules, resolution, +newStatus.value, '' );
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
