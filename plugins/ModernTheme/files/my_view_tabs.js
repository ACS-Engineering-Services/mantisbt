/*
 * My View: show the issue boxes as tabs with counts, and let the page fill
 * the screen height (tab content and the timeline scroll on their own).
 * Works on the server-rendered markup, so without JavaScript the page keeps
 * its stock layout.
 */
( function() {
	'use strict';

	var STORAGE_KEY = 'mt-myview-tab';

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

		var column = boxes[0].parentNode;
		if( !timeline ) {
			// no timeline: boxes were split over two columns, gather them in one
			column.className = 'col-xs-12';
		}

		var bar = document.createElement( 'div' );
		bar.className = 'mt-tabbar';
		var tablist = document.createElement( 'div' );
		tablist.className = 'mt-tabs';
		tablist.setAttribute( 'role', 'tablist' );
		tablist.setAttribute( 'aria-label', 'My View lists' );
		var viewAll = document.createElement( 'a' );
		viewAll.className = 'btn btn-primary btn-white btn-sm mt-tabs-viewall';
		viewAll.textContent = 'View Issues';
		bar.appendChild( tablist );
		bar.appendChild( viewAll );

		var panels = document.createElement( 'div' );
		panels.className = 'mt-tabpanels';

		var tabs = boxes.map( function( box ) {
			var link = box.querySelector( '.widget-title a' );
			var count = totalFromBadge( box );

			var tab = document.createElement( 'button' );
			tab.type = 'button';
			tab.className = 'mt-tab';
			tab.id = 'mt-tab-' + box.id;
			tab.setAttribute( 'role', 'tab' );
			tab.setAttribute( 'aria-controls', box.id );
			tab.dataset.href = link ? link.getAttribute( 'href' ) : '';
			var label = document.createElement( 'span' );
			label.textContent = link ? link.textContent.trim() : box.id;
			tab.appendChild( label );
			if( count !== null ) {
				var pill = document.createElement( 'span' );
				pill.className = 'mt-tab-count' + ( count === 0 ? ' mt-tab-count-zero' : '' );
				pill.textContent = count;
				tab.appendChild( pill );
			}
			tablist.appendChild( tab );

			// open every box: collapsing makes no sense inside a tab
			box.classList.remove( 'collapsed' );
			var body = box.querySelector( '.widget-body' );
			if( body ) {
				body.style.display = '';
			}
			box.setAttribute( 'role', 'tabpanel' );
			box.setAttribute( 'aria-labelledby', tab.id );
			box.tabIndex = 0;
			if( count === 0 && body ) {
				var empty = document.createElement( 'p' );
				empty.className = 'mt-tab-empty';
				empty.textContent = 'No issues in "' + label.textContent + '" right now.';
				body.appendChild( empty );
				var table = body.querySelector( '.table-responsive' );
				if( table ) {
					table.hidden = true;
				}
			}
			panels.appendChild( box );
			return tab;
		} );

		// drop the spacer divs left between the boxes
		Array.prototype.forEach.call( row.querySelectorAll( '.space-10' ), function( el ) {
			el.parentNode.removeChild( el );
		} );
		column.insertBefore( panels, column.firstChild );
		column.insertBefore( bar, panels );
		column.classList.add( 'mt-myview-tabs-col' );

		function select( index, focus ) {
			tabs.forEach( function( tab, i ) {
				var on = i === index;
				tab.setAttribute( 'aria-selected', on ? 'true' : 'false' );
				tab.tabIndex = on ? 0 : -1;
				boxes[i].hidden = !on;
			} );
			viewAll.href = tabs[index].dataset.href;
			viewAll.hidden = !tabs[index].dataset.href;
			panels.scrollTop = 0;
			if( focus ) {
				tabs[index].focus();
			}
			try {
				localStorage.setItem( STORAGE_KEY, boxes[index].id );
			} catch( e ) { /* storage blocked: just don't remember */ }
		}

		tablist.addEventListener( 'click', function( e ) {
			var tab = e.target.closest( '.mt-tab' );
			if( tab ) {
				select( tabs.indexOf( tab ), false );
			}
		} );
		tablist.addEventListener( 'keydown', function( e ) {
			var current = tabs.indexOf( document.activeElement );
			if( current < 0 ) {
				return;
			}
			var next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 }[e.key];
			if( next === undefined ) {
				return;
			}
			e.preventDefault();
			select( ( next + tabs.length ) % tabs.length, true );
		} );

		var saved = null;
		try {
			saved = localStorage.getItem( STORAGE_KEY );
		} catch( e ) { /* ignore */ }
		var start = boxes.map( function( b ) { return b.id; } ).indexOf( saved );
		select( start < 0 ? 0 : start, false );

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
