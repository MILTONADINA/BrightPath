#!/usr/bin/env bash
# Creates deploy/selfhost/.env from .env.example and fills the secrets that openssl can generate.
#
# - Refuses to overwrite an existing .env (delete it yourself to regenerate).
# - Writes the file with mode 600 via a no-clobber hard link, so nothing is left half-written.
# - Never prints secret values. It prints only key names it generated and keys still to fill.
# - Needs bash, openssl and Node.js 20+. Written for bash 3.2 (macOS /bin/bash).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/.env.example"
DST="${1:-$HERE/.env}"

die() { echo "generate-secrets: $*" >&2; exit 1; }

[ -f "$SRC" ] || die "missing $SRC"
command -v openssl >/dev/null 2>&1 || die "openssl not found"
command -v node >/dev/null 2>&1 || die "node not found (Node.js 20+ required)"
[ ! -e "$DST" ] || die "refusing to overwrite existing $DST (remove it yourself to regenerate)"

umask 077

# Base64url without padding (JWT encoding).
b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }

# Hex string -> raw bytes on stdout, using printf escapes only.
hex_to_bin() {
  local h="$1" i fmt=""
  for ((i = 0; i < ${#h}; i += 2)); do fmt="$fmt\\x${h:i:2}"; done
  printf '%b' "$fmt"
}

# HMAC-SHA256 of message $2 keyed by string $1, base64url encoded. The key never reaches an external
# command line: bash builds the padded key blocks with builtins, and openssl reads only stdin.
# The key must be at most 64 bytes (JWT_SECRET is 64 hex characters).
hmac_sha256_b64url() {
  local key="$1" msg="$2" i kb hx ipad="" opad="" inner
  [ "${#key}" -le 64 ] || return 1
  for ((i = 0; i < 64; i++)); do
    if [ "$i" -lt "${#key}" ]; then printf -v kb '%d' "'${key:i:1}"; else kb=0; fi
    printf -v hx '%02x' $((kb ^ 0x36)); ipad="$ipad\\x$hx"
    printf -v hx '%02x' $((kb ^ 0x5c)); opad="$opad\\x$hx"
  done
  inner="$({ printf '%b' "$ipad"; printf '%s' "$msg"; } | openssl dgst -sha256 -r)"
  inner="${inner%% *}"
  { printf '%b' "$opad"; hex_to_bin "$inner"; } | openssl dgst -sha256 -binary | b64url
}

# HS256 JWT for a Supabase role. $1 = role, $2 = JWT_SECRET.
make_jwt() {
  local now exp header payload sig
  now="$(date +%s)"
  exp=$((now + 315360000)) # 10 years, matching the upstream self-hosting default
  header="$(printf '%s' '{"alg":"HS256","typ":"JWT"}' | b64url)"
  payload="$(printf '{"iss":"supabase-selfhost","role":"%s","iat":%s,"exp":%s}' "$1" "$now" "$exp" | b64url)"
  sig="$(hmac_sha256_b64url "$2" "$header.$payload")"
  printf '%s.%s.%s' "$header" "$payload" "$sig"
}

# Value generator per generated key. Unknown keys stay CHANGE_ME.
generate_value() {
  case "$1" in
    POSTGRES_PASSWORD|DASHBOARD_PASSWORD|CRON_SECRET) openssl rand -hex 24 ;;
    JWT_SECRET) openssl rand -hex 32 ;;
    ENCRYPTION_KEY) openssl rand -hex 32 ;;
    EVENT_FEED_CURSOR_SECRET) openssl rand -hex 32 ;;
    AUTH_CEREMONY_HASH_KEY) openssl rand 32 | openssl base64 -A | tr '+/' '-_' | tr -d '=' ;;
    S3_PROTOCOL_ACCESS_KEY_ID) openssl rand -hex 16 ;;
    S3_PROTOCOL_ACCESS_KEY_SECRET) openssl rand -hex 32 ;;
    ANON_KEY) make_jwt anon "$JWT_SECRET_VALUE" ;;
    SERVICE_ROLE_KEY) make_jwt service_role "$JWT_SECRET_VALUE" ;;
    *) return 1 ;;
  esac
}

GENERATED_KEYS="POSTGRES_PASSWORD JWT_SECRET ANON_KEY SERVICE_ROLE_KEY DASHBOARD_PASSWORD ENCRYPTION_KEY EVENT_FEED_CURSOR_SECRET AUTH_CEREMONY_HASH_KEY CRON_SECRET S3_PROTOCOL_ACCESS_KEY_ID S3_PROTOCOL_ACCESS_KEY_SECRET"

# Backend settings that have no default in backend/src, so their value is an owner decision and this script must
# not invent one: BP_API_REPLAY_RETENTION_MS (backend/src/common/api-replay/api-replay-window.config.ts: a positive
# integer, strictly longer than the replay window, which defaults to its 24 h floor) and TRANSCRIPT_RETENTION_MS /
# TRANSCRIPT_RETRIEVAL_TTL_MS (backend/src/grades/transcript-ttl-config.helper.ts: positive integers of
# milliseconds). Unset, they refuse the dependent operation with a typed code (503
# IDEMPOTENCY.WINDOW.NOT_CONFIGURED, 422 TRANSCRIPT.TTL.NOT_CONFIGURED) instead of guessing. They are named here
# so a fresh .env is never silently incomplete; .env.example carries them commented out, to stay genuinely unset.
OWNER_VALUES="BP_API_REPLAY_RETENTION_MS TRANSCRIPT_RETENTION_MS TRANSCRIPT_RETRIEVAL_TTL_MS"

is_generated() {
  local k
  for k in $GENERATED_KEYS; do
    [ "$k" = "$1" ] && return 0
  done
  return 1
}

# JWT_SECRET must exist before the JWT keys are signed.
JWT_SECRET_VALUE="$(generate_value JWT_SECRET)"

# Keep even the unpublished private file beside its destination, not in the repository
# when an operator selects an external private directory. Hard-link publication stays atomic.
TMP="$(mktemp "$(dirname "$DST")/.bp-secrets.XXXXXX")"
trap 'rm -f "$TMP"' EXIT

filled=""
pending=""
while IFS= read -r line || [ -n "$line" ]; do
  if [[ "$line" =~ ^([A-Z0-9_]+)=CHANGE_ME$ ]]; then
    key="${BASH_REMATCH[1]}"
    if is_generated "$key"; then
      if [ "$key" = "JWT_SECRET" ]; then
        value="$JWT_SECRET_VALUE"
      else
        value="$(generate_value "$key")"
      fi
      printf '%s=%s\n' "$key" "$value" >>"$TMP"
      filled="$filled $key"
    else
      printf '%s\n' "$line" >>"$TMP"
      pending="$pending $key"
    fi
  else
    printf '%s\n' "$line" >>"$TMP"
  fi
done <"$SRC"

# GoTrue v2.197.0 selects the single JWK with key_ops=sign. Only auth receives
# the EC private key. The internal verification set also retains the legacy
# HMAC service-key verifier; it is secret material, NOT the public JWKS endpoint.
# Values go straight to the unpublished mode-600 file, never argv or the terminal.
JWT_SECRET_VALUE="$JWT_SECRET_VALUE" node >>"$TMP" <<'JS'
const { generateKeyPairSync, randomUUID } = require('node:crypto');
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const kid = randomUUID();
const meta = { kid, alg: 'ES256', use: 'sig' };
const signing = { ...privateKey.export({ format: 'jwk' }), ...meta, key_ops: ['sign', 'verify'] };
const verification = { ...publicKey.export({ format: 'jwk' }), ...meta, key_ops: ['verify'] };
const legacy = {
  kty: 'oct', alg: 'HS256', use: 'sig', key_ops: ['verify'],
  k: Buffer.from(process.env.JWT_SECRET_VALUE).toString('base64url'),
};
// Single quotes preserve JSON literally in Compose's env-file parser.
console.log(`JWT_KEYS='${JSON.stringify([signing, legacy])}'`);
console.log(`JWT_JWKS='${JSON.stringify({ keys: [verification, legacy] })}'`);
JS
filled="$filled JWT_KEYS JWT_JWKS"

# No-clobber publish: ln fails if a file appeared since the check above.
ln "$TMP" "$DST" 2>/dev/null || die "refusing to overwrite existing $DST"
chmod 600 "$DST"

echo "wrote $DST (mode 600)"
echo "generated:$filled"
echo "still CHANGE_ME (owner-supplied, edit the file):$pending"
echo "no default in backend/src, set it yourself (owner value, unset refuses the operation):$OWNER_VALUES"
