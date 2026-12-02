#!/bin/sh
# Restaure une sauvegarde : ./scripts/restore.sh restaurant_2026-12-03_0000.dump
set -e
[ -z "$1" ] && { echo "Usage : $0 <fichier.dump>"; ls; exit 1; }
docker compose exec -T backup ls /backups
docker compose exec -T backup pg_restore --clean --if-exists -d "${POSTGRES_DB:-restaurant}" "/backups/$1"
echo "Restauration terminée depuis $1"
