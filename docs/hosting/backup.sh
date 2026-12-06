#!/usr/bin/env bash
# Saves the whole database (records, accounts, uploaded documents) to one file on your computer.
#   ./docs/hosting/backup.sh "postgresql://USER:PASSWORD@HOST/DBNAME"
# Use the EXTERNAL database URL from Render. Needs pg_dump (it comes with PostgreSQL / pgAdmin).
set -euo pipefail
URL="${1:-${EXTERNAL_DATABASE_URL:-}}"
if [ -z "$URL" ]; then echo "Usage: $0 \"<external database url>\""; exit 1; fi
OUT="meditrack-backup-$(date +%Y-%m-%d).dump"
pg_dump "$URL" --format=custom --no-owner --no-privileges --file="$OUT"
echo "Saved $OUT ($(du -h "$OUT" | cut -f1)). Keep it somewhere safe, away from this computer too."
