#!/usr/bin/env bash
# Puts a backup into an EMPTY database (for example the new free database after the old one expires).
#   ./docs/hosting/restore.sh meditrack-backup-2026-12-20.dump "postgresql://USER:PASSWORD@HOST/DBNAME"
# Use the EXTERNAL database URL of the NEW database. Needs pg_restore.
set -euo pipefail
FILE="${1:-}"; URL="${2:-}"
if [ -z "$FILE" ] || [ -z "$URL" ]; then echo "Usage: $0 <backup.dump> \"<external database url of the new database>\""; exit 1; fi
pg_restore --no-owner --no-privileges --dbname="$URL" "$FILE"
echo "Restored. Now set DATABASE_URL on the Render service to the NEW database's Internal URL and let it redeploy."
