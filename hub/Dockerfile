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

# Copy sources needed to build shared + hub.
COPY shared shared
COPY hub hub

RUN npm run build -w shared && npm run build -w hub

FROM node:20-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV USE_HTTPS=0
ENV PORT=3443
ENV DATA_DIR=/app/hub/data
ENV LOGS_DIR=/app/hub/logs

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/shared ./shared
COPY --from=builder /app/hub ./hub

EXPOSE 3443

CMD ["npm", "run", "start", "-w", "hub"]
