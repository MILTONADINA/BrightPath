#!/usr/bin/env bash
# Local staging TLS: a private CA and one server certificate for bp-staging.localhost.
# Writes deploy/selfhost/staging/certs/ (git-ignored). Only paths are printed; no key material reaches stdout.
# Caddy serves the leaf. The backend trusts only ca.pem (NODE_EXTRA_CA_CERTS); nothing disables verification.
# Refuses to overwrite an existing CA unless BP_STAGING_FORCE=1 (rotating it invalidates trust in running containers).
set -euo pipefail

HOST_NAME="bp-staging.localhost"
DIR="$(cd "$(dirname "$0")" && pwd)/certs"

if [ -f "$DIR/ca.pem" ] && [ "${BP_STAGING_FORCE:-}" != "1" ]; then
  echo "refusing: $DIR/ca.pem exists (set BP_STAGING_FORCE=1 to rotate)" >&2
  exit 1
fi

mkdir -p "$DIR"
umask 077

openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout "$DIR/ca.key" -out "$DIR/ca.pem" -days 825 \
  -subj "/CN=BrightPath local staging CA" \
  -addext "basicConstraints=critical,CA:TRUE" \
  -addext "keyUsage=critical,keyCertSign,cRLSign" >/dev/null 2>&1

openssl req -new -newkey rsa:2048 -nodes \
  -keyout "$DIR/leaf.key" -out "$DIR/leaf.csr" -subj "/CN=$HOST_NAME" >/dev/null 2>&1

printf '%s\n' \
  'basicConstraints=critical,CA:FALSE' \
  'keyUsage=critical,digitalSignature' \
  'extendedKeyUsage=serverAuth' \
  "subjectAltName=DNS:$HOST_NAME" >"$DIR/leaf.ext"

openssl x509 -req -in "$DIR/leaf.csr" -CA "$DIR/ca.pem" -CAkey "$DIR/ca.key" \
  -CAcreateserial -out "$DIR/leaf.crt" -days 825 -extfile "$DIR/leaf.ext" >/dev/null 2>&1

rm -f "$DIR/leaf.csr" "$DIR/leaf.ext" "$DIR/ca.srl"
chmod 600 "$DIR/ca.key" "$DIR/leaf.key"
chmod 644 "$DIR/ca.pem" "$DIR/leaf.crt"

openssl verify -CAfile "$DIR/ca.pem" "$DIR/leaf.crt"
echo "wrote $DIR (ca.pem, leaf.crt, leaf.key, ca.key)"
