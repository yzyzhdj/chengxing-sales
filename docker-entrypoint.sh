#!/bin/sh
set -e
./node_modules/.bin/prisma migrate deploy --schema apps/server/prisma/schema.prisma
node apps/server/dist/server.js
