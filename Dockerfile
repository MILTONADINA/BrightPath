# Build: 2026-03-31T10:15Z — cache bust for Render deploy
FROM node:20-alpine AS builder

WORKDIR /app

# Copy backend package files
COPY backend/package.json backend/package-lock.json ./

# Install ALL deps (including prisma CLI in devDependencies)
RUN npm ci

# Copy backend source (includes prisma/schema.prisma)
COPY backend/ .

# Generate Prisma client + build NestJS
ENV NODE_OPTIONS="--max-old-space-size=4096"
RUN npx prisma generate && npm run build

# --- Production stage ---
FROM node:20-alpine

# Run as non-root for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

COPY --from=builder /app/package.json /app/package-lock.json ./

# Install production-only deps (prisma CLI excluded — it's in devDependencies)
RUN npm ci --omit=dev

# Copy pre-generated Prisma client from builder
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client

# Copy Prisma schema (needed for runtime + ad-hoc migrations)
COPY --from=builder /app/prisma ./prisma

COPY --from=builder /app/dist ./dist

# Switch to non-root user
USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/v1/health || exit 1

ENV NODE_OPTIONS="--max-old-space-size=3072"
CMD ["node", "dist/main.js"]
