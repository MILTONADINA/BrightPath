FROM node:24.22.1-alpine@sha256:06d7adf3e0ef61a13f1d28682726366f97a15aa1888c934d3ecec86c33918b53 AS builder

WORKDIR /app

# Copy package files
COPY package.json package-lock.json ./

# Install ALL dependencies (including dev — needed for build)
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

# Copy source
COPY . .

# Generate Prisma client
RUN npx prisma generate

# Build NestJS (requires @nestjs/cli, typescript, @swc/core from devDeps)
RUN npm run build

# --- Production stage ---
FROM node:24.22.1-alpine@sha256:06d7adf3e0ef61a13f1d28682726366f97a15aa1888c934d3ecec86c33918b53 AS runtime

WORKDIR /app

# Copy package files
COPY package.json package-lock.json ./

# Install production dependencies only
COPY prisma ./prisma
COPY prisma.config.ts ./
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

# SEC-125: last filesystem-changing instruction; no later install or copy.
RUN rm -r /usr/local/lib/node_modules/npm \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /usr/local/bin/pnpm /usr/local/bin/pnpx \
    && for path in /usr/local/lib/node_modules/corepack /usr/local/lib/node_modules/yarn /usr/local/lib/node_modules/pnpm /opt/yarn*; do if [ -e "$path" ]; then rm -r "$path"; fi; done

# INV-SEC-087: run as the image's unprivileged `node` user (uid/gid 1000), never root.
USER 1000:1000

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/v1/health || exit 1

# Start
CMD ["node", "dist/main.js"]
