#!/usr/bin/env bash
# Generates the local BFF activation config for the staging backend: deploy/selfhost/staging/bff.env (mode 600,
# git-ignored). It holds one key version (handle and encryption keys, 32 random bytes each, base64url), the
# idle and absolute lifetimes, as backend/src/auth/bff-config.helper.ts requires, the subject-reference key
# (backend/src/auth/bff-subject-reference.helper.ts) and the ceremony switch.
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
  # Attempt windows and provider timeout: no code default; the backend refuses to boot without them.
  echo "BFF_LOGIN_ATTEMPT_SECONDS=60"
  echo "BFF_REFRESH_ATTEMPT_SECONDS=30"
  echo "BFF_PROVIDER_TIMEOUT_MS=10000"
  # ADR-007 §7 subject-reference key (backend/src/auth/bff-subject-reference.helper.ts, BFF_SUBJECT_REFERENCE_ENV):
  # the HMAC key of the opaque per-account reference that sign-in and refresh answer. A new 32-byte secret per
  # generation, never printed, never a session key. Missing or shorter than 32 bytes, the backend refuses every
  # sign-in and refresh (503), so the staging portal cannot sign in without it. Regenerating it changes every
  # reference, so each portal wipes its local data once.
  echo "BFF_SUBJECT_REFERENCE_KEY=$(key)"
  # SYSTEM IDENTITY EMAIL — LOCAL STAGING TEST VALUES ONLY.
  # These are not owner-approved production limits and must never be copied to a
  # deployment: the sender, origin and ceilings are the local Mailpit catcher
  # (docker-compose.staging.yml) and the local Caddy portal origin
  # (https://bp-staging.localhost:18443). The backend reads every value here
  # (system-email-config.helper.ts); a missing or invalid one denies all system
  # initiation instead of sending unbudgeted. SYSTEM_EMAIL_ENABLED, the kill
  # switch, is set by docker-compose.staging.yml, not here: docker-compose.yml
  # passes it value-less (INV-VERIFY-095), which would override an env_file
  # value. The fingerprint key is a new 32-byte secret per generation, never printed.
  echo "SYSTEM_EMAIL_NAMESPACE=bp-staging"
  echo "SYSTEM_EMAIL_PROVIDER_ACCOUNT=local-mailpit"
  echo "SYSTEM_EMAIL_SENDER=noreply@bp-staging.localhost"
  echo "SYSTEM_EMAIL_APPROVED_ORIGINS=https://bp-staging.localhost:18443"
  echo "SYSTEM_EMAIL_TEMPLATE_VERSIONS=identity-link-v1,signup-resume-link-v1,signup-verification-code-v1,onboarding-verification-code-v1"
  echo "SYSTEM_EMAIL_MAX_PAYLOAD_BYTES=8192"
  echo "SYSTEM_EMAIL_FINGERPRINT_KEY=$(key)"
  # Owner-decided shape (a rolling window and one ceiling per closed purpose);
  # the values below are small local test budgets, 5 per hour per purpose.
  echo "SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS=3600"
  echo "SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK=5"
  echo "SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK=5"
  echo "SYSTEM_EMAIL_MAX_SIGNUP_RESUME_LINK=5"
  echo "SYSTEM_EMAIL_MAX_SIGNUP_VERIFICATION_CODE=5"
  echo "SYSTEM_EMAIL_MAX_ONBOARDING_VERIFICATION_CODE=5"
  # AUTH-CEREMONY-LIFETIMES (feature 05 FR-013, feature 21 FR-025): the reviewed release-1 values,
  # never defaults in code (backend/src/identity/identity-ceremony.config.ts refuses when one is
  # missing, so the invitation routes answer 503 IDENTITY.CONFIG.UNAVAILABLE without them). The setup
  # link never outlives the invitation it completes: both are 72 h. The BFF web-ceremony reader
  # (backend/src/auth/web-ceremonies/ceremony-limits.config.ts) also requires the recovery-link
  # lifetime; without it password recovery refuses. tests/ceremony-settings.test.mjs checks that this
  # file carries every name that reader's WEB_CEREMONY_ENV map lists.
  echo "BFF_RECOVERY_LINK_SECONDS=1800"
  echo "BFF_INVITATION_EXPIRY_SECONDS=259200"
  echo "BFF_SETUP_LINK_SECONDS=259200"
  echo "BFF_CEREMONY_ISSUE_LIMIT=3"
  echo "BFF_CEREMONY_ISSUE_WINDOW_SECONDS=3600"
  echo "BFF_CEREMONY_CLAIM_ATTEMPTS=3"
  echo "BFF_VERIFICATION_LIMIT=3"
  echo "BFF_VERIFICATION_WINDOW_SECONDS=900"
} >"$tmp"
mv "$tmp" "$OUT"
chmod 600 "$OUT"
echo "wrote $OUT"
