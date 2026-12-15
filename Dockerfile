FROM node:24.24.0-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS builder

WORKDIR /app

# Copy backend package files
COPY backend/package.json backend/package-lock.json ./

# Install ALL deps (including prisma CLI in devDependencies)
COPY backend/prisma ./prisma
COPY backend/prisma.config.ts ./
RUN npm ci

# Copy backend source (includes prisma/schema.prisma)
COPY backend/ .

# Generate Prisma client + build NestJS
ENV NODE_OPTIONS="--max-old-space-size=4096"
RUN npx prisma generate && npm run build

# --- Production stage ---
FROM node:24.24.0-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS runtime

# Run as non-root for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

COPY --from=builder /app/package.json /app/package-lock.json ./

# Install production-only deps (prisma CLI excluded — it's in devDependencies)
COPY backend/prisma ./prisma
COPY backend/prisma.config.ts ./
RUN npm ci --omit=dev

# Copy pre-generated Prisma client from builder
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client

# Copy Prisma schema (needed for runtime + ad-hoc migrations)
COPY --from=builder /app/prisma ./prisma

COPY --from=builder /app/dist ./dist

ENV NODE_OPTIONS="--max-old-space-size=3072"

# SEC-125: last filesystem-changing instruction; no later install or copy.
RUN rm -r /usr/local/lib/node_modules/npm \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /usr/local/bin/pnpm /usr/local/bin/pnpx \
    && for path in /usr/local/lib/node_modules/corepack /usr/local/lib/node_modules/yarn /usr/local/lib/node_modules/pnpm /opt/yarn*; do if [ -e "$path" ]; then rm -r "$path"; fi; done

# Switch to non-root user
USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/v1/health || exit 1

CMD ["node", "dist/main.js"]
