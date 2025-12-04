# Update .env.local with Supabase credentials
# Run this after supabase start to update credentials

$apiUrl = "http://127.0.0.1:54321"
$anonKey = "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH"
$publishableKey = "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH"
$projectId = "BrightPath"
$serviceRoleKey = "sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz"

$envContent = @"
# Local Supabase Configuration
# Generated from: supabase status output
VITE_SUPABASE_URL=$apiUrl
VITE_SUPABASE_ANON_KEY=$anonKey
VITE_SUPABASE_PUBLISHABLE_KEY=$publishableKey
VITE_SUPABASE_PROJECT_ID=$projectId

# Service Role Key (for server-side operations)
SUPABASE_SERVICE_ROLE_KEY=$serviceRoleKey

# Environment
VITE_APP_ENV=development
VITE_ENABLE_PWA=true
VITE_ENABLE_OFFLINE_MODE=true

# Storage Encryption Key (for local development)
VITE_STORAGE_ENCRYPTION_KEY=dGVzdC1lbmNyeXB0aW9uLWtleS1mb3ItbG9jYWwtZGV2ZWxvcG1lbnQtMTIzNDU2Nzg5MA==
"@

$envContent | Out-File -FilePath ".env.local" -Encoding utf8 -Force

Write-Host "✅ Updated .env.local with Supabase credentials" -ForegroundColor Green
Write-Host ""
Write-Host "Please restart your dev server (npm run dev) for changes to take effect." -ForegroundColor Yellow

