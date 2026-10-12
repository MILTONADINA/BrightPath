# PRIVATE DRAFT: DENO_IMAGE must be a reviewed digest-pinned Debian Deno 2.9.0 image.
# It must contain bash, awk and coreutils. Build-time cache provisioning may use network.
ARG DENO_IMAGE
FROM ${DENO_IMAGE}
USER root
WORKDIR /build
COPY package.json deno.lock .deno-version ./
RUN test "$(deno --version | awk 'NR == 1 {print $2}')" = "$(tr -d '[:space:]' < .deno-version)" \
 && test "$(tr -d '[:space:]' < .deno-version)" = 2.9.0 \
 && command -v bash && command -v realpath && command -v mktemp && command -v sha256sum \
 && mkdir -p /opt/brightpath-edge/libexec /opt/brightpath-edge/cache \
 && cp "$(command -v deno)" /opt/brightpath-edge/libexec/deno
# These are the five locked remote roots reached by the current Edge test import closure.
# Do NOT cache every production .ts file: three unrelated production imports are not locked.
RUN DENO_DIR=/opt/brightpath-edge/cache /opt/brightpath-edge/libexec/deno cache \
 --frozen --no-check --lock=/build/deno.lock \
 https://deno.land/std@0.220.0/assert/mod.ts \
 https://deno.land/std@0.220.0/http/server.ts \
 https://deno.land/std@0.224.0/assert/mod.ts \
 https://esm.sh/@supabase/supabase-js@2 \
 'https://esm.sh/stripe@14.10.0?target=deno' \
 && sha256sum package.json deno.lock .deno-version > /opt/brightpath-edge/inputs.sha256 \
 && chmod -R a+rX /opt/brightpath-edge
COPY <<'SH' /usr/local/bin/deno
#!/bin/bash
set -euo pipefail
real=/opt/brightpath-edge/libexec/deno
[[ "${1:-}" != --version ]] || exec "$real" "$@"
[[ "${1:-}" == test && "$PWD" == /workspace ]] || { echo 'Only the repository Edge runner is supported' >&2; exit 2; }
sha256sum -c /opt/brightpath-edge/inputs.sha256 >&2
case "${DENO_DIR:-}" in /tmp/brightpath-edge-deno.*/cache) ;; *) echo 'Expected runner-owned fresh DENO_DIR' >&2; exit 2;; esac
parent=${DENO_DIR%/cache}
[[ "${TMPDIR:-}" == "$parent/tmp" && -d "$parent" && ! -L "$parent" \
 && -d "$DENO_DIR" && ! -L "$DENO_DIR" && -O "$DENO_DIR" \
 && -d "$TMPDIR" && ! -L "$TMPDIR" && -O "$TMPDIR" \
 && "$(realpath -e -- "$DENO_DIR")" == "$DENO_DIR" ]] || exit 2
[[ -z "$(find "$DENO_DIR" -mindepth 1 -maxdepth 1 -print -quit)" ]] || { echo 'Deno cache was not fresh' >&2; exit 2; }
cp -R /opt/brightpath-edge/cache/. "$DENO_DIR/"
chmod -R u+rwX "$DENO_DIR"
# Preserve runner env -i, frozen lock, no-check, permissions, JUnit and exact argv.
exec "$real" "$@"
SH
RUN chmod 0755 /usr/local/bin/deno
ENV PATH=/usr/local/bin:/usr/bin:/bin
WORKDIR /workspace
ENTRYPOINT []
