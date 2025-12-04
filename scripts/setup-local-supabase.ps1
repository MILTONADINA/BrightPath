# PowerShell Script to Setup Local Supabase for BrightPath
# This script automates the local Supabase setup process

param(
    [switch]$SkipInit,
    [switch]$SkipSeed
)

$ErrorActionPreference = "Stop"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "BrightPath Local Supabase Setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if Supabase CLI is installed
Write-Host "Checking for Supabase CLI..." -ForegroundColor Yellow
try {
    $supabaseVersion = supabase --version 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Supabase CLI not found"
    }
    Write-Host "✓ Supabase CLI found: $supabaseVersion" -ForegroundColor Green
} catch {
    Write-Host "✗ Supabase CLI not found!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Please install Supabase CLI:" -ForegroundColor Yellow
    Write-Host "  Option 1: npm install -g supabase" -ForegroundColor White
    Write-Host "  Option 2: scoop install supabase" -ForegroundColor White
    Write-Host "  Option 3: choco install supabase" -ForegroundColor White
    Write-Host ""
    exit 1
}

# Check if Docker is running
Write-Host "Checking for Docker..." -ForegroundColor Yellow
try {
    $dockerVersion = docker --version 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Docker not found"
    }
    Write-Host "✓ Docker found: $dockerVersion" -ForegroundColor Green

    # Check if Docker daemon is running
    docker ps 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "✗ Docker daemon is not running!" -ForegroundColor Red
        Write-Host "Please start Docker Desktop and try again." -ForegroundColor Yellow
        exit 1
    }
    Write-Host "✓ Docker daemon is running" -ForegroundColor Green
} catch {
    Write-Host "✗ Docker not found or not running!" -ForegroundColor Red
    Write-Host "Please install and start Docker Desktop." -ForegroundColor Yellow
    exit 1
}

# Navigate to project root
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptPath
Set-Location $projectRoot

Write-Host ""
Write-Host "Project directory: $projectRoot" -ForegroundColor Cyan
Write-Host ""

# Initialize Supabase if needed
if (-not $SkipInit) {
    if (-not (Test-Path "supabase\config.toml")) {
        Write-Host "Initializing Supabase..." -ForegroundColor Yellow
        supabase init
        if ($LASTEXITCODE -ne 0) {
            Write-Host "✗ Failed to initialize Supabase" -ForegroundColor Red
            exit 1
        }
        Write-Host "✓ Supabase initialized" -ForegroundColor Green
    } else {
        Write-Host "✓ Supabase already initialized" -ForegroundColor Green
    }
} else {
    Write-Host 'Skipping Supabase initialization (--SkipInit)' -ForegroundColor Yellow
}

# Check if Supabase is already running
Write-Host ""
Write-Host "Checking Supabase status..." -ForegroundColor Yellow
$status = supabase status 2>&1
if ($LASTEXITCODE -eq 0 -and $status -match "API URL") {
    Write-Host "✓ Supabase is already running" -ForegroundColor Green
    Write-Host ""
    Write-Host "Current Supabase Status:" -ForegroundColor Cyan
    Write-Host $status -ForegroundColor White
    Write-Host ""

    $restart = Read-Host "Supabase is already running. Restart? (y/N)"
    if ($restart -eq "y" -or $restart -eq "Y") {
        Write-Host "Stopping Supabase..." -ForegroundColor Yellow
        supabase stop
        Start-Sleep -Seconds 2
    } else {
        Write-Host "Using existing Supabase instance" -ForegroundColor Green
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Cyan
        Write-Host "Setup Complete!" -ForegroundColor Green
        Write-Host "========================================" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "Next steps:" -ForegroundColor Yellow
        Write-Host "1. Copy the connection details above to your .env.local file" -ForegroundColor White
        Write-Host "2. Run: npm run dev" -ForegroundColor White
        Write-Host ""
        exit 0
    }
}

# Start Supabase
Write-Host ""
Write-Host "Starting Supabase (this may take a few minutes)..." -ForegroundColor Yellow
Write-Host "This will download Docker images on first run." -ForegroundColor Yellow
Write-Host ""

supabase start
if ($LASTEXITCODE -ne 0) {
    Write-Host "✗ Failed to start Supabase" -ForegroundColor Red
    Write-Host "Check Docker Desktop is running and try again." -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "✓ Supabase started successfully!" -ForegroundColor Green
Write-Host ""

# Get connection details
$status = supabase status
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Supabase Connection Details" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host $status -ForegroundColor White
Write-Host ""

# Extract connection details (basic parsing)
$apiUrl = ""
$anonKey = ""
$serviceRoleKey = ""
$projectId = ""

if ($status -match "API URL:\s*(.+)") {
    $apiUrl = $matches[1].Trim()
}
if ($status -match "anon key:\s*(.+)") {
    $anonKey = $matches[1].Trim()
}
if ($status -match "service_role key:\s*(.+)") {
    $serviceRoleKey = $matches[1].Trim()
}
if ($status -match "project_id:\s*(.+)") {
    $projectId = $matches[1].Trim()
}

# Apply migrations
Write-Host ""
Write-Host "Applying database migrations..." -ForegroundColor Yellow
if ($SkipSeed) {
    Write-Host "Running migrations without seed data..." -ForegroundColor Yellow
    supabase migration up
} else {
    Write-Host "Resetting database and applying migrations with seed data..." -ForegroundColor Yellow
    supabase db reset
}

if ($LASTEXITCODE -ne 0) {
    Write-Host "✗ Failed to apply migrations" -ForegroundColor Red
    Write-Host "Check the error messages above." -ForegroundColor Yellow
    exit 1
}

Write-Host "✓ Migrations applied successfully" -ForegroundColor Green
Write-Host ""

# Create .env.local if it doesn't exist
$envLocalPath = ".env.local"
if (-not (Test-Path $envLocalPath)) {
    Write-Host "Creating .env.local file..." -ForegroundColor Yellow

    $envContent = @"
# Local Supabase Configuration
# Generated by setup-local-supabase.ps1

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
"@

    $envContent | Out-File -FilePath $envLocalPath -Encoding utf8
    Write-Host "✓ Created .env.local file" -ForegroundColor Green
    Write-Host ""
} else {
    Write-Host "⚠ .env.local already exists. Please update it manually with the connection details above." -ForegroundColor Yellow
    Write-Host ""
}

# Final instructions
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Setup Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Verify .env.local has the correct connection details" -ForegroundColor White
Write-Host "2. Start the development server: npm run dev" -ForegroundColor White
Write-Host "3. Access Supabase Studio: http://127.0.0.1:54323" -ForegroundColor White
Write-Host "4. Create test users via Supabase Studio → Authentication → Users" -ForegroundColor White
Write-Host ""
Write-Host "Useful commands:" -ForegroundColor Yellow
Write-Host "  supabase status          - Check Supabase status" -ForegroundColor White
Write-Host "  supabase stop            - Stop Supabase" -ForegroundColor White
Write-Host "  supabase db reset        - Reset database and reapply migrations" -ForegroundColor White
Write-Host "  supabase migration list  - List applied migrations" -ForegroundColor White
Write-Host ""

