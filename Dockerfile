# AcsDcos (MantisBT) production image. See docker/README.md

# ---- PHP libraries ----
FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --prefer-dist \
	--optimize-autoloader --ignore-platform-req='ext-*'

# ---- Web server ----
FROM php:8.3-apache

RUN set -eux; \
	apt-get update; \
	apt-get install -y --no-install-recommends \
		libfreetype6-dev libjpeg62-turbo-dev libpng-dev libwebp-dev libxml2-dev libzip-dev; \
	docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp; \
	docker-php-ext-install -j"$(nproc)" gd mysqli opcache soap zip; \
	rm -rf /var/lib/apt/lists/*; \
	a2enmod headers rewrite

COPY docker/php.ini /usr/local/etc/php/conf.d/zz-mantis.ini
COPY docker/apache.conf /etc/apache2/conf-enabled/zz-mantis.conf
COPY docker/mantis_config.php /etc/mantisbt/config_inc.php
COPY docker/init_admin.php /usr/local/share/mantis/init_admin.php
COPY docker/entrypoint.sh /usr/local/bin/mantis-entrypoint

COPY . /var/www/html
COPY --from=vendor /app/vendor/ /var/www/html/vendor/

# - sed: a Windows checkout can give the script CRLF line endings
# - admin/ holds the installer: only root (the entrypoint) may read it
RUN sed -i 's/\r$//' /usr/local/bin/mantis-entrypoint \
	&& chmod 755 /usr/local/bin/mantis-entrypoint \
	&& rm -rf /var/www/html/docker \
	&& chmod 700 /var/www/html/admin

# Read by config_defaults_inc.php; keeps the config outside the web root
ENV MANTIS_CONFIG_FOLDER=/etc/mantisbt/

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s --retries=3 \
	CMD curl -fsS -o /dev/null http://127.0.0.1/login_page.php || exit 1

ENTRYPOINT ["mantis-entrypoint"]
CMD ["apache2-foreground"]
