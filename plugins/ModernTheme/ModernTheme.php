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
	}

	function hooks() {
		return array(
			'EVENT_LAYOUT_RESOURCES' => 'resources',
			'EVENT_REPORT_BUG_FORM_TOP' => 'report_project',
		);
	}

	/**
	 * Report Issue: the form's project, for report_issue_form.js to show beside the tabs.
	 * Printed inside the form's table; a script element is allowed there.
	 * @param string  $p_event      Event name.
	 * @param integer $p_project_id The project the issue is reported in (the cloned issue's, when cloning).
	 */
	function report_project( $p_event, $p_project_id ) {
		$t_project = array(
			'label' => lang_get( 'email_project' ),
			'name' => project_get_field( $p_project_id, 'name' ),
		);
		# JSON_HEX_TAG: a project name cannot close the script tag
		echo '<script type="application/json" id="mt-report-project">' . json_encode( $t_project, JSON_HEX_TAG ) . '</script>', "\n";
	}

	function resources() {
		# Version param busts the browser cache whenever theme.css is edited
		$t_version = filemtime( __DIR__ . '/files/theme.css' );
		echo '<link rel="stylesheet" href="' . plugin_file( 'theme.css' ) . '&amp;v=' . $t_version . '" />', "\n";

		# Brand logos for theme.css: a relative url() there would resolve against plugin_file.php
		echo '<style>:root { --mt-brand-icon: url("' . plugin_file( 'brand_icon.png' ) . '");'
			. ' --mt-brand-logo: url("' . plugin_file( 'brand_logo.png' ) . '"); }</style>', "\n";

		# Reusable components, one folder each under files/components/
		foreach( array( 'dashboard_card', 'card_content', 'tab_content', 'data_table' ) as $t_component ) {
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

		if( basename( $_SERVER['SCRIPT_NAME'] ) == 'view_all_bug_page.php' ) {
			# Quick stats for the dashboard cards view_issues_table.js adds; ints only, so safe in a script tag
			echo '<script type="application/json" id="mt-issue-stats">' . json_encode( $this->issue_stats() ) . '</script>', "\n";
			$t_version = filemtime( __DIR__ . '/files/view_issues_table.js' );
			echo '<script defer src="' . plugin_file( 'view_issues_table.js' ) . '&amp;v=' . $t_version . '"></script>', "\n";
		}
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
