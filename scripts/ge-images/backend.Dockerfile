# PRIVATE DRAFT: isolated candidate builds may precede live adoption after input review.
# Required NODE_IMAGE: reviewed Node 24 Debian image pinned by registry digest.
ARG NODE_IMAGE
FROM ${NODE_IMAGE}
ENV CI=true PYTHONDONTWRITEBYTECODE=1
WORKDIR /opt/brightpath-deps/backend
COPY backend/package.json backend/package-lock.json backend/prisma.config.ts ./
COPY backend/prisma/schema.prisma ./prisma/schema.prisma
# Build-time provisioning may use network; no package installation occurs in GE checks.
# Match backend's independent npm lock; do not substitute the root pnpm tree.
RUN test "$(node -p 'process.versions.node.split(".")[0]')" = 24 \
 && npm ci --workspaces=false --include-workspace-root=false --no-audit --no-fund \
 && chmod -R a+rX /opt/brightpath-deps
WORKDIR /opt/brightpath-deps
RUN sha256sum backend/package.json backend/package-lock.json backend/prisma.config.ts backend/prisma/schema.prisma > /opt/brightpath-backend-inputs.sha256
WORKDIR /opt/brightpath-deps/backend
COPY <<'SH' /usr/local/bin/brightpath-backend-check
#!/bin/bash
set -euo pipefail
[[ "$PWD" == /workspace && "${1:-}" == tests-and-types ]] || { echo 'Expected GE /workspace and tests-and-types' >&2; exit 2; }
shift
(($#)) || { echo 'Exact backend unit-test paths are required' >&2; exit 2; }
sha256sum -c /opt/brightpath-backend-inputs.sha256 >&2
paths=()
for target in "$@"; do
  case "$target" in backend/src/*.spec.ts) ;; *) echo 'Target must be a backend/src unit spec' >&2; exit 2;; esac
  case "$target" in *..*|*.integration.spec.ts) echo 'Traversal/integration target refused' >&2; exit 2;; esac
  resolved=$(realpath -e -- "$target")
  [[ "$resolved" == /workspace/backend/src/* && -f "$resolved" && ! -L "$target" ]] || exit 2
  paths+=("${target#backend/}")
done
# The GE view must contain source only. One area check stages its dependencies once.
[[ ! -e backend/node_modules && ! -L backend/node_modules ]] || { echo 'Unexpected backend node_modules in verification view' >&2; exit 2; }
cp -R /opt/brightpath-deps/backend/node_modules backend/node_modules
chmod -R u+rwX backend/node_modules
cd backend
node node_modules/jest/bin/jest.js --runInBand --no-cache --runTestsByPath "${paths[@]}"
node node_modules/typescript/bin/tsc --project tsconfig.build.json --noEmit --incremental false
SH
RUN chmod 0755 /usr/local/bin/brightpath-backend-check
WORKDIR /workspace
# INV-SEC-087: the check runs as a numeric unprivileged user, never root. Everything it
# reads under /opt is a+rX above; it writes only the node_modules copies it stages in the
# GE /workspace view (owner u+rwX), so that view must be writable by this uid or by the
# --user a GE launch passes (which overrides this). The uid has no passwd entry, so HOME
# points at /tmp for tool state.
ENV HOME=/tmp
USER 10001:10001
ENTRYPOINT []
