#!/usr/bin/env bash
# Builds database/install.sql: every PASAKJA table (structure only) plus the starting settings
# (sample fares, discounts, town colors, way-back window, emergency-contact slots).
# No accounts, rides, tokens or logs. Safe to import twice: CREATE TABLE IF NOT EXISTS, INSERT IGNORE.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT=$ROOT/database/install.sql
DUMP=/c/xampp/mysql/bin/mysqldump.exe
OPTS=(-u root --default-character-set=utf8mb4 --skip-comments --skip-dump-date --no-tablespaces --skip-add-locks --skip-lock-tables --single-transaction --skip-add-drop-table --skip-triggers)
SEED=(municipality_fares intertown_fares fare_settings town_settings dispatch_settings emergency_contacts)

{
  echo "-- PASAKJA database for a new server (for example InfinityFree through phpMyAdmin)."
  echo "-- Import this file into the empty database the host created for you; it does not create"
  echo "-- or choose a database itself. It creates every table and adds the starting settings:"
  echo "-- sample fares (marked as samples until an admin saves the town's real fares), discounts,"
  echo "-- tricycle colors, the way-back window, and empty emergency-number slots for each town."
  echo "-- No accounts are included: sign up on the site, then make yourself admin (see DEPLOY_INFINITYFREE.md)."
  echo "-- Built from the database after all migrations up to 20261126_valid_ids.sql."
  echo
  "$DUMP" "${OPTS[@]}" --no-data pasakja
  echo
  echo "-- Starting settings"
  "$DUMP" "${OPTS[@]}" --no-create-info --insert-ignore --complete-insert pasakja "${SEED[@]}"
} | sed -E \
  -e 's/^CREATE TABLE `/CREATE TABLE IF NOT EXISTS `/' \
  -e 's/ AUTO_INCREMENT=[0-9]+//' \
  -e '/^\/\*M!999999/d' \
  > "$OUT"

echo "wrote $OUT: $(grep -c '^CREATE TABLE' "$OUT") tables, $(grep -c '^INSERT' "$OUT") insert statements"
grep -n "DATABASE\|^USE \|DROP TABLE" "$OUT" || echo "no CREATE DATABASE, USE or DROP TABLE lines"
