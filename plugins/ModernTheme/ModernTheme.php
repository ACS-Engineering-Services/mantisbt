<?php
# MantisBT - A PHP based bugtracking system
# Licensed under the MantisBT license

/**
 * Modern Theme plugin
 *
 * Restyles the stock Bootstrap/ACE layout with one stylesheet loaded after
 * the core CSS. No page markup is changed, so disabling the plugin restores
 * the original look.
 */
class ModernThemePlugin extends MantisPlugin {
	/** @var callable|null core's handlers, which still handle what error_to_toast() leaves */
	private $previous_exception_handler = null;
	private $previous_error_handler = null;

	function register() {
		$this->name = 'Modern Theme';
		$this->description = 'A lighter, cleaner look for MantisBT. CSS only.';
		$this->version = '1.0.0';
		$this->requires = array( 'MantisCore' => '2.0.0' );
	}

	function init() {
		# System name, shown in the sidebar, browser tab and login page; the Mantis logo files stay in place
		config_set_global( 'window_title', 'AcsDcos' );
		# Browser tab icon; relative, because core puts the install path in front
		config_set_global( 'favicon_image', plugin_file( 'brand_favicon.png', true ) );
		# My View lists load this many issues; their data table pages through them in the browser
		config_set_global( 'my_view_bug_count', 50 );

		# Fatal errors show as a toast on the page the user came from, instead of core's error page
		# (which also drops the theme: core clears plugin callbacks before printing it)
		$this->previous_exception_handler = set_exception_handler( array( $this, 'exception_to_toast' ) );
		$this->previous_error_handler = set_error_handler( array( $this, 'error_to_toast' ) );
	}

	/**
	 * Uncaught exception: a toast when the request is a page in the browser, else core's handler.
	 * @param Throwable $p_exception
	 * @return void
	 */
	function exception_to_toast( Throwable $p_exception ) {
		if( $this->toast_possible() ) {
			if( $p_exception instanceof \Mantis\Exceptions\MantisException ) {
				$this->send_toast( $p_exception->getLocalizedMessage(), error_map_mantis_error_to_http_code( $p_exception->getCode() ) );
			} else {
				# A bug or a database failure. Log it as core does; show details only if configured
				error_log( $p_exception->getMessage() . "\n" . $p_exception->getTraceAsString() );
				$t_message = config_get_global( 'show_detailed_errors' ) == ON ? $p_exception->getMessage() : '';
				$this->send_toast( $t_message, 500 );
			}
		}
		if( $this->previous_exception_handler ) {
			call_user_func( $this->previous_exception_handler, $p_exception );
		}
	}

	/**
	 * PHP error: legacy trigger_error( ..., E_USER_ERROR ) becomes a toast; everything else goes to core.
	 * @return bool
	 */
	function error_to_toast( $p_type, $p_error, $p_file, $p_line ) {
		if( $p_type == E_USER_ERROR && ( error_reporting() & $p_type ) && is_int( $p_error ) && $this->toast_possible() ) {
			$this->send_toast( error_string( $p_error ), error_map_mantis_error_to_http_code( $p_error ) );
		}
		if( $this->previous_error_handler ) {
			return call_user_func( $this->previous_error_handler, $p_type, $p_error, $p_file, $p_line );
		}
		return false;
	}

	/**
	 * Pages in the browser only: not the CLI, the REST / SOAP APIs, AJAX calls, nor output already sent.
	 * @return bool
	 */
	private function toast_possible() {
		$t_script = isset( $_SERVER['SCRIPT_NAME'] ) ? $_SERVER['SCRIPT_NAME'] : '';
		return php_sapi_name() != 'cli'
			&& !defined( 'DISABLE_INLINE_ERROR_REPORTING' )
			&& !headers_sent()
			&& strpos( $t_script, '/api/' ) === false
			&& basename( $t_script ) != 'xmlhttprequest.php'
			&& ( isset( $_SERVER['HTTP_X_REQUESTED_WITH'] ) ? $_SERVER['HTTP_X_REQUESTED_WITH'] : '' ) != 'XMLHttpRequest';
	}

	/**
	 * Replaces the response with a tiny page that hands the message to toast.js and goes back,
	 * like the browser's Back button, so a half-filled form keeps what was typed.
	 * Without a page to go back to it opens the home page. Ends the request.
	 * @param string  $p_message   Mantis error text (HTML-escaped parameters); empty for a generic message
	 * @param integer $p_http_code
	 * @return void
	 */
	private function send_toast( $p_message, $p_http_code ) {
		$t_text = trim( strip_tags( html_entity_decode( $p_message, ENT_QUOTES, 'UTF-8' ) ) );
		if( $t_text === '' ) {
			$t_text = 'Something went wrong. Please try again.';
		}
		$t_home = config_get_global( 'path' ) . 'index.php';
		$t_json = JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT;

		if( function_exists( 'compress_disable' ) ) {
			compress_disable();
		}
		while( ob_get_level() > 0 ) {
			ob_end_clean();
		}
		http_response_code( $p_http_code );
		header( 'Content-Type: text/html; charset=UTF-8' );
		header( 'Cache-Control: no-store' );
		# Core's policy (script-src 'self') blocks inline scripts; this page allows only its own, by nonce
		$t_nonce = bin2hex( random_bytes( 16 ) );
		header_remove( 'Content-Security-Policy' );
		header( "Content-Security-Policy: default-src 'none'; script-src 'nonce-" . $t_nonce . "'" );
		echo '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>', string_html_specialchars( $t_text ), '</title></head><body>',
			'<noscript><p>', string_html_specialchars( $t_text ), '</p><p><a href="', string_html_specialchars( $t_home ), '">OK</a></p></noscript>',
			'<script nonce="', $t_nonce, '">(function() {',
			'var message = ', json_encode( $t_text, $t_json ), ', home = ', json_encode( $t_home, $t_json ), ';',
			# A toast still waiting means the page we went back to failed too: stop here, no loop
			'var pending = null;',
			'try { pending = JSON.parse( sessionStorage.getItem( "mt-toast" ) || "null" ); } catch( e ) {}',
			'if( pending && Date.now() - pending.at < 10000 ) {',
			'try { sessionStorage.removeItem( "mt-toast" ); } catch( e ) {}',
			'document.body.innerHTML = "<p></p><p><a></a></p>";',
			'document.querySelector( "p" ).textContent = message;',
			'var link = document.querySelector( "a" ); link.href = home; link.textContent = "OK";',
			'return;',
			'}',
			'try { sessionStorage.setItem( "mt-toast", JSON.stringify( { message: message, type: "error", at: Date.now() } ) ); } catch( e ) {}',
			'var back = document.referrer.indexOf( location.origin + "/" ) === 0 && history.length > 1;',
			'if( back ) { history.back(); } else { location.replace( home ); }',
			'})();</script></body></html>';
		exit( 1 );
	}

	function hooks() {
		return array( 'EVENT_LAYOUT_RESOURCES' => 'resources' );
	}

	function resources() {
		# Version param busts the browser cache whenever theme.css is edited
		$t_version = filemtime( __DIR__ . '/files/theme.css' );
		echo '<link rel="stylesheet" href="' . plugin_file( 'theme.css' ) . '&amp;v=' . $t_version . '" />', "\n";

		# Brand logos for theme.css: a relative url() there would resolve against plugin_file.php
		echo '<style>:root { --mt-brand-icon: url("' . plugin_file( 'brand_icon.png' ) . '");'
			. ' --mt-brand-logo: url("' . plugin_file( 'brand_logo.png' ) . '"); }</style>', "\n";

		# Reusable components, one folder each under files/components/
		foreach( array( 'dashboard_card', 'card_content', 'view_card', 'tab_content', 'data_table', 'toast' ) as $t_component ) {
			$t_base = 'components/' . $t_component . '/' . $t_component;
			$t_version = filemtime( __DIR__ . '/files/' . $t_base . '.css' );
			echo '<link rel="stylesheet" href="' . plugin_file( $t_base . '.css' ) . '&amp;v=' . $t_version . '" />', "\n";
			$t_version = filemtime( __DIR__ . '/files/' . $t_base . '.js' );
			echo '<script defer src="' . plugin_file( $t_base . '.js' ) . '&amp;v=' . $t_version . '"></script>', "\n";
		}

		# Not deferred: sets light/dark before the page is drawn
		$t_version = filemtime( __DIR__ . '/files/theme_mode.js' );
		echo '<script src="' . plugin_file( 'theme_mode.js' ) . '&amp;v=' . $t_version . '"></script>', "\n";

		# layout.js must come first: on My View it moves the timeline before the tabs script runs
		$t_version = filemtime( __DIR__ . '/files/layout.js' );
		echo '<script defer src="' . plugin_file( 'layout.js' ) . '&amp;v=' . $t_version . '"></script>', "\n";

		if( basename( $_SERVER['SCRIPT_NAME'] ) == 'my_view_page.php' ) {
			$t_version = filemtime( __DIR__ . '/files/my_view_tabs.js' );
			echo '<script defer src="' . plugin_file( 'my_view_tabs.js' ) . '&amp;v=' . $t_version . '"></script>', "\n";
		}

		if( basename( $_SERVER['SCRIPT_NAME'] ) == 'bug_report_page.php' ) {
			$t_version = filemtime( __DIR__ . '/files/report_issue_form.js' );
			echo '<script defer src="' . plugin_file( 'report_issue_form.js' ) . '&amp;v=' . $t_version . '"></script>', "\n";
		}

		$t_issue_pages = array( 'view.php', 'bug_view_advanced_page.php', 'bug_update_page.php' );
		if( in_array( basename( $_SERVER['SCRIPT_NAME'] ), $t_issue_pages ) ) {
			# The rules bug_update.php checks on save, so the dialogs and the Edit form only offer choices
			# that pass them. Ints and booleans only, so safe in a script tag
			$t_bug_id = gpc_get_int( 'bug_id', gpc_get_int( 'id', 0 ) );
			if( $t_bug_id && bug_exists( $t_bug_id ) ) {
				echo '<script type="application/json" id="mt-edit-rules">' . json_encode( $this->edit_rules( $t_bug_id ) ) . '</script>', "\n";
			}
		}

		if( in_array( basename( $_SERVER['SCRIPT_NAME'] ), array( 'view.php', 'bug_view_advanced_page.php' ) ) ) {
			# issue_dialogs.js first: view_issue_layout.js looks for its dialogs when it builds the header
			foreach( array( 'issue_dialogs.js', 'view_issue_layout.js' ) as $t_file ) {
				$t_version = filemtime( __DIR__ . '/files/' . $t_file );
				echo '<script defer src="' . plugin_file( $t_file ) . '&amp;v=' . $t_version . '"></script>', "\n";
			}
		}

		if( basename( $_SERVER['SCRIPT_NAME'] ) == 'bug_update_page.php' ) {
			$t_version = filemtime( __DIR__ . '/files/edit_issue_form.js' );
			echo '<script defer src="' . plugin_file( 'edit_issue_form.js' ) . '&amp;v=' . $t_version . '"></script>', "\n";
		}

		if( in_array( basename( $_SERVER['SCRIPT_NAME'] ), array( 'changelog_page.php', 'roadmap_page.php' ) ) ) {
			$t_version = filemtime( __DIR__ . '/files/version_pages.js' );
			echo '<script defer src="' . plugin_file( 'version_pages.js' ) . '&amp;v=' . $t_version . '"></script>', "\n";
		}

		if( basename( $_SERVER['SCRIPT_NAME'] ) == 'summary_page.php' ) {
			# The status-N-bg colours of the Quick view tiles. Core's page does not require this stylesheet,
			# and require_css() is too late here; the URL is the one html_css() builds
			html_css_link( helper_url_combine( helper_mantis_url( 'css/status_config.php' ),
				array( 'cache_key' => helper_generate_cache_key( array( 'user' ) ) ) ) );
			$t_version = filemtime( __DIR__ . '/files/summary_layout.js' );
			echo '<script defer src="' . plugin_file( 'summary_layout.js' ) . '&amp;v=' . $t_version . '"></script>', "\n";
		}

		if( basename( $_SERVER['SCRIPT_NAME'] ) == 'view_all_bug_page.php' ) {
			# Quick stats for the dashboard cards view_issues_table.js adds; ints only, so safe in a script tag
			echo '<script type="application/json" id="mt-issue-stats">' . json_encode( $this->issue_stats() ) . '</script>', "\n";
			$t_version = filemtime( __DIR__ . '/files/view_issues_table.js' );
			echo '<script defer src="' . plugin_file( 'view_issues_table.js' ) . '&amp;v=' . $t_version . '"></script>', "\n";
		}
	}

	/**
	 * What bug_update.php checks when an issue is saved, for issue_dialogs.js and edit_issue_form.js:
	 * the resolution / status rule, resolving with open child issues, a note required with time spent,
	 * and the automatic "assigned" status. Custom fields required at a status are marked by the stock
	 * status page itself, which the Change Status dialog shows.
	 * @param integer $p_bug_id
	 * @return array
	 */
	function edit_rules( $p_bug_id ) {
		require_api( 'relationship_api.php' );
		$t_bug = bug_get( $p_bug_id );
		$t_project_id = $t_bug->project_id;
		return array(
			'status' => (int)$t_bug->status,
			'resolution' => (int)$t_bug->resolution,
			'handler' => (int)$t_bug->handler_id,
			'resolvedStatus' => (int)config_get( 'bug_resolved_status_threshold', null, null, $t_project_id ),
			'closedStatus' => (int)config_get( 'bug_closed_status_threshold', null, null, $t_project_id ),
			'fixedResolution' => (int)config_get( 'bug_resolution_fixed_threshold', null, null, $t_project_id ),
			'reopenResolution' => (int)config_get( 'bug_reopen_resolution', null, null, $t_project_id ),
			'reopenStatus' => (int)config_get( 'bug_reopen_status', null, null, $t_project_id ),
			'canResolve' => relationship_can_resolve_bug( $p_bug_id )
				|| ON == config_get( 'allow_parent_of_unresolved_to_close', null, null, $t_project_id ),
			'noteWithTime' => OFF == config_get( 'time_tracking_without_note', null, null, $t_project_id ),
			'autoAssign' => ON == config_get( 'auto_set_status_to_assigned', null, null, $t_project_id ),
			'assignedStatus' => (int)config_get( 'bug_assigned_status', null, null, $t_project_id ),
		);
	}

	/**
	 * Counts for the list View Issues shows: the user's current filter, as the page uses it.
	 * Each extra condition is ANDed outside the filter's own conditions, so "any" filters stay right.
	 * @return array issue counts by key; view_issues_table.js has the label for each
	 */
	function issue_stats() {
		$t_query = new BugFilterQuery( filter_get_bug_rows_filter(), array( 'use_sticky' => true ) );
		$t_resolved = (int)config_get( 'bug_resolved_status_threshold' );
		$t_open = '{bug}.status < ' . $t_resolved;
		$t_user_id = (int)auth_get_current_user_id();
		$t_stats = array( 'total' => (int)$t_query->get_bug_count() );
		$t_parts = array(
			'open' => array( $t_open ),
			'unassigned' => array( $t_open, '{bug}.handler_id = 0' ),
			'high' => array( $t_open, '{bug}.priority >= ' . HIGH ),
			'mine' => array( $t_open, '{bug}.handler_id = ' . $t_user_id ),
			'reported' => array( '{bug}.reporter_id = ' . $t_user_id ),
			'feedback' => array( '{bug}.status = ' . FEEDBACK ),
			'resolved' => array( '{bug}.status >= ' . $t_resolved ),
		);
		# Due dates are hidden below due_date_view_threshold, so only count overdue for users who see them
		if( access_has_project_level( config_get( 'due_date_view_threshold' ) ) ) {
			# A due date of 1 means none (date_get_null)
			$t_parts['overdue'] = array( $t_open, '{bug}.due_date > 1', '{bug}.due_date < ' . time() );
		}
		foreach( $t_parts as $t_key => $t_conditions ) {
			$t_part = clone $t_query;
			foreach( $t_conditions as $t_condition ) {
				$t_part->add_fixed_where( $t_condition );
			}
			$t_stats[$t_key] = (int)$t_part->get_bug_count();
		}
		return $t_stats;
	}
}
