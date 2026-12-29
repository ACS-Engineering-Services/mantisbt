// Loaded in <head> without defer, so the page is drawn in the right mode from the start.
// The saved choice (top-bar button in layout.js) wins; otherwise follow the system setting.
( function() {
	var mode = null;
	try {
		mode = localStorage.getItem( 'mt-theme' );
	} catch( e ) {} // storage blocked: fall back to the system setting
	if( mode !== 'dark' && mode !== 'light' ) {
		mode = window.matchMedia && window.matchMedia( '(prefers-color-scheme: dark)' ).matches ? 'dark' : 'light';
	}
	document.documentElement.setAttribute( 'data-mt-theme', mode );
} )();
