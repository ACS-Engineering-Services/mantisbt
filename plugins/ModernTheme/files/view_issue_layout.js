/*
 * View Issue: the stock page in two tabs. "Old view" is the stock page. "New view" is an issue
 * header (id, status, title, project, chips, Edit / Change Status / Assign / More, prev / next)
 * over five tabs: Overview (issue details and description, activity feed with the add note
 * form, and a sidebar with tags, relationships, watchers and latest updates), Activity,
 * History, Attachments and Related Issues.
 *
 * Every button, form and link is the stock one, moved: each part moves into the open tab and
 * back to its marker for Old view, so tokens, ids, plugin rows and scripts keep working.
 * Copies are only made of display text: header labels, feed author lines, history entries.
 * Change Status and Assign stay in the stock table; their New view buttons open dialogs (issue_dialogs.js).
 */
( function() {
	'use strict';

	var TEXT_FIELDS = [ 'bug-description', 'bug-steps-to-reproduce', 'bug-additional-information' ];
	var FILTERS = [
		{ kind: '', label: 'All' },
		{ kind: 'comment', label: 'Comments' },
		{ kind: 'change', label: 'Changes' },
		{ kind: 'note', label: 'Notes' } // private notes
	];

	function el( tag, className, text ) {
		var node = document.createElement( tag );
		node.className = className || '';
		if( text ) {
			node.textContent = text;
		}
		return node;
	}

	function icon( name ) {
		var node = el( 'i', 'fa fa-' + name );
		node.setAttribute( 'aria-hidden', 'true' );
		return node;
	}

	function text( node ) {
		return node ? node.textContent.replace( /\s+/g, ' ' ).trim() : '';
	}

	function fieldsTable( className ) {
		var table = el( 'table', className );
		table.appendChild( document.createElement( 'tbody' ) );
		return table;
	}

	function avatar( name ) {
		var node = el( 'span', 'mt-avatar', ( name || '?' ).charAt( 0 ).toUpperCase() );
		node.setAttribute( 'aria-hidden', 'true' );
		return node;
	}

	function button( label, iconName, className ) {
		var node = el( 'button', 'mt-btn ' + ( className || '' ) );
		node.type = 'button';
		if( iconName ) {
			node.appendChild( icon( iconName ) );
		}
		node.appendChild( document.createTextNode( label ) );
		return node;
	}

	// A dropdown: <details> opens and closes itself; outside clicks and Escape close it (below)
	function menu( label, className, iconName ) {
		var details = el( 'details', 'mt-menu ' + ( className || '' ) );
		var summary = el( 'summary', 'mt-btn' );
		if( iconName ) {
			summary.appendChild( icon( iconName ) );
		}
		if( label ) {
			summary.appendChild( document.createTextNode( label ) );
			summary.appendChild( icon( 'angle-down' ) );
		} else {
			summary.setAttribute( 'aria-label', 'More actions' );
		}
		details.appendChild( summary );
		var panel = el( 'div', 'mt-menu__panel' );
		details.appendChild( panel );
		return { element: details, panel: panel };
	}
	document.addEventListener( 'click', function( e ) {
		Array.prototype.forEach.call( document.querySelectorAll( 'details.mt-menu[open]' ), function( open ) {
			if( !open.contains( e.target ) ) {
				open.removeAttribute( 'open' );
			}
		} );
	} );
	document.addEventListener( 'keydown', function( e ) {
		var open = e.key === 'Escape' && e.target.closest && e.target.closest( 'details.mt-menu[open]' );
		if( open ) {
			open.removeAttribute( 'open' );
			open.querySelector( 'summary' ).focus();
		}
	} );

	// "2026-12-15 05:50" and other ISO-like dates; NaN for formats it cannot read
	function time( value ) {
		return Date.parse( value.replace( ' ', 'T' ) );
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
		function used( home ) {
			return moves.some( function( move ) { return move.home === home; } );
		}
		function cellText( selector ) {
			return text( table.querySelector( 'td.' + selector ) );
		}

		// ---------- Header: display copies of id, status, title, project, category, chips ----------
		var idText = cellText( 'bug-id' );
		var summary = cellText( 'bug-summary' );
		if( idText && summary.indexOf( idText + ': ' ) === 0 ) {
			summary = summary.slice( idText.length + 2 );
		}

		var head = el( 'div', 'mt-ih' );
		var badge = el( 'div', 'mt-ih__icon' );
		badge.appendChild( icon( 'bug' ) );
		head.appendChild( badge );

		var headMain = el( 'div', 'mt-ih__main' );
		var top = el( 'div', 'mt-ih__top' );
		if( idText ) {
			top.appendChild( el( 'span', 'mt-issue-id', '#' + idText ) );
		}
		var statusCell = table.querySelector( 'td.bug-status' );
		if( text( statusCell ) ) {
			var statusPill = el( 'span', 'mt-pill mt-pill--status' );
			statusPill.innerHTML = statusCell.innerHTML; // stock markup: escaped label, status colour icon
			top.appendChild( statusPill );
		}
		headMain.appendChild( top );
		headMain.appendChild( el( 'h1', 'mt-issue-title', summary || document.title ) );

		var meta = el( 'div', 'mt-ih__meta' );
		[ [ 'bug-project', 'folder-o' ], [ 'bug-category', 'shield' ] ].forEach( function( item ) {
			var value = cellText( item[0] );
			if( value ) {
				var span = el( 'span' );
				span.appendChild( icon( item[1] ) );
				span.appendChild( document.createTextNode( value ) );
				meta.appendChild( span );
			}
		} );
		headMain.appendChild( meta );

		var chips = el( 'div', 'mt-ih__chips' );
		[ [ 'bug-priority', 'bolt', 'mt-pill--priority' ], [ 'bug-severity', 'plus', 'mt-pill--severity' ],
			[ 'bug-reporter', 'user', 'mt-pill--reporter' ] ].forEach( function( item ) {
			var value = cellText( item[0] );
			if( value ) {
				var chip = el( 'span', 'mt-pill ' + item[2] );
				chip.appendChild( icon( item[1] ) );
				chip.appendChild( document.createTextNode( value ) );
				chips.appendChild( chip );
			}
		} );
		headMain.appendChild( chips );
		head.appendChild( headMain );

		// ---------- Header actions: the stock forms and links, moved ----------
		var actions = el( 'div', 'mt-ih__actions noprint' );
		var editSlot = el( 'div', 'mt-ih__edit' );
		var more = menu( 'More', 'mt-menu--list' );
		var dialogs = window.MTIssueDialogs;
		var nav = el( 'div', 'mt-ih__nav' );

		var toolbox = box.querySelector( '.widget-toolbox' );
		if( toolbox ) {
			// Right group: previous / next in the filtered list. Left: reminder, wiki, plugin links, jumps
			Array.prototype.forEach.call( toolbox.querySelectorAll( '.pull-right a' ), function( link ) {
				link.setAttribute( 'aria-label', text( link ) === '<<' ? 'Previous issue' : 'Next issue' );
				link.dataset.mtNav = text( link ) === '<<' ? 'prev' : 'next';
				track( link, nav );
			} );
			Array.prototype.forEach.call( toolbox.querySelectorAll( 'a' ), function( link ) {
				if( !link.dataset.mtNav ) {
					track( link, more.panel );
				}
			} );
		}

		var buttonsCell = table.querySelector( 'tfoot td' );
		// Forms whose action gets a mark per view: Edit opens the Edit page's Old form from the Old view (#old)
		var markedForms = [];
		// The stock Change Status and Assign forms stay in the stock table (Old view); in the New view
		// their buttons open dialogs (issue_dialogs.js) that send the same forms
		var stockStatus = null, stockAssign = null;
		if( buttonsCell ) {
			Array.prototype.slice.call( buttonsCell.querySelectorAll( 'form' ) ).forEach( function( form ) {
				var unit = form.closest( '.pull-left' );
				unit = unit && buttonsCell.contains( unit ) ? unit : form;
				var action = form.getAttribute( 'action' ) || '';
				var hasSelect = !!form.querySelector( 'select' );
				var isStatus = action.indexOf( 'bug_change_status_page.php' ) === 0;
				if( action.indexOf( 'bug_update_page.php' ) === 0 ) {
					markedForms.push( { form: form, action: action, mark: { old: '#old' } } );
					track( unit, editSlot );
				} else if( dialogs && action.indexOf( 'bug_update.php' ) === 0 && hasSelect && !stockAssign ) {
					stockAssign = form;
				} else if( dialogs && isStatus && hasSelect && !stockStatus ) {
					stockStatus = form;
				} else {
					if( dialogs && isStatus ) { // Close / Reopen: the status dialog with that status picked
						form.addEventListener( 'submit', function( event ) {
							if( !newView.contains( form ) ) {
								return; // Old view: the stock status page
							}
							event.preventDefault();
							var submit = form.querySelector( 'input[type="submit"], button' );
							dialogs.changeStatus( submit, stockStatus, {
								bugId: form.querySelector( 'input[name="id"]' ).value,
								status: form.querySelector( 'input[name="new_status"]' ).value,
								changeType: ( form.querySelector( 'input[name="change_type"]' ) || {} ).value,
								label: submit ? submit.value || text( submit ) : ''
							} );
						} );
					}
					track( unit, more.panel ); // Monitor, Stick, Clone, Close / Reopen, Move, Delete, plugins
				}
			} );
			// Plugin buttons that are plain links
			Array.prototype.slice.call( buttonsCell.querySelectorAll( 'a' ) ).forEach( function( link ) {
				track( link, more.panel );
			} );
		}
		actions.appendChild( editSlot );
		if( stockStatus ) {
			var statusButton = button( 'Change Status', 'exchange' );
			statusButton.addEventListener( 'click', function() { dialogs.changeStatus( statusButton, stockStatus ); } );
			actions.appendChild( statusButton );
		}
		if( stockAssign ) {
			var assignButton = button( 'Assign', 'user-plus' );
			assignButton.addEventListener( 'click', function() { dialogs.assign( assignButton, stockAssign ); } );
			actions.appendChild( assignButton );
		}
		if( used( more.panel ) ) {
			actions.appendChild( more.element );
		}
		if( used( nav ) ) {
			actions.appendChild( nav );
		}
		head.appendChild( actions );

		// ---------- Fields: details pairs, texts, tags, attached files ----------
		var details = fieldsTable( 'mt-issue-details' );
		var texts = fieldsTable( 'mt-issue-fields mt-issue-text' );
		var tags = fieldsTable( 'mt-issue-fields mt-issue-tags' );
		var files = fieldsTable( 'mt-issue-fields mt-issue-files' );
		var fileCount = 0;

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
			var isText = TEXT_FIELDS.some( function( name ) { return value && value.classList.contains( name ); } );
			if( isText ) {
				track( tr, texts.tBodies[0] );
			} else if( value && value.classList.contains( 'bug-summary' ) ) {
				// shown as the header title
			} else if( value && ( value.classList.contains( 'bug-tags' ) || ( value.classList.contains( 'bug-attach-tags' ) && value.querySelector( 'form' ) ) ) ) {
				track( tr, tags.tBodies[0] );
			} else if( value && value.classList.contains( 'bug-attach-tags' ) ) {
				// core gives Attached Files the attach-tags class too; it has no form
				fileCount = value.querySelectorAll( ':scope > .well' ).length;
				track( tr, files.tBodies[0] );
			} else {
				// everything else is label/value pairs: core fields, custom fields, plugin rows
				Array.prototype.slice.call( tr.cells ).forEach( function( cell ) {
					if( cell.tagName === 'TH' ) {
						pair( cell, cell.nextElementSibling );
					}
				} );
			}
		} );

		var detailsBody = el( 'div', 'mt-ov-details' );
		detailsBody.appendChild( details );
		if( used( texts.tBodies[0] ) ) {
			detailsBody.appendChild( texts );
		}
		var detailsCard = C.cardContent( { title: text( box.querySelector( '.widget-title' ) ) || 'Issue Details', body: detailsBody } );
		detailsCard.classList.add( 'mt-card--details' );

		// ---------- Activity feed: the add note form, notes (moved) and history changes (copied) ----------
		var feed = el( 'div', 'mt-feed' );
		var list = el( 'ol', 'mt-feed__list' );
		var feedItems = [];

		var addForm = document.getElementById( 'bugnoteadd' );
		if( addForm ) {
			var composer = el( 'div', 'mt-composer' );
			composer.appendChild( avatar( text( document.querySelector( '.user-info' ) ) ) );
			var formSlot = el( 'div', 'mt-composer__form' );
			composer.appendChild( formSlot );
			track( addForm, formSlot );
			var textarea = addForm.querySelector( 'textarea' );
			if( textarea && !textarea.placeholder ) {
				textarea.dataset.mtPlaceholder = '1'; // ours: removed again for Old view (below)
			}
			addForm.addEventListener( 'focusin', function() { composer.classList.add( 'is-open' ); } );
			var dropzone = addForm.querySelector( '.dropzone' );
			if( dropzone ) {
				var attach = button( '', 'paperclip', 'mt-btn--icon mt-composer__attach' );
				attach.setAttribute( 'aria-label', 'Attach files' );
				attach.addEventListener( 'click', function() {
					composer.classList.add( 'is-open' );
					dropzone.click();
				} );
				composer.appendChild( attach );
			}
			feed.appendChild( composer );
		}

		function feedItem( kind, who, date, when ) {
			var item = el( 'li', 'mt-feed__item' );
			item.dataset.kind = kind;
			item.appendChild( who ? avatar( text( who ) ) : el( 'span', 'mt-avatar mt-avatar--dot' ) );
			var body = el( 'div', 'mt-feed__body' );
			var line = el( 'div', 'mt-feed__head' );
			if( who ) {
				var name = who.cloneNode( true );
				name.removeAttribute( 'id' );
				name.classList.add( 'mt-feed__who' );
				line.appendChild( name );
			}
			body.appendChild( line );
			var dateLine = el( 'div', 'mt-feed__date', date );
			body.appendChild( dateLine );
			item.appendChild( body );
			feedItems.push( { node: item, time: time( date ), order: feedItems.length } );
			return { item: item, line: line, body: body, dateLine: dateLine };
		}

		var bugnotes = document.getElementById( 'bugnotes' );
		var noteIds = {};
		var noteCount = 0;
		if( bugnotes ) {
			Array.prototype.forEach.call( bugnotes.querySelectorAll( 'tr.bugnote' ), function( tr ) {
				var metaCell = tr.querySelector( 'td.category' );
				var noteCell = tr.querySelector( 'td.bugnote-note' );
				if( !metaCell || !noteCell ) {
					return;
				}
				noteCount++;
				noteIds[tr.id] = true;
				var isPrivate = noteCell.classList.contains( 'bugnote-private' );
				var who = metaCell.querySelector( 'a[href*="view_user_page"]' ) || metaCell.querySelector( 'p' );
				var parts = feedItem( isPrivate ? 'note' : 'comment', who, text( metaCell.querySelector( 'p.small' ) ) );
				parts.item.dataset.note = tr.id;
				var role = metaCell.querySelector( '.label' );
				if( role ) {
					parts.line.appendChild( el( 'span', 'mt-pill mt-pill--role', text( role ) ) );
				}
				if( isPrivate ) {
					parts.line.appendChild( el( 'span', 'mt-pill mt-pill--private', 'Private' ) );
				}
				var link = metaCell.querySelector( 'a[rel="bookmark"]' );
				if( link ) {
					parts.dateLine.appendChild( document.createTextNode( ' · ' ) );
					parts.dateLine.appendChild( link.cloneNode( true ) );
				}
				// The note's own Edit / Delete / Make Private forms, in a "..." menu
				var noteButtons = metaCell.querySelector( '.btn-group' );
				if( noteButtons && noteButtons.querySelector( 'form, a' ) ) {
					var noteMenu = menu( '', 'mt-menu--list mt-menu--note', 'ellipsis-h' );
					track( noteButtons, noteMenu.panel );
					parts.line.appendChild( noteMenu.element );
				}
				var noteText = el( 'div', 'mt-feed__text' + ( isPrivate ? ' mt-feed__text--private' : '' ) );
				Array.prototype.slice.call( noteCell.childNodes ).forEach( function( node ) { track( node, noteText ); } );
				parts.body.appendChild( noteText );
			} );
			// Plugin rows in the notes table, when there are notes: kept below the feed
			var extra = fieldsTable( 'mt-feed__extra' );
			if( noteCount ) {
				Array.prototype.forEach.call( bugnotes.querySelectorAll( 'tbody > tr:not(.bugnote):not(.spacer)' ), function( tr ) {
					if( text( tr ) ) {
						track( tr, extra.tBodies[0] );
					}
				} );
			}
		}

		// History entries, as copies; "Note Added: 0001308" is skipped, the note itself is in the feed
		var history = document.getElementById( 'history' );
		var changes = [];
		if( history ) {
			Array.prototype.forEach.call( history.querySelectorAll( 'tbody > tr' ), function( tr ) {
				if( tr.cells.length < 4 ) {
					return;
				}
				var field = text( tr.cells[2] );
				var number = field.match( /\b0*(\d+)\b/ );
				if( number && noteIds['c' + number[1]] ) {
					return;
				}
				var who = tr.cells[1].querySelector( 'a' ) || el( 'span', '', text( tr.cells[1] ) );
				changes.push( { date: text( tr.cells[0] ), who: who, field: field, change: text( tr.cells[3] ) } );
			} );
		}
		function changeText( entry, into ) {
			into.appendChild( el( 'span', 'mt-feed__field', entry.field ) );
			if( entry.change ) {
				into.appendChild( el( 'span', 'mt-feed__change', entry.change ) );
			}
		}
		changes.forEach( function( entry ) {
			var parts = feedItem( 'change', entry.who, entry.date );
			changeText( entry, parts.line );
		} );

		// Newest first; entries with dates this cannot read keep their stock order at the end
		feedItems.sort( function( a, b ) {
			var ta = isNaN( a.time ) ? -Infinity : a.time;
			var tb = isNaN( b.time ) ? -Infinity : b.time;
			return tb - ta || a.order - b.order;
		} );
		feedItems.forEach( function( entry ) { list.appendChild( entry.node ); } );
		feed.appendChild( list );
		if( !feedItems.length ) {
			var noNotes = bugnotes && bugnotes.querySelector( 'tbody td' );
			feed.appendChild( el( 'p', 'mt-empty', text( noNotes ) || 'No activity yet.' ) );
		}
		if( bugnotes && used( extra.tBodies[0] ) ) {
			feed.appendChild( extra );
		}

		var filterBar = el( 'div', 'mt-filter' );
		filterBar.setAttribute( 'role', 'group' );
		filterBar.setAttribute( 'aria-label', 'Show' );
		FILTERS.forEach( function( filter, i ) {
			var chip = el( 'button', 'mt-filter__chip', filter.label );
			chip.type = 'button';
			chip.setAttribute( 'aria-pressed', i === 0 ? 'true' : 'false' );
			chip.addEventListener( 'click', function() {
				Array.prototype.forEach.call( filterBar.children, function( other ) {
					other.setAttribute( 'aria-pressed', other === chip ? 'true' : 'false' );
				} );
				list.dataset.filter = filter.kind;
			} );
			filterBar.appendChild( chip );
		} );
		var feedCard = C.cardContent( { title: 'Activity Feed', actions: [ filterBar ], body: feed } );
		feedCard.classList.add( 'mt-card--feed' );

		// ---------- Sidebar: tags, relationships, people watching, latest updates ----------
		var side = el( 'div', 'mt-ov-side' );
		if( used( tags.tBodies[0] ) ) {
			var tagsBody = el( 'div', 'mt-side-body' );
			tagsBody.appendChild( tags );
			var tagsCard = C.cardContent( { title: text( table.querySelector( 'th.bug-tags' ) ) || 'Tags', body: tagsBody } );
			tagsCard.classList.add( 'mt-card--tags' );
			if( table.querySelector( 'td.bug-attach-tags form' ) ) {
				var addTag = button( 'Add Tag', 'plus', 'mt-btn--ghost' );
				addTag.addEventListener( 'click', function() {
					tagsCard.classList.toggle( 'is-adding' );
					var input = tagsCard.querySelector( 'input[type="text"]' );
					if( input && tagsCard.classList.contains( 'is-adding' ) ) {
						input.focus();
					}
				} );
				tagsBody.appendChild( addTag );
			}
			side.appendChild( tagsCard );
		}

		var relSlot = el( 'div', 'mt-rel-slot' );
		side.appendChild( relSlot );
		var relCount = 0;

		var monitors = document.getElementById( 'monitors' );
		if( monitors && monitors.querySelector( 'td' ) ) {
			var cell = monitors.querySelector( 'td' );
			var peopleBody = el( 'div', 'mt-side-body' );
			var people = el( 'ul', 'mt-people' );
			Array.prototype.slice.call( cell.querySelectorAll( 'a[href*="view_user_page"]' ) ).forEach( function( user ) {
				var li = el( 'li', 'mt-person' );
				li.appendChild( avatar( text( user ) ) );
				var nameSlot = el( 'span', 'mt-person__name' );
				li.appendChild( nameSlot );
				people.appendChild( li );
				var remove = user.nextElementSibling;
				track( user, nameSlot );
				if( remove && remove.matches( 'a.btn' ) ) {
					remove.setAttribute( 'aria-label', 'Remove ' + text( user ) );
					track( remove, li );
				}
			} );
			if( people.children.length ) {
				peopleBody.appendChild( people );
			} else {
				var none = Array.prototype.filter.call( cell.childNodes, function( node ) { return node.nodeType === 3; } )
					.map( function( node ) { return node.textContent; } ).join( '' ).trim();
				peopleBody.appendChild( el( 'p', 'mt-empty', none ) );
			}
			var watchForm = cell.querySelector( 'form' );
			var peopleCard = C.cardContent( { title: 'People Watching', body: peopleBody } );
			peopleCard.classList.add( 'mt-card--people' );
			if( watchForm ) {
				var formSlotW = el( 'div', 'mt-people__form' );
				track( watchForm, formSlotW );
				peopleBody.appendChild( formSlotW );
				var addWatcher = button( 'Add Watcher', 'plus', 'mt-btn--ghost' );
				addWatcher.addEventListener( 'click', function() {
					peopleCard.classList.toggle( 'is-adding' );
					var input = watchForm.querySelector( 'input[type="text"]' );
					if( input && peopleCard.classList.contains( 'is-adding' ) ) {
						input.focus();
					}
				} );
				peopleBody.appendChild( addWatcher );
			}
			side.appendChild( peopleCard );
		}

		var latestCard = null;
		if( changes.length ) {
			var latest = el( 'ul', 'mt-latest' );
			changes.slice().sort( function( a, b ) {
				return ( time( b.date ) || 0 ) - ( time( a.date ) || 0 );
			} ).slice( 0, 3 ).forEach( function( entry ) {
				var li = el( 'li', 'mt-latest__item' );
				var line = el( 'div', 'mt-latest__text' );
				changeText( entry, line );
				li.appendChild( line );
				li.appendChild( el( 'div', 'mt-feed__date', entry.date ) );
				latest.appendChild( li );
			} );
			var latestBody = el( 'div', 'mt-side-body' );
			latestBody.appendChild( latest );
			var viewAll = button( 'View all activity', '', 'mt-btn--link' );
			viewAll.appendChild( icon( 'arrow-right' ) );
			latestBody.appendChild( viewAll );
			latestCard = C.cardContent( { title: 'Latest Updates', body: latestBody } );
			latestCard.classList.add( 'mt-card--latest' );
		}

		// ---------- The other stock boxes ----------
		var main = el( 'div', 'mt-ov-main' );
		main.appendChild( detailsCard );
		main.appendChild( feedCard );
		var historyPanel = el( 'div', 'mt-tab-stack' );
		historyPanel.id = 'mt-issue-tab-history';
		var boxCol = box.closest( '.row > *' );
		Array.prototype.slice.call( row.children ).forEach( function( col ) {
			if( col === boxCol || col.querySelector( '#bugnotes, #bugnoteadd, #monitors' ) ) {
				return; // its parts moved one by one above
			}
			if( col.querySelector( '#history' ) ) {
				track( col, historyPanel );
			} else if( col.querySelector( '#relationships' ) ) {
				relCount = col.querySelectorAll( '#relationships table a[href*="view.php?id="]' ).length;
				track( col, relSlot );
			} else {
				track( col, main ); // sponsorship, time tracking, plugin boxes
			}
		} );
		if( latestCard ) {
			side.appendChild( latestCard );
		}

		var overview = el( 'div', 'mt-ov' );
		overview.id = 'mt-issue-tab-overview';
		overview.appendChild( main );
		overview.appendChild( side );

		var activityPanel = el( 'div', 'mt-tab-stack' );
		activityPanel.id = 'mt-issue-tab-activity';
		var filesPanel = el( 'div', 'mt-tab-stack' );
		filesPanel.id = 'mt-issue-tab-files';
		if( used( files.tBodies[0] ) ) {
			filesPanel.appendChild( C.cardContent( { title: 'Attachments', body: files } ) );
		} else {
			filesPanel.appendChild( C.cardContent( { title: 'Attachments', body: el( 'p', 'mt-empty', 'No files attached.' ) } ) );
		}
		var relatedPanel = el( 'div', 'mt-tab-stack' );
		relatedPanel.id = 'mt-issue-tab-related';

		// Cards that Overview shares with a tab: they move to the tab while it is open
		var shared = [ { node: feedCard, panel: activityPanel }, { node: relSlot, panel: relatedPanel } ];
		shared.forEach( function( item ) {
			item.mark = document.createComment( 'mt-shared' );
			item.node.parentNode.insertBefore( item.mark, item.node );
		} );

		var sectionTabs = [
			{ label: 'Overview', panel: overview },
			{ label: 'Activity', count: noteCount, panel: activityPanel },
			{ label: 'History', panel: historyPanel },
			{ label: 'Attachments', count: fileCount, panel: filesPanel },
			{ label: 'Related Issues', count: relCount, panel: relatedPanel }
		].filter( function( item ) {
			if( item.panel === historyPanel ) {
				return used( historyPanel );
			}
			if( item.panel === relatedPanel ) {
				return used( relSlot );
			}
			return true;
		} );
		var sections = C.tabContent( {
			label: 'Issue sections',
			tabs: sectionTabs,
			onSelect: function( index ) {
				var panel = sectionTabs[index].panel;
				shared.forEach( function( item ) {
					if( item.panel === panel ) {
						panel.appendChild( item.node );
					} else {
						item.mark.parentNode.insertBefore( item.node, item.mark );
					}
				} );
			}
		} );
		sections.element.classList.add( 'mt-issue-sections' );
		if( latestCard ) {
			latestCard.querySelector( '.mt-btn--link' ).addEventListener( 'click', function() {
				var index = sectionTabs.map( function( item ) { return item.panel; } ).indexOf( historyPanel );
				sections.select( index >= 0 ? index : 1, true );
			} );
		}

		var headCard = C.cardContent( { body: head } );
		headCard.classList.add( 'mt-card--head' );
		var newView = el( 'div' );
		newView.id = 'mt-issue-new';
		newView.appendChild( headCard );
		newView.appendChild( sections.element );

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
				if( textarea && textarea.dataset.mtPlaceholder ) {
					textarea.placeholder = index === 0 ? 'Write a comment...' : '';
				}
				markedForms.forEach( function( entry ) {
					entry.form.setAttribute( 'action', entry.action + ( entry.mark[ index === 0 ? 'new' : 'old' ] || '' ) );
				} );
			}
		} );
		parent.insertBefore( tabs.element, next );
		tabs.select( 0 );
		sections.select( 0 );

		// Links to a note (#c12), the notes (#bugnotes, #addbugnote), #attachments or #history:
		// open the tab that holds it, then scroll. On load the browser scrolled before the parts moved
		function showHash() {
			var id = location.hash.slice( 1 );
			if( !id || !newView.parentNode || newView.hidden ) {
				return;
			}
			var target = newView.querySelector( '[data-note="' + id.replace( /[^\w-]/g, '' ) + '"]' );
			if( !target ) {
				target = { bugnotes: feedCard, addbugnote: feedCard, attachments: filesPanel }[id] || document.getElementById( id );
			}
			if( !target || !newView.contains( target ) ) {
				return;
			}
			sectionTabs.forEach( function( item, i ) {
				if( item.panel.contains( target ) ) {
					sections.select( i );
				}
			} );
			target.scrollIntoView();
		}
		showHash();
		window.addEventListener( 'hashchange', showHash );
	}

	if( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
