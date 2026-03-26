FROM node:20-alpine

WORKDIR /app

# Copy backend only
COPY backend/package.json backend/package-lock.json ./

# Install production dependencies
RUN npm ci --omit=dev

# Copy backend source
COPY backend/ .

# Build NestJS
RUN npm run build

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/v1/health || exit 1

CMD ["node", "dist/main.js"]
