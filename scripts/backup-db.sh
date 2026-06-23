#!/bin/bash
set -e

# Daily PostgreSQL backup script with rotation (maintains last 7 days of backups)
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-7}"
DB_USER="${POSTGRES_USER:-jobmatcher}"
DB_NAME="${POSTGRES_DB:-jobmatcher}"
DB_HOST="${POSTGRES_HOST:-localhost}"
DB_PORT="${POSTGRES_PORT:-5432}"
USE_DOCKER="${USE_DOCKER:-true}"

# Parse command line arguments
for arg in "$@"; do
  if [ "$arg" = "--no-docker" ] || [ "$arg" = "--direct" ]; then
    USE_DOCKER="false"
  fi
done

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/backup_${DB_NAME}_${TIMESTAMP}.sql"

# Ensure backup directory exists
mkdir -p "${BACKUP_DIR}"

echo "Starting PostgreSQL backup..."

# Check if we should use Docker Compose or execute pg_dump directly
if [ "${USE_DOCKER:-true}" = "true" ] && docker compose ps postgres >/dev/null 2>&1; then
  echo "Backing up via Docker Compose..."
  docker compose exec -T postgres pg_dump -U "${DB_USER}" "${DB_NAME}" > "${BACKUP_FILE}"
else
  echo "Backing up via pg_dump directly..."
  PGPASSWORD="${POSTGRES_PASSWORD:-change-me}" pg_dump -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" > "${BACKUP_FILE}"
fi

if [ -f "${BACKUP_FILE}" ] && [ -s "${BACKUP_FILE}" ]; then
  echo "Backup completed successfully: ${BACKUP_FILE}"
else
  echo "Error: Backup file is empty or was not created." >&2
  exit 1
fi

# Rotation: Delete backups older than KEEP_DAYS
echo "Cleaning up backups older than ${KEEP_DAYS} days..."
# Note: find -mtime works on Unix. In Windows/Git Bash, we use standard find command.
find "${BACKUP_DIR}" -name "backup_${DB_NAME}_*.sql" -mtime +"${KEEP_DAYS}" -delete || true
echo "Backup rotation completed."
