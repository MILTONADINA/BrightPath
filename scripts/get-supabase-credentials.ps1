# Get Supabase Local Credentials
# This script extracts credentials from supabase status output

Write-Host "Getting Supabase credentials..." -ForegroundColor Cyan
Write-Host ""

$status = supabase status 2>&1

# Extract API URL
$apiUrl = ($status | Select-String -Pattern "API URL:\s*(.+)").Matches.Groups[1].Value.Trim()
if (-not $apiUrl) {
    $apiUrl = "http://127.0.0.1:54321"
}

# Extract anon key
$anonKey = ($status | Select-String -Pattern "anon key:\s*(.+)").Matches.Groups[1].Value.Trim()
if (-not $anonKey) {
    $anonKey = ($status | Select-String -Pattern "Publishable key:\s*(.+)").Matches.Groups[1].Value.Trim()
}

# Extract service role key
$serviceRoleKey = ($status | Select-String -Pattern "service_role key:\s*(.+)").Matches.Groups[1].Value.Trim()
if (-not $serviceRoleKey) {
    $serviceRoleKey = ($status | Select-String -Pattern "Secret key:\s*(.+)").Matches.Groups[1].Value.Trim()
}

# Extract project ID
$projectId = ($status | Select-String -Pattern "project_id:\s*(.+)").Matches.Groups[1].Value.Trim()
if (-not $projectId) {
    $projectId = "BrightPath"
}

Write-Host "=== Supabase Credentials ===" -ForegroundColor Green
Write-Host ""
Write-Host "Add these to your .env.local file:" -ForegroundColor Yellow
Write-Host ""
Write-Host "VITE_SUPABASE_URL=$apiUrl"
Write-Host "VITE_SUPABASE_ANON_KEY=$anonKey"
Write-Host "VITE_SUPABASE_PUBLISHABLE_KEY=$anonKey"
Write-Host "VITE_SUPABASE_PROJECT_ID=$projectId"
Write-Host "SUPABASE_SERVICE_ROLE_KEY=$serviceRoleKey"
Write-Host ""

# Check if .env.local exists
if (Test-Path ".env.local") {
    Write-Host "⚠️  .env.local already exists. Please update it manually with the values above." -ForegroundColor Yellow
} else {
    Write-Host "Creating .env.local file..." -ForegroundColor Cyan
    @"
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
"@ | Out-File -FilePath ".env.local" -Encoding utf8
    Write-Host "✅ Created .env.local file" -ForegroundColor Green
}

Write-Host ""
Write-Host "Full status output:" -ForegroundColor Cyan
Write-Host $status

