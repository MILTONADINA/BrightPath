# Multi-stage Dockerfile for BrightPath
# Optimized for production deployment

# ============================================
# Stage 1: Dependencies
# ============================================
FROM node:20-alpine AS deps

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

# Copy package files
COPY package.json pnpm-lock.yaml ./

# Install dependencies
RUN pnpm install --frozen-lockfile --prod && \
    pnpm store prune

# ============================================
# Stage 2: Builder
# ============================================
FROM node:20-alpine AS builder

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

# Copy dependencies from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy source code
COPY . .

# Build arguments — all VITE_ vars needed at build time
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_API_BASE_URL
ARG VITE_APP_VERSION=1.0.0

ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_APP_VERSION=$VITE_APP_VERSION
ENV VITE_ENV=production
ENV NODE_ENV=production

# Build application
RUN pnpm run build

# ============================================
# Stage 3: Production with Nginx
# ============================================
FROM nginx:alpine AS production

# Install curl for healthchecks
RUN apk add --no-cache curl

# Copy custom nginx config
COPY nginx.conf /etc/nginx/nginx.conf

# Copy built assets from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy environment variable script for runtime config
COPY docker-entrypoint.sh /docker-entrypoint.sh

# INV-SEC-087: nginx runs as the image's unprivileged `nginx` user (uid/gid 101), never root. It
# therefore listens on 8080 (no privileged port), keeps its pid and temp files in /tmp
# (nginx.conf), and may write only runtime-config.js, which docker-entrypoint.sh
# regenerates at start. Every other served file stays root-owned and read-only to it.
RUN chmod +x /docker-entrypoint.sh \
  && touch /usr/share/nginx/html/runtime-config.js \
  && chown 101:101 /usr/share/nginx/html/runtime-config.js \
  && chown -R 101:101 /var/cache/nginx

USER 101:101

# Expose port
EXPOSE 8080

# Health check — nginx serves the SPA, so check for the index page
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:8080/ || exit 1

# Start nginx
ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]
