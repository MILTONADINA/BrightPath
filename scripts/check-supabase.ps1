# Quick Supabase Status Check Script
Write-Host "=== Supabase Status Check ===" -ForegroundColor Cyan
Write-Host ""

# Check Supabase CLI
Write-Host "1. Checking Supabase CLI..." -ForegroundColor Yellow
$supabaseVersion = supabase --version 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host "   ✓ Supabase CLI: $supabaseVersion" -ForegroundColor Green
} else {
    Write-Host "   ✗ Supabase CLI not found" -ForegroundColor Red
    exit 1
}

# Check Docker
Write-Host "2. Checking Docker..." -ForegroundColor Yellow
$dockerVersion = docker --version 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host "   ✓ Docker: $dockerVersion" -ForegroundColor Green
} else {
    Write-Host "   ✗ Docker not running or not found" -ForegroundColor Red
    exit 1
}

# Check Supabase Status
Write-Host "3. Checking Supabase Status..." -ForegroundColor Yellow
$status = supabase status 2>&1
Write-Host $status

# Check Docker Containers
Write-Host "4. Checking Docker Containers..." -ForegroundColor Yellow
$containers = docker ps --format "{{.Names}}\t{{.Status}}" | Select-String "supabase"
if ($containers) {
    Write-Host "   Running Supabase containers:" -ForegroundColor Green
    $containers | ForEach-Object { Write-Host "   - $_" }
} else {
    Write-Host "   ✗ No Supabase containers running" -ForegroundColor Red
}

# Test Auth Endpoint
Write-Host "5. Testing Auth Endpoint..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:54321/auth/v1/health" -Method GET -TimeoutSec 3 -ErrorAction Stop
    Write-Host "   ✓ Auth service responding (Status: $($response.StatusCode))" -ForegroundColor Green
} catch {
    Write-Host "   ✗ Auth service not responding: $($_.Exception.Message)" -ForegroundColor Red
}

# Test REST API
Write-Host "6. Testing REST API..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:54321/rest/v1/" -Method GET -TimeoutSec 3 -ErrorAction Stop
    Write-Host "   ✓ REST API responding (Status: $($response.StatusCode))" -ForegroundColor Green
} catch {
    Write-Host "   ✗ REST API not responding: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""
Write-Host "=== Check Complete ===" -ForegroundColor Cyan

