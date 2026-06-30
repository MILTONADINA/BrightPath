#!/usr/bin/env bash
# Setup Local Supabase for BrightPath
# This script automates the local Supabase setup process.
#
# Usage:
#   ./scripts/setup-local-supabase.sh [--skip-init] [--skip-seed]

set -uo pipefail

CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
WHITE='\033[0;37m'
NC='\033[0m'

SKIP_INIT=false
SKIP_SEED=false
for arg in "$@"; do
    case "$arg" in
        --skip-init) SKIP_INIT=true ;;
        --skip-seed) SKIP_SEED=true ;;
        *) ;;
    esac
done

printf "${CYAN}========================================${NC}\n"
printf "${CYAN}BrightPath Local Supabase Setup${NC}\n"
printf "${CYAN}========================================${NC}\n"
echo ""

# Check if Supabase CLI is installed
printf "${YELLOW}Checking for Supabase CLI...${NC}\n"
if supabaseVersion=$(supabase --version 2>&1); then
    printf "${GREEN}\xE2\x9C\x93 Supabase CLI found: ${supabaseVersion}${NC}\n"
else
    printf "${RED}\xE2\x9C\x97 Supabase CLI not found!${NC}\n"
    echo ""
    printf "${YELLOW}Please install Supabase CLI:${NC}\n"
    printf "${WHITE}  Option 1: npm install -g supabase${NC}\n"
    printf "${WHITE}  Option 2: brew install supabase/tap/supabase${NC}\n"
    echo ""
    exit 1
fi

# Check if Docker is running
printf "${YELLOW}Checking for Docker...${NC}\n"
if dockerVersion=$(docker --version 2>&1); then
    printf "${GREEN}\xE2\x9C\x93 Docker found: ${dockerVersion}${NC}\n"
    if docker ps >/dev/null 2>&1; then
        printf "${GREEN}\xE2\x9C\x93 Docker daemon is running${NC}\n"
    else
        printf "${RED}\xE2\x9C\x97 Docker daemon is not running!${NC}\n"
        printf "${YELLOW}Please start Docker Desktop and try again.${NC}\n"
        exit 1
    fi
else
    printf "${RED}\xE2\x9C\x97 Docker not found or not running!${NC}\n"
    printf "${YELLOW}Please install and start Docker Desktop.${NC}\n"
    exit 1
fi

# Navigate to project root (parent of this script's directory)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "$PROJECT_ROOT"

echo ""
printf "${CYAN}Project directory: ${PROJECT_ROOT}${NC}\n"
echo ""

# Initialize Supabase if needed
if [ "$SKIP_INIT" = false ]; then
    if [ ! -f "supabase/config.toml" ]; then
        printf "${YELLOW}Initializing Supabase...${NC}\n"
        if ! supabase init; then
            printf "${RED}\xE2\x9C\x97 Failed to initialize Supabase${NC}\n"
            exit 1
        fi
        printf "${GREEN}\xE2\x9C\x93 Supabase initialized${NC}\n"
    else
        printf "${GREEN}\xE2\x9C\x93 Supabase already initialized${NC}\n"
    fi
else
    printf "${YELLOW}Skipping Supabase initialization (--skip-init)${NC}\n"
fi

# Check if Supabase is already running
echo ""
printf "${YELLOW}Checking Supabase status...${NC}\n"
if status=$(supabase status 2>&1) && printf '%s' "$status" | grep -q "API URL"; then
    printf "${GREEN}\xE2\x9C\x93 Supabase is already running${NC}\n"
    echo ""
    printf "${CYAN}Current Supabase Status:${NC}\n"
    printf "${WHITE}%s${NC}\n" "$status"
    echo ""

    read -r -p "Supabase is already running. Restart? (y/N) " restart
    if [ "$restart" = "y" ] || [ "$restart" = "Y" ]; then
        printf "${YELLOW}Stopping Supabase...${NC}\n"
        supabase stop
        sleep 2
    else
        printf "${GREEN}Using existing Supabase instance${NC}\n"
        echo ""
        printf "${CYAN}========================================${NC}\n"
        printf "${GREEN}Setup Complete!${NC}\n"
        printf "${CYAN}========================================${NC}\n"
        echo ""
        printf "${YELLOW}Next steps:${NC}\n"
        printf "${WHITE}1. Copy the connection details above to your .env.local file${NC}\n"
        printf "${WHITE}2. Run: npm run dev${NC}\n"
        echo ""
        exit 0
    fi
fi

# Start Supabase
echo ""
printf "${YELLOW}Starting Supabase (this may take a few minutes)...${NC}\n"
printf "${YELLOW}This will download Docker images on first run.${NC}\n"
echo ""

if ! supabase start; then
    printf "${RED}\xE2\x9C\x97 Failed to start Supabase${NC}\n"
    printf "${YELLOW}Check Docker Desktop is running and try again.${NC}\n"
    exit 1
fi

echo ""
printf "${GREEN}\xE2\x9C\x93 Supabase started successfully!${NC}\n"
echo ""

# Get connection details
status=$(supabase status)
printf "${CYAN}========================================${NC}\n"
printf "${CYAN}Supabase Connection Details${NC}\n"
printf "${CYAN}========================================${NC}\n"
printf "${WHITE}%s${NC}\n" "$status"
echo ""

# Extract connection details (basic parsing)
extract() { printf '%s\n' "$status" | sed -n -E "s/.*${1}:[[:space:]]*(.+)$/\1/p" | head -1 | sed -E 's/[[:space:]]+$//'; }
apiUrl=$(extract "API URL")
anonKey=$(extract "anon key")
serviceRoleKey=$(extract "service_role key")
projectId=$(extract "project_id")

# Apply migrations
echo ""
printf "${YELLOW}Applying database migrations...${NC}\n"
if [ "$SKIP_SEED" = true ]; then
    printf "${YELLOW}Running migrations without seed data...${NC}\n"
    migOk=true; supabase migration up || migOk=false
else
    printf "${YELLOW}Resetting database and applying migrations with seed data...${NC}\n"
    migOk=true; supabase db reset || migOk=false
fi

if [ "$migOk" = false ]; then
    printf "${RED}\xE2\x9C\x97 Failed to apply migrations${NC}\n"
    printf "${YELLOW}Check the error messages above.${NC}\n"
    exit 1
fi

printf "${GREEN}\xE2\x9C\x93 Migrations applied successfully${NC}\n"
echo ""

# Create .env.local if it doesn't exist
ENV_LOCAL_PATH=".env.local"
if [ ! -f "$ENV_LOCAL_PATH" ]; then
    printf "${YELLOW}Creating .env.local file...${NC}\n"
    cat > "$ENV_LOCAL_PATH" <<EOF
# Local Supabase Configuration
# Generated by setup-local-supabase.sh

VITE_SUPABASE_URL=$apiUrl
VITE_SUPABASE_ANON_KEY=$anonKey
VITE_SUPABASE_PUBLISHABLE_KEY=$anonKey
VITE_SUPABASE_PROJECT_ID=$projectId

# Service Role Key (for admin operations, never expose to frontend)
SUPABASE_SERVICE_ROLE_KEY=$serviceRoleKey

# Application Configuration
VITE_APP_ENV=development
VITE_APP_NAME=BrightPath
VITE_ENABLE_PWA=true
VITE_API_BASE_URL=http://localhost:8080

# Storage Encryption (generate a secure key for production)
VITE_STORAGE_ENCRYPTION_KEY=dGVzdC1lbmNyeXB0aW9uLWtleS1mb3ItbG9jYWwtZGV2LTEyMzQ1Njc4OTA=
EOF
    printf "${GREEN}\xE2\x9C\x93 Created .env.local file${NC}\n"
    echo ""
else
    printf "${YELLOW}\xE2\x9A\xA0 .env.local already exists. Please update it manually with the connection details above.${NC}\n"
    echo ""
fi

# Final instructions
printf "${CYAN}========================================${NC}\n"
printf "${GREEN}Setup Complete!${NC}\n"
printf "${CYAN}========================================${NC}\n"
echo ""
printf "${YELLOW}Next steps:${NC}\n"
printf "${WHITE}1. Verify .env.local has the correct connection details${NC}\n"
printf "${WHITE}2. Start the development server: npm run dev${NC}\n"
printf "${WHITE}3. Access Supabase Studio: http://127.0.0.1:54323${NC}\n"
printf "${WHITE}4. Create test users via Supabase Studio \xE2\x86\x92 Authentication \xE2\x86\x92 Users${NC}\n"
echo ""
printf "${YELLOW}Useful commands:${NC}\n"
printf "${WHITE}  supabase status          - Check Supabase status${NC}\n"
printf "${WHITE}  supabase stop            - Stop Supabase${NC}\n"
printf "${WHITE}  supabase db reset        - Reset database and reapply migrations${NC}\n"
printf "${WHITE}  supabase migration list  - List applied migrations${NC}\n"
echo ""
