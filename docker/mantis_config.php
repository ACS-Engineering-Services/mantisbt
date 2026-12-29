<?php
# MantisBT configuration for the Docker image; every value comes from the
# environment (see .env.example). Installed as /etc/mantisbt/config_inc.php

$g_hostname      = getenv( 'DB_HOST' );
$g_db_type       = 'mysqli';
$g_database_name = getenv( 'DB_NAME' );
$g_db_username   = getenv( 'DB_USER' );
$g_db_password   = getenv( 'DB_PASSWORD' );

$g_crypto_master_salt = getenv( 'MANTIS_CRYPTO_SALT' );
$g_path               = rtrim( getenv( 'MANTIS_URL' ), '/' ) . '/';
$g_default_timezone   = getenv( 'MANTIS_TIMEZONE' );
$g_allow_signup       = getenv( 'MANTIS_ALLOW_SIGNUP' ) === 'true' ? ON : OFF;

$g_webmaster_email   = getenv( 'MAIL_ADMIN' );
$g_from_email        = getenv( 'MAIL_FROM' );
$g_return_path_email = getenv( 'MAIL_FROM' );
$g_from_name         = 'AcsDcos';

if( getenv( 'SMTP_HOST' ) ) {
	$g_phpMailer_method         = PHPMAILER_METHOD_SMTP;
	$g_smtp_host                = getenv( 'SMTP_HOST' );
	$g_smtp_port                = (int)getenv( 'SMTP_PORT' );
	$g_smtp_connection_mode     = getenv( 'SMTP_SECURE' ) === 'none' ? '' : getenv( 'SMTP_SECURE' );
	$g_smtp_username            = getenv( 'SMTP_USER' );
	$g_smtp_password            = getenv( 'SMTP_PASSWORD' );
	$g_email_send_using_cronjob = ON; # the mantis-mailer service
} else {
	$g_enable_email_notification = OFF;
}
