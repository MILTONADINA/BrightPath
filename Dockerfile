FROM node:20-alpine AS builder

WORKDIR /app

# Copy backend package files
COPY backend/package.json backend/package-lock.json ./

# Install ALL deps (need @nestjs/cli for build)
RUN npm ci

# Copy backend source
COPY backend/ .

# Build NestJS
RUN npm run build

# --- Production stage ---
FROM node:20-alpine

WORKDIR /app

COPY --from=builder /app/package.json /app/package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/v1/health || exit 1

CMD ["node", "dist/main.js"]
