FROM node:22-slim AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4321

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
COPY --from=builder /app/muse-handoff ./muse-handoff

RUN mkdir -p /app/data
VOLUME ["/app/data"]

EXPOSE 4321
CMD ["node", "dist/server/server/index.js"]
