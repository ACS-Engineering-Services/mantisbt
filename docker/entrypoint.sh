#!/bin/sh
# Create or upgrade the database, then start the web server
set -e

if [ "$MANTIS_ADMIN_PASSWORD" = root ] || [ -z "$MANTIS_ADMIN_PASSWORD" ]; then
	echo "MANTIS_ADMIN_PASSWORD must be set, and not to 'root'." >&2
	exit 1
fi

echo "Checking the database schema..."
php /var/www/html/admin/upgrade_unattended.php
php /usr/local/share/mantis/init_admin.php
unset MANTIS_ADMIN_PASSWORD

exec docker-php-entrypoint "$@"
