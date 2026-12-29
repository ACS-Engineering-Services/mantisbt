<?php
# Replace the installer's well-known administrator/root password.
# Does nothing once the password has been changed.

require_once( '/var/www/html/core.php' );
require_api( 'authentication_api.php' );
require_api( 'user_api.php' );

$t_id = user_get_id_by_name( 'administrator' );
if( $t_id && auth_does_password_match( $t_id, 'root' ) ) {
	user_set_password( $t_id, getenv( 'MANTIS_ADMIN_PASSWORD' ), true );
	echo "Administrator password set from MANTIS_ADMIN_PASSWORD.\n";
}
