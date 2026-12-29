/*
 * Change Status and Assign dialogs for the issue page's New view; view_issue_layout.js opens them.
 *
 * Change Status loads the stock status page's form (bug_change_status_page.php) for the chosen status,
 * so Mantis still decides which fields each status asks for and who may change them. The dialog makes
 * the note required, offers only resolutions that fit the status, and keeps resolved / closed out while
 * child issues are open: the checks bug_update.php runs on save, sent by ModernTheme.php as #mt-edit-rules.
 * Assign sends the stock assign form, with an optional note.
 * Every dialog has a header (title, ✕), the fields, and a footer (Cancel, the button that sends).
 *
 *   MTIssueDialogs.changeStatus( opener, stockStatusForm, preset )  preset: { status, changeType, label }
 *   MTIssueDialogs.assign( opener, stockAssignForm )
 */
( function() {
	'use strict';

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

	function text( node ) {
		return node ? node.textContent.replace( /\s+/g, ' ' ).trim() : '';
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

	function say( cell, message ) {
		var node = cell.querySelector( ':scope > .mt-edit-hint' );
		if( !node ) {
			node = el( 'p', 'mt-edit-hint' );
			node.setAttribute( 'aria-live', 'polite' );
			cell.appendChild( node );
		}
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
			var pick = null;
			[ rules.resolution, rules.reopenResolution, rules.fixedResolution ].forEach( function( value ) {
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
		say( select.parentNode, hidden ? 'Only resolutions that fit status “' + statusName + '” are shown.' : '' );
	}

	// A modal <dialog>: Escape and the backdrop come with showModal; ✕ and Cancel close it too.
	// Focus goes back to the button that opened it.
	var count = 0;
	function shell( title, opener ) {
		var dialog = el( 'dialog', 'mt-dialog' );
		var head = el( 'div', 'mt-dialog__head' );
		var heading = el( 'h2', 'mt-dialog__title', title );
		heading.id = 'mt-dialog-title-' + ( ++count );
		dialog.setAttribute( 'aria-labelledby', heading.id );
		var close = el( 'button', 'mt-dialog__close' );
		close.type = 'button';
		close.setAttribute( 'aria-label', 'Close' );
		close.innerHTML = '<i class="fa fa-times" aria-hidden="true"></i>';
		head.appendChild( heading );
		head.appendChild( close );
		var body = el( 'div', 'mt-dialog__body' );
		// Footer: Cancel and the button that sends the dialog's form (linked by the form="" attribute)
		var foot = el( 'div', 'mt-dialog__foot' );
		var cancel = el( 'button', 'btn btn-white btn-round', 'Cancel' );
		cancel.type = 'button';
		var submit = el( 'button', 'btn btn-primary btn-round mt-dialog__submit', 'Save' );
		submit.type = 'submit';
		submit.disabled = true; // until there is a form to send
		foot.appendChild( cancel );
		foot.appendChild( submit );
		dialog.appendChild( head );
		dialog.appendChild( body );
		dialog.appendChild( foot );
		// Every way out ends here. Escape is handled on "cancel": some Chromium builds never send "close" after it
		function shut() {
			if( !dialog.isConnected ) {
				return;
			}
			if( dialog.open ) {
				dialog.close();
			}
			dialog.remove();
			var menu = opener && opener.closest( 'details:not([open])' ); // Close / Reopen sit in the shut More menu
			var target = menu ? menu.querySelector( 'summary' ) : opener;
			if( target && target.focus ) {
				target.focus();
			}
		}
		close.addEventListener( 'click', shut );
		cancel.addEventListener( 'click', shut );
		dialog.addEventListener( 'cancel', function( event ) {
			event.preventDefault();
			shut();
		} );
		dialog.addEventListener( 'close', shut );
		document.body.appendChild( dialog );
		dialog.showModal();
		return {
			dialog: dialog, body: body, heading: heading, shut: shut, submit: submit,
			// The footer button sends this form; the form's own submit buttons go (the footer has one)
			useForm: function( form, label ) {
				Array.prototype.forEach.call( form.querySelectorAll( 'input[type="submit"], button[type="submit"]' ), function( node ) {
					var holder = node.closest( '.widget-toolbox' ) || node.parentNode;
					node.remove();
					if( holder !== form && !holder.querySelector( 'input, button, select, textarea' ) ) {
						holder.remove();
					}
				} );
				submit.setAttribute( 'form', form.id );
				submit.textContent = label;
				submit.disabled = false;
			}
		};
	}

	function field( labelText, control, required ) {
		var wrap = el( 'div', 'mt-dialog__field' );
		var label = el( 'label', null, labelText );
		label.htmlFor = control.id;
		if( required ) {
			label.appendChild( el( 'span', 'required', ' *' ) );
		}
		wrap.appendChild( label );
		wrap.appendChild( control );
		return wrap;
	}

	function changeStatus( opener, stockForm, preset ) {
		var rules = readRules();
		var stockSelect = stockForm && stockForm.querySelector( 'select[name="new_status"]' );
		var idInput = stockForm && stockForm.querySelector( 'input[name="id"]' );
		var typeInput = stockForm && stockForm.querySelector( 'input[name="change_type"]' );
		var bugId = preset && preset.bugId || ( idInput && idInput.value );
		var changeType = preset && preset.changeType || ( typeInput && typeInput.value ) || 'change_status';

		var ui = shell( 'Change status', opener );
		var select = stockSelect ? stockSelect.cloneNode( true ) : el( 'select' );
		select.id = 'mt-dialog-status';
		select.removeAttribute( 'name' ); // the loaded form sends the status
		select.className = '';
		if( preset ) {
			if( !select.querySelector( 'option[value="' + preset.status + '"]' ) ) {
				select.appendChild( new Option( preset.label, preset.status ) );
			}
			select.value = String( preset.status );
		}
		var pick = field( 'New status', select );
		ui.body.appendChild( pick );

		// Resolved / closed wait for open child issues to be resolved
		if( rules && !rules.canResolve ) {
			var blocked = 0;
			toArray( select.options ).forEach( function( option ) {
				var block = +option.value >= rules.resolvedStatus && +option.value !== rules.status;
				option.disabled = block;
				blocked += block ? 1 : 0;
			} );
			if( select.selectedOptions[0] && select.selectedOptions[0].disabled ) {
				var first = toArray( select.options ).filter( function( option ) { return !option.disabled; } )[0];
				if( first ) {
					select.value = first.value;
				}
			}
			say( pick, blocked ? 'Resolved and closed need the child issues resolved first.' : '' );
		}

		var slot = el( 'div', 'mt-dialog__form' );
		ui.body.appendChild( slot );

		function url() {
			return 'bug_change_status_page.php?' + new URLSearchParams( {
				id: bugId, new_status: select.value, change_type: changeType
			} ).toString();
		}

		var loading = 0;
		function load() {
			var ticket = ++loading;
			var address = url();
			slot.setAttribute( 'aria-busy', 'true' );
			ui.submit.disabled = true;
			if( !slot.firstChild ) { // first load; later the old fields stay (faded) until the new ones arrive
				slot.appendChild( el( 'p', 'mt-dialog__loading', 'Loading…' ) );
			}
			fetch( address, { credentials: 'same-origin', cache: 'no-store' } )
				.then( function( response ) { return response.ok ? response.text() : Promise.reject(); } )
				.then( function( html ) {
					if( ticket !== loading ) {
						return; // a newer status was picked meanwhile
					}
					var page = new DOMParser().parseFromString( html, 'text/html' );
					var form = page.getElementById( 'bug-change-status-form' );
					if( !form ) {
						return Promise.reject(); // an error page
					}
					slot.replaceChildren( fit( document.importNode( form, true ) ) );
					slot.removeAttribute( 'aria-busy' );
				} )
				.catch( function() {
					if( ticket === loading ) {
						location.href = address; // the stock page, which shows Mantis's own message
					}
				} );
		}

		function fit( form ) {
			toArray( form.querySelectorAll( 'script' ) ).forEach( function( node ) { node.remove(); } );
			// Ids that the issue page also uses (the note box): prefixed, labels follow
			toArray( form.querySelectorAll( '[id]' ) ).forEach( function( node ) {
				var id = node.id;
				node.id = 'mt-dialog-' + id;
				toArray( form.querySelectorAll( 'label[for="' + id + '"]' ) ).forEach( function( label ) {
					label.htmlFor = node.id;
				} );
			} );
			form.id = 'mt-dialog-status-form';
			var title = form.querySelector( '.widget-title' );
			if( text( title ) ) {
				ui.heading.textContent = text( title ); // "Resolve Issue", "Close Issue", ...
			}

			var statusName = text( select.selectedOptions[0] );
			var resolution = form.querySelector( '#mt-dialog-resolution' );
			if( rules && resolution ) {
				filterResolutions( rules, resolution, +select.value, statusName );
			}

			// The note says why the status changed
			var note = form.querySelector( '#mt-dialog-bugnote_text' );
			if( note ) {
				note.required = true;
				note.placeholder = 'Why are you changing the status?';
				var row = note.closest( 'tr' );
				var label = row && row.querySelector( 'th, td.category' );
				if( label && !label.querySelector( '.required' ) ) {
					label.appendChild( el( 'span', 'required', ' *' ) );
				}
			}

			var stockSubmit = form.querySelector( 'input[type="submit"]' );
			ui.useForm( form, stockSubmit && stockSubmit.value || 'Change status' ); // "Resolve Issue", ...
			return form;
		}

		select.addEventListener( 'change', load );
		select.focus();
		load();
	}

	function assign( opener, stockForm ) {
		var rules = readRules();
		var ui = shell( 'Assign issue', opener );
		var form = stockForm.cloneNode( true );
		var select = form.querySelector( 'select[name="handler_id"]' );
		// Keep the hidden inputs (token, issue id, update type); lay out the rest again
		toArray( form.childNodes ).forEach( function( node ) {
			if( !( node.tagName === 'INPUT' && node.type === 'hidden' ) ) {
				node.remove();
			}
		} );
		form.className = 'mt-dialog__form';
		form.id = 'mt-dialog-assign-form';
		select.id = 'mt-dialog-handler';
		select.className = '';
		var who = field( 'Assign to', select );
		form.appendChild( who );

		var note = el( 'textarea' );
		note.id = 'mt-dialog-assign-note';
		note.name = 'bugnote_text';
		note.rows = 3;
		note.placeholder = 'Add a note for the new assignee (optional)';
		form.appendChild( field( 'Note', note ) );

		ui.useForm( form, 'Assign' );

		// Mantis sets "assigned" when someone is assigned to an issue below it
		function update() {
			var auto = rules && rules.autoAssign && rules.handler === 0 && +select.value !== 0
				&& rules.status < rules.assignedStatus;
			say( who, auto ? 'Assigning will also set the status to “assigned”.' : '' );
		}
		select.addEventListener( 'change', update );
		update();

		ui.body.appendChild( form );
		select.focus();
	}

	window.MTIssueDialogs = { changeStatus: changeStatus, assign: assign };
} )();
