# build-windows.ps1
# ------------------------------------------------------------
# One-shot Windows build for the BrightPath Flutter app.
# Run from PowerShell:  .\scripts\build-windows.ps1
# ------------------------------------------------------------
# What it does:
#   1. Confirms flutter is on PATH
#   2. Enables Windows desktop support (no-op if already on)
#   3. `flutter pub get` to restore deps
#   4. `flutter build windows --release` with the prod
#      backend + Supabase URL baked in via --dart-define.
#   5. Copies the built .exe folder to the project root as
#      build\windows\runner\Release\brightpath.exe (default),
#      prints the path.
#
# If you want the app to actually log in, you need your
# Supabase ANON key. Get it from:
#   https://supabase.com/dashboard/project/goyccjlekcczyyjipcqx/settings/api
# then run:
#   $env:SUPABASE_ANON_KEY = 'eyJ...your-key...'
#   .\scripts\build-windows.ps1
# Without the key set, the app still builds and launches —
# only auth calls will fail until you add it.
# ------------------------------------------------------------

$ErrorActionPreference = 'Stop'

# Project root (../ from this script's directory)
$FlutterDir = Split-Path -Parent $PSScriptRoot
Set-Location $FlutterDir

# 1. Flutter on PATH
$flutter = Get-Command flutter -ErrorAction SilentlyContinue
if (-not $flutter) {
    Write-Error "flutter not found on PATH. Install from https://docs.flutter.dev/get-started/install/windows"
    exit 1
}
Write-Host "flutter:    $($flutter.Path)"

# 2. Windows desktop support
flutter config --enable-windows-desktop | Out-Null

# 3. Restore deps
Write-Host "`nfetching packages..."
flutter pub get
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 4. Build — grab the Supabase publishable (anon) key from the
#    backend/.env if not explicitly overridden. Publishable keys are
#    safe to ship in client bundles by design; nothing sensitive here.
$anonKey = $env:SUPABASE_ANON_KEY
if (-not $anonKey) {
    $backendEnv = Join-Path (Split-Path -Parent (Split-Path -Parent $FlutterDir)) 'backend\.env'
    if (Test-Path $backendEnv) {
        $line = Select-String -Path $backendEnv -Pattern '^VITE_SUPABASE_PUBLISHABLE_KEY=' -SimpleMatch:$false | Select-Object -First 1
        if ($line) {
            $anonKey = ($line.Line -replace '^[^=]+=', '').Trim()
            Write-Host "Loaded Supabase publishable key from backend/.env"
        }
    }
}
if (-not $anonKey) {
    Write-Warning "No Supabase key found. App will build but auth will fail. Set `$env:SUPABASE_ANON_KEY or put VITE_SUPABASE_PUBLISHABLE_KEY=... in backend/.env."
    $anonKey = ''
}

$apiBase = if ($env:API_BASE_URL) { $env:API_BASE_URL } else { 'https://brightpath-backend-delta.vercel.app/api/v1' }
$supaUrl = if ($env:SUPABASE_URL) { $env:SUPABASE_URL } else { 'https://goyccjlekcczyyjipcqx.supabase.co' }

Write-Host "`nbuilding windows release..."
Write-Host "  API_BASE_URL = $apiBase"
Write-Host "  SUPABASE_URL = $supaUrl"
Write-Host "  SUPABASE_ANON_KEY = $(if ($anonKey) { '(set)' } else { '(empty)' })"

flutter build windows --release `
    --dart-define="API_BASE_URL=$apiBase" `
    --dart-define="SUPABASE_URL=$supaUrl" `
    --dart-define="SUPABASE_ANON_KEY=$anonKey"

if ($LASTEXITCODE -ne 0) {
    Write-Error "flutter build windows failed."
    exit $LASTEXITCODE
}

# 5. Report output
$exePath = Join-Path $FlutterDir 'build\windows\x64\runner\Release\brightpath.exe'
if (-not (Test-Path $exePath)) {
    # Older Flutter versions use a different path
    $exePath = Join-Path $FlutterDir 'build\windows\runner\Release\brightpath.exe'
}

if (Test-Path $exePath) {
    Write-Host "`n[OK] Build complete."
    Write-Host "Executable: $exePath"
    Write-Host ""
    Write-Host "Run with: & '$exePath'"
} else {
    Write-Warning "Build finished but couldn't locate brightpath.exe."
    Write-Host "Look under: $FlutterDir\build\windows\"
}
