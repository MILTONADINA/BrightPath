FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package.json package-lock.json ./

# Install ALL dependencies (including dev — needed for build)
RUN npm ci

# Copy source
COPY . .

# Generate Prisma client
RUN npx prisma generate

# Build NestJS (requires @nestjs/cli, typescript, @swc/core from devDeps)
RUN npm run build

# --- Production stage ---
FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package.json package-lock.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Copy Prisma schema (needed for runtime) and generated client
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client

# Copy built application
COPY --from=builder /app/dist ./dist

# Application files stay root-owned (read-only to the runtime user). The process writes
# only under two working-directory paths: logs/ (Winston file transports in production,
# src/common/logger/winston.config.ts) and uploads/ (the report processor's local-storage
# fallback, src/queues/processors/report.processor.ts). Only those are handed to `node`.
RUN mkdir -p /app/logs /app/uploads && chown 1000:1000 /app/logs /app/uploads

# INV-SEC-087: run as the image's unprivileged `node` user (uid/gid 1000), never root.
USER 1000:1000

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/v1/health || exit 1

# Start
CMD ["node", "dist/main.js"]
