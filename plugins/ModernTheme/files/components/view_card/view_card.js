/*
 * View card: a card whose header select picks what the body shows, such as one table of several.
 * Uses MTComponents.cardContent.
 * Styles: view_card.css (same folder). Both load on every page via ModernTheme.php.
 *
 * Usage:
 *   var card = MTComponents.viewCard( {
 *       id: 'my-card',
 *       selectId: 'my-card-by',
 *       label: 'View by',                         // text beside the select
 *       groups: [ { label: 'People',              // optional: without it, no optgroup
 *           options: [ { value: 'dev', label: 'By developer' } ] } ],
 *       show: function( value ) { return { title: 'By developer', node: someNode }; }
 *   } );
 *   container.appendChild( card );
 *
 * The first option opens first. show() runs once per value, when first chosen, and the result
 * is reused. The select sits in the header, so it keeps focus when the body changes.
 */
( function() {
	'use strict';

	function viewCard( options ) {
		var select = document.createElement( 'select' );
		select.id = options.selectId;
		select.className = 'form-control';
		options.groups.forEach( function( group ) {
			var parent = select;
			if( group.label ) {
				parent = document.createElement( 'optgroup' );
				parent.label = group.label;
				select.appendChild( parent );
			}
			group.options.forEach( function( option ) {
				parent.appendChild( new Option( option.label, option.value ) );
			} );
		} );
		var label = document.createElement( 'label' );
		label.className = 'mt-view-by';
		label.textContent = options.label;
		label.appendChild( select );

		var card = window.MTComponents.cardContent( { actions: [ label ] } );
		card.id = options.id;
		card.classList.add( 'mt-view-card' );
		var built = {}; // a data table's document listeners are never removed: build each view once

		function show() {
			var view = built[select.value] || ( built[select.value] = options.show( select.value ) );
			card.querySelector( '.mt-card-content__title' ).textContent = view.title;
			var body = card.querySelector( '.mt-card-content__body' );
			body.textContent = '';
			body.appendChild( view.node );
		}

		select.addEventListener( 'change', show );
		show();
		return card;
	}

	window.MTComponents = window.MTComponents || {};
	window.MTComponents.viewCard = viewCard;
} )();
