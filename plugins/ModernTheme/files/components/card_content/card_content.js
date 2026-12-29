/*
 * Card content: a surface card with an optional header (title on the left, actions on the right)
 * and a body that holds any content, such as a table.
 * Styles: card_content.css (same folder). Both load on every page via ModernTheme.php.
 *
 * Usage:
 *   var card = MTComponents.cardContent( {
 *       title: 'Unassigned',                  // optional
 *       actions: [ someButtonOrLink ],        // optional: nodes shown top right
 *       body: someNode                        // optional: moved into the card body
 *   } );
 *   container.appendChild( card );
 *
 * With neither title nor actions the card has no header. The card is a flex column:
 * give it a height and the body scrolls on its own.
 */
( function() {
	'use strict';

	function cardContent( options ) {
		var card = document.createElement( 'section' );
		card.className = 'mt-card-content';
		var actions = options.actions || [];
		if( options.title || actions.length ) {
			var header = document.createElement( 'div' );
			header.className = 'mt-card-content__header';
			var title = document.createElement( 'h2' );
			title.className = 'mt-card-content__title';
			title.textContent = options.title || '';
			header.appendChild( title );
			var tools = document.createElement( 'div' );
			tools.className = 'mt-card-content__actions';
			actions.forEach( function( node ) { tools.appendChild( node ); } );
			header.appendChild( tools );
			card.appendChild( header );
		}
		var body = document.createElement( 'div' );
		body.className = 'mt-card-content__body';
		if( options.body ) {
			body.appendChild( options.body );
		}
		card.appendChild( body );
		return card;
	}

	window.MTComponents = window.MTComponents || {};
	window.MTComponents.cardContent = cardContent;
} )();
