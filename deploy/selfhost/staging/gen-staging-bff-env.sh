#!/usr/bin/env bash
# Generates the local BFF activation config for the staging backend: deploy/selfhost/staging/bff.env (mode 600,
# git-ignored). It holds one key version (handle and encryption keys, 32 random bytes each, base64url), the
# idle and absolute lifetimes, as backend/src/auth/bff-config.helper.ts requires, and the ceremony switch.
# Values go only to the file; nothing is printed except the path. Refuses to overwrite unless
# BP_STAGING_FORCE=1 (a rotated key ends every existing session).
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
OUT="$DIR/bff.env"

if [ -f "$OUT" ] && [ "${BP_STAGING_FORCE:-}" != "1" ]; then
  echo "refusing: $OUT exists (set BP_STAGING_FORCE=1 to rotate)" >&2
  exit 1
fi

# 32 random bytes as unpadded base64url (43 characters), the form bff-config.helper.ts decodes.
key() { openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\n'; }

umask 077
tmp="$OUT.tmp"
{
  echo "BFF_WEB_SESSION_ENABLED=true"
  # Ceremony routes (MFA enrol/verify/challenge, elevation) are registered only when this is also true
  # (backend/src/auth/web-ceremonies/ceremony-config.helper.ts). Without it they 404, so a seeded admin or
  # operator can never enrol MFA and never reaches a dashboard.
  echo "BFF_CEREMONIES_ENABLED=true"
  echo "BFF_SESSION_ACTIVE_KEY_ID=s1"
  echo "BFF_SESSION_KEYS=s1"
  echo "BFF_HANDLE_KEY_S1=$(key)"
  echo "BFF_ENCRYPTION_KEY_S1=$(key)"
  echo "BFF_IDLE_TIMEOUT_SECONDS=1800"
  echo "BFF_ABSOLUTE_TIMEOUT_SECONDS=28800"
} >"$tmp"
mv "$tmp" "$OUT"
chmod 600 "$OUT"
echo "wrote $OUT"
