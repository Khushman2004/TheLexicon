FROM node:24-bookworm-slim AS api
WORKDIR /app
COPY Backend ./Backend
COPY Db/TheLexicon.sql ./Db/
RUN for dir in Backend/*Service; do npm ci --prefix "$dir" --omit=dev --ignore-scripts || exit 1; done
USER node

FROM node:24-bookworm-slim AS ui
WORKDIR /app
COPY Frontend ./
RUN npm ci && npm run build

FROM caddy:2-alpine AS web
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=ui /app/dist /srv
