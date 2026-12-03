#!/usr/bin/env bash
# Nightly backup for DKIM House Inventory (Ubuntu + Apache + MariaDB/MySQL).
#
# Dumps the database configured in config.local.php and archives uploads/.
# Intended for cron:
#   15 2 * * * /var/www/dkim-inventory/scripts/backup-db.sh >> /var/log/dkim-backup.log 2>&1
#
# Environment overrides:
#   BACKUP_DIR  where backups are written (default: /var/backups/dkim-inventory)
#   KEEP_DAYS   how many days of backups to keep (default: 14)

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/dkim-inventory}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"

CONFIG="$APP_DIR/config.local.php"
if [[ ! -f "$CONFIG" ]]; then
    echo "[backup] Missing $CONFIG - cannot read database credentials." >&2
    exit 1
fi

# config.local.php sets $host, $user, $pass and $dbname at top level.
mapfile -t DB < <(php -r 'require $argv[1]; echo $host, "\n", $user, "\n", $pass, "\n", $dbname, "\n";' "$CONFIG")
if [[ "${#DB[@]}" -ne 4 ]]; then
    echo "[backup] Could not read the four database settings from $CONFIG." >&2
    exit 1
fi

DB_HOST="${DB[0]}"
DB_USER="${DB[1]}"
DB_PASS="${DB[2]}"
DB_NAME="${DB[3]}"

mkdir -p "$BACKUP_DIR"
umask 077

DB_FILE="$BACKUP_DIR/database-$STAMP.sql.gz"
DB_TMP="$DB_FILE.part"

echo "[backup] Dumping $DB_NAME from $DB_HOST"
MYSQL_PWD="$DB_PASS" mysqldump \
    --host="$DB_HOST" --user="$DB_USER" \
    --single-transaction --quick --skip-lock-tables \
    "$DB_NAME" | gzip -9 > "$DB_TMP"

if ! gzip -t "$DB_TMP" 2>/dev/null; then
    echo "[backup] gzip check failed for $DB_TMP" >&2
    rm -f "$DB_TMP"
    exit 1
fi
mv "$DB_TMP" "$DB_FILE"
echo "[backup] Wrote $DB_FILE ($(du -h "$DB_FILE" | cut -f1))"

if [[ -d "$APP_DIR/uploads" ]]; then
    UP_FILE="$BACKUP_DIR/uploads-$STAMP.tar.gz"
    tar -czf "$UP_FILE" -C "$APP_DIR" uploads
    echo "[backup] Wrote $UP_FILE ($(du -h "$UP_FILE" | cut -f1))"
fi

find "$BACKUP_DIR" -maxdepth 1 -type f \
    \( -name 'database-*.sql.gz' -o -name 'uploads-*.tar.gz' \) \
    -mtime +"$KEEP_DAYS" -delete

echo "[backup] Done."
