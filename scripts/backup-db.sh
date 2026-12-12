#!/usr/bin/env bash
set -euo pipefail

# Non-destructive PostgreSQL backup utility for Top One Properties.
# Usage: ./scripts/backup-db.sh

BACKUP_DIR="$(cd "$(dirname "$0")/.." && pwd)/backups"
mkdir -p "$BACKUP_DIR"

TIMESTAMP="$(date +"%Y%m%d_%H%M%S")"
BACKUP_FILE="$BACKUP_DIR/top_one_properties_${TIMESTAMP}.sql.gz"

DB_URL="${DATABASE_URL:-postgresql://armaanbudhiraja@127.0.0.1:5432/top_one_properties}"

PG_DUMP_BIN="pg_dump"
if [ -x "/opt/homebrew/opt/postgresql@15/bin/pg_dump" ]; then
  PG_DUMP_BIN="/opt/homebrew/opt/postgresql@15/bin/pg_dump"
fi

echo "Creating compressed backup at: $BACKUP_FILE"
"$PG_DUMP_BIN" "$DB_URL" | gzip > "$BACKUP_FILE"
echo "Backup complete."
