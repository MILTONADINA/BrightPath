#!/bin/bash
# =============================================================================
# BrightPath — TLS SPKI Evidence Inspector (does not activate pinning)
# =============================================================================
#
# Usage:
#   ./scripts/extract-cert-pin.sh [domain]
#
# Examples:
#   ./scripts/extract-cert-pin.sh                        # defaults to brightpath-backend-delta.vercel.app
#   ./scripts/extract-cert-pin.sh brightpath-backend-delta.vercel.app
#   ./scripts/extract-cert-pin.sh staging.example.com
#
# Output:
#   The SHA-256 SPKI pin in Base64 format (44 characters, ending with '=').
#   Candidate evidence for a future mobile transport-trust ADR. BrightPath has
#   no runtime pinning path; do not paste this value into application code.
#
# Prerequisites:
#   - openssl (available on macOS, Linux, and WSL on Windows)
#   - Network access to the target domain on port 443
#
# What this script does:
#   1. Opens a TLS connection to the domain and downloads the certificate
#   2. Extracts only the SubjectPublicKeyInfo (SPKI) — the public key structure
#   3. DER-encodes the SPKI bytes
#   4. Computes SHA-256 over those bytes
#   5. Base64-encodes the hash
#
#   The resulting value is the standard SPKI hash form. It is inspection data,
#   not release authority and not sufficient rotation/recovery evidence.
#
# Why SPKI (not full certificate)?
#   Pinning the SPKI survives certificate renewal without a pin change,
#   as long as the same key pair is reused.  If the key pair rotates,
#   you must generate a new pin and update the backup pin BEFORE rotation.
#
# =============================================================================

set -euo pipefail

# Owner-only for non-loopback targets; refuse before network or output writes.
node "$(dirname "${BASH_SOURCE[0]}")/hosted-project-owner-guard.mjs" "https://${1:-brightpath-backend-delta.vercel.app}" || exit $?

DOMAIN="${1:-brightpath-backend-delta.vercel.app}"
PORT="${2:-443}"

# Terminal colours (disabled when not a TTY, e.g. CI pipelines)
if [ -t 1 ]; then
  BOLD='\033[1m'
  GREEN='\033[0;32m'
  YELLOW='\033[1;33m'
  RED='\033[0;31m'
  CYAN='\033[0;36m'
  RESET='\033[0m'
else
  BOLD=''
  GREEN=''
  YELLOW=''
  RED=''
  CYAN=''
  RESET=''
fi

# ---------------------------------------------------------------------------
# Dependency checks
# ---------------------------------------------------------------------------

if ! command -v openssl &>/dev/null; then
  echo -e "${RED}Error:${RESET} openssl is not installed or not on PATH."
  echo ""
  echo "Install options:"
  echo "  macOS:   brew install openssl"
  echo "  Ubuntu:  sudo apt-get install openssl"
  exit 1
fi

# ---------------------------------------------------------------------------
# Extract and hash the SPKI
# ---------------------------------------------------------------------------

echo ""
echo -e "${BOLD}BrightPath TLS SPKI Evidence Inspector${RESET}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "  Domain : ${CYAN}${DOMAIN}${RESET}"
echo -e "  Port   : ${CYAN}${PORT}${RESET}"
echo ""
echo "Connecting to server and extracting certificate..."
echo ""

# Fetch the certificate chain, pick the leaf (first) certificate, extract
# the SPKI in DER format, then SHA-256 hash and Base64-encode it.
PIN=$(echo | openssl s_client \
        -servername "$DOMAIN" \
        -connect "${DOMAIN}:${PORT}" \
        2>/dev/null \
    | openssl x509 \
        -pubkey \
        -noout \
    | openssl pkey \
        -pubin \
        -outform der \
    | openssl dgst \
        -sha256 \
        -binary \
    | openssl enc -base64)

if [ -z "$PIN" ]; then
  echo -e "${RED}Error:${RESET} Failed to extract pin from ${DOMAIN}:${PORT}"
  echo ""
  echo "Possible causes:"
  echo "  - Domain is not reachable on port ${PORT}"
  echo "  - The domain does not have a valid TLS certificate"
  echo "  - A firewall is blocking the outbound connection"
  echo ""
  echo "Troubleshoot with:"
  echo "  openssl s_client -connect ${DOMAIN}:${PORT} -servername ${DOMAIN}"
  exit 1
fi

# ---------------------------------------------------------------------------
# Display results
# ---------------------------------------------------------------------------

echo -e "${GREEN}${BOLD}SHA-256 SPKI Pin (Base64):${RESET}"
echo ""
echo -e "  ${BOLD}${PIN}${RESET}"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo -e "${YELLOW}Use boundary:${RESET}"
echo ""
echo "1. Record this only as candidate ADR research with the observed certificate"
echo "   identity, time, chain, environment and independent rotation material."
echo ""
echo "2. Do NOT add it to Flutter or introduce an activation build flag."
echo "   Standard platform TLS remains the complete production policy."
echo ""
echo "3. Run the fail-closed repository guard:"
echo "   node scripts/check-flutter-transport-trust.mjs"
echo ""

# ---------------------------------------------------------------------------
# Also show full certificate info for verification
# ---------------------------------------------------------------------------

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${CYAN}Certificate details (for verification):${RESET}"
echo ""
echo | openssl s_client \
        -servername "$DOMAIN" \
        -connect "${DOMAIN}:${PORT}" \
        2>/dev/null \
    | openssl x509 \
        -noout \
        -subject \
        -issuer \
        -dates \
        -fingerprint \
    2>/dev/null || echo "(Could not display certificate details)"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${GREEN}Done.${RESET}"
echo ""
