#!/usr/bin/env bash
#
# setup-monitoring.sh — Create UptimeRobot monitors for BrightPath
#
# Usage:
#   UPTIMEROBOT_API_KEY=xxx ./scripts/setup-monitoring.sh
#
# Prerequisites:
#   - curl and jq must be installed
#   - A valid UptimeRobot API key (Main API Key, not read-only)
#
# What this script does:
#   1. Creates (or finds) an email alert contact
#   2. Creates four HTTP(S) monitors for API, Portal, and Marketing
#   3. Prints a summary of all created monitors

set -euo pipefail

# Owner-only for non-loopback targets; refuse before network or output writes.
node "$(dirname "${BASH_SOURCE[0]}")/hosted-project-owner-guard.mjs" "https://brightpath-backend-delta.vercel.app" || exit $?

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
API_KEY="${UPTIMEROBOT_API_KEY:-}"
ALERT_EMAIL="${UPTIMEROBOT_ALERT_EMAIL:-miltonadina@gmail.com}"
BASE_URL="https://api.uptimerobot.com/v2"

# Monitor definitions: name|url|type|keyword
# type 1 = HTTP(s), type 2 = keyword
MONITORS=(
  "BrightPath API Health|https://brightpath-backend-delta.vercel.app/api/v1/health|2|ok"
  "BrightPath API Detailed|https://brightpath-backend-delta.vercel.app/api/v1/health/detailed|2|healthy"
  "BrightPath Portal|https://bright-path-ten.vercel.app|1|"
  "BrightPath Marketing|https://marketing-plum-sigma.vercel.app|1|"
)

# ---------------------------------------------------------------------------
# Preflight checks
# ---------------------------------------------------------------------------
if [[ -z "$API_KEY" ]]; then
  echo "ERROR: UPTIMEROBOT_API_KEY environment variable is required."
  echo ""
  echo "Usage:"
  echo "  UPTIMEROBOT_API_KEY=your-key-here ./scripts/setup-monitoring.sh"
  echo ""
  echo "Get your API key at: https://uptimerobot.com/dashboard#mySettings"
  exit 1
fi

for cmd in curl jq; do
  if ! command -v "$cmd" &>/dev/null; then
    echo "ERROR: '$cmd' is required but not installed."
    exit 1
  fi
done

# ---------------------------------------------------------------------------
# Helper: call UptimeRobot API
# ---------------------------------------------------------------------------
ur_api() {
  local endpoint="$1"
  shift
  curl -s -X POST "${BASE_URL}/${endpoint}" \
    -H "Content-Type: application/x-www-form-urlencoded" \
    -H "Cache-Control: no-cache" \
    -d "api_key=${API_KEY}" \
    "$@"
}

# ---------------------------------------------------------------------------
# Step 1: Create or find alert contact
# ---------------------------------------------------------------------------
echo "=== Step 1: Setting up alert contact (${ALERT_EMAIL}) ==="

# List existing alert contacts
existing_contacts=$(ur_api "getAlertContacts" -d "limit=50")
contact_id=$(echo "$existing_contacts" | jq -r \
  --arg email "$ALERT_EMAIL" \
  '.alert_contacts[]? | select(.value == $email) | .id' | head -1)

if [[ -n "$contact_id" && "$contact_id" != "null" ]]; then
  echo "  Found existing alert contact: ID ${contact_id}"
else
  echo "  Creating new email alert contact..."
  create_result=$(ur_api "newAlertContact" \
    -d "type=2" \
    -d "friendly_name=BrightPath Admin" \
    -d "value=${ALERT_EMAIL}")

  stat=$(echo "$create_result" | jq -r '.stat')
  if [[ "$stat" == "ok" ]]; then
    contact_id=$(echo "$create_result" | jq -r '.alertcontact.id')
    echo "  Created alert contact: ID ${contact_id}"
  else
    error_msg=$(echo "$create_result" | jq -r '.error.message // "Unknown error"')
    echo "  WARNING: Could not create alert contact: ${error_msg}"
    echo "  Continuing without alert contact..."
    contact_id=""
  fi
fi

# Format alert contact string for monitor creation (id_threshold_recurrence)
alert_contacts_param=""
if [[ -n "$contact_id" ]]; then
  alert_contacts_param="${contact_id}_0_0"
fi

# ---------------------------------------------------------------------------
# Step 2: Create monitors
# ---------------------------------------------------------------------------
echo ""
echo "=== Step 2: Creating monitors ==="

# First, get existing monitors to avoid duplicates
existing_monitors=$(ur_api "getMonitors" -d "limit=50")

created=0
skipped=0

for monitor_def in "${MONITORS[@]}"; do
  IFS='|' read -r name url type keyword <<< "$monitor_def"

  # Check if monitor with this URL already exists
  existing_id=$(echo "$existing_monitors" | jq -r \
    --arg url "$url" \
    '.monitors[]? | select(.url == $url) | .id' | head -1)

  if [[ -n "$existing_id" && "$existing_id" != "null" ]]; then
    echo "  SKIP: '${name}' already exists (ID: ${existing_id})"
    ((skipped++))
    continue
  fi

  echo "  Creating monitor: ${name}"
  echo "    URL: ${url}"
  echo "    Type: $([ "$type" = "2" ] && echo "Keyword" || echo "HTTP(s)")"

  # Build request
  create_args=(
    -d "friendly_name=${name}"
    -d "url=${url}"
    -d "type=${type}"
    -d "interval=300"
    -d "http_method=1"
    -d "timeout=30"
  )

  # Add keyword if keyword type (type=2)
  if [[ "$type" == "2" && -n "$keyword" ]]; then
    create_args+=(-d "keyword_type=1" -d "keyword_value=${keyword}")
    echo "    Keyword: \"${keyword}\""
  fi

  # Attach alert contact
  if [[ -n "$alert_contacts_param" ]]; then
    create_args+=(-d "alert_contacts=${alert_contacts_param}")
  fi

  result=$(ur_api "newMonitor" "${create_args[@]}")
  stat=$(echo "$result" | jq -r '.stat')

  if [[ "$stat" == "ok" ]]; then
    mid=$(echo "$result" | jq -r '.monitor.id')
    echo "    Created: ID ${mid}"
    ((created++))
  else
    error_msg=$(echo "$result" | jq -r '.error.message // "Unknown error"')
    echo "    ERROR: ${error_msg}"
  fi

  echo ""
done

# ---------------------------------------------------------------------------
# Step 3: Summary
# ---------------------------------------------------------------------------
echo "=== Summary ==="
echo "  Created: ${created}"
echo "  Skipped (already exist): ${skipped}"
echo ""

# List all monitors
echo "=== Current Monitors ==="
all_monitors=$(ur_api "getMonitors" -d "limit=50")
echo "$all_monitors" | jq -r '.monitors[]? | "  [\(.id)] \(.friendly_name) — \(.url) — Status: \(if .status == 2 then "UP" elif .status == 9 then "DOWN" elif .status == 0 then "PAUSED" else "UNKNOWN(\(.status))" end)"'

echo ""
echo "=== Next Steps ==="
echo "  1. Verify monitors at: https://uptimerobot.com/dashboard"
echo "  2. Create a status page at: https://uptimerobot.com/dashboard#statusPages"
echo "  3. (Optional) Add CNAME record for your status page -> stats.uptimerobot.com"
echo "  4. See docs/deployment/MONITORING.md for full documentation"
echo ""
echo "Done."
