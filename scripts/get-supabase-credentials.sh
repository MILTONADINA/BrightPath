#!/usr/bin/env bash
# Get Supabase Local Credentials
# This script extracts credentials from `supabase status` output

set -uo pipefail

CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

printf "${CYAN}Getting Supabase credentials...${NC}\n"
echo ""

status=$(supabase status 2>&1)

extract() {
    # $1 = label regex; prints the trimmed value after "label:"
    printf '%s\n' "$status" | sed -n -E "s/.*${1}:[[:space:]]*(.+)$/\1/p" | head -1 | sed -E 's/[[:space:]]+$//'
}

# Extract API URL
apiUrl=$(extract "API URL")
[ -z "$apiUrl" ] && apiUrl="http://127.0.0.1:54321"

# Extract anon key (fall back to Publishable key)
anonKey=$(extract "anon key")
[ -z "$anonKey" ] && anonKey=$(extract "Publishable key")

# Extract service role key (fall back to Secret key)
serviceRoleKey=$(extract "service_role key")
[ -z "$serviceRoleKey" ] && serviceRoleKey=$(extract "Secret key")

# Extract project ID
projectId=$(extract "project_id")
[ -z "$projectId" ] && projectId="BrightPath"

printf "${GREEN}=== Supabase Credentials ===${NC}\n"
echo ""
printf "${YELLOW}Add these to your .env.local file:${NC}\n"
echo ""
echo "VITE_SUPABASE_URL=$apiUrl"
echo "VITE_SUPABASE_ANON_KEY=$anonKey"
echo "VITE_SUPABASE_PUBLISHABLE_KEY=$anonKey"
echo "VITE_SUPABASE_PROJECT_ID=$projectId"
echo "SUPABASE_SERVICE_ROLE_KEY=$serviceRoleKey"
echo ""

# Check if .env.local exists
if [ -f ".env.local" ]; then
    printf "${YELLOW}\xE2\x9A\xA0\xEF\xB8\x8F  .env.local already exists. Please update it manually with the values above.${NC}\n"
else
    printf "${CYAN}Creating .env.local file...${NC}\n"
    cat > .env.local <<EOF
# Local Supabase Configuration
VITE_SUPABASE_URL=$apiUrl
VITE_SUPABASE_ANON_KEY=$anonKey
VITE_SUPABASE_PUBLISHABLE_KEY=$anonKey
VITE_SUPABASE_PROJECT_ID=$projectId
SUPABASE_SERVICE_ROLE_KEY=$serviceRoleKey

# Environment
VITE_APP_ENV=development
VITE_ENABLE_PWA=true
VITE_ENABLE_OFFLINE_MODE=true
EOF
    printf "${GREEN}\xE2\x9C\x85 Created .env.local file${NC}\n"
fi

echo ""
printf "${CYAN}Full status output:${NC}\n"
printf '%s\n' "$status"
