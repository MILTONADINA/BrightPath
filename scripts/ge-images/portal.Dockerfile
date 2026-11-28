# PRIVATE DRAFT. Both base args must be reviewed, digest-pinned Debian Bookworm images.
ARG NODE_IMAGE
ARG PYTHON_IMAGE
FROM ${NODE_IMAGE} AS node_runtime
FROM ${PYTHON_IMAGE}
COPY --from=node_runtime /usr/local/bin/node /usr/local/bin/node
COPY --from=node_runtime /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
 && test "$(node -p 'process.versions.node.split(".")[0]')" = 24 \
 && python3 -c 'import sys; assert sys.version_info[:2] == (3, 12)' \
 && npm install --global --ignore-scripts --no-audit --no-fund pnpm@9.15.4 \
 && test "$(pnpm --version)" = 9.15.4
ENV CI=true PYTHONDONTWRITEBYTECODE=1
WORKDIR /opt/brightpath-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/portal/package.json ./apps/portal/package.json
COPY packages/shared/package.json ./packages/shared/package.json
# No application or host node_modules enters the image. Disable source lifecycle hooks.
RUN pnpm --filter @brightpath/portal... install --frozen-lockfile --ignore-scripts \
 && test -d node_modules/.pnpm \
 && test -d apps/portal/node_modules \
 && test -d packages/shared/node_modules \
 && sha256sum package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc apps/portal/package.json packages/shared/package.json > /opt/brightpath-portal-inputs.sha256 \
 && chmod -R a+rX /opt/brightpath-deps
COPY <<'SH' /usr/local/bin/brightpath-portal-check
#!/bin/bash
set -euo pipefail
[[ "$PWD" == /workspace && "${1:-}" == tests-and-types ]] || { echo 'Expected GE /workspace and tests-and-types' >&2; exit 2; }
shift
(($#)) || { echo 'Existing portal test-file filters are required' >&2; exit 2; }
sha256sum -c /opt/brightpath-portal-inputs.sha256 >&2
paths=()
for target in "$@"; do
  case "$target" in apps/portal/src/*.test.ts|apps/portal/src/*.test.tsx) ;; *) echo 'Target must be an existing portal src Vitest file' >&2; exit 2;; esac
  case "$target" in *..*) echo 'Traversal refused' >&2; exit 2;; esac
  resolved=$(realpath -e -- "$target")
  [[ "$resolved" == /workspace/apps/portal/src/* && -f "$resolved" && ! -L "$target" ]] || exit 2
  paths+=("${target#apps/portal/}")
done
# Copy complete pnpm layout, preserving relative links to CURRENT packages/shared source.
# Linking /workspace/apps/portal/node_modules straight to /opt would resolve shared incorrectly.
for relative in node_modules apps/portal/node_modules packages/shared/node_modules; do
  [[ ! -e "$relative" && ! -L "$relative" ]] || { echo 'Unexpected node_modules in verification view' >&2; exit 2; }
  cp -R "/opt/brightpath-deps/$relative" "$relative"
  chmod -R u+rwX "$relative"
done
cd apps/portal
# Vitest uses substring path filters; retain executed-file results for each requested target.
node node_modules/vitest/vitest.mjs run --no-coverage --reporter=verbose "${paths[@]}"
cd /workspace
# The solution tsconfig has files:[] and would be vacuous. Preserve the existing real gate.
# This compiles app/E2E programs and honors reviewed debt; never call --update here.
bash scripts/portal-typecheck-ratchet.sh
SH
RUN chmod 0755 /usr/local/bin/brightpath-portal-check
WORKDIR /workspace
# INV-SEC-087: the check runs as a numeric unprivileged user, never root. Everything it
# reads under /opt is a+rX above; it writes only the node_modules copies it stages in the
# GE /workspace view (owner u+rwX), so that view must be writable by this uid or by the
# --user a GE launch passes (which overrides this). The uid has no passwd entry, so HOME
# points at /tmp for tool state.
ENV HOME=/tmp
USER 10001:10001
ENTRYPOINT []
