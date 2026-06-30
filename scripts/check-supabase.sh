#!/usr/bin/env bash
# Quick Supabase Status Check Script

set -uo pipefail

# Colors
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

printf "${CYAN}=== Supabase Status Check ===${NC}\n"
echo ""

# 1. Check Supabase CLI
printf "${YELLOW}1. Checking Supabase CLI...${NC}\n"
if supabaseVersion=$(supabase --version 2>&1); then
    printf "   ${GREEN}\xE2\x9C\x93 Supabase CLI: ${supabaseVersion}${NC}\n"
else
    printf "   ${RED}\xE2\x9C\x97 Supabase CLI not found${NC}\n"
    exit 1
fi

# 2. Check Docker
printf "${YELLOW}2. Checking Docker...${NC}\n"
if dockerVersion=$(docker --version 2>&1); then
    printf "   ${GREEN}\xE2\x9C\x93 Docker: ${dockerVersion}${NC}\n"
else
    printf "   ${RED}\xE2\x9C\x97 Docker not running or not found${NC}\n"
    exit 1
fi

# 3. Check Supabase Status
printf "${YELLOW}3. Checking Supabase Status...${NC}\n"
status=$(supabase status 2>&1)
echo "$status"

# 4. Check Docker Containers
printf "${YELLOW}4. Checking Docker Containers...${NC}\n"
containers=$(docker ps --format '{{.Names}}\t{{.Status}}' | grep -i supabase || true)
if [ -n "$containers" ]; then
    printf "   ${GREEN}Running Supabase containers:${NC}\n"
    while IFS= read -r line; do
        [ -n "$line" ] && echo "   - $line"
    done <<< "$containers"
else
    printf "   ${RED}\xE2\x9C\x97 No Supabase containers running${NC}\n"
fi

# 5. Test Auth Endpoint
printf "${YELLOW}5. Testing Auth Endpoint...${NC}\n"
if authStatus=$(curl -s -o /dev/null -w '%{http_code}' --max-time 3 "http://127.0.0.1:54321/auth/v1/health" 2>/dev/null) && [ "$authStatus" = "200" ]; then
    printf "   ${GREEN}\xE2\x9C\x93 Auth service responding (Status: ${authStatus})${NC}\n"
else
    printf "   ${RED}\xE2\x9C\x97 Auth service not responding${NC}\n"
fi

# 6. Test REST API
printf "${YELLOW}6. Testing REST API...${NC}\n"
if restStatus=$(curl -s -o /dev/null -w '%{http_code}' --max-time 3 "http://127.0.0.1:54321/rest/v1/" 2>/dev/null) && [ -n "$restStatus" ] && [ "$restStatus" != "000" ]; then
    printf "   ${GREEN}\xE2\x9C\x93 REST API responding (Status: ${restStatus})${NC}\n"
else
    printf "   ${RED}\xE2\x9C\x97 REST API not responding${NC}\n"
fi

echo ""
printf "${CYAN}=== Check Complete ===${NC}\n"
