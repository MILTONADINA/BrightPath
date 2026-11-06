#!/usr/bin/env bash
# Creates deploy/selfhost/.env from .env.example and fills the secrets that openssl can generate.
#
# - Refuses to overwrite an existing .env (delete it yourself to regenerate).
# - Writes the file with mode 600 via a no-clobber hard link, so nothing is left half-written.
# - Never prints secret values. It prints only key names it generated and keys still to fill.
# - Needs only bash and openssl. Written for bash 3.2 (macOS /bin/bash).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/.env.example"
DST="${1:-$HERE/.env}"

die() { echo "generate-secrets: $*" >&2; exit 1; }

[ -f "$SRC" ] || die "missing $SRC"
command -v openssl >/dev/null 2>&1 || die "openssl not found"
[ ! -e "$DST" ] || die "refusing to overwrite existing $DST (remove it yourself to regenerate)"

umask 077

# Base64url without padding (JWT encoding).
b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }

# HS256 JWT for a Supabase role. $1 = role, $2 = JWT_SECRET.
make_jwt() {
  local now exp header payload sig
  now="$(date +%s)"
  exp=$((now + 315360000)) # 10 years, matching the upstream self-hosting default
  header="$(printf '%s' '{"alg":"HS256","typ":"JWT"}' | b64url)"
  payload="$(printf '{"iss":"supabase-selfhost","role":"%s","iat":%s,"exp":%s}' "$1" "$now" "$exp" | b64url)"
  sig="$(printf '%s.%s' "$header" "$payload" | openssl dgst -sha256 -hmac "$2" -binary | b64url)"
  printf '%s.%s.%s' "$header" "$payload" "$sig"
}

# Value generator per generated key. Unknown keys stay CHANGE_ME.
generate_value() {
  case "$1" in
    POSTGRES_PASSWORD|DASHBOARD_PASSWORD|CRON_SECRET) openssl rand -hex 24 ;;
    JWT_SECRET) openssl rand -hex 32 ;;
    ENCRYPTION_KEY) openssl rand -hex 32 ;;
    S3_PROTOCOL_ACCESS_KEY_ID) openssl rand -hex 16 ;;
    S3_PROTOCOL_ACCESS_KEY_SECRET) openssl rand -hex 32 ;;
    ANON_KEY) make_jwt anon "$JWT_SECRET_VALUE" ;;
    SERVICE_ROLE_KEY) make_jwt service_role "$JWT_SECRET_VALUE" ;;
    *) return 1 ;;
  esac
}

GENERATED_KEYS="POSTGRES_PASSWORD JWT_SECRET ANON_KEY SERVICE_ROLE_KEY DASHBOARD_PASSWORD ENCRYPTION_KEY CRON_SECRET S3_PROTOCOL_ACCESS_KEY_ID S3_PROTOCOL_ACCESS_KEY_SECRET"

is_generated() {
  local k
  for k in $GENERATED_KEYS; do
    [ "$k" = "$1" ] && return 0
  done
  return 1
}

# JWT_SECRET must exist before the JWT keys are signed.
JWT_SECRET_VALUE="$(generate_value JWT_SECRET)"

TMP="$(mktemp "$HERE/.env.XXXXXX")"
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

# No-clobber publish: ln fails if a file appeared since the check above.
ln "$TMP" "$DST" 2>/dev/null || die "refusing to overwrite existing $DST"
chmod 600 "$DST"

echo "wrote $DST (mode 600)"
echo "generated:$filled"
echo "still CHANGE_ME (owner-supplied, edit the file):$pending"
