FROM node:20-alpine AS builder

WORKDIR /app

# Copy workspace manifests first for better layer caching.
COPY package.json package-lock.json ./
COPY tsconfig.base.json ./
COPY shared/package.json shared/package.json
COPY hub/package.json hub/package.json
COPY worker/package.json worker/package.json
COPY client-ui/package.json client-ui/package.json
COPY admin-ui/package.json admin-ui/package.json

RUN npm ci

COPY shared shared
COPY client-ui client-ui

# VITE_HUB_URL can be provided at build time.
ARG VITE_HUB_URL=http://localhost:3443
ENV VITE_HUB_URL=$VITE_HUB_URL

RUN npm run build -w shared && npm run build -w client-ui

FROM nginx:1.27-alpine AS runtime

COPY client-ui/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/client-ui/dist /usr/share/nginx/html

EXPOSE 80
