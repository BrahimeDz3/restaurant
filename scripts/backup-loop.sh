#!/bin/sh
# Sauvegarde quotidienne de la base, rétention 7 jours. Exécuté par le service "backup".
while true; do
  FILE="/backups/restaurant_$(date +%F_%H%M).dump"
  if pg_dump -Fc -f "$FILE"; then
    echo "[backup] OK $FILE"
  else
    echo "[backup] ÉCHEC" >&2
  fi
  find /backups -name '*.dump' -mtime +7 -delete
  sleep 86400
done
