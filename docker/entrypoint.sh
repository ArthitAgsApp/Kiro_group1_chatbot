#!/bin/sh
set -e

echo "[entrypoint] Running Prisma migrations..."
npx prisma migrate deploy

echo "[entrypoint] Running seed (idempotent)..."
npx prisma db seed

echo "[entrypoint] Starting application..."
exec "$@"
