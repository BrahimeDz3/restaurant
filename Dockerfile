# ---- 1. Dépendances (mise en cache tant que les package.json ne changent pas)
FROM node:20-alpine AS deps
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json ./
COPY api/package.json api/
COPY web/package.json web/
RUN npm ci

# ---- 2. Build du front et génération du client Prisma
FROM deps AS build
COPY . .
RUN npm run build -w web \
 && npx prisma generate --schema api/prisma/schema.prisma

# ---- 3. Image finale
FROM node:20-alpine
RUN apk add --no-cache curl openssl
WORKDIR /app
ARG GIT_SHA=dev
ENV NODE_ENV=production PORT=3000 GIT_SHA=$GIT_SHA
COPY --from=build --chown=node /app/node_modules ./node_modules
COPY --from=build --chown=node /app/package.json ./
COPY --from=build --chown=node /app/api ./api
COPY --from=build --chown=node /app/web/dist ./api/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s \
  CMD curl -fs http://localhost:3000/health || exit 1
CMD ["sh", "api/docker-entrypoint.sh"]
