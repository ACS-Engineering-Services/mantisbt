# Deploying to Dokploy

The stack in `docker-compose.yml` has three services:

| Service | What it does |
|---|---|
| `mantis-app` | Apache and PHP, port 80 inside Docker |
| `mantis-mailer` | Sends queued emails every minute |
| `mantis-db` | MariaDB; all data is in the `mantis-db-data` volume |

## First deploy

1. Point your domain's DNS at the server.
2. In Dokploy, create a **Compose** service (type *Docker Compose*). Choose this
   repository and the `master` branch, with compose path `./docker-compose.yml`.
3. In **Environment**, paste `.env.example` and fill it in. The four variables
   under *Required* must be set or the deploy stops with an error.
4. In **Domains**, add your domain: service `mantis-app`, port `80`, HTTPS on.
   It must match `MANTIS_URL`.
5. Press **Deploy**. The first start creates the database tables.
6. Log in as `administrator` with `MANTIS_ADMIN_PASSWORD`, then change the password.

## Updates

Deploy again. Database upgrades run on every start, so back up first.
`MANTIS_ADMIN_PASSWORD` is only used while the account still has the installer's
default password, so it never overwrites a password you changed.

## Backups

Issues, users and attachments are all in the database:

```sh
docker exec <mantis-db container> sh -c \
  'exec mariadb-dump --single-transaction -u"$MARIADB_USER" -p"$MARIADB_PASSWORD" "$MARIADB_DATABASE"' > backup.sql
```

Deleting the `mantis-db-data` volume deletes everything.

## Try it on your own PC

Copy `.env.example` to `.env`, set `MANTIS_URL=http://localhost:8080` and the
secrets, then run:

```sh
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --build
```
