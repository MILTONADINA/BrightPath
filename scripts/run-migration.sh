#!/usr/bin/env bash
# Simple migration script - uses the $serviceKey variable exported in your terminal
set -uo pipefail

CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

printf "${CYAN}Executing migration...${NC}\n"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Read SQL
sql=$(cat "${SCRIPT_DIR}/bulk-invitation-function.sql")

# Use the $serviceKey variable you already have set (exported in your shell)
: "${serviceKey:?Set the serviceKey environment variable first: export serviceKey=...}"

# Build JSON body safely
body=$(printf '%s' "$sql" | python3 -c 'import json,sys; print(json.dumps({"query": sys.stdin.read()}))')

open_sql_editor() {
    printf "${YELLOW}Opening SQL Editor...${NC}\n"
    open "https://supabase.com/dashboard/project/goyccjlekcczyyjipcqx/sql/new" >/dev/null 2>&1 || true
    printf "${CYAN}Paste and run the SQL${NC}\n"
}

if curl -fsS -X POST "https://goyccjlekcczyyjipcqx.supabase.co/rest/v1/rpc/exec_sql" \
    -H "apikey: ${serviceKey}" \
    -H "Authorization: Bearer ${serviceKey}" \
    -H "Content-Type: application/json" \
    -d "$body"; then
    printf "\n${GREEN}SUCCESS!${NC}\n"
else
    open_sql_editor
fi
