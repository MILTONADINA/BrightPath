# Fix Corrupted pg_meta Container
# This script completely removes and recreates the pg_meta volume

Write-Host "=== Fixing Corrupted pg_meta Container ===" -ForegroundColor Cyan
Write-Host ""

# Step 1: Stop Supabase
Write-Host "1. Stopping Supabase..." -ForegroundColor Yellow
supabase stop
Start-Sleep -Seconds 2

# Step 2: Remove all Supabase containers
Write-Host "2. Removing all Supabase containers..." -ForegroundColor Yellow
$containers = docker ps -a --filter name=supabase --format "{{.Names}}"
if ($containers) {
    $containers | ForEach-Object {
        Write-Host "   Removing: $_" -ForegroundColor Gray
        docker rm -f $_ 2>&1 | Out-Null
    }
} else {
    Write-Host "   No containers to remove" -ForegroundColor Gray
}

# Step 3: Remove all Supabase volumes
Write-Host "3. Removing all Supabase volumes..." -ForegroundColor Yellow
$volumes = docker volume ls -q --filter label=com.supabase.cli.project=BrightPath
if ($volumes) {
    $volumes | ForEach-Object {
        Write-Host "   Removing volume: $_" -ForegroundColor Gray
        docker volume rm $_ 2>&1 | Out-Null
    }
} else {
    Write-Host "   No volumes to remove" -ForegroundColor Gray
}

# Step 4: Remove any pg_meta related volumes
Write-Host "4. Removing pg_meta volumes..." -ForegroundColor Yellow
$pgMetaVolumes = docker volume ls -q | Select-String "pg_meta|BrightPath"
if ($pgMetaVolumes) {
    $pgMetaVolumes | ForEach-Object {
        Write-Host "   Removing volume: $_" -ForegroundColor Gray
        docker volume rm $_ 2>&1 | Out-Null
    }
} else {
    Write-Host "   No pg_meta volumes found" -ForegroundColor Gray
}

# Step 5: Clean Docker system
Write-Host "5. Cleaning Docker system..." -ForegroundColor Yellow
docker system prune -f | Out-Null
Write-Host "   ✓ Docker system cleaned" -ForegroundColor Green

# Step 6: Start Supabase
Write-Host "6. Starting Supabase (this may take 2-3 minutes)..." -ForegroundColor Yellow
Write-Host "   Please wait..." -ForegroundColor Gray
supabase start

Write-Host ""
Write-Host "=== Fix Complete ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Wait 2-3 minutes for all services to start"
Write-Host "2. Run: supabase status"
Write-Host "3. If services are running, run: supabase db reset"
Write-Host "4. Update .env.local with credentials from supabase status"

