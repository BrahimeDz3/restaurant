#!/bin/sh
set -e
echo "[entrypoint] application des migrations"
npx prisma migrate deploy --schema api/prisma/schema.prisma
echo "[entrypoint] seed de démonstration"
node api/prisma/seed.js
exec node api/src/server.js
