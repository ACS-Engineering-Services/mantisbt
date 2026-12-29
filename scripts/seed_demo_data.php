<?php
# MantisBT - A PHP based bugtracking system
# Licensed under the MantisBT license

/**
 * Fill a LOCAL development database with demo data, so the UI has
 * something to show: projects, categories, versions, users at every
 * access level, issues in every status, notes, tags, relationships,
 * monitors and back-dated history.
 *
 * Usage:  php scripts/seed_demo_data.php
 *
 * Safe to re-run: it stops if the demo projects already exist.
 * Never run this against a real installation.
 */

require_once( dirname( __DIR__ ) . '/core.php' );

if( php_sapi_name() != 'cli' ) {
	echo "This script can only be run from the command line.\n";
	exit( 1 );
}

# Password for every demo account below (local testing only)
const DEMO_PASSWORD = 'demo1234';

require_api( 'bug_api.php' );
require_api( 'bugnote_api.php' );
require_api( 'category_api.php' );
require_api( 'project_api.php' );
require_api( 'relationship_api.php' );
require_api( 'tag_api.php' );
require_api( 'user_api.php' );
require_api( 'version_api.php' );

auth_attempt_script_login( 'administrator' );
# No mail server in local dev: skip notification emails
config_set_global( 'enable_email_notification', OFF );

mt_srand( 42 ); # same data on every fresh run

# ---------------------------------------------------------------- role accounts
# One account per access level; username and password are both the level name.
# 'administrator' is the account created by the installer, so it is not added here.

$t_role_accounts = array(
	'viewer'    => VIEWER,
	'reporter'  => REPORTER,
	'updater'   => UPDATER,
	'developer' => DEVELOPER,
	'manager'   => MANAGER,
);

/**
 * Give the role accounts their own level in a (private) project.
 * @param integer $p_project_id Project id.
 * @param array   $p_accounts   username => access level.
 * @return void
 */
function seed_add_role_members( $p_project_id, array $p_accounts ) {
	foreach( $p_accounts as $t_name => $t_level ) {
		project_add_user( $p_project_id, user_get_id_by_name( $t_name ), $t_level );
	}
}

foreach( $t_role_accounts as $t_name => $t_level ) {
	if( !user_get_id_by_name( $t_name ) ) {
		user_create( $t_name, $t_name, $t_name . '@demo.test', $t_level, false, true, ucfirst( $t_name ) );
		echo "created role account: $t_name\n";
	}
}
$t_private_id = project_get_id_by_name( 'Internal Tools' );
if( $t_private_id ) {
	seed_add_role_members( $t_private_id, $t_role_accounts );
}

if( project_get_id_by_name( 'Customer Portal' ) ) {
	echo "Demo data already present, nothing to do.\n";
	exit( 0 );
}

$t_now = time();
$t_day = 86400;

# ---------------------------------------------------------------- users

$t_users_def = array(
	# username, real name, access level
	array( 'amira',  'Amira Hassan',  VIEWER ),
	array( 'ben',    'Ben Carter',    REPORTER ),
	array( 'chloe',  'Chloe Tan',     REPORTER ),
	array( 'daniel', 'Daniel Ortiz',  UPDATER ),
	array( 'farah',  'Farah Aziz',    DEVELOPER ),
	array( 'george', 'George Lim',    DEVELOPER ),
	array( 'hana',   'Hana Sato',     DEVELOPER ),
	array( 'ivan',   'Ivan Petrov',   MANAGER ),
);
$t_users = array( 'administrator' => user_get_id_by_name( 'administrator' ) );
foreach( $t_users_def as $t_u ) {
	$t_id = user_get_id_by_name( $t_u[0] );
	if( !$t_id ) {
		user_create( $t_u[0], DEMO_PASSWORD, $t_u[0] . '@demo.test', $t_u[2], false, true, $t_u[1] );
		$t_id = user_get_id_by_name( $t_u[0] );
	}
	$t_users[$t_u[0]] = $t_id;
}
$t_reporters  = array( 'ben', 'chloe', 'daniel', 'farah', 'george', 'ivan' );
$t_developers = array( 'farah', 'george', 'hana', 'administrator' );
$t_commenters = array( 'ben', 'chloe', 'daniel', 'farah', 'george', 'hana', 'ivan' );
echo 'users: ', count( $t_users ), "\n";

# ---------------------------------------------------------------- projects

$t_projects_def = array(
	'Customer Portal' => array(
		'description' => 'Self-service web portal where customers manage orders, invoices and their account.',
		'status' => 50, 'view_state' => VS_PUBLIC,
		'categories' => array( 'UI', 'Backend', 'Authentication', 'Payments', 'Performance' ),
		'versions' => array(
			# name, released, days from now, description
			array( '1.0', true, -95, 'First public release' ),
			array( '1.1', true, -35, 'Invoices and saved payment methods' ),
			array( '1.2', false, 20, 'Order tracking and accessibility pass' ),
			array( '2.0', false, 100, 'New dashboard and API v2' ),
		),
		'members' => array(),
	),
	'Mobile App' => array(
		'description' => 'iOS and Android companion app for the customer portal.',
		'status' => 30, 'view_state' => VS_PUBLIC,
		'categories' => array( 'iOS', 'Android', 'Sync', 'Notifications' ),
		'versions' => array(
			array( '3.4', true, -50, 'Offline mode' ),
			array( '3.5', true, -12, 'Push notification settings' ),
			array( '3.6', false, 30, 'Tablet layouts' ),
		),
		'members' => array(),
	),
	'Internal Tools' => array(
		'description' => 'Back-office tools for the support and finance teams. Private project.',
		'status' => 10, 'view_state' => VS_PRIVATE,
		'categories' => array( 'Reporting', 'Admin', 'Integrations' ),
		'versions' => array(
			array( '0.9', true, -40, 'Pilot with the support team' ),
			array( '1.0', false, 45, 'Finance reports' ),
		),
		'members' => array( 'farah' => DEVELOPER, 'george' => DEVELOPER, 'ivan' => MANAGER, 'daniel' => REPORTER ),
	),
);

$t_projects = array();
foreach( $t_projects_def as $t_name => $t_def ) {
	$t_pid = project_create( $t_name, $t_def['description'], $t_def['status'], $t_def['view_state'] );
	$t_cats = array();
	foreach( $t_def['categories'] as $t_cat ) {
		$t_cats[$t_cat] = category_add( $t_pid, $t_cat );
	}
	$t_released = array();
	$t_future = array();
	foreach( $t_def['versions'] as $t_v ) {
		version_add( $t_pid, $t_v[0], $t_v[1], $t_v[3], $t_now + $t_v[2] * $t_day );
		if( $t_v[1] ) {
			$t_released[] = $t_v[0];
		} else {
			$t_future[] = $t_v[0];
		}
	}
	foreach( $t_def['members'] as $t_user => $t_level ) {
		project_add_user( $t_pid, $t_users[$t_user], $t_level );
	}
	if( $t_def['view_state'] == VS_PRIVATE ) {
		seed_add_role_members( $t_pid, $t_role_accounts );
	}
	$t_projects[$t_name] = array( 'id' => $t_pid, 'categories' => $t_cats,
		'released' => $t_released, 'future' => $t_future );
}
echo 'projects: ', count( $t_projects ), "\n";

# ---------------------------------------------------------------- issues

$t_issues_def = array(
	# project, category, summary, description
	array( 'Customer Portal', 'UI', 'Order history table overflows on small screens',
		"On phones narrower than 400px the order history table pushes the page sideways.\n\nSteps:\n1. Log in on a phone\n2. Open Orders > History\n3. Scroll right" ),
	array( 'Customer Portal', 'UI', 'Date picker ignores the user\'s locale',
		'The invoice date filter always shows MM/DD/YYYY even when the account language is set to French or German.' ),
	array( 'Customer Portal', 'UI', 'Focus outline missing on the main navigation',
		'Keyboard users cannot see which menu item is focused. Found during the accessibility review.' ),
	array( 'Customer Portal', 'UI', 'Add empty state to the saved addresses page',
		'New accounts see a blank white box. Show a short message and an "Add address" button instead.' ),
	array( 'Customer Portal', 'UI', 'Toast messages disappear too fast to read',
		'Success toasts close after 1.5 seconds. Users miss the confirmation. Suggest 5 seconds and a close button.' ),
	array( 'Customer Portal', 'Backend', 'Invoice PDF shows wrong tax total for mixed-rate orders',
		'Orders that mix 6% and 0% items show the 6% applied to the full amount on the PDF. The web view is correct.' ),
	array( 'Customer Portal', 'Backend', 'Order search times out with more than 10,000 orders',
		'Large business accounts get a 504 after 30 seconds when searching by product name.' ),
	array( 'Customer Portal', 'Backend', 'CSV export drops accented characters',
		'Names like "Müller" or "José" come out garbled. The file is written without a UTF-8 BOM.' ),
	array( 'Customer Portal', 'Backend', 'Duplicate order created when the pay button is double-clicked',
		'Two orders with the same cart appear if the user double-clicks "Pay now" on a slow connection.' ),
	array( 'Customer Portal', 'Backend', 'Expose order status in the public API',
		'Partners want to poll order status without scraping the portal. Add GET /orders/{id}/status.' ),
	array( 'Customer Portal', 'Authentication', 'Password reset link expires before the email arrives',
		'Some corporate mail servers delay delivery by 20+ minutes; the link lifetime is 15 minutes.' ),
	array( 'Customer Portal', 'Authentication', 'Session not cleared after logout in a second tab',
		'Logging out in one tab leaves the other tab fully usable until refresh.' ),
	array( 'Customer Portal', 'Authentication', 'Support two-factor authentication with an authenticator app',
		'Enterprise customers require TOTP-based 2FA for all portal users.' ),
	array( 'Customer Portal', 'Authentication', 'Login page accepts passwords with trailing spaces inconsistently',
		'Signup trims spaces but login does not, so some users cannot log in after registering.' ),
	array( 'Customer Portal', 'Payments', 'Saved card is charged twice on retry after a timeout',
		'If the payment gateway times out and the user retries, both attempts can succeed.' ),
	array( 'Customer Portal', 'Payments', 'Show the card brand icon on saved payment methods',
		'Saved cards only show the last four digits; customers with several cards cannot tell them apart.' ),
	array( 'Customer Portal', 'Payments', 'Refund status stays "pending" after the bank confirms',
		'The webhook from the gateway is received but the refund row is never updated.' ),
	array( 'Customer Portal', 'Performance', 'Dashboard loads all orders before showing anything',
		'Initial load downloads 4 MB of JSON for large accounts. Paginate or load the summary first.' ),
	array( 'Customer Portal', 'Performance', 'Product images are served at full resolution',
		'Thumbnails on the catalog page are 3000px originals scaled down in the browser.' ),
	array( 'Customer Portal', 'Performance', 'Cache the country and region lists',
		'Every address form hits the database for the same static list.' ),
	array( 'Mobile App', 'iOS', 'App crashes when opening an order from a push notification',
		"Crash on iOS 18 when the app is closed and the user taps an order notification.\n\nStack trace attached in the crash reporter." ),
	array( 'Mobile App', 'iOS', 'Dark mode text is unreadable on the invoice screen',
		'Invoice line items use a hard-coded dark grey that disappears on the dark background.' ),
	array( 'Mobile App', 'iOS', 'Face ID prompt appears twice on launch',
		'After the 3.5 update the biometric prompt shows, closes, then shows again.' ),
	array( 'Mobile App', 'Android', 'Back button exits the app from the order details screen',
		'Expected: return to the order list. Actual: the app closes.' ),
	array( 'Mobile App', 'Android', 'Keyboard covers the address field on small phones',
		'On 5-inch devices the postcode field is hidden behind the keyboard and does not scroll into view.' ),
	array( 'Mobile App', 'Android', 'Support Android 15 predictive back gesture',
		'Opt in to the new back gesture animation and test all screens.' ),
	array( 'Mobile App', 'Sync', 'Offline edits lost when the app is killed before sync',
		'Address changes made offline disappear if the app is swiped away before reconnecting.' ),
	array( 'Mobile App', 'Sync', 'Conflict when the same order is edited on web and phone',
		'Last write wins silently. Show the user a choice instead.' ),
	array( 'Mobile App', 'Sync', 'Sync spinner never stops on airplane mode',
		'The pull-to-refresh spinner keeps spinning with no error when there is no network.' ),
	array( 'Mobile App', 'Notifications', 'Allow muting marketing notifications separately',
		'Users want order updates but not promotions. Today it is one switch for both.' ),
	array( 'Mobile App', 'Notifications', 'Notification shows the wrong order number',
		'The push message uses the internal ID instead of the customer-facing order number.' ),
	array( 'Mobile App', 'Notifications', 'Badge count does not reset after reading notifications',
		'The app icon badge stays at the old count until the app is restarted.' ),
	array( 'Internal Tools', 'Reporting', 'Monthly revenue report double-counts refunds',
		'Refunds issued in a later month are subtracted from both months.' ),
	array( 'Internal Tools', 'Reporting', 'Add export to Excel for the support ticket report',
		'Support leads copy the table by hand into spreadsheets every week.' ),
	array( 'Internal Tools', 'Reporting', 'Report filters reset when switching tabs',
		'Changing from "Weekly" to "Monthly" clears the selected region and product filters.' ),
	array( 'Internal Tools', 'Admin', 'Bulk-disable customer accounts',
		'Finance needs to disable accounts in bulk for unpaid invoices instead of one at a time.' ),
	array( 'Internal Tools', 'Admin', 'Audit log does not record who changed a credit limit',
		'The log shows the change but the "changed by" column is empty.' ),
	array( 'Internal Tools', 'Integrations', 'Accounting sync fails on invoices with notes over 255 characters',
		'The accounting system rejects long memo fields and the whole batch is skipped.' ),
	array( 'Internal Tools', 'Integrations', 'Retry failed webhook deliveries automatically',
		'Failed deliveries are only visible in the logs. Add retries with backoff and an alert after 3 failures.' ),
	array( 'Internal Tools', 'Integrations', 'Slack alert for payment gateway outages',
		'Post to the #payments channel when the gateway error rate goes above 5% for 5 minutes.' ),
);

# status => resolution for the "done" states
$t_status_pool = array( NEW_, NEW_, NEW_, FEEDBACK, ACKNOWLEDGED, CONFIRMED, CONFIRMED,
	ASSIGNED, ASSIGNED, ASSIGNED, ASSIGNED, RESOLVED, RESOLVED, RESOLVED, CLOSED, CLOSED, CLOSED );
$t_done_resolutions = array( FIXED, FIXED, FIXED, FIXED, UNABLE_TO_REPRODUCE, WONT_FIX, NOT_A_BUG );
$t_severities = array( 10, 50, 50, 50, 60, 60, 70, 80 ); # feature, minor, major, crash, block
$t_priorities = array( 20, 30, 30, 30, 40, 50 ); # low, normal, high, urgent
$t_reproducibility = array( 10, 30, 50, 70, 100 );

$t_notes = array(
	'Reproduced on staging. Same result in Chrome and Firefox.',
	'Can you share the account ID so I can check the logs?',
	'Looked into this, the cause is in the shared helper. Working on a fix.',
	'Fix is up for review.',
	'Verified on the latest build, works for me now.',
	'This also happens on the export page, probably the same root cause.',
	'Customer confirmed the workaround helps for now.',
	'Moving this to the next version, it needs a database change.',
	'Added a test that covers this case.',
	'Not able to reproduce with the steps above. Which browser version?',
	'Design mock-up is ready, see the attached link in the description.',
	'Bumping priority, three more customers reported this today.',
);

$t_tag_names = array( 'regression', 'customer-reported', 'quick-win', 'security', 'needs-design', 'accessibility' );
$t_tags = array();
foreach( $t_tag_names as $t_tag ) {
	$t_existing = tag_get_by_name( $t_tag );
	$t_tags[] = $t_existing ? $t_existing['id'] : tag_create( $t_tag );
}

function seed_pick( array $p_list ) {
	return $p_list[mt_rand( 0, count( $p_list ) - 1 )];
}

$t_bug_ids = array();
foreach( $t_issues_def as $t_i ) {
	list( $t_proj_name, $t_cat, $t_summary, $t_description ) = $t_i;
	$t_proj = $t_projects[$t_proj_name];

	$t_cmd = new IssueAddCommand( array( 'payload' => array( 'issue' => array(
		'project' => array( 'id' => $t_proj['id'] ),
		'category' => array( 'id' => $t_proj['categories'][$t_cat] ),
		'summary' => $t_summary,
		'description' => $t_description,
		'severity' => array( 'id' => seed_pick( $t_severities ) ),
		'priority' => array( 'id' => seed_pick( $t_priorities ) ),
		'reproducibility' => array( 'id' => seed_pick( $t_reproducibility ) ),
	) ) ) );
	$t_result = $t_cmd->execute();
	$t_bug_id = (int)$t_result['issue_id'];
	$t_bug_ids[] = $t_bug_id;

	$t_status = seed_pick( $t_status_pool );
	$t_reporter = seed_pick( $t_reporters );
	bug_set_field( $t_bug_id, 'reporter_id', $t_users[$t_reporter] );
	bug_set_field( $t_bug_id, 'status', $t_status );

	if( $t_status >= ASSIGNED ) {
		bug_set_field( $t_bug_id, 'handler_id', $t_users[seed_pick( $t_developers )] );
	}
	if( $t_status >= RESOLVED ) {
		bug_set_field( $t_bug_id, 'resolution', seed_pick( $t_done_resolutions ) );
		if( $t_proj['released'] ) {
			$t_ver = seed_pick( $t_proj['released'] );
			bug_set_field( $t_bug_id, 'target_version', $t_ver );
			bug_set_field( $t_bug_id, 'fixed_in_version', $t_ver );
		}
	} elseif( $t_proj['future'] && mt_rand( 0, 2 ) > 0 ) {
		bug_set_field( $t_bug_id, 'target_version', seed_pick( $t_proj['future'] ) );
	}

	# Spread submissions over the last ~75 days, updates after that
	$t_submitted = $t_now - mt_rand( 2, 75 ) * $t_day - mt_rand( 0, $t_day );
	$t_updated = min( $t_now - mt_rand( 0, 3600 ), $t_submitted + mt_rand( 1, 20 ) * $t_day );

	$t_note_count = $t_status == NEW_ ? mt_rand( 0, 1 ) : mt_rand( 1, 4 );
	for( $n = 0; $n < $t_note_count; $n++ ) {
		$t_note_date = $t_submitted + (int)( ( $t_updated - $t_submitted ) * ( $n + 1 ) / ( $t_note_count + 1 ) );
		bugnote_add( $t_bug_id, seed_pick( $t_notes ), '0:00', false, BUGNOTE, '',
			$t_users[seed_pick( $t_commenters )], false, $t_note_date, $t_note_date, true );
	}

	if( mt_rand( 0, 2 ) == 0 ) {
		tag_bug_attach( seed_pick( $t_tags ), $t_bug_id );
	}
	if( mt_rand( 0, 3 ) == 0 ) {
		bug_monitor( $t_bug_id, $t_users[seed_pick( $t_commenters )] );
	}

	# Back-date the issue and its history so the timeline and graphs spread out
	db_query( 'UPDATE {bug} SET date_submitted=' . db_param() . ', last_updated=' . db_param() . ' WHERE id=' . db_param(),
		array( $t_submitted, $t_updated, $t_bug_id ) );
	db_query( 'UPDATE {bug_history} SET date_modified=' . db_param() . ' WHERE bug_id=' . db_param() . ' AND type=' . db_param(),
		array( $t_submitted, $t_bug_id, NEW_BUG ) );
	db_query( 'UPDATE {bug_history} SET date_modified=' . db_param() . ' WHERE bug_id=' . db_param() . ' AND type<>' . db_param(),
		array( $t_updated, $t_bug_id, NEW_BUG ) );
}
echo 'issues: ', count( $t_bug_ids ), "\n";

# A few relationships between issues of the same project
$t_links = array(
	array( 6, 15, BUG_RELATED ),     # tax total / double charge
	array( 8, 1, BUG_RELATED ),      # CSV accents / table overflow
	array( 9, 15, BUG_RELATED ),     # duplicate order / double charge
	array( 21, 31, BUG_RELATED ),    # crash from push / wrong order number
	array( 27, 28, BUG_BLOCKS ),     # offline edits lost blocks conflict handling
	array( 33, 34, BUG_RELATED ),    # revenue report / excel export
	array( 38, 39, BUG_DEPENDANT ),  # accounting sync depends on webhook retries
);
foreach( $t_links as $t_l ) {
	relationship_add( $t_bug_ids[$t_l[0] - 1], $t_bug_ids[$t_l[1] - 1], $t_l[2], false );
}
echo 'relationships: ', count( $t_links ), "\n";
echo "Done. Demo accounts use the password set in DEMO_PASSWORD in this script.\n";
