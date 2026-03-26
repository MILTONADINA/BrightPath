#!/bin/sh
set -e

# Runtime environment variable injection for the SPA.
# This replaces placeholder values in the built JS with actual runtime env vars,
# allowing the same Docker image to be used across environments.

RUNTIME_CONFIG_FILE="/usr/share/nginx/html/runtime-config.js"

cat > "$RUNTIME_CONFIG_FILE" <<EOF
// Runtime configuration — injected at container startup
window.__RUNTIME_CONFIG__ = {
  VITE_SUPABASE_URL: "${VITE_SUPABASE_URL:-}",
  VITE_SUPABASE_ANON_KEY: "${VITE_SUPABASE_ANON_KEY:-}",
  VITE_API_BASE_URL: "${VITE_API_BASE_URL:-}",
  VITE_SENTRY_DSN: "${VITE_SENTRY_DSN:-}",
  VITE_SENTRY_ENVIRONMENT: "${VITE_SENTRY_ENVIRONMENT:-production}",
  VITE_APP_VERSION: "${VITE_APP_VERSION:-1.0.0}",
  VITE_ENV: "${VITE_ENV:-production}",
};
EOF

echo "[docker-entrypoint] Runtime config written to $RUNTIME_CONFIG_FILE"

# Execute the main command (nginx)
exec "$@"
